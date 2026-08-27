import { describe, expect, it } from 'vitest'
import { createEmptyGestureState } from '../gestures/GestureEngine'
import type { GestureDiagnosticState } from '../gestures/types'
import { INITIAL_MODEL_SCALE, MODEL_ZOOM_CONFIG } from './config'
import { GestureRotationController } from './GestureRotationController'
import { applyUniformScale, GestureZoomController } from './GestureZoomController'

function snapshot(timestampMs: number, distance: number | null, options: { detected?: boolean; reliable?: boolean } = {}): GestureDiagnosticState {
  const state = createEmptyGestureState(null)
  const detected = options.detected ?? distance !== null
  const reliable = options.reliable ?? detected
  return {
    ...state,
    timestampMs,
    inputStatus: detected ? 'partial' : 'unavailable',
    right: {
      ...state.right,
      availability: detected ? 'reliable' : 'unavailable',
      detected,
      reliable,
      smoothedFingerDistance: distance,
      hasHistory: reliable,
    },
  }
}

function baseline(controller: GestureZoomController, distance = 0.7, timestamp = 1) {
  controller.process(snapshot(timestamp, distance))
}

describe('GestureZoomController signal mapping', () => {
  it('preserves zoom with no right hand or an unreliable signal', () => {
    const controller = new GestureZoomController()
    controller.process(snapshot(1, null, { detected: false }))
    controller.process(snapshot(2, 0.7, { detected: true, reliable: false }))
    expect(controller.getScale().target).toBe(INITIAL_MODEL_SCALE)
    expect(controller.hasBaseline()).toBe(false)
  })

  it('captures the first reliable sample without a jump', () => {
    const controller = new GestureZoomController()
    baseline(controller)
    expect(controller.hasBaseline()).toBe(true)
    expect(controller.getScale()).toEqual({ current: 1, target: 1 })
    expect(controller.getStatusSnapshot().status).toBe('ready')
  })

  it('maps increasing distance in and decreasing distance out', () => {
    const larger = new GestureZoomController(); baseline(larger); larger.process(snapshot(2, 0.9))
    const smaller = new GestureZoomController(); baseline(smaller); smaller.process(snapshot(2, 0.5))
    expect(larger.getScale().target).toBeGreaterThan(1)
    expect(smaller.getScale().target).toBeLessThan(1)
  })

  it('uses the existing dead zone to keep stable distance still', () => {
    const controller = new GestureZoomController(); baseline(controller)
    controller.process(snapshot(2, 0.705))
    expect(controller.getScale().target).toBe(1)
    expect(controller.getStatusSnapshot().status).toBe('ready')
  })

  it('reports waiting, unavailable, ready, and active states from signal lifecycle', () => {
    const controller = new GestureZoomController()
    expect(controller.getStatusSnapshot().status).toBe('waiting')
    controller.process(snapshot(1, 0.7, { detected: true, reliable: false }))
    expect(controller.getStatusSnapshot().status).toBe('signal-unavailable')
    controller.process(snapshot(2, 0.7))
    expect(controller.getStatusSnapshot().status).toBe('ready')
    const changing = snapshot(3, 0.9)
    changing.right.direction = 'increasing'
    controller.process(changing)
    expect(controller.getStatusSnapshot().status).toBe('active')
    const stable = snapshot(4, 0.9)
    stable.right.direction = 'stable'
    controller.process(stable)
    expect(controller.getStatusSnapshot().status).toBe('ready')
  })

  it('does not accumulate repeated origin-relative input', () => {
    const controller = new GestureZoomController(); baseline(controller)
    controller.process(snapshot(2, 0.9)); const first = controller.getScale().target
    controller.process(snapshot(3, 0.9))
    expect(controller.getScale().target).toBe(first)
  })

  it('clamps both scale limits', () => {
    const maximum = new GestureZoomController(); baseline(maximum); maximum.process(snapshot(2, 100))
    const minimum = new GestureZoomController(); baseline(minimum); minimum.process(snapshot(2, -100))
    expect(maximum.getScale().target).toBe(MODEL_ZOOM_CONFIG.maximumScale)
    expect(minimum.getScale().target).toBe(MODEL_ZOOM_CONFIG.minimumScale)
  })

  it('clears baseline on loss and returns from the preserved scale without a jump', () => {
    const controller = new GestureZoomController(); baseline(controller); controller.process(snapshot(2, 0.9))
    const preserved = controller.step(1 / 30)
    controller.process(snapshot(3, null, { detected: false }))
    expect(controller.hasBaseline()).toBe(false)
    expect(controller.getScale().target).toBe(preserved)
    controller.process(snapshot(4, 0.4))
    expect(controller.getScale().target).toBe(preserved)
  })

  it('clears engagement on tracking reset snapshots without resetting scale', () => {
    const controller = new GestureZoomController(); baseline(controller); controller.process(snapshot(2, 0.9))
    const preserved = controller.step(1 / 30)
    controller.process({ ...createEmptyGestureState('tracking-error'), timestampMs: null })
    expect(controller.hasBaseline()).toBe(false)
    expect(controller.getScale().target).toBe(preserved)
  })

  it('ignores stale timestamps and invalid values', () => {
    const controller = new GestureZoomController(); baseline(controller, 0.7, 10)
    controller.process(snapshot(9, 1.2))
    controller.process(snapshot(11, Number.NaN))
    controller.process(snapshot(12, Number.POSITIVE_INFINITY))
    expect(controller.getScale().target).toBe(1)
    expect(Number.isFinite(controller.step(1 / 60))).toBe(true)
  })
})

