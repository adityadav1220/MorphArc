import { describe, expect, it } from 'vitest'
import { normalizeHandResult } from './normalizeResult'

const LANDMARK = { x: 0.1, y: 0.2, z: -0.03, visibility: 0.9 }

describe('normalizeHandResult', () => {
  it('normalizes hand count, handedness, confidence, and landmarks', () => {
    const result = normalizeHandResult(
      {
        landmarks: [[LANDMARK], [{ ...LANDMARK, x: 0.8 }]],
        handedness: [
          [{ categoryName: 'Left', score: 0.97, index: 0, displayName: '' }],
          [{ categoryName: 'Right', score: 0.93, index: 1, displayName: '' }],
        ],
      },
      120,
      8.5,
    )

    expect(result).toEqual({
      timestampMs: 120,
      inferenceDurationMs: 8.5,
      hands: [
        {
          index: 0,
          handedness: 'left',
          handednessConfidence: 0.97,
          landmarks: [{ x: 0.1, y: 0.2, z: -0.03 }],
        },
        {
          index: 1,
          handedness: 'right',
          handednessConfidence: 0.93,
          landmarks: [{ x: 0.8, y: 0.2, z: -0.03 }],
        },
      ],
    })
  })

  it('uses unknown handedness when MediaPipe provides no category', () => {
    const result = normalizeHandResult(
      { landmarks: [[LANDMARK]], handedness: [[]] },
      1,
      2,
    )

    expect(result.hands[0]?.handedness).toBe('unknown')
    expect(result.hands[0]?.handednessConfidence).toBe(0)
  })

  it('limits normalized output to two hands', () => {
    const result = normalizeHandResult(
      {
        landmarks: [[LANDMARK], [LANDMARK], [LANDMARK]],
        handedness: [[], [], []],
      },
      1,
      2,
    )

    expect(result.hands).toHaveLength(2)
  })
})
