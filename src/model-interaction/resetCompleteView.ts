import type { GestureRotationController } from './GestureRotationController'

export function resetCompleteView(
  resetCamera: (() => void) | undefined,
  rotationController: GestureRotationController,
) {
  resetCamera?.()
  rotationController.reset()
}
