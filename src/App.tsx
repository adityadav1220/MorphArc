import { useEffect, useMemo, useRef } from 'react'
import './App.css'
import { Experience, type ExperienceHandle } from './components/Experience'
import { InterfaceOverlay } from './components/InterfaceOverlay'
import { useCamera } from './hooks/useCamera'
import { GestureEngine } from './gestures/GestureEngine'
import { GestureRotationController } from './model-interaction/GestureRotationController'
import { GestureZoomController } from './model-interaction/GestureZoomController'

function App() {
  const experienceRef = useRef<ExperienceHandle>(null)
  const camera = useCamera()
  const gestureEngine = useMemo(() => new GestureEngine(), [])
  const rotationController = useMemo(() => new GestureRotationController(), [])
  const zoomController = useMemo(() => new GestureZoomController(), [])

  useEffect(() => rotationController.connect(gestureEngine), [gestureEngine, rotationController])
  useEffect(() => zoomController.connect(gestureEngine), [gestureEngine, zoomController])

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="#viewer" aria-label="MorphArc home">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <span className="brand-copy">
            <span className="brand-name">MorphArc</span>
            <span className="brand-tagline">Explore 3D with your hands</span>
          </span>
        </a>
      </header>

      <section id="viewer" className="viewer" aria-label="Interactive 3D viewer">
        <Experience ref={experienceRef} rotationController={rotationController} zoomController={zoomController} />
      </section>

      <InterfaceOverlay
        camera={camera}
        gestureEngine={gestureEngine}
        rotationController={rotationController}
        zoomController={zoomController}
        onReset={() => experienceRef.current?.resetView()}
      />
    </main>
  )
}

export default App
