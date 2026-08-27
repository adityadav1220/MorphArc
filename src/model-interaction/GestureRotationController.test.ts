import { describe, expect, it, vi } from 'vitest'
import { createEmptyGestureState, GestureEngine } from '../gestures/GestureEngine'
import type { GestureDiagnosticState, PinchPhase } from '../gestures/types'
import { resetCompleteView } from './resetCompleteView'
import { MODEL_ROTATION_CONFIG } from './config'
import { GestureRotationController } from './GestureRotationController'
import { GestureZoomController } from './GestureZoomController'

function snapshot(
  timestampMs: number,
  phase: PinchPhase,
  movement = { x: 0, y: 0 },
  reliable = true,
): GestureDiagnosticState {
  const state = createEmptyGestureState(null)
  return {
    ...state,
    timestampMs,
    inputStatus: reliable ? 'partial' : 'unavailable',
    left: {
      ...state.left,
      availability: reliable ? 'reliable' : 'unavailable',
      detected: reliable,
      pinchPhase: phase,
      movement,
    },
  }
}

function engage(controller: GestureRotationController, timestamp = 1) {
  controller.process(snapshot(timestamp, 'activating'))
  controller.process(snapshot(timestamp + 1, 'active'))
}

describe('GestureRotationController engagement', () => {
  it('does not move while inactive or activating', () => {
    const controller = new GestureRotationController()
    controller.process(snapshot(1, 'inactive', { x: 0.2, y: 0.2 }))
    controller.process(snapshot(2, 'activating', { x: 0.2, y: 0.2 }))
    expect(controller.getRotation().target).toEqual({ pitch: 0, yaw: 0 })
  })

  it('captures active engagement without an activation jump', () => {
    const controller = new GestureRotationController()
    controller.process(snapshot(1, 'active', { x: 0.3, y: 0.3 }))
    expect(controller.getRotation().target).toEqual({ pitch: 0, yaw: 0 })
    expect(controller.getStatusSnapshot()).toEqual({ status: 'active', engaged: true })
  })

  it('maps opposite horizontal movement to opposite yaw directions', () => {
    const right = new GestureRotationController()
    engage(right)
    right.process(snapshot(3, 'active', { x: -0.1, y: 0 }))
    const left = new GestureRotationController()
    engage(left)
    left.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    expect(right.getRotation().target.yaw).toBeGreaterThan(0)
    expect(left.getRotation().target.yaw).toBeLessThan(0)
  })

  it('maps opposite vertical movement to opposite pitch directions', () => {
    const up = new GestureRotationController()
    engage(up)
    up.process(snapshot(3, 'active', { x: 0, y: -0.1 }))
    const down = new GestureRotationController()
    engage(down)
    down.process(snapshot(3, 'active', { x: 0, y: 0.1 }))
    expect(up.getRotation().target.pitch).toBeGreaterThan(0)
    expect(down.getRotation().target.pitch).toBeLessThan(0)
  })

  it('clamps pitch to its comfortable limits', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0, y: -0.69 }))
    expect(controller.getRotation().target.pitch).toBe(MODEL_ROTATION_CONFIG.maximumPitch)
  })

  it('does not accumulate repeated origin-relative movement', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    const first = controller.getRotation().target.yaw
    controller.process(snapshot(4, 'active', { x: 0.1, y: 0 }))
    expect(controller.getRotation().target.yaw).toBe(first)
  })

  it('preserves the target while releasing and inactive', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    const final = controller.getRotation().target
    controller.process(snapshot(4, 'releasing', { x: 0.3, y: 0.3 }))
    controller.process(snapshot(5, 'inactive'))
    expect(controller.getRotation().target).toEqual(final)
  })

  it('starts a second pinch from the previous final orientation', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    const firstYaw = controller.getRotation().target.yaw
    controller.process(snapshot(4, 'inactive'))
    engage(controller, 5)
    controller.process(snapshot(7, 'active', { x: -0.1, y: 0 }))
    expect(controller.getRotation().target.yaw).toBeGreaterThan(firstYaw)
  })

  it('ends engagement on hand loss without resetting rotation', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    const final = controller.getRotation().target
    controller.process(snapshot(4, 'inactive', undefined, false))
    expect(controller.getRotation().target).toEqual(final)
    expect(controller.getStatusSnapshot().status).toBe('waiting')
  })

  it('ignores invalid, implausible, and out-of-order movement', () => {
    const controller = new GestureRotationController()
    engage(controller, 10)
    controller.process(snapshot(12, 'active', { x: Number.NaN, y: 0 }))
    controller.process(snapshot(13, 'active', { x: 0.8, y: 0 }))
    controller.process(snapshot(9, 'active', { x: 0.2, y: 0 }))
    expect(controller.getRotation().target).toEqual({ pitch: 0, yaw: 0 })
  })

  it('ignores right-hand-only changes', () => {
    const controller = new GestureRotationController()
    const rightOnly = snapshot(1, 'inactive', undefined, false)
    rightOnly.right = { ...rightOnly.right, detected: true, availability: 'reliable', distanceDelta: 0.4 }
    controller.process(rightOnly)
    expect(controller.getRotation().target).toEqual({ pitch: 0, yaw: 0 })
  })
})

describe('GestureRotationController lifecycle', () => {
  it('resets rotation and blocks the old active pinch until release', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: 0.1, y: 0 }))
    controller.reset()
    controller.process(snapshot(4, 'active', { x: 0.3, y: 0 }))
    expect(controller.getRotation()).toEqual({
      current: { pitch: 0, yaw: 0 },
      target: { pitch: 0, yaw: 0 },
    })
    controller.process(snapshot(5, 'inactive'))
    controller.process(snapshot(6, 'active', { x: 0.3, y: 0 }))
    expect(controller.getRotation().target.yaw).toBe(0)
  })

  it('damps rendered rotation toward the target without React state', () => {
    const controller = new GestureRotationController()
    engage(controller)
    controller.process(snapshot(3, 'active', { x: -0.2, y: 0 }))
    const target = controller.getRotation().target.yaw
    const current = controller.step(1 / 60).yaw
    expect(current).toBeGreaterThan(0)
    expect(current).toBeLessThan(target)
  })

  it('connects through the gesture engine subscription and disconnects cleanly', () => {
    const engine = new GestureEngine()
    const controller = new GestureRotationController()
    const disconnect = controller.connect(engine)
    const listener = vi.fn()
    controller.subscribeStatus(listener)
    engine.reset('tracking-stopped')
    disconnect()
    const calls = listener.mock.calls.length
    engine.reset('session-restarted')
    expect(listener).toHaveBeenCalledTimes(calls)
  })

  it('Reset View invokes both camera and model resets', () => {
    const cameraReset = vi.fn()
    const controller = new GestureRotationController()
    const modelReset = vi.spyOn(controller, 'reset')
    const zoomController = new GestureZoomController()
    const zoomReset = vi.spyOn(zoomController, 'reset')
    resetCompleteView(cameraReset, controller, zoomController)
    expect(cameraReset).toHaveBeenCalledOnce()
    expect(modelReset).toHaveBeenCalledOnce()
    expect(zoomReset).toHaveBeenCalledOnce()
  })
})
