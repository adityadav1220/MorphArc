import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import { DemoObject } from './DemoObject'

interface GestureControlledModelProps {
  controller: GestureRotationController
}

export function GestureControlledModel({ controller }: GestureControlledModelProps) {
  const groupRef = useRef<Group>(null)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const rotation = controller.step(delta)
    group.rotation.set(rotation.pitch, rotation.yaw, 0)
  })

  return (
    <group ref={groupRef}>
      <DemoObject />
    </group>
  )
}
