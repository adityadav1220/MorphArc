import type { DetectedHand, HandTrackingResult } from '../hand-tracking/types'
import { GESTURE_CONFIG } from './config'
import { getFingerMeasurement, getPalmAnchor, landmarkDistance } from './geometry'
import { ExponentialMovingAverage } from './smoothing'
import type {
  DistanceDirection,
  GestureDiagnosticState,
  GesturePoint,
  GestureResetReason,
  LeftGestureSignal,
  PinchPhase,
  RightGestureSignal,
  SignalAvailability,
} from './types'

function emptyLeft(availability: SignalAvailability = 'unavailable'): LeftGestureSignal {
  return {
    availability,
    detected: false,
    pinchPhase: 'inactive',
    rawPinchDistance: null,
    normalizedPinchDistance: null,
    pinchPoint: null,
    smoothedPinchPoint: null,
    movement: { x: 0, y: 0 },
    insideDeadZone: true,
    handednessConfidence: null,
  }
}

function emptyRight(availability: SignalAvailability = 'unavailable'): RightGestureSignal {
  return {
    availability,
    detected: false,
    rawFingerDistance: null,
    normalizedFingerDistance: null,
    smoothedFingerDistance: null,
    distanceDelta: 0,
    direction: 'stable',
    hasHistory: false,
    reliable: false,
    handednessConfidence: null,
  }
}

export function createEmptyGestureState(
  reason: GestureResetReason | null = 'initial',
): GestureDiagnosticState {
  return {
    timestampMs: null,
    inputStatus: 'unavailable',
    detectedHands: [],
    ambiguousHandedness: false,
    hasMovementHistory: false,
    resetReason: reason,
    left: emptyLeft(),
    right: emptyRight(),
  }
}

interface SelectedHands {
  left: DetectedHand | null
  right: DetectedHand | null
  leftAmbiguous: boolean
  rightAmbiguous: boolean
  ambiguous: boolean
}

function selectHands(hands: DetectedHand[]): SelectedHands {
  const accepted = hands.filter(
    (hand) =>
      hand.handedness !== 'unknown' &&
      Number.isFinite(hand.handednessConfidence) &&
      hand.handednessConfidence >= GESTURE_CONFIG.minimumHandednessConfidence,
  )
  const leftHands = accepted.filter((hand) => hand.handedness === 'left')
  const rightHands = accepted.filter((hand) => hand.handedness === 'right')
  const unknownOrLowConfidence = accepted.length !== hands.length

  return {
    left: leftHands.length === 1 ? leftHands[0] : null,
    right: rightHands.length === 1 ? rightHands[0] : null,
    leftAmbiguous: leftHands.length > 1,
    rightAmbiguous: rightHands.length > 1,
    ambiguous: unknownOrLowConfidence || leftHands.length > 1 || rightHands.length > 1,
  }
}

export class GestureEngine {
  private snapshot = createEmptyGestureState()
  private readonly listeners = new Set<() => void>()
  private lastTimestamp: number | null = null
  private pinchPhase: PinchPhase = 'inactive'
  private activationSamples = 0
  private releaseSamples = 0
  private movementOrigin: GesturePoint | null = null
  private lastLeftAnchor: GesturePoint | null = null
  private lastRightAnchor: GesturePoint | null = null
  private previousRightDistance: number | null = null
  private readonly leftX = new ExponentialMovingAverage(GESTURE_CONFIG.smoothingAlpha)
  private readonly leftY = new ExponentialMovingAverage(GESTURE_CONFIG.smoothingAlpha)
  private readonly rightDistance = new ExponentialMovingAverage(GESTURE_CONFIG.smoothingAlpha)

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = () => this.snapshot

  private publish(snapshot: GestureDiagnosticState) {
    this.snapshot = snapshot
    this.listeners.forEach((listener) => listener())
    return snapshot
  }

  private resetLeft() {
    this.pinchPhase = 'inactive'
    this.activationSamples = 0
    this.releaseSamples = 0
    this.movementOrigin = null
    this.lastLeftAnchor = null
    this.leftX.reset()
    this.leftY.reset()
  }

  private resetRight() {
    this.lastRightAnchor = null
    this.previousRightDistance = null
    this.rightDistance.reset()
  }

  reset(reason: GestureResetReason = 'session-restarted') {
    this.lastTimestamp = null
    this.resetLeft()
    this.resetRight()
    return this.publish(createEmptyGestureState(reason))
  }

  private hasContinuity(hand: DetectedHand, side: 'left' | 'right') {
    const anchor = getPalmAnchor(hand)
    if (!anchor) return false

    const previous = side === 'left' ? this.lastLeftAnchor : this.lastRightAnchor
    const distance = previous ? landmarkDistance(previous, anchor) : 0
    if (side === 'left') this.lastLeftAnchor = anchor
    else this.lastRightAnchor = anchor

    return distance !== null && distance <= GESTURE_CONFIG.maximumContinuityJump
  }

