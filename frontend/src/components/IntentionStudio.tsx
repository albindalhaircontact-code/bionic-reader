import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Headphones,
  KeyRound,
  Loader2,
  Radio,
  Send,
  Settings as SettingsIcon,
  Sparkles,
  Square,
  Trash2,
  Vibrate,
  Volume2,
  Waves,
  X,
} from 'lucide-react'
import { Preferences } from '@capacitor/preferences'
import {
  emitIntention,
  receiveSignal,
  type ChatTurn,
  type WaveSignal,
} from '../lib/quantum'
import { useApp } from '../store'
import { startWave, stopWave } from '../lib/waveEngine'
import {
  ensureMotionPermission,
  hasAnyHaptics,
  isNativeIOS,
  sampleSensorEntropy,
  tapFeedback,
} from '../lib/sensors'

/**
 * Studio d'intention — single-screen chat émetteur · récepteur.
 *
 * Architecture honnête : voir RESEARCH_WAVES.md. L'entropie quantique est
 * réelle (ANU QRNG), augmentée du bruit IMU du téléphone (iPhone CoreMotion).
 * Les fréquences sont choisies scientifiquement, mais l'interprétation reste
 * symbolique — c'est un journal réflexif, pas un oracle.
 */

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  signal?: WaveSignal
  emittedMode?: 'emit' | 'receive'
  ts: number
}

const STORAGE_KEY = 'intention-chat-v2'
const MISTRAL_KEY_STORAGE = 'mistral-api-key'
const MAX_TURNS_FOR_LLM = 12

