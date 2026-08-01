import type { Category, HandLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { DetectedHand, Handedness, HandTrackingResult } from './types'

function normalizeHandedness(category?: Pick<Category, 'categoryName' | 'score'>) {
  const label = category?.categoryName.toLowerCase()
  const handedness: Handedness =
    label === 'left' ? 'left' : label === 'right' ? 'right' : 'unknown'

  return {
    handedness,
    handednessConfidence: category?.score ?? 0,
  }
}

function normalizeLandmarks(landmarks: NormalizedLandmark[]) {
  return landmarks.map(({ x, y, z }) => ({ x, y, z }))
}

export function normalizeHandResult(
  result: Pick<HandLandmarkerResult, 'landmarks' | 'handedness'>,
  timestampMs: number,
  inferenceDurationMs: number,
): HandTrackingResult {
  const hands: DetectedHand[] = result.landmarks.slice(0, 2).map((landmarks, index) => ({
    index,
    ...normalizeHandedness(result.handedness[index]?.[0]),
    landmarks: normalizeLandmarks(landmarks),
  }))

  return { timestampMs, inferenceDurationMs, hands }
}
