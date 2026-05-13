import { BookOpenText, Radio, Sparkles, Waves } from 'lucide-react'
import { useApp } from '../store'
import { THEMES } from '../types'

/**
 * Landing page — the only screen between launch and use.
 *
 * Two big choices, no calibration, no ADHD wizard:
 *
 *   Lecture   → upload a document and read it with bionic transformation.
 *   Intention → open the chat-style emitter/receiver studio with
 *                quantum entropy + multi-channel waves + optional Mistral.
 */
export default function WelcomePage() {
  const { setMode } = useApp()
  const theme = THEMES.paper

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center px-6 font-ui relative overflow-hidden"
      style={{ background: theme.bg, color: theme.fg }}
    >
      {/* Subtle accent backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          background:
            'radial-gradient(ellipse at 30% 20%, rgba(124,94,42,0.10) 0%, transparent 55%), radial-gradient(ellipse at 80% 80%, rgba(124,94,42,0.06) 0%, transparent 55%)',
        }}
      />

      <div className="max-w-3xl w-full relative z-10">
        <div className="flex items-center justify-center gap-3 mb-3">
          <BookOpenText className="w-7 h-7" style={{ color: theme.accent }} />
          <h1 className="text-3xl font-semibold tracking-tight">Bionic Reader</h1>
        </div>
        <p className="text-center mb-2 opacity-80 text-sm">
          Un lecteur instinctif et un studio d'intention.
        </p>
        <p className="text-center mb-12 opacity-55 text-xs max-w-xl mx-auto leading-relaxed">
          D'un côté la lecture bionique pour absorber un texte sans friction. De
          l'autre un chat émetteur · récepteur qui orchestre ondes audio,
          halo visuel et entropie quantique en parallèle.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
          {/* Card 1 — Lecture (the bionic reader) */}
          <button
            onClick={() => setMode('reader')}
            className="group rounded-3xl p-7 text-left transition-all hover:shadow-lg hover:translate-y-[-2px] focus:outline-none focus:ring-2 focus:ring-offset-2"
            style={{
              background: '#f5f1e8',
              border: `1px solid ${theme.border}`,
              minHeight: 220,
            }}
          >
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ background: theme.accent + '22', color: theme.accent }}
              >
                <BookOpenText className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold">Lecture</h2>
            </div>
            <p className="text-sm opacity-80 leading-relaxed mb-3">
              Charge un PDF, DOCX, EPUB, TXT ou colle un texte. Lis avec préfixes
              gras, OVP, paragraphe focus, synthèse vocale.
            </p>
            <ul className="text-xs opacity-65 space-y-1.5">
              <li>• 6 formats d'entrée, 4 formats d'export</li>
              <li>• Export in-place fidèle (DOCX, PDF, PPTX, XLSX)</li>
              <li>• Tous les réglages sont visibles, pas d'écran caché</li>
            </ul>
            <div
              className="mt-4 inline-flex items-center gap-1 text-xs font-medium opacity-60 group-hover:opacity-100 transition"
              style={{ color: theme.accent }}
            >
              Ouvrir →
            </div>
          </button>

          {/* Card 2 — Studio d'intention */}
          <button
            onClick={() => setMode('intention')}
            className="group rounded-3xl p-7 text-left transition-all hover:shadow-lg hover:translate-y-[-2px] focus:outline-none focus:ring-2 focus:ring-offset-2 relative overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, #2a2218 0%, #1a1612 100%)',
              border: '1px solid rgba(212,168,84,0.32)',
              color: '#ebe2cf',
              minHeight: 220,
            }}
          >
            <div
              aria-hidden
              className="absolute inset-0 pointer-events-none opacity-60"
              style={{
                background:
                  'radial-gradient(ellipse at 70% 30%, rgba(212,168,84,0.18) 0%, transparent 60%)',
              }}
            />
            <div className="relative">
              <div className="flex items-center gap-3 mb-3">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110"
                  style={{
                    background: 'rgba(212,168,84,0.16)',
                    color: '#d4a854',
                    border: '1px solid rgba(212,168,84,0.30)',
                  }}
                >
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-semibold">Studio d'intention</h2>
              </div>
              <p className="text-sm opacity-80 leading-relaxed mb-3">
                Pose une intention dans un chat, reçois un signal lu par
                entropie quantique réelle (ANU QRNG) + ondes audio synchronisées.
              </p>
              <ul className="text-xs opacity-65 space-y-1.5">
                <li className="flex items-center gap-2">
                  <Waves className="w-3 h-3 flex-shrink-0" />
                  Binaural alpha · gamma · Schumann 7.83 Hz
                </li>
                <li className="flex items-center gap-2">
                  <Radio className="w-3 h-3 flex-shrink-0" />
                  22 archétypes, IA optionnelle (Mistral)
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="w-3 h-3 flex-shrink-0" />
                  Halo visuel et haptique synchronisés
                </li>
              </ul>
              <div
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium opacity-80 group-hover:opacity-100 transition"
                style={{ color: '#d4a854' }}
              >
                Entrer →
              </div>
            </div>
          </button>
        </div>

        <p className="text-center mt-10 text-[11px] opacity-45">
          Aucune calibration clinique, aucune donnée personnelle envoyée — la
          conversation reste locale (sauf si Mistral est activé).
        </p>
      </div>
    </div>
  )
}