export default function IntentionStudio() {
  const { mistralKey, setMistralKey } = useApp()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [busyMode, setBusyMode] = useState<'emit' | 'receive' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pulsePhase, setPulsePhase] = useState(0)
  const [audioOn, setAudioOn] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [motionGranted, setMotionGranted] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const hapticsOk = hasAnyHaptics()
  const onIOS = isNativeIOS()

  // Hydrate chat history + Mistral key from on-device storage on mount.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [{ value: chatRaw }, { value: keyRaw }] = await Promise.all([
          Preferences.get({ key: STORAGE_KEY }),
          Preferences.get({ key: MISTRAL_KEY_STORAGE }),
        ])
        if (cancelled) return
        if (chatRaw) {
          try {
            const parsed = JSON.parse(chatRaw) as ChatMessage[]
            if (Array.isArray(parsed)) setMessages(parsed)
          } catch {
            // ignore corrupt history
          }
        }
        if (keyRaw && keyRaw.trim()) setMistralKey(keyRaw.trim())
      } finally {
        if (!cancelled) setHydrated(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [setMistralKey])

  // Persist chat history (capped to 50 messages).
  useEffect(() => {
    if (!hydrated) return
    const trimmed = messages.slice(-50)
    void Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(trimmed) }).catch(
      () => undefined,
    )
  }, [messages, hydrated])

  // Auto-scroll to bottom on new message / busy state change.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, busy])

  // Visual halo pulse Hz.
  const lastSignal = useMemo(
    () => [...messages].reverse().find((m) => m.signal)?.signal ?? null,
    [messages],
  )
  const visualHz = lastSignal?.recipe?.visual_hz ?? 0.5

  useEffect(() => {
    const hz = audioOn && lastSignal ? visualHz : 0.5
    const periodMs = 1000 / hz
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const phase = ((t - start) % periodMs) / periodMs
      setPulsePhase(phase)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visualHz, audioOn, lastSignal])

  useEffect(() => {
    return () => {
      stopWave()
    }
  }, [])

  const sendIntent = useCallback(
    async (mode: 'emit' | 'receive') => {
      const text = input.trim()
      if (mode === 'emit' && !text) {
        setError("Écris une intention avant d'émettre.")
        return
      }
      setError(null)
      setBusy(true)
      setBusyMode(mode)
      void tapFeedback('tap')

      // Ask for CoreMotion permission once, the first time we emit/receive
      // on a real phone. The prompt only fires if iOS hasn't decided yet.
      if (!motionGranted) {
        const granted = await ensureMotionPermission()
        setMotionGranted(granted)
      }

      const userMessage: ChatMessage = {
        id: cryptoId(),
        role: 'user',
        content: text || (mode === 'receive' ? '(écoute simple — pas de question)' : ''),
        ts: Date.now(),
      }
      setMessages((m) => [...m, userMessage])
      setInput('')

      const history: ChatTurn[] = messages
        .slice(-MAX_TURNS_FOR_LLM)
        .map((m) => ({ role: m.role, content: m.content }))

      const sensorBytes = sampleSensorEntropy()
      const sensorBytesArg = sensorBytes.length ? sensorBytes : undefined

      try {
        const signal =
          mode === 'emit'
            ? await emitIntention(text, history, {
                mistralKey: mistralKey || undefined,
                sensorBytes: sensorBytesArg,
              })
            : await receiveSignal(text, history, {
                mistralKey: mistralKey || undefined,
                sensorBytes: sensorBytesArg,
              })
        const assistantMessage: ChatMessage = {
          id: cryptoId(),
          role: 'assistant',
          content: signal.message,
          signal,
          emittedMode: mode,
          ts: Date.now(),
        }
        setMessages((m) => [...m, assistantMessage])
        void tapFeedback('success')
        // Spin up audio + haptic + visual channels in parallel.
        setAudioOn(true)
        void startWave(signal.recipe).finally(() => {
          window.setTimeout(() => setAudioOn(false), signal.recipe.duration_s * 1000)
        })
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Émission impossible')
      } finally {
        setBusy(false)
        setBusyMode(null)
      }
    },
    [input, messages, mistralKey, motionGranted],
  )

  function stopAudio() {
    stopWave()
    setAudioOn(false)
  }

  function clearChat() {
    stopWave()
    setMessages([])
    setAudioOn(false)
    void Preferences.remove({ key: STORAGE_KEY }).catch(() => undefined)
  }

  const haloIntensity = audioOn && lastSignal ? Math.sin(pulsePhase * Math.PI) ** 2 : 0.18

  return (
    <div
      className="min-h-screen w-full font-ui flex flex-col relative overflow-hidden"
      style={{ background: '#1a1612', color: '#ebe2cf' }}
    >
      {/* Animated halo backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-100"
        style={{
          background: `radial-gradient(ellipse at 50% 38%, rgba(212,168,84,${0.10 + haloIntensity * 0.34}) 0%, rgba(184,118,42,${0.05 + haloIntensity * 0.16}) 28%, transparent 62%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-100"
        style={{
          background: `radial-gradient(circle at 50% 50%, transparent 0%, transparent 70%, rgba(0,0,0,${0.25 + haloIntensity * 0.15}) 100%)`,
        }}
      />

      {/* Header */}
      <header className="relative z-10 px-5 pt-3 pb-2 flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs opacity-70">
          <Sparkles className="w-3.5 h-3.5" style={{ color: '#d4a854' }} />
          <span className="font-semibold tracking-wider uppercase">Onde</span>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-[11px] opacity-60">
          <ChannelIndicator on={audioOn} label="audio" icon={<Volume2 className="w-3 h-3" />} />
          <ChannelIndicator on={audioOn} label="visuel" icon={<Waves className="w-3 h-3" />} />
          <ChannelIndicator
            on={audioOn && hapticsOk}
            disabled={!hapticsOk}
            label={hapticsOk ? 'haptique' : 'haptique (n/a)'}
            icon={<Vibrate className="w-3 h-3" />}
          />
          <button
            onClick={() => setShowSettings(true)}
            aria-label="Réglages"
            className="ml-1 p-1.5 rounded-lg opacity-65 hover:opacity-100 transition"
            style={{ background: 'rgba(255,255,255,0.04)' }}
          >
            <SettingsIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Chat */}
      <div
        ref={scrollRef}
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 br-scroll"
      >
        <div className="max-w-2xl mx-auto py-3 pb-32 space-y-4">
          {hydrated && messages.length === 0 && (
            <EmptyState onIOS={onIOS} hapticsOk={hapticsOk} hasMistral={Boolean(mistralKey)} />
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {busy && (
            <div className="flex justify-start">
              <div
                className="rounded-2xl px-4 py-3 text-sm flex items-center gap-2"
                style={{ background: 'rgba(255,255,255,0.06)', color: '#ebe2cf' }}
              >
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#d4a854' }} />
                <span className="opacity-80">
                  {busyMode === 'emit'
                    ? "Émission en cours — capture d'entropie…"
                    : "Réception — captation du signal…"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="relative z-10 px-4 sm:px-6 pb-5 pt-2">
        <div className="max-w-2xl mx-auto">
          {error && (
            <p className="text-sm mb-2 text-center" style={{ color: '#e7a4a4' }}>
              {error}
            </p>
          )}
          <div
            className="rounded-2xl flex flex-col gap-2 p-2 backdrop-blur"
            style={{
              background: 'rgba(20,16,12,0.86)',
              border: '1px solid rgba(212,168,84,0.22)',
              boxShadow: '0 8px 40px rgba(0,0,0,0.4)',
            }}
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault()
                  void sendIntent('emit')
                }
              }}
              placeholder="Écris une intention, une question, ou ce qui te traverse."
              rows={2}
              disabled={busy}
              className="w-full bg-transparent px-3 py-2 text-sm leading-relaxed resize-none focus:outline-none placeholder:opacity-40"
              style={{ color: '#ebe2cf' }}
            />
            <div className="flex items-center gap-2 px-1 pb-1">
              {audioOn ? (
                <button
                  onClick={stopAudio}
                  className="text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 opacity-85 hover:opacity-100"
                  style={{
                    background: 'rgba(231,164,164,0.10)',
                    border: '1px solid rgba(231,164,164,0.35)',
                    color: '#e7a4a4',
                  }}
                >
                  <Square className="w-3 h-3 fill-current" /> stop onde
                </button>
              ) : messages.length > 0 ? (
                <button
                  onClick={clearChat}
                  className="text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 opacity-55 hover:opacity-100"
                >
                  <Trash2 className="w-3 h-3" /> nouvelle session
                </button>
              ) : (
                <span className="text-[11px] opacity-40 px-2 flex items-center gap-1.5">
                  <Headphones className="w-3 h-3" /> casque conseillé pour les binauraux
                </span>
              )}
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => void sendIntent('receive')}
                  disabled={busy}
                  className="text-sm px-3.5 py-2 rounded-xl flex items-center gap-1.5 disabled:opacity-50"
                  style={{
                    background: 'rgba(212,168,84,0.10)',
                    border: '1px solid rgba(212,168,84,0.35)',
                    color: '#ebe2cf',
                  }}
                >
                  <Radio className="w-3.5 h-3.5" /> Recevoir
                </button>
                <button
                  onClick={() => void sendIntent('emit')}
                  disabled={busy || !input.trim()}
                  className="text-sm px-4 py-2 rounded-xl flex items-center gap-1.5 font-semibold disabled:opacity-40"
                  style={{
                    background: 'linear-gradient(135deg, #d4a854 0%, #b88a3a 100%)',
                    color: '#1a1612',
                    boxShadow: '0 4px 20px rgba(212,168,84,0.25)',
                  }}
                >
                  <Send className="w-3.5 h-3.5" /> Émettre
                </button>
              </div>
            </div>
          </div>
          <p className="text-center text-[10px] opacity-35 mt-2.5 px-3">
            Entropie : ANU QRNG (vide quantique) + capteurs iPhone (CoreMotion) ·
            audio binaural + bourdon 528 Hz · halo visuel à la fréquence du signal ·
            cadre rituel — pas un oracle.
          </p>
        </div>
      </div>

      {showSettings && (
        <SettingsModal
          mistralKey={mistralKey}
          onClose={() => setShowSettings(false)}
          onSave={async (k) => {
            setMistralKey(k)
            if (k) {
              await Preferences.set({ key: MISTRAL_KEY_STORAGE, value: k }).catch(
                () => undefined,
              )
            } else {
              await Preferences.remove({ key: MISTRAL_KEY_STORAGE }).catch(() => undefined)
            }
          }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

function ChannelIndicator({
  on,
  label,
  icon,
  disabled = false,
}: {
  on: boolean
  label: string
  icon: React.ReactNode
  disabled?: boolean
}) {
  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors"
      style={{
        background: disabled
          ? 'rgba(255,255,255,0.02)'
          : on
            ? 'rgba(212,168,84,0.18)'
            : 'rgba(255,255,255,0.04)',
        color: disabled ? 'rgba(235,226,207,0.32)' : on ? '#d4a854' : 'rgba(235,226,207,0.55)',
      }}
    >
      {icon}
      <span>{label}</span>
    </div>
  )
}

function EmptyState({
  onIOS,
  hapticsOk,
  hasMistral,
}: {
  onIOS: boolean
  hapticsOk: boolean
  hasMistral: boolean
}) {
  const pills = [
    { label: 'ANU QRNG' },
    { label: 'Audio binaural' },
    { label: 'Halo visuel' },
    { label: hapticsOk ? 'CoreHaptics' : 'Haptique (n/a)' },
    { label: '22 archétypes' },
    { label: onIOS ? 'CoreMotion ✓' : 'CoreMotion (iOS)' },
    { label: hasMistral ? 'Mistral ✓' : 'Mistral (clé optionnelle)' },
  ]
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-4">
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center mb-5"
        style={{
          background: 'rgba(212,168,84,0.10)',
          border: '1px solid rgba(212,168,84,0.30)',
        }}
      >
        <Sparkles className="w-5 h-5" style={{ color: '#d4a854' }} />
      </div>
      <h2 className="text-xl font-semibold mb-2">Pose une intention.</h2>
      <p className="text-sm opacity-65 max-w-md leading-relaxed mb-5">
        Écris ce que tu veux poser, demander, ou simplement déposer. Quand tu
        <span className="font-semibold"> Émets</span>, plusieurs canaux se
        lancent ensemble : entropie quantique + capteurs du téléphone, archétype,
        onde audio (binaural + bourdon 528 Hz), halo visuel pulsé, et vibration
        synchronisée.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-md">
        {pills.map((p) => (
          <span
            key={p.label}
            className="text-[10px] px-2 py-0.5 rounded-full opacity-55"
            style={{
              border: '1px solid rgba(212,168,84,0.18)',
              color: '#d4a854',
            }}
          >
            {p.label}
          </span>
        ))}
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div
          className="rounded-2xl px-4 py-2.5 text-sm max-w-[85%] whitespace-pre-wrap"
          style={{
            background: 'rgba(212,168,84,0.14)',
            border: '1px solid rgba(212,168,84,0.28)',
            color: '#ebe2cf',
          }}
        >
          {message.content}
        </div>
      </div>
    )
  }
  const sig = message.signal
  return (
    <div className="flex flex-col items-start gap-1">
      {sig && (
        <div
          className="text-[10px] uppercase tracking-wider flex items-center gap-2 px-2 opacity-75"
          style={{ color: '#d4a854' }}
        >
          <Sparkles className="w-3 h-3" />
          <span className="font-semibold">{sig.archetype.name}</span>
          <span className="opacity-50">·</span>
          <span className="opacity-70">#{sig.archetype.code}</span>
          <span className="opacity-50">·</span>
          <span className="opacity-70">{sig.recipe.label}</span>
        </div>
      )}
      <div
        className="rounded-2xl px-4 py-3 text-sm max-w-[85%] whitespace-pre-wrap leading-relaxed"
        style={{ background: 'rgba(255,255,255,0.05)', color: '#ebe2cf' }}
      >
        {message.content}
      </div>
      {sig && (
        <div className="text-[10px] opacity-45 flex flex-wrap items-center gap-2 px-2">
          <span>source : {sig.source === 'anu_qrng' ? 'ANU QRNG' : 'CSPRNG'}</span>
          <span>·</span>
          <span>signature : {sig.signature}</span>
          <span>·</span>
          <span>
            {sig.recipe.carrier_hz} Hz ± {sig.recipe.binaural_offset_hz} Hz
          </span>
          {sig.used_llm && (
            <>
              <span>·</span>
              <span style={{ color: '#d4a854' }}>texte affiné par Mistral</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function SettingsModal({
  mistralKey,
  onClose,
  onSave,
}: {
  mistralKey: string | null
  onClose: () => void
  onSave: (k: string | null) => Promise<void>
}) {
  const [keyInput, setKeyInput] = useState(mistralKey ?? '')
  const [saving, setSaving] = useState(false)
  const [reveal, setReveal] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await onSave(keyInput.trim() ? keyInput.trim() : null)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-4 sm:pb-0"
      style={{ background: 'rgba(0,0,0,0.66)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 flex flex-col gap-3"
        style={{
          background: '#221c14',
          border: '1px solid rgba(212,168,84,0.25)',
          boxShadow: '0 16px 60px rgba(0,0,0,0.6)',
          color: '#ebe2cf',
        }}
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4" style={{ color: '#d4a854' }} />
          <h3 className="text-base font-semibold">Clé Mistral (optionnelle)</h3>
          <button
            onClick={onClose}
            className="ml-auto opacity-60 hover:opacity-100 p-1 rounded-lg"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs opacity-65 leading-relaxed">
          Si tu colles ta clé Mistral ici, le studio remplace la réflexion
          d'archétype par un message bref et personnalisé qui cite ton intention.
          La clé est stockée sur ton téléphone (Capacitor Preferences →
          UserDefaults / iOS Keychain) et n'est jamais envoyée ailleurs qu'à
          api.mistral.ai. Tu peux la retirer à tout moment.
        </p>
        <label className="flex flex-col gap-1.5 text-xs">
          <span className="opacity-75 uppercase tracking-wider">Clé API</span>
          <div
            className="flex items-center gap-2 rounded-lg px-3 py-2"
            style={{
              background: 'rgba(0,0,0,0.40)',
              border: '1px solid rgba(212,168,84,0.20)',
            }}
          >
            <input
              type={reveal ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="sk-…"
              className="flex-1 bg-transparent text-sm focus:outline-none"
              style={{ color: '#ebe2cf' }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            <button
              onClick={() => setReveal((r) => !r)}
              className="text-[10px] uppercase tracking-wider opacity-60 hover:opacity-100"
            >
              {reveal ? 'masquer' : 'voir'}
            </button>
          </div>
        </label>
        <div className="flex gap-2 mt-2">
          <button
            onClick={() => {
              setKeyInput('')
            }}
            className="text-xs px-3 py-2 rounded-lg opacity-60 hover:opacity-100"
            style={{ background: 'rgba(255,255,255,0.04)' }}
          >
            Effacer
          </button>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="ml-auto text-sm px-4 py-2 rounded-lg font-semibold disabled:opacity-50"
            style={{
              background: 'linear-gradient(135deg, #d4a854 0%, #b88a3a 100%)',
              color: '#1a1612',
            }}
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
        <p className="text-[10px] opacity-50 mt-1">
          Pas de clé ? L'app marche très bien sans : tu obtiendras la
          réflexion d'archétype telle quelle (22 prompts curés).
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Local helpers
// ---------------------------------------------------------------------------

function cryptoId(): string {
  try {
    return globalThis.crypto.randomUUID()
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}
