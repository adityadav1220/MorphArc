import { useSyncExternalStore } from 'react'
import type { GestureEngine } from '../gestures/GestureEngine'
import { GESTURE_CONFIG } from '../gestures/config'
import type { DistanceDirection, PinchPhase } from '../gestures/types'
import type { GestureZoomController, ModelZoomStatus } from '../model-interaction/GestureZoomController'

interface GestureDiagnosticsPanelProps {
  engine: GestureEngine
  zoomController: GestureZoomController
}

const ZOOM_LABELS: Record<ModelZoomStatus, string> = {
  waiting: 'Waiting for right hand',
  'signal-unavailable': 'Signal unavailable',
  ready: 'Ready',
  active: 'Active',
}

const PINCH_LABELS: Record<PinchPhase, string> = {
  inactive: 'Inactive',
  activating: 'Activating',
  active: 'Active',
  releasing: 'Releasing',
}

const DIRECTION_LABELS: Record<DistanceDirection, string> = {
  increasing: 'Increasing',
  decreasing: 'Decreasing',
  stable: 'Stable',
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value))
}

function rounded(value: number | null) {
  return value === null ? '—' : value.toFixed(3)
}

export function GestureDiagnosticsPanel({ engine, zoomController }: GestureDiagnosticsPanelProps) {
  const state = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot)
  const zoom = useSyncExternalStore(
    zoomController.subscribeStatus,
    zoomController.getStatusSnapshot,
    zoomController.getStatusSnapshot,
  )
  const pinchStrength = state.left.normalizedPinchDistance === null
    ? 0
    : clampPercent(
        (1 - state.left.normalizedPinchDistance / GESTURE_CONFIG.leftPinchReleaseThreshold) * 100,
      )
  const rightDistance = state.right.smoothedFingerDistance === null
    ? 0
    : clampPercent(
        (state.right.smoothedFingerDistance / GESTURE_CONFIG.diagnosticRightDistanceMaximum) * 100,
      )
  const movementX = clampPercent(
    50 + (state.left.movement.x / GESTURE_CONFIG.diagnosticMovementRange) * 50,
  )
  const movementY = clampPercent(
    50 + (state.left.movement.y / GESTURE_CONFIG.diagnosticMovementRange) * 50,
  )

  return (
    <section className="gesture-diagnostics" aria-labelledby="gesture-diagnostics-title">
      <div className="gesture-heading-row">
        <div>
          <p className="panel-eyebrow">SIGNAL LAB</p>
          <h3 id="gesture-diagnostics-title">Gesture diagnostics</h3>
        </div>
        <span className={`gesture-input-state gesture-input-state--${state.inputStatus}`}>
          {state.inputStatus === 'ready' ? 'Both hands' : state.inputStatus}
        </span>
      </div>

      <div className="gesture-signal-group">
        <div className="gesture-signal-title">
          <span>Left hand</span>
          <strong>{state.left.detected ? 'Detected' : 'Not detected'}</strong>
        </div>
        <div className="gesture-label-row">
          <span>Rotation pinch</span>
          <strong>{PINCH_LABELS[state.left.pinchPhase]}</strong>
        </div>
        <div className="signal-meter" aria-label={`Left pinch strength ${Math.round(pinchStrength)} percent`}>
          <span style={{ width: `${pinchStrength}%` }} />
        </div>
        <div className="movement-grid" aria-label="Left pinch movement indicators">
          <div className="movement-axis">
            <span>X</span>
            <div><i style={{ left: `${movementX}%` }} /></div>
          </div>
          <div className="movement-axis">
            <span>Y</span>
            <div><i style={{ left: `${movementY}%` }} /></div>
          </div>
        </div>
      </div>

      <div className="gesture-signal-group">
        <div className="gesture-signal-title">
          <span>Right hand</span>
          <strong>{state.right.detected ? 'Detected' : 'Not detected'}</strong>
        </div>
        <div className="gesture-label-row">
          <span>Finger distance</span>
          <strong>{DIRECTION_LABELS[state.right.direction]}</strong>
        </div>
        <div className="signal-meter signal-meter--right" aria-label={`Right finger distance ${Math.round(rightDistance)} percent`}>
          <span style={{ width: `${rightDistance}%` }} />
        </div>
        <div className="gesture-label-row">
          <span>Model zoom</span>
          <strong>{ZOOM_LABELS[zoom.status]}</strong>
        </div>
      </div>

      <details className="gesture-advanced">
        <summary>Signal values</summary>
        <dl>
          <div><dt>Left pinch</dt><dd>{rounded(state.left.normalizedPinchDistance)}</dd></div>
          <div><dt>Move X / Y</dt><dd>{state.left.movement.x.toFixed(3)} / {state.left.movement.y.toFixed(3)}</dd></div>
          <div><dt>Right distance</dt><dd>{rounded(state.right.smoothedFingerDistance)}</dd></div>
          <div><dt>Right delta</dt><dd>{state.right.distanceDelta.toFixed(3)}</dd></div>
        </dl>
      </details>

      <p className="diagnostic-disclaimer">
        Move right thumb and index finger apart or together to zoom
      </p>
    </section>
  )
}
