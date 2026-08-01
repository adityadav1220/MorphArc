import { describe, expect, it } from 'vitest'
import { createHand } from '../test/handTrackingFactory'
import { getFingerMeasurement, getHandSize, landmarkDistance, normalizeByHandSize } from './geometry'

describe('gesture geometry', () => {
  it('calculates Euclidean landmark distance', () => {
    expect(landmarkDistance({ x: 0, y: 0 }, { x: 0.3, y: 0.4 })).toBeCloseTo(0.5)
  })

  it('normalizes finger distance by index-to-pinky palm width', () => {
    const near = getFingerMeasurement(createHand({
      handSize: 0.2,
      normalizedFingerDistance: 0.4,
    }))
    const far = getFingerMeasurement(createHand({
      handSize: 0.35,
      normalizedFingerDistance: 0.4,
    }))

    expect(near?.normalizedDistance).toBeCloseTo(0.4)
    expect(far?.normalizedDistance).toBeCloseTo(0.4)
    expect(near?.rawDistance).not.toBeCloseTo(far?.rawDistance ?? 0)
  })

  it('rejects zero, tiny, and non-finite normalization inputs', () => {
    expect(normalizeByHandSize(0.1, 0)).toBeNull()
    expect(normalizeByHandSize(0.1, 0.001)).toBeNull()
    expect(normalizeByHandSize(Number.NaN, 0.2)).toBeNull()
    expect(getHandSize(createHand({ handSize: 0.001 }))).toBeNull()
  })
})
