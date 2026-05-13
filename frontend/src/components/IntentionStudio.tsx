import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Headphones,
  Loader2,
  Radio,
  Send,
  Sparkles,
  Square,
  Vibrate,
  Volume2,
  Waves,
} from 'lucide-react'
import {
  emitWave,
  receiveWave,
  type ChatTurn,
  type WaveSignal,
} from '../api'
import { useApp } from '../store'
import { hasAudio, hasHaptics, startWave, stopWave } from '../lib/waveEngine'

/**
 * Studio d'intention — chat émetteur · récepteur.
 *
 * Le seul écran ici. Pas d'onglets, pas de wizards. Une zone de chat,
 * deux boutons principaux (Émettre / Recevoir), une indication
 * permanente de ce qui se passe (audio, halo visuel, vibration).
 *
 * Architecture honnête : voir RESEARCH_WAVES.md. L'entropie quantique est
 * réelle (ANU QRNG), les fréquences sont scientifiquement choisies, mais
 * l'interprétation reste symbolique — c'est un journal réflexif, pas un
 * oracle.
 */

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  signal?: WaveSignal
  emittedMode?: 'emit' | 'receive'
  ts: number
}

const STORAGE_KEY = 'bionic-intention-chat-v1'
const MAX_TURNS_FOR_BACKEND = 12

