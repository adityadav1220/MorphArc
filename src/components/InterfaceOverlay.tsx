import type { CameraController, CameraStatus } from '../hooks/useCamera'
import { CameraPanel } from './CameraPanel'

interface InterfaceOverlayProps {
  camera: CameraController
  onReset: () => void
}

const CAMERA_STATUS_LABELS: Record<CameraStatus, string> = {
  idle: 'Camera: Not connected',
  requesting: 'Camera: Requesting permission',
  active: 'Camera: Connected',
  'permission-denied': 'Camera: Permission denied',
  'not-found': 'Camera: Not found',
  unsupported: 'Camera: Unavailable',
  error: 'Camera: Error',
}

function getGestureStatus(status: CameraStatus) {
  return status === 'active'
    ? 'Gesture control: Not enabled yet'
    : 'Gesture control: Waiting for camera'
}

export function InterfaceOverlay({ camera, onReset }: InterfaceOverlayProps) {
  const statuses = [
    '3D Viewer: Ready',
    CAMERA_STATUS_LABELS[camera.status],
    getGestureStatus(camera.status),
  ]

  return (
    <>
      <CameraPanel camera={camera} />

      <aside className="status-panel" aria-label="Viewer status">
        <ul className="status-list">
          {statuses.map((status) => (
            <li className="status-item" key={status}>
              <span className="status-dot" aria-hidden="true" />
              {status}
            </li>
          ))}
        </ul>
      </aside>

      <div className="controls-bar">
        <p className="interaction-hint">Drag to rotate · Scroll to zoom</p>
        <button className="reset-button" type="button" onClick={onReset}>
          Reset View
        </button>
      </div>
    </>
  )
}