describe('GestureZoomController rendering and independence', () => {
  it('damps toward target without overshoot and is frame-rate independent', () => {
    const one = new GestureZoomController(); baseline(one); one.process(snapshot(2, 1.1))
    const target = one.getScale().target
    const first = one.step(1 / 60)
    expect(first).toBeGreaterThan(1); expect(first).toBeLessThan(target)
    const full = new GestureZoomController(); baseline(full); full.process(snapshot(2, 1.1)); const fullStep = full.step(1)
    const sliced = new GestureZoomController(); baseline(sliced); sliced.process(snapshot(2, 1.1))
    let slicedStep = 1; for (let index = 0; index < 60; index += 1) slicedStep = sliced.step(1 / 60)
    // Per-frame snapping can finish a few microsteps earlier, while the exponential path matches.
    expect(slicedStep).toBeCloseTo(fullStep, 4)
  })

  it('applies uniform X/Y/Z scale', () => {
    const values: number[] = []
    applyUniformScale({ scale: { set: (...next) => values.push(...next) } }, 1.4)
    expect(values).toEqual([1.4, 1.4, 1.4])
  })

  it('keeps zoom and rotation controller state independent', () => {
    const zoom = new GestureZoomController(); baseline(zoom); zoom.process(snapshot(2, 0.9))
    const rotation = new GestureRotationController(); const rotationBefore = rotation.getRotation()
    expect(rotation.getRotation()).toEqual(rotationBefore)
    const zoomBefore = zoom.getScale()
    const left = snapshot(3, null, { detected: false }); left.left = { ...left.left, detected: true, availability: 'reliable', pinchPhase: 'active' }
    rotation.process(left)
    expect(zoom.getScale()).toEqual(zoomBefore)
  })

  it('allows both controllers to consume the same two-hand snapshot independently', () => {
    const zoom = new GestureZoomController()
    const rotation = new GestureRotationController()
    const both = snapshot(1, 0.7)
    both.left = { ...both.left, detected: true, availability: 'reliable', pinchPhase: 'active' }
    zoom.process(both)
    rotation.process(both)
    const moved = snapshot(2, 0.9)
    moved.right.direction = 'increasing'
    moved.left = { ...moved.left, detected: true, availability: 'reliable', pinchPhase: 'active', movement: { x: 0.1, y: 0 } }
    zoom.process(moved)
    rotation.process(moved)
    expect(zoom.getScale().target).toBeGreaterThan(1)
    expect(rotation.getStatusSnapshot().engaged).toBe(true)
  })

  it('reset restores default scale, clears baseline, and old input cannot restore scale', () => {
    const controller = new GestureZoomController(); baseline(controller); controller.process(snapshot(2, 1.1))
    controller.reset()
    expect(controller.getScale()).toEqual({ current: 1, target: 1 })
    expect(controller.hasBaseline()).toBe(false)
    controller.process(snapshot(1, 0.4))
    expect(controller.hasBaseline()).toBe(false)
    controller.process(snapshot(3, 1.1))
    expect(controller.getScale().target).toBe(1)
  })
})