  private processLeft(hand: DetectedHand | null, ambiguous: boolean): LeftGestureSignal {
    if (!hand || ambiguous) {
      this.resetLeft()
      return emptyLeft(ambiguous ? 'ambiguous' : 'unavailable')
    }

    const measurement = getFingerMeasurement(hand)
    if (!measurement || !this.hasContinuity(hand, 'left')) {
      this.resetLeft()
      return emptyLeft()
    }

    const belowActivation =
      measurement.normalizedDistance < GESTURE_CONFIG.leftPinchActivationThreshold
    const aboveRelease =
      measurement.normalizedDistance > GESTURE_CONFIG.leftPinchReleaseThreshold

    if (this.pinchPhase === 'inactive') {
      if (belowActivation) {
        this.pinchPhase = 'activating'
        this.activationSamples = 1
        this.leftX.reset()
        this.leftY.reset()
      }
    } else if (this.pinchPhase === 'activating') {
      if (belowActivation) {
        this.activationSamples += 1
        if (this.activationSamples >= GESTURE_CONFIG.leftPinchActivationSamples) {
          this.pinchPhase = 'active'
        }
      } else {
        this.pinchPhase = 'inactive'
        this.activationSamples = 0
        this.leftX.reset()
        this.leftY.reset()
      }
    } else if (this.pinchPhase === 'active') {
      if (aboveRelease) {
        this.pinchPhase = 'releasing'
        this.releaseSamples = 1
      }
    } else if (aboveRelease) {
      this.releaseSamples += 1
      if (this.releaseSamples >= GESTURE_CONFIG.leftPinchReleaseSamples) {
        this.resetLeft()
      }
    } else {
      this.pinchPhase = 'active'
      this.releaseSamples = 0
    }

    const smoothedX = this.leftX.update(measurement.pinchPoint.x)
    const smoothedY = this.leftY.update(measurement.pinchPoint.y)
    const smoothedPoint =
      smoothedX === null || smoothedY === null ? null : { x: smoothedX, y: smoothedY }

    if (this.pinchPhase === 'active' && this.movementOrigin === null && smoothedPoint) {
      this.movementOrigin = smoothedPoint
    }

    let movement = { x: 0, y: 0 }
    let insideDeadZone = true
    if (
      (this.pinchPhase === 'active' || this.pinchPhase === 'releasing') &&
      this.movementOrigin &&
      smoothedPoint
    ) {
      const rawX = smoothedPoint.x - this.movementOrigin.x
      const rawY = smoothedPoint.y - this.movementOrigin.y
      insideDeadZone =
        Math.abs(rawX) < GESTURE_CONFIG.movementDeadZone &&
        Math.abs(rawY) < GESTURE_CONFIG.movementDeadZone
      movement = {
        x: Math.abs(rawX) < GESTURE_CONFIG.movementDeadZone ? 0 : rawX,
        y: Math.abs(rawY) < GESTURE_CONFIG.movementDeadZone ? 0 : rawY,
      }
    }

    return {
      availability: 'reliable',
      detected: true,
      pinchPhase: this.pinchPhase,
      rawPinchDistance: measurement.rawDistance,
      normalizedPinchDistance: measurement.normalizedDistance,
      pinchPoint: measurement.pinchPoint,
      smoothedPinchPoint: smoothedPoint,
      movement,
      insideDeadZone,
      handednessConfidence: hand.handednessConfidence,
    }
  }

  private processRight(hand: DetectedHand | null, ambiguous: boolean): RightGestureSignal {
    if (!hand || ambiguous) {
      this.resetRight()
      return emptyRight(ambiguous ? 'ambiguous' : 'unavailable')
    }

    const measurement = getFingerMeasurement(hand)
    if (!measurement || !this.hasContinuity(hand, 'right')) {
      this.resetRight()
      return emptyRight()
    }

    const smoothed = this.rightDistance.update(measurement.normalizedDistance)
    if (smoothed === null) return emptyRight()

    const previousDistance = this.previousRightDistance
    const hasHistory = previousDistance !== null
    const delta = previousDistance === null ? 0 : smoothed - previousDistance
    let direction: DistanceDirection = 'stable'
    if (hasHistory && delta > GESTURE_CONFIG.rightDistanceChangeDeadZone) {
      direction = 'increasing'
    } else if (hasHistory && delta < -GESTURE_CONFIG.rightDistanceChangeDeadZone) {
      direction = 'decreasing'
    }
    this.previousRightDistance = smoothed

    return {
      availability: 'reliable',
      detected: true,
      rawFingerDistance: measurement.rawDistance,
      normalizedFingerDistance: measurement.normalizedDistance,
      smoothedFingerDistance: smoothed,
      distanceDelta: delta,
      direction,
      hasHistory,
      reliable: hasHistory,
      handednessConfidence: hand.handednessConfidence,
    }
  }

  process(result: HandTrackingResult) {
    if (!Number.isFinite(result.timestampMs)) return this.snapshot
    if (this.lastTimestamp !== null && result.timestampMs <= this.lastTimestamp) {
      return this.snapshot
    }
    this.lastTimestamp = result.timestampMs

    if (result.hands.length === 0) {
      this.resetLeft()
      this.resetRight()
      return this.publish({
        ...createEmptyGestureState('tracking-lost'),
        timestampMs: result.timestampMs,
      })
    }

    const selected = selectHands(result.hands)
    const left = this.processLeft(selected.left, selected.leftAmbiguous)
    const right = this.processRight(selected.right, selected.rightAmbiguous)
    const detectedHands = result.hands.map((hand) => hand.handedness)
    const reliableCount = Number(left.detected) + Number(right.detected)

    return this.publish({
      timestampMs: result.timestampMs,
      inputStatus: selected.ambiguous
        ? 'ambiguous'
        : reliableCount === 2
          ? 'ready'
          : reliableCount === 1
            ? 'partial'
            : 'unavailable',
      detectedHands,
      ambiguousHandedness: selected.ambiguous,
      hasMovementHistory: this.movementOrigin !== null || right.hasHistory,
      resetReason: null,
      left,
      right,
    })
  }
}
