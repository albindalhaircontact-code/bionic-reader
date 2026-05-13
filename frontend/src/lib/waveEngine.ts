/**
 * waveEngine — the parallel "tout en même temps" multi-channel orchestrator.
 *
 * Given a `WaveRecipe` produced by the backend (which itself derives its
 * parameters from real quantum entropy and a research-backed frequency
 * table — see RESEARCH_WAVES.md), this module fires the following
 * channels in parallel:
 *
 *   1. Audio channel — Web Audio API binaural beat (left ear and right ear
 *      get the same carrier ± offset/2 Hz), modulated by an isochronic
 *      amplitude pulse, and underlain by a quiet 528 Hz bourdon.
 *      Casque/écouteurs required for the binaural effect.
 *   2. Visual channel — a CSS-driven pulse at the same Hz (handled by the
 *      caller via the `pulse_hz` getter; exposed here for convenience).
 *   3. Haptic channel — `navigator.vibrate` with a pattern matched to the
 *      isochronic period. Only fires when the API exists (Android Chrome,
 *      not iOS Safari). Gracefully no-op otherwise.
 *
 * The whole orchestration is best-effort and never throws to the caller:
 *
 *   - If the browser blocks the AudioContext until a user gesture, we
 *     resume it lazily on `start()`.
 *   - If `navigator.vibrate` is absent, we skip the haptic channel.
 *   - If anything else fails we log and continue.
 *
 * The user controls everything: they can stop at any moment via `stop()`,
 * and we never auto-play on page load.
 */

import type { WaveRecipe } from '../api'

interface ActiveOscillators {
  ctx: AudioContext
  carrierLeft: OscillatorNode
  carrierRight: OscillatorNode
  bourdon: OscillatorNode | null
  isoGain: GainNode
  masterGain: GainNode
  endTimer: number | null
  vibrationActive: boolean
}

/** Singleton state for the active emission/reception. */
let active: ActiveOscillators | null = null

/** Whether haptic vibration is supported on this device/browser. */
export function hasHaptics(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  )
}

/** Whether the browser has Web Audio. */
export function hasAudio(): boolean {
  if (typeof window === 'undefined') return false
  return (
    typeof window.AudioContext !== 'undefined' ||
    typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !==
      'undefined'
  )
}

function newContext(): AudioContext {
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  return new Ctor()
}

/**
 * Start a wave-engine emission. Stops any prior emission first.
 *
 * Returns immediately (it does NOT await the duration). The emission
 * will auto-stop after `recipe.duration_s` seconds unless the caller
 * calls `stop()` first.
 *
 * @param recipe - WaveRecipe coming from the backend (`emitWave` / `receiveWave`).
 * @param volume - Master gain (0..1). Defaults to 0.18 (gentle).
 */
