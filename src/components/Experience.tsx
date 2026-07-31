import { Canvas } from '@react-three/fiber'
import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Scene } from './Scene'
import {
  MouseOrbitControls,
  type MouseOrbitControlsHandle,
} from './MouseOrbitControls'

export interface ExperienceHandle {
  resetView: () => void
}

export const Experience = forwardRef<ExperienceHandle>(function Experience(_, ref) {
  const controlsRef = useRef<MouseOrbitControlsHandle>(null)

  useImperativeHandle(ref, () => ({
    resetView: () => controlsRef.current?.reset(),
  }))

  return (
    <Canvas
      camera={{ position: [4.8, 3.2, 6.8], fov: 42, near: 0.1, far: 100 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      shadows
    >
      <Scene />
      <MouseOrbitControls ref={controlsRef} />
    </Canvas>
  )
})
