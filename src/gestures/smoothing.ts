export class ExponentialMovingAverage {
  private value: number | null = null
  private readonly alpha: number

  constructor(alpha: number) {
    if (!Number.isFinite(alpha) || alpha <= 0 || alpha > 1) {
      throw new RangeError('EMA alpha must be greater than 0 and at most 1.')
    }
    this.alpha = alpha
  }

  update(sample: number) {
    if (!Number.isFinite(sample)) return this.value

    this.value = this.value === null
      ? sample
      : this.alpha * sample + (1 - this.alpha) * this.value
    return this.value
  }

  current() {
    return this.value
  }

  reset() {
    this.value = null
  }
}
