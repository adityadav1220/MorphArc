import { Canvas } from '@react-three/fiber'
import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Scene } from './Scene'
import {
  MouseOrbitControls,
  type MouseOrbitControlsHandle,
} from './MouseOrbitControls'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import { resetCompleteView } from '../model-interaction/resetCompleteView'

export interface ExperienceHandle {
  resetView: () => void
}

interface ExperienceProps {
  rotationController: GestureRotationController
}

export const Experience = forwardRef<ExperienceHandle, ExperienceProps>(function Experience(
  { rotationController },
  ref,
) {
  const controlsRef = useRef<MouseOrbitControlsHandle>(null)

  useImperativeHandle(ref, () => ({
    resetView: () => {
      resetCompleteView(controlsRef.current?.reset, rotationController)
    },
  }))

  return (
    <Canvas
      camera={{ position: [4.8, 3.2, 6.8], fov: 42, near: 0.1, far: 100 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      shadows
    >
      <Scene rotationController={rotationController} />
      <MouseOrbitControls ref={controlsRef} />
    </Canvas>
  )
})
