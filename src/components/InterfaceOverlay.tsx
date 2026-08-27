import { useCallback, useEffect, useRef, useState } from 'react'
import type { CameraController, CameraStatus } from '../hooks/useCamera'
import { useHandTracking } from '../hooks/useHandTracking'
import type { HandTrackingStatus } from '../hand-tracking/types'
import { CameraPanel } from './CameraPanel'
import type { HandLandmarkOverlayHandle } from './HandLandmarkOverlay'
import { GestureEngine } from '../gestures/GestureEngine'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import { ModelRotationStatus } from './ModelRotationStatus'
import type { GestureZoomController } from '../model-interaction/GestureZoomController'

interface InterfaceOverlayProps {
  camera: CameraController
  onReset: () => void
  gestureEngine: GestureEngine
  rotationController: GestureRotationController
  zoomController: GestureZoomController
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

export function InterfaceOverlay({
  camera,
  onReset,
  gestureEngine,
  rotationController,
  zoomController,
}: InterfaceOverlayProps) {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null)
  const overlayRef = useRef<HandLandmarkOverlayHandle>(null)
  const drawTrackingResult = useCallback(
    (result: Parameters<HandLandmarkOverlayHandle['draw']>[0]) => {
      const gestures = gestureEngine.process(result)
      overlayRef.current?.draw(result, gestures)
    },
    [gestureEngine],
  )
  const clearTrackingResult = useCallback(() => {
    gestureEngine.reset('tracking-stopped')
    overlayRef.current?.clear()
  }, [gestureEngine])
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

  const diagnosticsActive =
    tracking.status === 'tracking' && tracking.summary.count > 0
  statuses.push(
    diagnosticsActive
      ? 'Gesture diagnostics: Active'
      : 'Gesture diagnostics: Waiting for hands',
  )

  if (camera.status === 'active' && (tracking.status === 'ready' || tracking.status === 'tracking')) {
    statuses.push(`Hands detected: ${tracking.summary.count}`)
  }

  useEffect(() => {
    if (camera.status !== 'active') {
      gestureEngine.reset('tracking-stopped')
    } else if (tracking.status === 'loading') {
      gestureEngine.reset('session-restarted')
    } else if (tracking.status === 'error' || tracking.status === 'unsupported') {
      gestureEngine.reset('tracking-error')
    }
  }, [camera.status, gestureEngine, tracking.status])

  return (
    <>
      <CameraPanel
        camera={camera}
        tracking={tracking}
        videoElement={videoElement}
        onVideoElement={setVideoElement}
        overlayRef={overlayRef}
        gestureEngine={gestureEngine}
        zoomController={zoomController}
      />

      <aside className="status-panel" aria-label="Viewer status">
        <ul className="status-list">
          {statuses.map((status) => (
            <li className="status-item" key={status}>
              <span className="status-dot" aria-hidden="true" />
              {status}
            </li>
          ))}
          <ModelRotationStatus controller={rotationController} />
        </ul>
      </aside>

      <div className="controls-bar">
        <p className="interaction-hint">
          Left pinch and move rotates · Right thumb/index distance zooms · Mouse controls remain available
        </p>
        <button className="reset-button" type="button" onClick={onReset}>
          Reset View
        </button>
      </div>
    </>
  )
}
