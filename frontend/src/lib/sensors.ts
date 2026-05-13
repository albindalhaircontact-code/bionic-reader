/**
 * sensors.ts — bridge to iPhone hardware that's reachable from a Capacitor
 * WKWebView without entitlements requiring a paid Apple Developer account.
 *
 * Free-tier-compatible channels exploited here (verified against Apple's
 * App Sandbox rules + Capacitor docs):
 *
 *   - **CoreHaptics** via `@capacitor/haptics`  — full Taptic Engine access
 *     (impact, vibrate, notification feedback). The 16 Pro Max has the
 *     refined "second-gen Taptic Engine" of the Pro line.
 *   - **DeviceMotion / DeviceOrientation** via the Web API — exposed by
 *     iOS Safari (and therefore WKWebView in Capacitor) since iOS 13. On
 *     iOS 13+ a single permission prompt is required, fired on first user
 *     gesture. Returns acceleration (with/without gravity), rotationRate
 *     (gyro), and orientation (alpha/beta/gamma).
 *
 * What this gives us for the receiver:
 *   - A live, continuously updated 32-byte "noise" buffer extracted from the
 *     raw bytes of the latest motion frame. The receiver mixes those bytes
 *     into the ANU QRNG seed via XOR, so an attacker who could even replay
 *     the ANU response could not predict the resulting signature without
 *     also knowing how the user was holding the phone at the millisecond
 *     of the request.
 *
 * iPhone 16 Pro Max additions we cannot reach from a free-account WKWebView:
 *   - **U1 / second-gen UWB chip** — no API surface for third-party apps.
 *   - **LiDAR scanner** — only via ARKit + a Native UI; not available to a
 *     WKWebView even on a paid account without major refactor.
 *   - **NFC** — requires NFC entitlement (paid Apple Developer Program).
 *   - **Action Button / Camera Control** — handled by iOS itself; surface to
 *     apps only through specific intents on paid accounts.
 *   - **Always-On display, ProMotion 120 Hz** — visual halo benefits anyway,
 *     no API needed.
 *
 * All sensor reads are best-effort: if permission is denied / API absent,
 * we return empty bytes and the signal pipeline falls back to ANU + CSPRNG
 * alone. No feature breaks.
 */

import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

// ---------------------------------------------------------------------------
// Platform helpers
// ---------------------------------------------------------------------------

export function isNativeIOS(): boolean {
  try {
    return Capacitor.getPlatform() === 'ios'
  } catch {
    return false
  }
}

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// CoreMotion entropy stream
// ---------------------------------------------------------------------------

interface MotionFrame {
  ax: number
  ay: number
  az: number
  rx: number
  ry: number
  rz: number
  alpha: number
  beta: number
  gamma: number
  ts: number
}

let lastFrame: MotionFrame | null = null
let motionListenersAttached = false
let motionPermissionResolved = false

