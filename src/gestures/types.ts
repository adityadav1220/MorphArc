import type { Handedness } from '../hand-tracking/types'

export type PinchPhase = 'inactive' | 'activating' | 'active' | 'releasing'
export type DistanceDirection = 'increasing' | 'decreasing' | 'stable'
export type SignalAvailability = 'unavailable' | 'ambiguous' | 'reliable'
export type GestureInputStatus = 'unavailable' | 'partial' | 'ready' | 'ambiguous'
export type GestureResetReason =
  | 'initial'
  | 'tracking-lost'
  | 'session-restarted'
  | 'tracking-stopped'
  | 'tracking-error'

export interface GesturePoint {
  x: number
  y: number
}

export interface LeftGestureSignal {
  availability: SignalAvailability
  detected: boolean
  pinchPhase: PinchPhase
  rawPinchDistance: number | null
  normalizedPinchDistance: number | null
  pinchPoint: GesturePoint | null
  smoothedPinchPoint: GesturePoint | null
  movement: GesturePoint
  insideDeadZone: boolean
  handednessConfidence: number | null
}

export interface RightGestureSignal {
  availability: SignalAvailability
  detected: boolean
  rawFingerDistance: number | null
  normalizedFingerDistance: number | null
  smoothedFingerDistance: number | null
  distanceDelta: number
  direction: DistanceDirection
  hasHistory: boolean
  reliable: boolean
  handednessConfidence: number | null
}

export interface GestureDiagnosticState {
  timestampMs: number | null
  inputStatus: GestureInputStatus
  detectedHands: Handedness[]
  ambiguousHandedness: boolean
  hasMovementHistory: boolean
  resetReason: GestureResetReason | null
  left: LeftGestureSignal
  right: RightGestureSignal
}
