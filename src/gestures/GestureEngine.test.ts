import { describe, expect, it } from 'vitest'
import { createHand, createTrackingResult } from '../test/handTrackingFactory'
import { GestureEngine } from './GestureEngine'

function activateLeftPinch(engine: GestureEngine, startTimestamp = 1) {
  const pinched = createHand({ normalizedFingerDistance: 0.25 })
  engine.process(createTrackingResult(startTimestamp, [pinched]))
  return engine.process(createTrackingResult(startTimestamp + 1, [pinched]))
}

describe('GestureEngine left pinch', () => {
  it('remains inactive above the activation threshold', () => {
    const state = new GestureEngine().process(createTrackingResult(1, [
      createHand({ normalizedFingerDistance: 0.7 }),
    ]))
    expect(state.left.pinchPhase).toBe('inactive')
  })

  it('does not activate from one noisy sample', () => {
    const engine = new GestureEngine()
    const first = engine.process(createTrackingResult(1, [
      createHand({ normalizedFingerDistance: 0.25 }),
    ]))
    const second = engine.process(createTrackingResult(2, [
      createHand({ normalizedFingerDistance: 0.6 }),
    ]))

    expect(first.left.pinchPhase).toBe('activating')
    expect(second.left.pinchPhase).toBe('inactive')
  })

  it('progresses from activating to active after consecutive accepted samples', () => {
    const state = activateLeftPinch(new GestureEngine())
    expect(state.left.pinchPhase).toBe('active')
  })

  it('uses release hysteresis before becoming inactive', () => {
    const engine = new GestureEngine()
    activateLeftPinch(engine)
    const releasing = engine.process(createTrackingResult(3, [
      createHand({ normalizedFingerDistance: 0.6 }),
    ]))
    const released = engine.process(createTrackingResult(4, [
      createHand({ normalizedFingerDistance: 0.6 }),
    ]))

    expect(releasing.left.pinchPhase).toBe('releasing')
    expect(released.left.pinchPhase).toBe('inactive')
  })

  it('sets the activation point as origin without a movement jump', () => {
    const state = activateLeftPinch(new GestureEngine())
    expect(state.left.movement).toEqual({ x: 0, y: 0 })
  })

  it('produces smoothed movement deltas while active', () => {
    const engine = new GestureEngine()
    activateLeftPinch(engine)
    const moved = engine.process(createTrackingResult(3, [createHand({
      normalizedFingerDistance: 0.25,
      pinchPoint: { x: 0.62, y: 0.5 },
    })]))

    expect(moved.left.movement.x).toBeGreaterThan(0)
    expect(moved.left.movement.y).toBeGreaterThan(0)
  })

  it('suppresses small movement inside the dead zone', () => {
    const engine = new GestureEngine()
    activateLeftPinch(engine)
    const moved = engine.process(createTrackingResult(3, [createHand({
      normalizedFingerDistance: 0.25,
      pinchPoint: { x: 0.51, y: 0.39 },
    })]))

    expect(moved.left.insideDeadZone).toBe(true)
    expect(moved.left.movement).toEqual({ x: 0, y: 0 })
  })

  it('resets movement after release', () => {
    const engine = new GestureEngine()
    activateLeftPinch(engine)
    engine.process(createTrackingResult(3, [createHand({
      normalizedFingerDistance: 0.25,
      pinchPoint: { x: 0.65, y: 0.5 },
    })]))
    engine.process(createTrackingResult(4, [createHand({ normalizedFingerDistance: 0.7 })]))
    const released = engine.process(createTrackingResult(5, [
      createHand({ normalizedFingerDistance: 0.7 }),
    ]))

    expect(released.left.pinchPhase).toBe('inactive')
    expect(released.left.movement).toEqual({ x: 0, y: 0 })
  })
})

describe('GestureEngine right distance', () => {
  it('classifies an increasing smoothed distance', () => {
    const engine = new GestureEngine()
    engine.process(createTrackingResult(1, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.4,
    })]))
    const state = engine.process(createTrackingResult(2, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.8,
    })]))
    expect(state.right.direction).toBe('increasing')
  })

  it('classifies a decreasing smoothed distance', () => {
    const engine = new GestureEngine()
    engine.process(createTrackingResult(1, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.8,
    })]))
    const state = engine.process(createTrackingResult(2, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.3,
    })]))
    expect(state.right.direction).toBe('decreasing')
  })

  it('keeps direction stable inside the change dead zone', () => {
    const engine = new GestureEngine()
    engine.process(createTrackingResult(1, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.5,
    })]))
    const state = engine.process(createTrackingResult(2, [createHand({
      handedness: 'right', normalizedFingerDistance: 0.51,
    })]))
    expect(state.right.direction).toBe('stable')
  })

  it('resets right-hand history after hand loss', () => {
    const engine = new GestureEngine()
    engine.process(createTrackingResult(1, [createHand({ handedness: 'right' })]))
    engine.process(createTrackingResult(2, []))
    const reacquired = engine.process(createTrackingResult(3, [
      createHand({ handedness: 'right' }),
    ]))
    expect(reacquired.right.hasHistory).toBe(false)
    expect(reacquired.right.distanceDelta).toBe(0)
  })
})

describe('GestureEngine input safety and lifecycle', () => {
  it('rejects hands with missing landmarks', () => {
    const hand = createHand()
    hand.landmarks = hand.landmarks.slice(0, 10)
    const state = new GestureEngine().process(createTrackingResult(1, [hand]))
    expect(state.left.detected).toBe(false)
  })

  it('rejects non-finite landmarks without producing invalid output', () => {
    const hand = createHand()
    hand.landmarks[4] = { x: Number.NaN, y: 0, z: 0 }
    const state = new GestureEngine().process(createTrackingResult(1, [hand]))
    expect(state.left.normalizedPinchDistance).toBeNull()
    expect(Number.isFinite(state.left.movement.x)).toBe(true)
  })

  it('does not assign unknown handedness to either control', () => {
    const state = new GestureEngine().process(createTrackingResult(1, [
      createHand({ handedness: 'unknown' }),
    ]))
    expect(state.ambiguousHandedness).toBe(true)
    expect(state.left.detected).toBe(false)
    expect(state.right.detected).toBe(false)
  })

  it('marks duplicate handedness as ambiguous', () => {
    const state = new GestureEngine().process(createTrackingResult(1, [
      createHand({ handedness: 'left' }),
      createHand({ handedness: 'left', pinchPoint: { x: 0.8, y: 0.4 } }),
    ]))
    expect(state.inputStatus).toBe('ambiguous')
    expect(state.left.availability).toBe('ambiguous')
  })

  it('clears all prior values on session reset', () => {
    const engine = new GestureEngine()
    activateLeftPinch(engine)
    const reset = engine.reset('session-restarted')
    expect(reset.left.pinchPhase).toBe('inactive')
    expect(reset.left.movement).toEqual({ x: 0, y: 0 })
    expect(reset.right.hasHistory).toBe(false)
    expect(reset.timestampMs).toBeNull()
  })

  it('ignores stale and out-of-order timestamps', () => {
    const engine = new GestureEngine()
    const accepted = engine.process(createTrackingResult(10, [createHand()]))
    const stale = engine.process(createTrackingResult(9, [
      createHand({ normalizedFingerDistance: 0.1 }),
    ]))
    expect(stale).toBe(accepted)
  })
})