interface DeviceMotionEventCtor {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

interface DeviceOrientationEventCtor {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

/**
 * Request CoreMotion permission (iOS 13+ requires this gesture-bound prompt
 * before any DeviceMotion / DeviceOrientation event fires). On Android or
 * older iOS, the permission API does not exist and we attach listeners
 * directly. Safe to call multiple times — only the first does work.
 */
export async function ensureMotionPermission(): Promise<boolean> {
  if (motionPermissionResolved) return motionListenersAttached
  motionPermissionResolved = true
  if (typeof window === 'undefined') return false

  try {
    const DM = (window as unknown as { DeviceMotionEvent?: DeviceMotionEventCtor })
      .DeviceMotionEvent
    const DO = (window as unknown as { DeviceOrientationEvent?: DeviceOrientationEventCtor })
      .DeviceOrientationEvent
    let ok = true
    if (DM && typeof DM.requestPermission === 'function') {
      const r = await DM.requestPermission()
      ok = ok && r === 'granted'
    }
    if (DO && typeof DO.requestPermission === 'function') {
      const r = await DO.requestPermission()
      ok = ok && r === 'granted'
    }
    if (!ok) return false
    attachMotionListeners()
    return true
  } catch {
    // No requestPermission API → attach anyway and let the browser silently
    // drop events if not permitted.
    attachMotionListeners()
    return motionListenersAttached
  }
}

function attachMotionListeners(): void {
  if (motionListenersAttached) return
  if (typeof window === 'undefined') return

  window.addEventListener(
    'devicemotion',
    (e) => {
      const acc = e.accelerationIncludingGravity ?? e.acceleration
      const rot = e.rotationRate
      lastFrame = {
        ax: acc?.x ?? 0,
        ay: acc?.y ?? 0,
        az: acc?.z ?? 0,
        rx: rot?.alpha ?? 0,
        ry: rot?.beta ?? 0,
        rz: rot?.gamma ?? 0,
        alpha: lastFrame?.alpha ?? 0,
        beta: lastFrame?.beta ?? 0,
        gamma: lastFrame?.gamma ?? 0,
        ts: e.timeStamp,
      }
    },
    { passive: true },
  )
  window.addEventListener(
    'deviceorientation',
    (e) => {
      lastFrame = {
        ax: lastFrame?.ax ?? 0,
        ay: lastFrame?.ay ?? 0,
        az: lastFrame?.az ?? 0,
        rx: lastFrame?.rx ?? 0,
        ry: lastFrame?.ry ?? 0,
        rz: lastFrame?.rz ?? 0,
        alpha: e.alpha ?? 0,
        beta: e.beta ?? 0,
        gamma: e.gamma ?? 0,
        ts: e.timeStamp,
      }
    },
    { passive: true },
  )
  motionListenersAttached = true
}

/**
 * Sample 32 bytes of entropy from the most recent CoreMotion / DeviceOrientation
 * frame. The float bytes are extracted via DataView, XOR-folded into a
 * deterministic 32-byte buffer. Returns an empty Uint8Array if no frame has
 * been received yet (permission denied, sensors unavailable).
 */
export function sampleSensorEntropy(): Uint8Array {
  if (!lastFrame) return new Uint8Array(0)
  const buf = new ArrayBuffer(72) // 9 doubles
  const view = new DataView(buf)
  view.setFloat64(0, lastFrame.ax)
  view.setFloat64(8, lastFrame.ay)
  view.setFloat64(16, lastFrame.az)
  view.setFloat64(24, lastFrame.rx)
  view.setFloat64(32, lastFrame.ry)
  view.setFloat64(40, lastFrame.rz)
  view.setFloat64(48, lastFrame.alpha)
  view.setFloat64(56, lastFrame.beta)
  view.setFloat64(64, lastFrame.gamma)
  // Add the timestamp as the last few bytes for monotonic perturbation.
  const out = new Uint8Array(32)
  const src = new Uint8Array(buf)
  for (let i = 0; i < 32; i++) {
    out[i] = src[i] ^ src[i + 32]
  }
  // Fold the timestamp into the last 4 bytes (millisecond precision is plenty).
  const ts = Math.floor(lastFrame.ts) >>> 0
  out[28] ^= (ts >>> 24) & 0xff
  out[29] ^= (ts >>> 16) & 0xff
  out[30] ^= (ts >>> 8) & 0xff
  out[31] ^= ts & 0xff
  return out
}

// ---------------------------------------------------------------------------
// Haptics
// ---------------------------------------------------------------------------

let nativeHapticsAvailable: boolean | null = null

export function hasNativeHaptics(): boolean {
  if (nativeHapticsAvailable !== null) return nativeHapticsAvailable
  try {
    nativeHapticsAvailable = isNative()
  } catch {
    nativeHapticsAvailable = false
  }
  return nativeHapticsAvailable
}

export function hasWebHaptics(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  )
}

export function hasAnyHaptics(): boolean {
  return hasNativeHaptics() || hasWebHaptics()
}

/**
 * Pulse the device at a given isochronic frequency for `durationS` seconds.
 *
 * - On iOS native (Capacitor): uses CoreHaptics through `@capacitor/haptics`
 *   `Haptics.impact()` calls scheduled by `setInterval`.
 * - On Android Chrome / desktop with Vibration API: a single
 *   `navigator.vibrate(pattern)` call.
 * - Otherwise: silent no-op.
 */
export function startHapticPulse(isoHz: number, durationS: number): () => void {
  if (hasNativeHaptics()) {
    const periodMs = 1000 / isoHz
    const handle = setInterval(() => {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined)
    }, periodMs)
    const stopTid = window.setTimeout(() => clearInterval(handle), durationS * 1000)
    return () => {
      clearInterval(handle)
      window.clearTimeout(stopTid)
    }
  }
  if (hasWebHaptics()) {
    const periodMs = 1000 / isoHz
    const onMs = Math.max(8, Math.round(periodMs * 0.3))
    const offMs = Math.max(8, Math.round(periodMs - onMs))
    const totalCycles = Math.min(
      240,
      Math.max(4, Math.round(durationS / (periodMs / 1000))),
    )
    const pattern: number[] = []
    for (let i = 0; i < totalCycles; i++) pattern.push(onMs, offMs)
    try {
      navigator.vibrate(pattern)
    } catch {
      // ignore — older browsers
    }
    return () => {
      try {
        navigator.vibrate(0)
      } catch {
        // ignore
      }
    }
  }
  return () => undefined
}

/** Discrete "you tapped" feedback. Cheap, used by Émettre / Recevoir. */
export async function tapFeedback(kind: 'tap' | 'success' = 'tap'): Promise<void> {
  if (hasNativeHaptics()) {
    try {
      if (kind === 'success') {
        await Haptics.notification({ type: NotificationType.Success })
      } else {
        await Haptics.impact({ style: ImpactStyle.Medium })
      }
      return
    } catch {
      // fall through
    }
  }
  if (hasWebHaptics()) {
    try {
      navigator.vibrate(kind === 'success' ? [20, 40, 20] : 20)
    } catch {
      // ignore
    }
  }
}
