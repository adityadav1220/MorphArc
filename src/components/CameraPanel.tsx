import type { CameraController } from '../hooks/useCamera'
import type { HandTrackingController } from '../hooks/useHandTracking'
import { CameraPreview } from './CameraPreview'
import {
  HandLandmarkOverlay,
  type HandLandmarkOverlayHandle,
} from './HandLandmarkOverlay'
import type { RefObject } from 'react'
import type { GestureEngine } from '../gestures/GestureEngine'
import { GestureDiagnosticsPanel } from './GestureDiagnosticsPanel'
import type { GestureZoomController } from '../model-interaction/GestureZoomController'

interface CameraPanelProps {
  camera: CameraController
  tracking: HandTrackingController
  videoElement: HTMLVideoElement | null
  onVideoElement: (video: HTMLVideoElement | null) => void
  overlayRef: RefObject<HandLandmarkOverlayHandle | null>
  gestureEngine: GestureEngine
  zoomController: GestureZoomController
}

const ERROR_STATES = new Set<CameraController['status']>([
  'permission-denied',
  'not-found',
  'unsupported',
  'error',
])

function formatHandedness(handedness: HandTrackingController['summary']['handedness'][number]) {
  return handedness === 'unknown'
    ? 'Hand detected'
    : `${handedness[0].toUpperCase()}${handedness.slice(1)} hand`
}

export function CameraPanel({
  camera,
  tracking,
  videoElement,
  onVideoElement,
  overlayRef,
  gestureEngine,
  zoomController,
}: CameraPanelProps) {
  const isRequesting = camera.status === 'requesting'
  const isActive = camera.status === 'active' && camera.stream !== null
  const canRetry = camera.status !== 'unsupported'

  return (
    <aside className="camera-panel" aria-labelledby="camera-panel-title">
      <div className="camera-panel-header">
        <div>
          <p className="panel-eyebrow">INPUT 01</p>
          <h2 id="camera-panel-title">Camera</h2>
        </div>
        <span className={`camera-state camera-state--${camera.status}`}>
          {isActive ? 'Live' : isRequesting ? 'Connecting' : 'Offline'}
        </span>
      </div>

      {isActive && camera.stream ? (
        <div className="camera-frame">
          <CameraPreview stream={camera.stream} onVideoElement={onVideoElement} />
          <HandLandmarkOverlay ref={overlayRef} video={videoElement} />
          <span className="camera-live-label">Live preview</span>
        </div>
      ) : (
        <div className="camera-placeholder" aria-hidden="true">
          <span className="camera-placeholder-lens" />
        </div>
      )}

      <p
        className={`camera-message${ERROR_STATES.has(camera.status) ? ' camera-message--error' : ''}`}
        role={ERROR_STATES.has(camera.status) ? 'alert' : 'status'}
        aria-live="polite"
      >
        {camera.message}
      </p>

      {isActive && (
        <div className="tracking-summary" aria-live="polite">
          <div className="tracking-summary-row">
            <span className={`tracking-indicator tracking-indicator--${tracking.status}`} />
            <span>{tracking.message}</span>
          </div>
          {(tracking.status === 'ready' || tracking.status === 'tracking') && (
            <div className="hand-count-row">
              <strong>{tracking.summary.count}</strong>
              <span>{tracking.summary.count === 1 ? 'hand detected' : 'hands detected'}</span>
            </div>
          )}
          {tracking.summary.handedness.length > 0 && (
            <div className="handedness-list" aria-label="Detected handedness">
              {tracking.summary.handedness.map((handedness, index) => (
                <span className="handedness-chip" key={`${handedness}-${index}`}>
                  {formatHandedness(handedness)}
                </span>
              ))}
            </div>
          )}
          {tracking.status === 'error' && (
            <button className="tracking-retry" type="button" onClick={tracking.retry}>
              Retry hand tracking
            </button>
          )}
        </div>
      )}

      {isActive && <GestureDiagnosticsPanel engine={gestureEngine} zoomController={zoomController} />}

      {isActive ? (
        <button className="camera-button camera-button--stop" type="button" onClick={camera.stop}>
          Stop Camera
        </button>
      ) : (
        <button
          className="camera-button"
          type="button"
          onClick={() => void camera.start()}
          disabled={isRequesting || !canRetry}
          aria-label={camera.status === 'idle' ? 'Enable Camera' : 'Retry camera access'}
        >
          {isRequesting ? 'Requesting permission…' : camera.status === 'idle' ? 'Enable Camera' : 'Retry'}
        </button>
      )}
    </aside>
  )
}
