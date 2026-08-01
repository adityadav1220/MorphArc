import { describe, expect, it } from 'vitest'
import { dampValue } from './rotationMath'

describe('dampValue', () => {
  it('moves toward a target without overshooting', () => {
    const value = dampValue(0, 1, 10, 1 / 60, 0)
    expect(value).toBeGreaterThan(0)
    expect(value).toBeLessThan(1)
  })

  it('is frame-rate independent across an equal elapsed time', () => {
    const oneStep = dampValue(0, 1, 8, 1, 0)
    let manySteps = 0
    for (let index = 0; index < 60; index += 1) {
      manySteps = dampValue(manySteps, 1, 8, 1 / 60, 0)
    }
    expect(manySteps).toBeCloseTo(oneStep, 10)
  })

  it('snaps safely inside the configured threshold', () => {
    expect(dampValue(0.99999, 1, 10, 1 / 60, 0.001)).toBe(1)
  })
})
