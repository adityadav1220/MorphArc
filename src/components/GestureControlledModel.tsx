import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import { applyUniformScale, type GestureZoomController } from '../model-interaction/GestureZoomController'
import { DemoObject } from './DemoObject'

interface GestureControlledModelProps {
  controller: GestureRotationController
  zoomController: GestureZoomController
}

export function GestureControlledModel({ controller, zoomController }: GestureControlledModelProps) {
  const groupRef = useRef<Group>(null)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const rotation = controller.step(delta)
    group.rotation.set(rotation.pitch, rotation.yaw, 0)
    applyUniformScale(group, zoomController.step(delta))
  })

  return (
    <group ref={groupRef}>
      <DemoObject />
    </group>
  )
}
