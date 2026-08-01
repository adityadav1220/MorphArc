import { useCallback, useRef, useState } from 'react'
import type { CameraController, CameraStatus } from '../hooks/useCamera'
import { useHandTracking } from '../hooks/useHandTracking'
import type { HandTrackingStatus } from '../hand-tracking/types'
import { CameraPanel } from './CameraPanel'
import type { HandLandmarkOverlayHandle } from './HandLandmarkOverlay'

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

const TRACKING_STATUS_LABELS: Record<HandTrackingStatus, string> = {
  idle: 'Hand tracking: Waiting for camera',
  loading: 'Hand tracking: Loading model',
  ready: 'Hand tracking: Active',
  tracking: 'Hand tracking: Active',
  error: 'Hand tracking: Error',
  unsupported: 'Hand tracking: Unsupported',
}

export function InterfaceOverlay({ camera, onReset }: InterfaceOverlayProps) {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null)
  const overlayRef = useRef<HandLandmarkOverlayHandle>(null)
  const drawTrackingResult = useCallback(
    (result: Parameters<HandLandmarkOverlayHandle['draw']>[0]) => {
      overlayRef.current?.draw(result)
    },
    [],
  )
  const clearTrackingResult = useCallback(() => overlayRef.current?.clear(), [])
  const tracking = useHandTracking({
    active: camera.status === 'active',
    video: videoElement,
    onResult: drawTrackingResult,
    onClear: clearTrackingResult,
  })
  const statuses = [
    '3D Viewer: Ready',
    CAMERA_STATUS_LABELS[camera.status],
    TRACKING_STATUS_LABELS[tracking.status],
  ]

  if (camera.status === 'active' && (tracking.status === 'ready' || tracking.status === 'tracking')) {
    statuses.push(`Hands detected: ${tracking.summary.count}`)
  }

  return (
    <>
      <CameraPanel
        camera={camera}
        tracking={tracking}
        videoElement={videoElement}
        onVideoElement={setVideoElement}
        overlayRef={overlayRef}
      />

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
