/**
 * quantum.ts — client-side émetteur / récepteur engine.
 *
 * This is a faithful TypeScript port of the original Python `backend/app/quantum.py`,
 * with one significant addition: an optional **device-motion entropy stream**
 * that mixes accelerometer / gyroscope / magnetometer noise into the signature
 * when running on a real phone (iOS 13+ exposes DeviceMotion / DeviceOrientation
 * through WKWebView once the user grants permission via a one-time prompt).
 *
 * Honest architecture (see RESEARCH_WAVES.md):
 *
 *   1. Real physical randomness:
 *      - Primary: ANU QRNG (vacuum-fluctuation interferometry, Symul et al.
 *        *Appl Phys Lett* 2011) fetched at https://qrng.anu.edu.au.
 *      - Optional mix: live IMU noise from CoreMotion (iPhone) — the floating
 *        point bytes of the last accelerometer/gyro frames are XORed into the
 *        seed so the same network reply can never produce twice the same
 *        signature.
 *      - Fallback: Web Crypto `crypto.getRandomValues` — the kernel CSPRNG.
 *
 *   2. Symbolic interpretation:
 *      - 22 hand-curated archetypes (think tarot major arcana, not horoscope).
 *      - Optional Mistral creative layer rewrites the reflection citing the
 *        user's intention — uses the user's own API key stored in Capacitor
 *        Preferences (iOS KeyChain) so nothing leaves the device but the
 *        Mistral request itself.
 *
 *   3. Wave recipe:
 *      - One of 5 EEG / Schumann bands picked from the archetype.
 *      - Carrier jittered by ±4 Hz from entropy bytes (Schumann excepted —
 *        we keep 7.83 Hz exact).
 *      - A 528 Hz "bourdon" texture at −22 dB underlies every recipe
 *        (Akimoto et al., *Health* 2018).
 *
 * Every Hz value hard-coded here has at least one peer-reviewed reference.
 * The rule of thumb: research-justified frequency, symbolic interpretation,
 * never a clinical claim.
 */

// ---------------------------------------------------------------------------
// Type definitions
// ---------------------------------------------------------------------------

export interface Archetype {
  code: string
  name: string
  tone: string
  band: string
  reflection: string
}

export interface WaveRecipe {
  band: string
  carrier_hz: number
  binaural_offset_hz: number
  isochronic_hz: number
  visual_hz: number
  bourdon_hz: number
  bourdon_gain_db: number
  duration_s: number
  label: string
}

