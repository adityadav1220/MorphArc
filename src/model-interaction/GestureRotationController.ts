import type { GestureEngine } from '../gestures/GestureEngine'
import type { GestureDiagnosticState, PinchPhase } from '../gestures/types'
import { INITIAL_MODEL_ROTATION, MODEL_ROTATION_CONFIG } from './config'
import { clamp, dampValue } from './rotationMath'

export type ModelRotationStatus = 'waiting' | 'ready' | 'engaging' | 'active' | 'releasing'

export interface ModelRotation {
  pitch: number
  yaw: number
}

export interface ModelRotationStatusSnapshot {
  status: ModelRotationStatus
  engaged: boolean
}

export class GestureRotationController {
  private current: ModelRotation = { ...INITIAL_MODEL_ROTATION }
  private target: ModelRotation = { ...INITIAL_MODEL_ROTATION }
  private engagementStart: ModelRotation | null = null
  private previousPhase: PinchPhase = 'inactive'
  private latestTimestamp: number | null = null
  private requiresRelease = false
  private statusSnapshot: ModelRotationStatusSnapshot = { status: 'waiting', engaged: false }
  private readonly statusListeners = new Set<() => void>()
  private disconnectGestureEngine: (() => void) | null = null

  connect(engine: GestureEngine) {
    this.disconnect()
    const processSnapshot = () => this.process(engine.getSnapshot())
    this.disconnectGestureEngine = engine.subscribe(processSnapshot)
    processSnapshot()
    return () => this.disconnect()
  }

  disconnect() {
    this.disconnectGestureEngine?.()
    this.disconnectGestureEngine = null
  }

  subscribeStatus = (listener: () => void) => {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  getStatusSnapshot = () => this.statusSnapshot

  getRotation = () => ({ current: { ...this.current }, target: { ...this.target } })

  private setStatus(status: ModelRotationStatus, engaged: boolean) {
    if (this.statusSnapshot.status === status && this.statusSnapshot.engaged === engaged) return
    this.statusSnapshot = { status, engaged }
    this.statusListeners.forEach((listener) => listener())
  }

  private endEngagement() {
    this.engagementStart = null
  }

  process(snapshot: GestureDiagnosticState) {
    const timestamp = snapshot.timestampMs
    if (timestamp !== null) {
      if (!Number.isFinite(timestamp)) return
      if (this.latestTimestamp !== null && timestamp <= this.latestTimestamp) return
      this.latestTimestamp = timestamp
    }

    const left = snapshot.left
    const reliable = left.detected && left.availability === 'reliable'
    if (!reliable) {
      this.endEngagement()
      this.previousPhase = 'inactive'
      this.setStatus('waiting', false)
      return
    }

    if (this.requiresRelease) {
      if (left.pinchPhase === 'inactive') {
        this.requiresRelease = false
        this.previousPhase = 'inactive'
        this.setStatus('ready', false)
      } else {
        this.setStatus(left.pinchPhase === 'releasing' ? 'releasing' : 'ready', false)
      }
      return
    }

    if (left.pinchPhase === 'inactive') {
      this.endEngagement()
      this.previousPhase = 'inactive'
      this.setStatus('ready', false)
      return
    }

    if (left.pinchPhase === 'activating') {
      this.endEngagement()
      this.previousPhase = 'activating'
      this.setStatus('engaging', false)
      return
    }

    if (left.pinchPhase === 'releasing') {
      this.endEngagement()
      this.previousPhase = 'releasing'
      this.setStatus('releasing', false)
      return
    }

    const justEngaged = this.previousPhase !== 'active' || this.engagementStart === null
    if (justEngaged) {
      this.engagementStart = { ...this.target }
    }
    this.previousPhase = 'active'
    this.setStatus('active', true)
    if (justEngaged) return
    const engagementStart = this.engagementStart
    if (!engagementStart) return

    const { x, y } = left.movement
    if (![x, y].every(Number.isFinite)) return
    if (
      Math.abs(x) > MODEL_ROTATION_CONFIG.maximumGestureDelta ||
      Math.abs(y) > MODEL_ROTATION_CONFIG.maximumGestureDelta
    ) return

    this.target = {
      yaw:
        engagementStart.yaw +
        x * MODEL_ROTATION_CONFIG.horizontalSensitivity * MODEL_ROTATION_CONFIG.horizontalDirection,
      pitch: clamp(
        engagementStart.pitch +
          y * MODEL_ROTATION_CONFIG.verticalSensitivity * MODEL_ROTATION_CONFIG.verticalDirection,
        MODEL_ROTATION_CONFIG.minimumPitch,
        MODEL_ROTATION_CONFIG.maximumPitch,
      ),
    }
  }

  step(deltaSeconds: number) {
    this.current = {
      pitch: dampValue(
        this.current.pitch,
        this.target.pitch,
        MODEL_ROTATION_CONFIG.dampingStrength,
        deltaSeconds,
        MODEL_ROTATION_CONFIG.snapThreshold,
      ),
      yaw: dampValue(
        this.current.yaw,
        this.target.yaw,
        MODEL_ROTATION_CONFIG.dampingStrength,
        deltaSeconds,
        MODEL_ROTATION_CONFIG.snapThreshold,
      ),
    }
    return this.current
  }

  reset() {
    this.current = { ...INITIAL_MODEL_ROTATION }
    this.target = { ...INITIAL_MODEL_ROTATION }
    this.engagementStart = null
    this.latestTimestamp = null
    this.requiresRelease = this.previousPhase !== 'inactive'
    this.setStatus(this.requiresRelease ? 'ready' : 'waiting', false)
  }
}
