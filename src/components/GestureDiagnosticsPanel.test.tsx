// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GestureEngine } from '../gestures/GestureEngine'
import { createHand, createTrackingResult } from '../test/handTrackingFactory'
import { GestureDiagnosticsPanel } from './GestureDiagnosticsPanel'

describe('GestureDiagnosticsPanel', () => {
  it('renders labels that match interpreted gesture states', () => {
    const engine = new GestureEngine()
    const left = createHand({ handedness: 'left', normalizedFingerDistance: 0.25 })
    const right = createHand({ handedness: 'right', normalizedFingerDistance: 0.7 })
    engine.process(createTrackingResult(1, [left, right]))
    engine.process(createTrackingResult(2, [left, right]))

    render(<GestureDiagnosticsPanel engine={engine} />)

    expect(screen.getByText('Rotation pinch')).toBeTruthy()
    expect(screen.getByText('Active')).toBeTruthy()
    expect(screen.getAllByText('Detected')).toHaveLength(2)
    expect(screen.getByText('Left pinch controls model rotation · Right-hand zoom is diagnostics-only')).toBeTruthy()
  })
})
