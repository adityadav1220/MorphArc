import { Canvas } from '@react-three/fiber'
import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Scene } from './Scene'
import {
  MouseOrbitControls,
  type MouseOrbitControlsHandle,
} from './MouseOrbitControls'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import type { GestureZoomController } from '../model-interaction/GestureZoomController'
import { resetCompleteView } from '../model-interaction/resetCompleteView'

export interface ExperienceHandle {
  resetView: () => void
}

interface ExperienceProps {
  rotationController: GestureRotationController
  zoomController: GestureZoomController
}

export const Experience = forwardRef<ExperienceHandle, ExperienceProps>(function Experience(
  { rotationController, zoomController },
  ref,
) {
  const controlsRef = useRef<MouseOrbitControlsHandle>(null)

  useImperativeHandle(ref, () => ({
    resetView: () => {
      resetCompleteView(controlsRef.current?.reset, rotationController, zoomController)
    },
  }))

  return (
    <Canvas
      camera={{ position: [4.8, 3.2, 6.8], fov: 42, near: 0.1, far: 100 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      shadows
    >
      <Scene rotationController={rotationController} zoomController={zoomController} />
      <MouseOrbitControls ref={controlsRef} />
    </Canvas>
  )
})
