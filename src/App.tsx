import { useRef } from 'react'
import './App.css'
import { Experience, type ExperienceHandle } from './components/Experience'
import { InterfaceOverlay } from './components/InterfaceOverlay'
import { useCamera } from './hooks/useCamera'

function App() {
  const experienceRef = useRef<ExperienceHandle>(null)
  const camera = useCamera()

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
        <Experience ref={experienceRef} />
      </section>

      <InterfaceOverlay
        camera={camera}
        onReset={() => experienceRef.current?.resetView()}
      />
    </main>
  )
}

export default App