export default function IntentionStudio() {
  const { setMode } = useApp()

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory())
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [busyMode, setBusyMode] = useState<'emit' | 'receive' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pulsePhase, setPulsePhase] = useState(0)
  const [audioOn, setAudioOn] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const audioOk = hasAudio()
  const hapticsOk = hasHaptics()

  // Persist the chat across reloads (capped).
  useEffect(() => {
    try {
      const trimmed = messages.slice(-50)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
    } catch {
      // localStorage may be full / disabled — ignore
    }
  }, [messages])

  // Auto-scroll to bottom on new message.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, busy])

  // Visual halo pulse — slow drift so the screen feels "alive" even idle.
  // When audio is playing, the rate is dictated by the last signal's visual_hz.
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

  // Cleanup audio on unmount.
  useEffect(() => {
    return () => {
      stopWave()
    }
  }, [])

  const sendIntent = useCallback(
    async (mode: 'emit' | 'receive') => {
      const text = input.trim()
      if (mode === 'emit' && !text) {
        setError('Écris une intention avant d’émettre.')
        return
      }
      setError(null)
      setBusy(true)
      setBusyMode(mode)

      const userMessage: ChatMessage = {
        id: cryptoId(),
        role: 'user',
        content: text || (mode === 'receive' ? '(écoute simple — pas de question)' : ''),
        ts: Date.now(),
      }
      setMessages((m) => [...m, userMessage])
      setInput('')

      // Build the history sent to the backend (last N turns only).
      const history: ChatTurn[] = messages
        .slice(-MAX_TURNS_FOR_BACKEND)
        .map((m) => ({ role: m.role, content: m.content }))

      try {
        const signal =
          mode === 'emit'
            ? await emitWave(text, history)
            : await receiveWave(text, history)
        const assistantMessage: ChatMessage = {
          id: cryptoId(),
          role: 'assistant',
          content: signal.message,
          signal,
          emittedMode: mode,
          ts: Date.now(),
        }
        setMessages((m) => [...m, assistantMessage])
        // Spin up audio / haptic / visual channels in parallel.
        if (audioOk) {
          setAudioOn(true)
          void startWave(signal.recipe).finally(() => {
            window.setTimeout(() => setAudioOn(false), signal.recipe.duration_s * 1000)
          })
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Émission impossible')
      } finally {
        setBusy(false)
        setBusyMode(null)
      }
    },
    [input, messages, audioOk],
  )

  function stopAudio() {
    stopWave()
    setAudioOn(false)
  }

  function clearChat() {
    stopWave()
    setMessages([])
    setAudioOn(false)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  // Halo intensity follows the iso pulse phase (sin².
  const haloIntensity = audioOn && lastSignal ? Math.sin(pulsePhase * Math.PI) ** 2 : 0.18

  return (
    <div
      className="min-h-screen w-full font-ui flex flex-col relative overflow-hidden"
      style={{
        background: '#1a1612',
        color: '#ebe2cf',
      }}
    >
      {/* Animated halo backdrop — visible always but pulses with the wave. */}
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
      <header className="relative z-10 px-6 pt-5 pb-2 flex items-center gap-3">
        <button
          onClick={() => setMode('welcome')}
          className="text-xs flex items-center gap-1 opacity-65 hover:opacity-100 transition px-2 py-1 rounded-lg"
          style={{ background: 'rgba(255,255,255,0.04)' }}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> accueil
        </button>
        <div className="ml-auto flex items-center gap-2 text-[11px] opacity-60">
          <ChannelIndicator on={audioOn} label="audio" icon={<Volume2 className="w-3 h-3" />} />
          <ChannelIndicator on={audioOn} label="visuel" icon={<Waves className="w-3 h-3" />} />
          <ChannelIndicator
            on={audioOn && hapticsOk}
            disabled={!hapticsOk}
            label={hapticsOk ? 'haptique' : 'haptique (n/a)'}
            icon={<Vibrate className="w-3 h-3" />}
          />
        </div>
      </header>

      {/* Title strip */}
      <div className="relative z-10 px-6 pt-2 pb-3 text-center">
        <div className="inline-flex items-center gap-2.5 text-sm font-medium tracking-wider uppercase opacity-80">
          <Sparkles className="w-4 h-4" style={{ color: '#d4a854' }} />
          Studio d'intention
        </div>
        <p className="text-[11px] opacity-50 mt-1.5 max-w-md mx-auto">
          Entropie quantique réelle · 22 archétypes · ondes audio/visuelles
          synchronisées · IA optionnelle pour personnaliser le retour.
        </p>
      </div>

      {/* Chat */}
      <div
        ref={scrollRef}
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 br-scroll"
      >
        <div className="max-w-2xl mx-auto py-3 pb-32 space-y-4">
          {messages.length === 0 && (
            <EmptyState audioOk={audioOk} hapticsOk={hapticsOk} />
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
              placeholder="Écris une intention, une question, ou ce qui te traverse. Cmd/Ctrl+Entrée pour émettre."
              rows={2}
              disabled={busy}
              className="w-full bg-transparent px-3 py-2 text-sm leading-relaxed resize-none focus:outline-none placeholder:opacity-40"
              style={{ color: '#ebe2cf' }}
            />
            <div className="flex items-center gap-2 px-1">
              {audioOn ? (
                <button
                  onClick={stopAudio}
                  className="px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition"
                  style={{
                    background: 'rgba(231,164,164,0.10)',
                    color: '#e7a4a4',
                    border: '1px solid rgba(231,164,164,0.25)',
                  }}
                >
                  <Square className="w-3 h-3" /> stop onde
                </button>
              ) : (
                <button
                  onClick={clearChat}
                  disabled={messages.length === 0}
                  className="px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition opacity-60 hover:opacity-100 disabled:opacity-25"
                  style={{ color: '#ebe2cf' }}
                  title="Effacer la conversation"
                >
                  <Headphones className="w-3 h-3" />{' '}
                  <span className="hidden sm:inline">nouvelle session</span>
                </button>
              )}
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => void sendIntent('receive')}
                  disabled={busy}
                  className="px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 transition disabled:opacity-50 hover:translate-y-[-1px]"
                  style={{
                    background: 'rgba(255,255,255,0.07)',
                    color: '#ebe2cf',
                    border: '1px solid rgba(255,255,255,0.10)',
                    minHeight: 44,
                  }}
                >
                  <Radio className="w-4 h-4" />
                  <span className="hidden sm:inline">Recevoir</span>
                </button>
                <button
                  onClick={() => void sendIntent('emit')}
                  disabled={busy || !input.trim()}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition disabled:opacity-40 hover:translate-y-[-1px]"
                  style={{
                    background:
                      'linear-gradient(135deg, #d4a854 0%, #b87a2a 100%)',
                    color: '#1a1612',
                    minHeight: 44,
                    boxShadow: '0 4px 20px rgba(212,168,84,0.32)',
                  }}
                >
                  <Send className="w-4 h-4" />
                  Émettre
                </button>
              </div>
            </div>
          </div>
          <p className="text-[10px] opacity-40 mt-3 text-center px-4">
            Entropie : ANU QRNG (fluctuations du vide) · audio :{' '}
            casque conseillé pour les binauraux · cadre rituel, pas un oracle.
          </p>
        </div>
      </div>
    </div>
  )
}

function EmptyState({ audioOk, hapticsOk }: { audioOk: boolean; hapticsOk: boolean }) {
  return (
    <div className="text-center py-10 px-4 opacity-90">
      <div
        className="mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-4"
        style={{
          background:
            'radial-gradient(circle, rgba(212,168,84,0.32) 0%, rgba(184,118,42,0.10) 60%, transparent 100%)',
        }}
      >
        <Sparkles className="w-6 h-6" style={{ color: '#d4a854' }} />
      </div>
      <h2 className="text-2xl font-semibold tracking-tight mb-2" style={{ color: '#ebe2cf' }}>
        Pose une intention.
      </h2>
      <p className="text-sm opacity-65 max-w-md mx-auto leading-relaxed mb-6">
        Écris ce que tu veux poser, demander, ou simplement déposer. À
        « Émettre », plusieurs canaux se lancent ensemble :
        l'archétype tiré par entropie quantique, l'onde audio (binaural +
        bourdon 528 Hz), et un halo visuel pulsé.
      </p>
      <div className="inline-grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] opacity-60">
        <Pill label="ANU QRNG" on />
        <Pill label="Audio" on={audioOk} />
        <Pill label="Visuel" on />
        <Pill label="Haptique" on={hapticsOk} />
        <Pill label="22 archétypes" on />
        <Pill label="Mistral (si dispo)" on />
      </div>
    </div>
  )
}

function Pill({ label, on }: { label: string; on: boolean }) {
  return (
    <span
      className="px-2.5 py-1 rounded-full"
      style={{
        background: on ? 'rgba(212,168,84,0.10)' : 'rgba(255,255,255,0.04)',
        color: on ? '#d4a854' : '#7a756a',
        border: `1px solid ${on ? 'rgba(212,168,84,0.25)' : 'rgba(255,255,255,0.08)'}`,
      }}
    >
      {label}
    </span>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div
          className="max-w-[80%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm leading-relaxed"
          style={{
            background: 'rgba(212,168,84,0.14)',
            color: '#ebe2cf',
            border: '1px solid rgba(212,168,84,0.18)',
          }}
        >
          {message.content}
        </div>
      </div>
    )
  }
  return (
    <div className="flex justify-start">
      <div className="max-w-[88%] space-y-2.5">
        {message.signal && (
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider opacity-60">
            <Sparkles className="w-3 h-3" style={{ color: '#d4a854' }} />
            <span style={{ color: '#d4a854' }}>{message.signal.archetype.name}</span>
            <span className="opacity-50">·</span>
            <span>#{message.signal.archetype.code}</span>
            <span className="opacity-50">·</span>
            <span>{message.signal.recipe.label}</span>
          </div>
        )}
        <div
          className="rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed"
          style={{
            background: 'rgba(255,255,255,0.05)',
            color: '#ebe2cf',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          {message.content}
        </div>
        {message.signal && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] opacity-55 pl-1">
            <span>
              source :{' '}
              <span style={{ color: '#d4a854' }}>
                {message.signal.source === 'anu_qrng' ? 'ANU QRNG' : 'CSPRNG'}
              </span>
            </span>
            <span>·</span>
            <span>
              signature : <span className="font-mono">{message.signal.signature}</span>
            </span>
            <span>·</span>
            <span>
              {message.signal.recipe.carrier_hz} Hz ± {message.signal.recipe.binaural_offset_hz} Hz
            </span>
            {message.signal.used_llm && (
              <>
                <span>·</span>
                <span>Mistral</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ChannelIndicator({
  on,
  disabled,
  label,
  icon,
}: {
  on: boolean
  disabled?: boolean
  label: string
  icon: React.ReactNode
}) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
      style={{
        background: on
          ? 'rgba(212,168,84,0.18)'
          : disabled
            ? 'rgba(255,255,255,0.03)'
            : 'rgba(255,255,255,0.05)',
        color: on ? '#d4a854' : disabled ? '#5b574e' : '#a39e90',
        border: `1px solid ${on ? 'rgba(212,168,84,0.35)' : 'transparent'}`,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {icon}
      <span>{label}</span>
    </span>
  )
}

function cryptoId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

function loadHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ChatMessage[]
    if (!Array.isArray(parsed)) return []
    return parsed.slice(-50)
  } catch {
    return []
  }
}