export async function startWave(
  recipe: WaveRecipe,
  volume = 0.18,
): Promise<void> {
  stopWave()
  if (!hasAudio()) {
    fireHaptic(recipe)
    return
  }
  try {
    const ctx = newContext()
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // ignore — some browsers require a user gesture; we'll still try
      }
    }

    const now = ctx.currentTime
    const half = recipe.binaural_offset_hz / 2

    // === Carrier oscillators (binaural beat) ===
    const carrierLeft = ctx.createOscillator()
    const carrierRight = ctx.createOscillator()
    carrierLeft.type = 'sine'
    carrierRight.type = 'sine'
    carrierLeft.frequency.value = recipe.carrier_hz - half
    carrierRight.frequency.value = recipe.carrier_hz + half

    const leftPan = ctx.createStereoPanner()
    const rightPan = ctx.createStereoPanner()
    leftPan.pan.value = -1
    rightPan.pan.value = 1

    // Isochronic amplitude envelope — sin² at isochronic_hz, peak 1.
    // We bake the envelope into a periodic gain LFO that modulates a
    // shared isoGain node sitting before the master.
    const isoGain = ctx.createGain()
    isoGain.gain.value = 0.0
    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = recipe.isochronic_hz
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.5 // sine swings -0.5..0.5 → offset to 0..1
    const lfoBias = ctx.createConstantSource()
    lfoBias.offset.value = 0.5
    lfo.connect(lfoDepth)
    lfoDepth.connect(isoGain.gain)
    lfoBias.connect(isoGain.gain)
    lfo.start(now)
    lfoBias.start(now)

    // Master gain — fade in / fade out to avoid clicks.
    const masterGain = ctx.createGain()
    const fadeS = 0.6
    masterGain.gain.setValueAtTime(0.0001, now)
    masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume),
      now + fadeS,
    )
    masterGain.gain.setValueAtTime(volume, now + recipe.duration_s - fadeS)
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + recipe.duration_s)

    // Wire carriers → pan → isoGain → masterGain → destination
    carrierLeft.connect(leftPan).connect(isoGain)
    carrierRight.connect(rightPan).connect(isoGain)
    isoGain.connect(masterGain).connect(ctx.destination)

    carrierLeft.start(now)
    carrierRight.start(now)
    carrierLeft.stop(now + recipe.duration_s + 0.05)
    carrierRight.stop(now + recipe.duration_s + 0.05)

    // === 528 Hz bourdon (very quiet underlying texture) ===
    let bourdon: OscillatorNode | null = null
    try {
      const bourdonGain = ctx.createGain()
      // db → linear ratio
      bourdonGain.gain.value = Math.pow(10, recipe.bourdon_gain_db / 20)
      bourdon = ctx.createOscillator()
      bourdon.type = 'sine'
      bourdon.frequency.value = recipe.bourdon_hz
      bourdon.connect(bourdonGain).connect(masterGain)
      bourdon.start(now)
      bourdon.stop(now + recipe.duration_s + 0.05)
    } catch (e) {
      // bourdon is optional, ignore failures
      void e
    }

    const endTimer = window.setTimeout(() => {
      try {
        ctx.close()
      } catch {
        // ignore
      }
      active = null
    }, (recipe.duration_s + 0.2) * 1000)

    active = {
      ctx,
      carrierLeft,
      carrierRight,
      bourdon,
      isoGain,
      masterGain,
      endTimer,
      vibrationActive: false,
    }

    fireHaptic(recipe)
  } catch (e) {
    // Audio is best effort; never bubble up to user.
    console.warn('waveEngine: audio start failed', e)
    fireHaptic(recipe)
  }
}

/** Stop any active emission. Safe to call when nothing is active. */
export function stopWave(): void {
  if (!active) return
  const a = active
  active = null
  try {
    if (a.endTimer != null) window.clearTimeout(a.endTimer)
    a.carrierLeft.stop()
    a.carrierRight.stop()
    a.bourdon?.stop()
  } catch {
    // already stopped
  }
  try {
    a.ctx.close()
  } catch {
    // ignore
  }
  if (a.vibrationActive && hasHaptics()) {
    try {
      navigator.vibrate(0)
    } catch {
      // ignore
    }
  }
}

/** Whether a wave is currently playing. */
export function isPlaying(): boolean {
  return active !== null
}

/** Get the visual pulse Hz (used by the IntentionStudio component). */
export function visualPulseHz(recipe: WaveRecipe): number {
  return recipe.visual_hz
}

function fireHaptic(recipe: WaveRecipe): void {
  if (!hasHaptics()) return
  // Translate the isochronic frequency into a Vibration-API pattern.
  // We want short pulses at the same Hz as the iso-LFO, for the duration.
  const periodMs = 1000 / recipe.isochronic_hz
  const onMs = Math.max(8, Math.round(periodMs * 0.3))
  const offMs = Math.max(8, Math.round(periodMs - onMs))
  const totalCycles = Math.min(
    240,
    Math.max(4, Math.round(recipe.duration_s / (periodMs / 1000))),
  )
  const pattern: number[] = []
  for (let i = 0; i < totalCycles; i++) {
    pattern.push(onMs, offMs)
  }
  try {
    navigator.vibrate(pattern)
    if (active) {
      active.vibrationActive = true
    }
  } catch {
    // ignore — Vibration API may throw on iOS Safari (no-op there anyway)
  }
}
