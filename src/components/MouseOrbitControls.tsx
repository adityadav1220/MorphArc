import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { forwardRef, useImperativeHandle, useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

const INITIAL_CAMERA_POSITION: [number, number, number] = [4.8, 3.2, 6.8]
const INITIAL_TARGET: [number, number, number] = [0, 0.15, 0]

export interface MouseOrbitControlsHandle {
  reset: () => void
}

export const MouseOrbitControls = forwardRef<MouseOrbitControlsHandle>(
  function MouseOrbitControls(_, ref) {
    const controlsRef = useRef<OrbitControlsImpl>(null)
    const camera = useThree((state) => state.camera)

    useImperativeHandle(ref, () => ({
      reset: () => {
        camera.position.set(...INITIAL_CAMERA_POSITION)
        camera.up.set(0, 1, 0)
        controlsRef.current?.target.set(...INITIAL_TARGET)
        controlsRef.current?.update()
      },
    }))

    return (
      <OrbitControls
        ref={controlsRef}
        target={INITIAL_TARGET}
        enableDamping
        dampingFactor={0.065}
        minDistance={4.25}
        maxDistance={12}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2.05}
        enablePan={false}
      />
    )
  },
)