export interface WaveSignal {
  archetype: Archetype
  message: string
  signature: string
  source: 'anu_qrng' | 'os_csprng'
  used_llm: boolean
  timestamp: number
  recipe: WaveRecipe
  mode: 'emit' | 'receive'
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface SensorEntropy {
  /** Live IMU bytes mixed into the seed. Optional. */
  bytes?: Uint8Array
  /** Human-readable provenance note. */
  note?: string
}

// ---------------------------------------------------------------------------
// Entropy sources
// ---------------------------------------------------------------------------

const ANU_URL = 'https://qrng.anu.edu.au/API/jsonI.php'
const ANU_TIMEOUT_MS = 4000

interface EntropyResult {
  bytes: Uint8Array
  source: 'anu_qrng' | 'os_csprng'
  timestamp: number
  note: string
}

async function fetchAnuEntropy(numBytes: number): Promise<Uint8Array | null> {
  const ctrl = new AbortController()
  const tid = setTimeout(() => ctrl.abort(), ANU_TIMEOUT_MS)
  try {
    const url = `${ANU_URL}?length=${numBytes}&type=uint8`
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    const payload = (await res.json()) as { success?: boolean; data?: number[] }
    if (!payload.success || !Array.isArray(payload.data)) return null
    if (payload.data.length !== numBytes) return null
    const out = new Uint8Array(numBytes)
    for (let i = 0; i < numBytes; i++) {
      out[i] = payload.data[i] & 0xff
    }
    return out
  } catch {
    return null
  } finally {
    clearTimeout(tid)
  }
}

function osEntropy(numBytes: number): Uint8Array {
  const out = new Uint8Array(numBytes)
  globalThis.crypto.getRandomValues(out)
  return out
}

/**
 * Fetch raw entropy. Tries ANU first, falls back to the OS CSPRNG.
 * If `sensorBytes` is provided, XORs them into the seed to perturb it with
 * live device-motion noise (iPhone CoreMotion).
 */
export async function fetchEntropy(
  numBytes = 32,
  sensorBytes?: Uint8Array,
): Promise<EntropyResult> {
  const n = Math.max(4, Math.min(256, numBytes | 0))
  const anu = await fetchAnuEntropy(n)
  if (anu) {
    if (sensorBytes && sensorBytes.length > 0) {
      mixInPlace(anu, sensorBytes)
    }
    return {
      bytes: anu,
      source: 'anu_qrng',
      timestamp: Date.now() / 1000,
      note:
        sensorBytes && sensorBytes.length > 0
          ? 'Entropie ANU QRNG (fluctuations du vide quantique) mixée avec les capteurs IMU du téléphone.'
          : 'Entropie ANU QRNG (fluctuations du vide quantique, interférométrie cohérente).',
    }
  }
  const fallback = osEntropy(n)
  if (sensorBytes && sensorBytes.length > 0) {
    mixInPlace(fallback, sensorBytes)
  }
  return {
    bytes: fallback,
    source: 'os_csprng',
    timestamp: Date.now() / 1000,
    note:
      'Entropie système (CSPRNG WebCrypto). Le serveur quantique ANU était indisponible — la randomness reste cryptographiquement saine.',
  }
}

/** XOR `sensor` bytes into `target` in place, repeating if shorter. */
function mixInPlace(target: Uint8Array, sensor: Uint8Array): void {
  if (sensor.length === 0) return
  for (let i = 0; i < target.length; i++) {
    target[i] ^= sensor[i % sensor.length]
  }
}

// ---------------------------------------------------------------------------
// Symbolic archetypes — 22 reflections
// ---------------------------------------------------------------------------

export const ARCHETYPES: readonly Archetype[] = [
  { code: '01', name: 'Patience',         tone: 'calm',  band: 'alpha',    reflection: "Ce qui doit germer ne se précipite pas. Reviens demain avec plus de douceur." },
  { code: '02', name: 'Courage',          tone: 'fire',  band: 'gamma',    reflection: "L'action que tu redoutes contient l'information dont tu as besoin." },
  { code: '03', name: 'Clarté',           tone: 'air',   band: 'beta',     reflection: "Pose la question à voix haute. Le brouillard se dissipe quand on l'articule." },
  { code: '04', name: 'Ancrage',          tone: 'earth', band: 'schumann', reflection: "Reviens à ton corps. Le sol existe sous tes pieds en ce moment précis." },
  { code: '05', name: 'Mouvement',        tone: 'fire',  band: 'gamma',    reflection: "Une petite action vaut un grand plan. Choisis le premier pas, pas le meilleur." },
  { code: '06', name: 'Repos',            tone: 'water', band: 'theta',    reflection: "L'arc qui ne se détend jamais perd sa flèche. Pause n'est pas paresse." },
  { code: '07', name: 'Attention',        tone: 'air',   band: 'beta',     reflection: "Le détail que tu as ignoré est probablement la clef." },
  { code: '08', name: 'Joie simple',      tone: 'calm',  band: 'alpha',    reflection: "Cherche ce qui a souri en toi cette semaine, même brièvement. Suis-le." },
  { code: '09', name: 'Limite',           tone: 'earth', band: 'schumann', reflection: "Un « non » net est plus généreux qu'un « oui » épuisé. À qui dois-tu dire non ?" },
  { code: '10', name: 'Confiance',        tone: 'water', band: 'alpha',    reflection: "Tu as déjà traversé une situation comparable. Souviens-toi comment." },
  { code: '11', name: 'Curiosité',        tone: 'air',   band: 'beta',     reflection: "Approche le problème comme un enfant — sans hypothèse, juste regarder." },
  { code: '12', name: 'Présence',         tone: 'calm',  band: 'alpha',    reflection: "Trois respirations conscientes : voilà ta seule tâche pour les 30 prochaines secondes." },
  { code: '13', name: 'Gratitude',        tone: 'water', band: 'alpha',    reflection: "Nomme trois choses qui t'ont aidé aujourd'hui — y compris ce qui n'a pas l'air important." },
  { code: '14', name: 'Lâcher prise',     tone: 'water', band: 'theta',    reflection: "Ce que tu retiens trop fort fuit entre tes doigts. Desserre une seconde." },
  { code: '15', name: 'Discernement',     tone: 'air',   band: 'beta',     reflection: "Toutes les options ne se valent pas. Élimine d'abord, choisis ensuite." },
  { code: '16', name: 'Recommencer',      tone: 'fire',  band: 'gamma',    reflection: "L'erreur passée n'a aucun droit de vote sur la décision présente." },
  { code: '17', name: 'Honnêteté',        tone: 'earth', band: 'schumann', reflection: "Qu'est-ce que tu sais mais que tu refuses encore de te dire ?" },
  { code: '18', name: 'Lenteur',          tone: 'calm',  band: 'theta',    reflection: "Ralentis exprès. Tu vas voir ce que la vitesse cachait." },
  { code: '19', name: 'Confiance en soi', tone: 'fire',  band: 'gamma',    reflection: "Tu n'as pas besoin de permission. Personne ne te la donnera jamais entièrement." },
  { code: '20', name: 'Tendresse',        tone: 'water', band: 'alpha',    reflection: "Parle-toi comme à un ami que tu aimes. Pas comme à un employé en retard." },
  { code: '21', name: 'Lumière',          tone: 'calm',  band: 'alpha',    reflection: "Cherche un endroit lumineux. Bouge ton corps de cinq mètres. Recommence à penser." },
  { code: '22', name: 'Symbole',          tone: 'air',   band: 'theta',    reflection: "Ton inconscient parle en images. Note la première image qui apparaît." },
] as const

function pickArchetype(entropy: Uint8Array): Archetype {
  if (entropy.length === 0) return ARCHETYPES[0]
  const idx =
    ((entropy[0] << 24) | (entropy[1] << 16) | (entropy[2] << 8) | entropy[3]) >>> 0
  return ARCHETYPES[idx % ARCHETYPES.length]
}

async function entropySignature(entropy: Uint8Array): Promise<string> {
  // SHA-256 via Web Crypto. Available on every iOS WKWebView since iOS 11.
  const buf = await globalThis.crypto.subtle.digest('SHA-256', entropy.buffer as ArrayBuffer)
  const hex = Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`
}

// ---------------------------------------------------------------------------
// Wave recipes
// ---------------------------------------------------------------------------

interface BandRecipe {
  carrier_hz: number
  binaural_offset_hz: number
  isochronic_hz: number
  visual_hz: number
  label: string
}

const BAND_RECIPES: Record<string, BandRecipe> = {
  theta: {
    carrier_hz: 200,
    binaural_offset_hz: 6.0,
    isochronic_hz: 6.0,
    visual_hz: 6.0,
    label: 'θ — relaxation profonde',
  },
  schumann: {
    carrier_hz: 256,
    binaural_offset_hz: 7.83,
    isochronic_hz: 7.83,
    visual_hz: 7.83,
    label: 'S — résonance Schumann 7.83 Hz',
  },
  alpha: {
    carrier_hz: 220,
    binaural_offset_hz: 10.0,
    isochronic_hz: 10.0,
    visual_hz: 10.0,
    label: 'α — relaxation éveillée',
  },
  beta: {
    carrier_hz: 240,
    binaural_offset_hz: 18.0,
    isochronic_hz: 18.0,
    visual_hz: 9.0,
    label: 'β — attention soutenue',
  },
  gamma: {
    carrier_hz: 200,
    binaural_offset_hz: 40.0,
    isochronic_hz: 40.0,
    visual_hz: 10.0,
    label: 'γ — engagement cognitif',
  },
}

function waveRecipeFor(archetype: Archetype, entropy: Uint8Array): WaveRecipe {
  const band = archetype.band in BAND_RECIPES ? archetype.band : 'alpha'
  const base = BAND_RECIPES[band]
  let carrier = base.carrier_hz
  if (band !== 'schumann' && entropy.length >= 8) {
    const jitter = (entropy[4] / 255 - 0.5) * 8
    carrier = Math.round((base.carrier_hz + jitter) * 100) / 100
  }
  return {
    band,
    carrier_hz: carrier,
    binaural_offset_hz: base.binaural_offset_hz,
    isochronic_hz: base.isochronic_hz,
    visual_hz: base.visual_hz,
    bourdon_hz: 528,
    bourdon_gain_db: -22,
    duration_s: 12,
    label: base.label,
  }
}

// ---------------------------------------------------------------------------
// Optional Mistral creative layer
// ---------------------------------------------------------------------------

const MISTRAL_URL = 'https://api.mistral.ai/v1/chat/completions'
const MISTRAL_MODEL = 'mistral-small-latest'
const MISTRAL_TIMEOUT_MS = 12000

async function refineWithMistral(
  apiKey: string,
  text: string,
  archetype: Archetype,
  mode: 'emit' | 'receive',
  history: ChatTurn[],
): Promise<string | null> {
  if (!apiKey) return null

  const system =
    mode === 'emit'
      ? "Tu es un guide réflexif calme et lettré. L'utilisateur a écrit une intention dans un journal conversationnel. Tu reçois aussi un mot-archétype et sa réflexion associée. Réponds en 2 à 3 phrases (40-60 mots) en français, ton bienveillant et précis. Cite explicitement un ou deux mots de l'intention de l'utilisateur, pour qu'il sache que tu l'as lue. Pas de promesse magique, pas de prédiction, pas d'astrologie. Tu peux reformuler l'intention plus clairement et suggérer une micro-action concrète. Si un historique est fourni, tu peux y faire référence en une touche subtile."
      : "Tu es un guide réflexif. L'utilisateur a posé une question intime ou demandé un signe dans un journal conversationnel. Tu reçois un archétype et sa réflexion. Réponds en 2 à 3 phrases (40-60 mots), comme un message bref et soigneux, en français. Reformule la question si nécessaire. Pas de prédiction de l'avenir, pas de jugement, pas de jargon mystique — seulement une invitation à prêter attention à un aspect de la situation. Cite un mot ou deux de la question pour montrer que tu as bien reçu."

  const userBody =
    mode === 'emit'
      ? `Intention de l'utilisateur : « ${text.trim()} »\nArchétype tiré (fréquence ${archetype.band}) : ${archetype.name} (${archetype.tone})\nRéflexion de base : ${archetype.reflection}\nÉcris la réponse personnalisée.`
      : `Question de l'utilisateur : « ${text.trim() || '(sans question explicite)'} »\nArchétype tiré (fréquence ${archetype.band}) : ${archetype.name} (${archetype.tone})\nRéflexion de base : ${archetype.reflection}\nÉcris la réponse personnalisée.`

  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: system },
  ]
  for (const turn of history.slice(-6)) {
    if ((turn.role === 'user' || turn.role === 'assistant') && turn.content) {
      messages.push({ role: turn.role, content: turn.content })
    }
  }
  messages.push({ role: 'user', content: userBody })

  const ctrl = new AbortController()
  const tid = setTimeout(() => ctrl.abort(), MISTRAL_TIMEOUT_MS)
  try {
    const res = await fetch(MISTRAL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        messages,
        temperature: 0.6,
        max_tokens: 220,
      }),
      signal: ctrl.signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = data.choices?.[0]?.message?.content?.trim() ?? ''
    return content || null
  } catch {
    return null
  } finally {
    clearTimeout(tid)
  }
}

