export const GESTURE_CONFIG = {
  // Palm width is measured between index MCP (5) and pinky MCP (17).
  minimumHandSize: 0.035,
  minimumHandednessConfidence: 0.75,
  maximumContinuityJump: 0.32,

  // Pinch hysteresis: release must be farther apart than activation.
  leftPinchActivationThreshold: 0.34,
  leftPinchReleaseThreshold: 0.46,
  leftPinchActivationSamples: 2,
  leftPinchReleaseSamples: 2,

  // Movement and right-distance noise floors in normalized signal space.
  movementDeadZone: 0.018,
  rightDistanceChangeDeadZone: 0.012,

  // Exponential moving average weight applied to each new accepted sample.
  smoothingAlpha: 0.35,

  // UI-only ranges for compact meters; these do not activate a gesture.
  diagnosticRightDistanceMaximum: 1.5,
  diagnosticMovementRange: 0.28,
} as const
