import type { CameraController } from '../hooks/useCamera'
import { CameraPreview } from './CameraPreview'

interface CameraPanelProps {
  camera: CameraController
}

const ERROR_STATES = new Set<CameraController['status']>([
  'permission-denied',
  'not-found',
  'unsupported',
  'error',
])

export function CameraPanel({ camera }: CameraPanelProps) {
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
          <CameraPreview stream={camera.stream} />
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
