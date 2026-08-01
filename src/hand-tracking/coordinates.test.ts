import { describe, expect, it } from 'vitest'
import { mapMirroredLandmarkToPreview } from './coordinates'

describe('mapMirroredLandmarkToPreview', () => {
  it('mirrors the horizontal landmark coordinate exactly once', () => {
    const point = mapMirroredLandmarkToPreview(
      { x: 0.2, y: 0.25 },
      { containerWidth: 640, containerHeight: 360, videoWidth: 1280, videoHeight: 720 },
    )

    expect(point.x).toBeCloseTo(512)
    expect(point.y).toBeCloseTo(90)
  })

  it('accounts for vertical cropping from object-fit cover', () => {
    const point = mapMirroredLandmarkToPreview(
      { x: 0.25, y: 0 },
      { containerWidth: 640, containerHeight: 360, videoWidth: 640, videoHeight: 480 },
    )

    expect(point.x).toBeCloseTo(480)
    expect(point.y).toBeCloseTo(-60)
  })

  it('accounts for horizontal cropping in a narrow preview', () => {
    const point = mapMirroredLandmarkToPreview(
      { x: 0.5, y: 0.5 },
      { containerWidth: 240, containerHeight: 360, videoWidth: 1280, videoHeight: 720 },
    )

    expect(point.x).toBeCloseTo(120)
    expect(point.y).toBeCloseTo(180)
  })
})
