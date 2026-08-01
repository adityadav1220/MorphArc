export function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

export function dampValue(
  current: number,
  target: number,
  strength: number,
  deltaSeconds: number,
  snapThreshold: number,
) {
  if (![current, target, strength, deltaSeconds, snapThreshold].every(Number.isFinite)) {
    return current
  }

  const difference = target - current
  if (Math.abs(difference) <= snapThreshold) return target
  const factor = 1 - Math.exp(-Math.max(0, strength) * Math.max(0, deltaSeconds))
  return current + difference * factor
}