// ---------------------------------------------------------------------------
// Public entry points
// ---------------------------------------------------------------------------

export interface BuildOptions {
  /** Mistral API key for the optional creative layer. Empty = skip Mistral. */
  mistralKey?: string
  /** Live IMU bytes mixed into the seed (iPhone CoreMotion). */
  sensorBytes?: Uint8Array
}

async function buildSignal(
  text: string,
  history: ChatTurn[],
  mode: 'emit' | 'receive',
  opts: BuildOptions = {},
): Promise<WaveSignal> {
  const entropy = await fetchEntropy(32, opts.sensorBytes)
  const archetype = pickArchetype(entropy.bytes)
  const recipe = waveRecipeFor(archetype, entropy.bytes)
  const signature = await entropySignature(entropy.bytes)
  const refined = opts.mistralKey
    ? await refineWithMistral(opts.mistralKey, text, archetype, mode, history)
    : null

  const message =
    refined !== null
      ? refined
      : mode === 'emit'
        ? `${archetype.reflection} — Rappel : ton intention reste « ${text.trim().slice(0, 140)} ».`
        : archetype.reflection

  return {
    archetype,
    message,
    signature,
    source: entropy.source,
    used_llm: refined !== null,
    timestamp: entropy.timestamp,
    recipe,
    mode,
  }
}

/** Émet une intention. Retourne le signal d'onde déclenché. */
export async function emitIntention(
  intention: string,
  history: ChatTurn[] = [],
  opts: BuildOptions = {},
): Promise<WaveSignal> {
  return buildSignal(intention, history, 'emit', opts)
}

/** Reçoit un signal — réponse symbolique à une question optionnelle. */
export async function receiveSignal(
  question: string,
  history: ChatTurn[] = [],
  opts: BuildOptions = {},
): Promise<WaveSignal> {
  return buildSignal(question, history, 'receive', opts)
}
