import { describe, expect, it } from 'vitest'
import { ExponentialMovingAverage } from './smoothing'

describe('ExponentialMovingAverage', () => {
  it('initializes from the first valid sample', () => {
    const average = new ExponentialMovingAverage(0.25)
    expect(average.update(10)).toBe(10)
  })

  it('applies the configured weight to later samples', () => {
    const average = new ExponentialMovingAverage(0.25)
    average.update(10)
    expect(average.update(14)).toBe(11)
  })

  it('clears its history on reset', () => {
    const average = new ExponentialMovingAverage(0.25)
    average.update(10)
    average.reset()
    expect(average.current()).toBeNull()
    expect(average.update(20)).toBe(20)
  })
})
