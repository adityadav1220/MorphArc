interface InterfaceOverlayProps {
  onReset: () => void
}

const statuses = [
  '3D Viewer: Ready',
  'Camera: Not connected',
  'Gesture control: Coming next',
]

export function InterfaceOverlay({ onReset }: InterfaceOverlayProps) {
  return (
    <>
      <aside className="status-panel" aria-label="Viewer status">
        <ul className="status-list">
          {statuses.map((status) => (
            <li className="status-item" key={status}>
              <span className="status-dot" aria-hidden="true" />
              {status}
            </li>
          ))}
        </ul>
      </aside>

      <div className="controls-bar">
        <p className="interaction-hint">Drag to rotate · Scroll to zoom</p>
        <button className="reset-button" type="button" onClick={onReset}>
          Reset View
        </button>
      </div>
    </>
  )
}
