import { ContactShadows, Grid } from '@react-three/drei'
import type { GestureRotationController } from '../model-interaction/GestureRotationController'
import type { GestureZoomController } from '../model-interaction/GestureZoomController'
import { GestureControlledModel } from './GestureControlledModel'

interface SceneProps {
  rotationController: GestureRotationController
  zoomController: GestureZoomController
}

export function Scene({ rotationController, zoomController }: SceneProps) {
  return (
    <>
      <color attach="background" args={['#080b10']} />
      <fog attach="fog" args={['#080b10', 9, 22]} />

      <ambientLight intensity={0.65} />
      <directionalLight
        castShadow
        position={[4, 7, 5]}
        intensity={2.8}
        color="#dff8ff"
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[-4, 1, -3]} intensity={20} color="#39c6d8" distance={9} />
      <pointLight position={[3, -1, 2]} intensity={10} color="#5c75ff" distance={7} />

      <GestureControlledModel controller={rotationController} zoomController={zoomController} />

      <ContactShadows
        position={[0, -1.74, 0]}
        opacity={0.42}
        scale={9}
        blur={2.6}
        far={4.5}
        color="#00050a"
      />
      <Grid
        position={[0, -1.7, 0]}
        args={[20, 20]}
        cellSize={0.7}
        cellThickness={0.45}
        cellColor="#20313b"
        sectionSize={3.5}
        sectionThickness={0.7}
        sectionColor="#31515d"
        fadeDistance={14}
        fadeStrength={1.7}
        infiniteGrid
      />
    </>
  )
}
