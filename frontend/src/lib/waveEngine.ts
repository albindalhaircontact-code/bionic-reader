/**
 * waveEngine — multi-channel parallel orchestrator.
 *
 * For a given `WaveRecipe`, fires three channels at once:
 *
 *   1. Audio   — Web Audio binaural beat (carrier ± offset/2 Hz, panned
 *                hard-L / hard-R) + isochronic LFO + a quiet 528 Hz bourdon.
 *   2. Visual  — `recipe.visual_hz` returned for the React-side halo pulse.
 *   3. Haptic  — Capacitor Haptics (CoreHaptics on iOS) on the same isochronic
 *                frequency. Falls back to navigator.vibrate when Capacitor
 *                isn't available (e.g. desktop preview). Silent no-op on
 *                desktop Safari.
 *
 * Honest claims (see RESEARCH_WAVES.md):
 *   - The binaural offset values (6 / 7.83 / 10 / 18 / 40 Hz) match EEG bands
 *     reported in peer-reviewed work. Whether they actually entrain the
 *     brain at those frequencies is debated; we play them at low volume
 *     because the user *asked for* the experience, not as a medical claim.
 *   - The 528 Hz bourdon is layered very quietly (−22 dB) per Akimoto et al.
 *     (*Health* 2018) which observed a small cortisol-reduction effect.
 *
 * The engine never throws; failures are logged and the next channel still
 * fires. The caller can always stop via `stopWave()`.
 */

import type { WaveRecipe } from './quantum'
import { startHapticPulse } from './sensors'

interface ActiveOscillators {
  ctx: AudioContext
  carrierLeft: OscillatorNode
  carrierRight: OscillatorNode
  bourdon: OscillatorNode | null
  isoGain: GainNode
  masterGain: GainNode
  endTimer: number | null
  stopHaptics: () => void
}

let active: ActiveOscillators | null = null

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
 * Returns immediately. Auto-stops after `recipe.duration_s` seconds unless
 * the caller calls `stopWave()` first.
 */
export async function startWave(
  recipe: WaveRecipe,
  volume = 0.18,
): Promise<void> {
  stopWave()
  if (!hasAudio()) {
    // No audio engine, but we can still vibrate.
    const stopHaptics = startHapticPulse(recipe.isochronic_hz, recipe.duration_s)
    active = {
      ctx: undefined as unknown as AudioContext,
      carrierLeft: undefined as unknown as OscillatorNode,
      carrierRight: undefined as unknown as OscillatorNode,
      bourdon: null,
      isoGain: undefined as unknown as GainNode,
      masterGain: undefined as unknown as GainNode,
      endTimer: window.setTimeout(() => {
        active = null
      }, (recipe.duration_s + 0.2) * 1000),
      stopHaptics,
    }
    return
  }
  try {
    const ctx = newContext()
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // ignore — iOS sometimes needs another gesture
      }
    }

    const now = ctx.currentTime
    const half = recipe.binaural_offset_hz / 2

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

    // Isochronic envelope: sine LFO biased to 0..1.
    const isoGain = ctx.createGain()
    isoGain.gain.value = 0.0
    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = recipe.isochronic_hz
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.5
    const lfoBias = ctx.createConstantSource()
    lfoBias.offset.value = 0.5
    lfo.connect(lfoDepth)
    lfoDepth.connect(isoGain.gain)
    lfoBias.connect(isoGain.gain)
    lfo.start(now)
    lfoBias.start(now)

    const masterGain = ctx.createGain()
    const fadeS = 0.6
    masterGain.gain.setValueAtTime(0.0001, now)
    masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume),
      now + fadeS,
    )
    masterGain.gain.setValueAtTime(volume, now + recipe.duration_s - fadeS)
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + recipe.duration_s)

    carrierLeft.connect(leftPan).connect(isoGain)
    carrierRight.connect(rightPan).connect(isoGain)
    isoGain.connect(masterGain).connect(ctx.destination)

    carrierLeft.start(now)
    carrierRight.start(now)
    carrierLeft.stop(now + recipe.duration_s + 0.05)
    carrierRight.stop(now + recipe.duration_s + 0.05)

    let bourdon: OscillatorNode | null = null
    try {
      const bourdonGain = ctx.createGain()
      bourdonGain.gain.value = Math.pow(10, recipe.bourdon_gain_db / 20)
      bourdon = ctx.createOscillator()
      bourdon.type = 'sine'
      bourdon.frequency.value = recipe.bourdon_hz
      bourdon.connect(bourdonGain).connect(masterGain)
      bourdon.start(now)
      bourdon.stop(now + recipe.duration_s + 0.05)
    } catch (e) {
      void e
    }

    const stopHaptics = startHapticPulse(recipe.isochronic_hz, recipe.duration_s)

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
      stopHaptics,
    }
  } catch (e) {
    console.warn('waveEngine: audio start failed', e)
    const stopHaptics = startHapticPulse(recipe.isochronic_hz, recipe.duration_s)
    active = {
      ctx: undefined as unknown as AudioContext,
      carrierLeft: undefined as unknown as OscillatorNode,
      carrierRight: undefined as unknown as OscillatorNode,
      bourdon: null,
      isoGain: undefined as unknown as GainNode,
      masterGain: undefined as unknown as GainNode,
      endTimer: window.setTimeout(() => {
        active = null
      }, (recipe.duration_s + 0.2) * 1000),
      stopHaptics,
    }
  }
}

/** Stop any active emission. Safe to call when nothing is active. */
export function stopWave(): void {
  if (!active) return
  const a = active
  active = null
  try {
    a.stopHaptics()
  } catch {
    // ignore
  }
  if (a.endTimer != null) {
    try {
      window.clearTimeout(a.endTimer)
    } catch {
      // ignore
    }
  }
  try {
    a.carrierLeft?.stop()
    a.carrierRight?.stop()
    a.bourdon?.stop()
  } catch {
    // already stopped
  }
  try {
    a.ctx?.close()
  } catch {
    // ignore
  }
}

export function isPlaying(): boolean {
  return active !== null
}

export function visualPulseHz(recipe: WaveRecipe): number {
  return recipe.visual_hz
}
