import { Edges, MeshTransmissionMaterial } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'

export function DemoObject() {
  const objectRef = useRef<Group>(null)

  useFrame((state) => {
    if (!objectRef.current) return

    objectRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.05
    objectRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.38) * 0.018
  })

  return (
    <group ref={objectRef} position={[0, 0.05, 0]}>
      <mesh castShadow receiveShadow>
        <icosahedronGeometry args={[1.58, 2]} />
        <MeshTransmissionMaterial
          color="#67d9e5"
          roughness={0.19}
          thickness={0.8}
          transmission={0.72}
          chromaticAberration={0.035}
          anisotropy={0.25}
          distortion={0.15}
          distortionScale={0.22}
          temporalDistortion={0.08}
        />
        <Edges threshold={20} color="#b6f7ff" opacity={0.32} transparent />
      </mesh>

      <mesh rotation={[Math.PI / 2.5, 0.2, 0.1]}>
        <torusGeometry args={[2.05, 0.012, 12, 180]} />
        <meshBasicMaterial color="#63d5e4" transparent opacity={0.48} />
      </mesh>
      <mesh rotation={[0.25, Math.PI / 2.8, -0.35]}>
        <torusGeometry args={[2.28, 0.008, 12, 180]} />
        <meshBasicMaterial color="#6c86ff" transparent opacity={0.32} />
      </mesh>
    </group>
  )
}
