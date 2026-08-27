import type { GestureRotationController } from './GestureRotationController'
import type { GestureZoomController } from './GestureZoomController'

export function resetCompleteView(
  resetCamera: (() => void) | undefined,
  rotationController: GestureRotationController,
  zoomController: GestureZoomController,
) {
  resetCamera?.()
  rotationController.reset()
  zoomController.reset()
}
