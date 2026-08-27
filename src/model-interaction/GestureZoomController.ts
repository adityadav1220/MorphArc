import type { GestureEngine } from '../gestures/GestureEngine'
import { GESTURE_CONFIG } from '../gestures/config'
import type { GestureDiagnosticState } from '../gestures/types'
import { INITIAL_MODEL_SCALE, MODEL_ZOOM_CONFIG } from './config'
import { clamp, dampValue } from './rotationMath'

export type ModelZoomStatus = 'waiting' | 'signal-unavailable' | 'ready' | 'active'
export interface ModelZoomStatusSnapshot { status: ModelZoomStatus; engaged: boolean }
export interface UniformScaleTarget { scale: { set: (x: number, y: number, z: number) => unknown } }

export function applyUniformScale(target: UniformScaleTarget, scale: number) {
  if (Number.isFinite(scale)) target.scale.set(scale, scale, scale)
}

export class GestureZoomController {
  private current = INITIAL_MODEL_SCALE
  private target = INITIAL_MODEL_SCALE
  private baselineDistance: number | null = null
  private baselineScale: number | null = null
  private latestTimestamp: number | null = null
  private statusSnapshot: ModelZoomStatusSnapshot = { status: 'waiting', engaged: false }
  private readonly statusListeners = new Set<() => void>()
  private disconnectGestureEngine: (() => void) | null = null

  connect(engine: GestureEngine) {
    this.disconnect()
    const processSnapshot = () => this.process(engine.getSnapshot())
    this.disconnectGestureEngine = engine.subscribe(processSnapshot)
    processSnapshot()
    return () => this.disconnect()
  }
  disconnect() { this.disconnectGestureEngine?.(); this.disconnectGestureEngine = null }
  subscribeStatus = (listener: () => void) => { this.statusListeners.add(listener); return () => this.statusListeners.delete(listener) }
  getStatusSnapshot = () => this.statusSnapshot
  getScale = () => ({ current: this.current, target: this.target })
  hasBaseline = () => this.baselineDistance !== null && this.baselineScale !== null

  private setStatus(status: ModelZoomStatus, engaged: boolean) {
    if (this.statusSnapshot.status === status && this.statusSnapshot.engaged === engaged) return
    this.statusSnapshot = { status, engaged }
    this.statusListeners.forEach((listener) => listener())
  }
  private clearBaseline() { this.baselineDistance = null; this.baselineScale = null }
  private endEngagement() {
    this.target = this.current
    this.clearBaseline()
  }

  process(snapshot: GestureDiagnosticState) {
    const timestamp = snapshot.timestampMs
    if (timestamp !== null) {
      if (!Number.isFinite(timestamp) || (this.latestTimestamp !== null && timestamp <= this.latestTimestamp)) return
      this.latestTimestamp = timestamp
    }
    const right = snapshot.right
    if (!right.detected) { this.endEngagement(); this.setStatus('waiting', false); return }
    const distance = right.smoothedFingerDistance
    const reliable = right.availability === 'reliable' && right.reliable && distance !== null && Number.isFinite(distance)
    if (!reliable) { this.endEngagement(); this.setStatus('signal-unavailable', false); return }
    if (!this.hasBaseline()) {
      this.baselineDistance = distance
      this.baselineScale = this.current
      this.target = this.current
      this.setStatus('ready', true)
      return
    }
    const baselineDistance = this.baselineDistance
    const baselineScale = this.baselineScale
    if (baselineDistance === null || baselineScale === null) return
    const change = distance - baselineDistance
    if (!Number.isFinite(change)) return
    // Reuse the signal-space noise floor; values near the captured baseline remain still.
    const effectiveChange = Math.abs(change) <= GESTURE_CONFIG.rightDistanceChangeDeadZone ? 0 : change
    const nextTarget = baselineScale + effectiveChange * MODEL_ZOOM_CONFIG.sensitivity * MODEL_ZOOM_CONFIG.direction
    if (!Number.isFinite(nextTarget)) return
    this.target = clamp(nextTarget, MODEL_ZOOM_CONFIG.minimumScale, MODEL_ZOOM_CONFIG.maximumScale)
    this.setStatus(effectiveChange !== 0 && right.direction !== 'stable' ? 'active' : 'ready', true)
  }

  step(deltaSeconds: number) {
    this.current = dampValue(this.current, this.target, MODEL_ZOOM_CONFIG.dampingStrength, deltaSeconds, MODEL_ZOOM_CONFIG.snapThreshold)
    return this.current
  }
  reset() {
    this.current = INITIAL_MODEL_SCALE
    this.target = INITIAL_MODEL_SCALE
    this.clearBaseline()
    this.setStatus('waiting', false)
  }
}
