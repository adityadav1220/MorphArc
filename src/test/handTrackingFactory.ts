import type { DetectedHand, HandTrackingResult, Handedness } from '../hand-tracking/types'

interface HandFactoryOptions {
  handedness?: Handedness
  confidence?: number
  normalizedFingerDistance?: number
  pinchPoint?: { x: number; y: number }
  palmCenter?: { x: number; y: number }
  handSize?: number
}

export function createHand({
  handedness = 'left',
  confidence = 0.95,
  normalizedFingerDistance = 0.6,
  pinchPoint = { x: 0.5, y: 0.38 },
  palmCenter = { x: 0.5, y: 0.58 },
  handSize = 0.2,
}: HandFactoryOptions = {}): DetectedHand {
  const landmarks = Array.from({ length: 21 }, (_, index) => ({
    x: palmCenter.x,
    y: palmCenter.y - index * 0.001,
    z: 0,
  }))
  const halfPalm = handSize / 2
  const rawFingerDistance = normalizedFingerDistance * handSize

  landmarks[5] = { x: palmCenter.x - halfPalm, y: palmCenter.y, z: 0 }
  landmarks[17] = { x: palmCenter.x + halfPalm, y: palmCenter.y, z: 0 }
  landmarks[4] = {
    x: pinchPoint.x - rawFingerDistance / 2,
    y: pinchPoint.y,
    z: 0,
  }
  landmarks[8] = {
    x: pinchPoint.x + rawFingerDistance / 2,
    y: pinchPoint.y,
    z: 0,
  }

  return {
    index: 0,
    handedness,
    handednessConfidence: confidence,
    landmarks,
  }
}

export function createTrackingResult(
  timestampMs: number,
  hands: DetectedHand[],
): HandTrackingResult {
  return { timestampMs, inferenceDurationMs: 5, hands }
}
