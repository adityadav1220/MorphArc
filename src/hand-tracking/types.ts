export type Handedness = 'left' | 'right' | 'unknown'

export interface HandLandmark {
  x: number
  y: number
  z: number
}

export interface DetectedHand {
  index: number
  handedness: Handedness
  handednessConfidence: number
  landmarks: HandLandmark[]
}

export interface HandTrackingResult {
  timestampMs: number
  inferenceDurationMs: number
  hands: DetectedHand[]
}

export type HandTrackingStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'tracking'
  | 'error'
  | 'unsupported'

export interface HandTrackingSummary {
  count: number
  handedness: Handedness[]
}
