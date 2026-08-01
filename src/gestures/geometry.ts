import type { DetectedHand, HandLandmark } from '../hand-tracking/types'
import { GESTURE_CONFIG } from './config'
import type { GesturePoint } from './types'

export const THUMB_TIP_INDEX = 4
export const INDEX_FINGER_TIP_INDEX = 8
export const INDEX_FINGER_MCP_INDEX = 5
export const PINKY_MCP_INDEX = 17

export function isFiniteLandmark(landmark: HandLandmark | undefined): landmark is HandLandmark {
  return Boolean(
    landmark &&
    Number.isFinite(landmark.x) &&
    Number.isFinite(landmark.y) &&
    Number.isFinite(landmark.z),
  )
}

export function landmarkDistance(
  first: Pick<HandLandmark, 'x' | 'y'>,
  second: Pick<HandLandmark, 'x' | 'y'>,
) {
  if (
    !Number.isFinite(first.x) ||
    !Number.isFinite(first.y) ||
    !Number.isFinite(second.x) ||
    !Number.isFinite(second.y)
  ) {
    return null
  }

  return Math.hypot(second.x - first.x, second.y - first.y)
}

export function midpoint(
  first: Pick<HandLandmark, 'x' | 'y'>,
  second: Pick<HandLandmark, 'x' | 'y'>,
): GesturePoint | null {
  if (
    !Number.isFinite(first.x) ||
    !Number.isFinite(first.y) ||
    !Number.isFinite(second.x) ||
    !Number.isFinite(second.y)
  ) {
    return null
  }

  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
}

export function getHandSize(hand: DetectedHand) {
  const indexMcp = hand.landmarks[INDEX_FINGER_MCP_INDEX]
  const pinkyMcp = hand.landmarks[PINKY_MCP_INDEX]
  if (!isFiniteLandmark(indexMcp) || !isFiniteLandmark(pinkyMcp)) return null

  const size = landmarkDistance(indexMcp, pinkyMcp)
  return size !== null && size >= GESTURE_CONFIG.minimumHandSize ? size : null
}

export function normalizeByHandSize(distance: number | null, handSize: number | null) {
  if (
    distance === null ||
    handSize === null ||
    !Number.isFinite(distance) ||
    !Number.isFinite(handSize) ||
    handSize < GESTURE_CONFIG.minimumHandSize
  ) {
    return null
  }

  const normalized = distance / handSize
  return Number.isFinite(normalized) ? normalized : null
}

export function getFingerMeasurement(hand: DetectedHand) {
  if (hand.landmarks.length < 21) return null

  const thumbTip = hand.landmarks[THUMB_TIP_INDEX]
  const indexTip = hand.landmarks[INDEX_FINGER_TIP_INDEX]
  if (!isFiniteLandmark(thumbTip) || !isFiniteLandmark(indexTip)) return null

  const rawDistance = landmarkDistance(thumbTip, indexTip)
  const handSize = getHandSize(hand)
  const normalizedDistance = normalizeByHandSize(rawDistance, handSize)
  const pinchPoint = midpoint(thumbTip, indexTip)

  if (rawDistance === null || normalizedDistance === null || pinchPoint === null) return null
  return { rawDistance, normalizedDistance, pinchPoint }
}

export function getPalmAnchor(hand: DetectedHand) {
  const indexMcp = hand.landmarks[INDEX_FINGER_MCP_INDEX]
  const pinkyMcp = hand.landmarks[PINKY_MCP_INDEX]
  if (!isFiniteLandmark(indexMcp) || !isFiniteLandmark(pinkyMcp)) return null
  return midpoint(indexMcp, pinkyMcp)
}
