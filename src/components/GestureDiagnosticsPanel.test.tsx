// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GestureEngine } from '../gestures/GestureEngine'
import { createHand, createTrackingResult } from '../test/handTrackingFactory'
import { GestureDiagnosticsPanel } from './GestureDiagnosticsPanel'
import { GestureZoomController } from '../model-interaction/GestureZoomController'

describe('GestureDiagnosticsPanel', () => {
  it('renders labels that match interpreted gesture states', () => {
    const engine = new GestureEngine()
    const left = createHand({ handedness: 'left', normalizedFingerDistance: 0.25 })
    const right = createHand({ handedness: 'right', normalizedFingerDistance: 0.7 })
    engine.process(createTrackingResult(1, [left, right]))
    engine.process(createTrackingResult(2, [left, right]))
    const zoomController = new GestureZoomController()
    zoomController.connect(engine)

    render(<GestureDiagnosticsPanel engine={engine} zoomController={zoomController} />)

    expect(screen.getByText('Rotation pinch')).toBeTruthy()
    expect(screen.getByText('Active')).toBeTruthy()
    expect(screen.getAllByText('Detected')).toHaveLength(2)
    expect(screen.getByText('Ready')).toBeTruthy()
    expect(screen.getByText('Move right thumb and index finger apart or together to zoom')).toBeTruthy()
  })
})
