import { useSyncExternalStore } from 'react'
import type { GestureRotationController, ModelRotationStatus } from '../model-interaction/GestureRotationController'

const STATUS_LABELS: Record<ModelRotationStatus, string> = {
  waiting: 'Waiting for hand tracking',
  ready: 'Ready',
  engaging: 'Engaging',
  active: 'Active',
  releasing: 'Releasing',
}

interface ModelRotationStatusProps {
  controller: GestureRotationController
}

export function ModelRotationStatus({ controller }: ModelRotationStatusProps) {
  const snapshot = useSyncExternalStore(
    controller.subscribeStatus,
    controller.getStatusSnapshot,
    controller.getStatusSnapshot,
  )

  return (
    <li className={`status-item${snapshot.engaged ? ' status-item--active' : ''}`}>
      <span className="status-dot" aria-hidden="true" />
      Model rotation: {STATUS_LABELS[snapshot.status]}
    </li>
  )
}
