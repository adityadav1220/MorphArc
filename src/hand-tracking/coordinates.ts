import type { HandLandmark } from './types'

export interface PreviewDimensions {
  containerWidth: number
  containerHeight: number
  videoWidth: number
  videoHeight: number
}

export interface CanvasPoint {
  x: number
  y: number
}

export function mapMirroredLandmarkToPreview(
  landmark: Pick<HandLandmark, 'x' | 'y'>,
  dimensions: PreviewDimensions,
): CanvasPoint {
  const { containerWidth, containerHeight, videoWidth, videoHeight } = dimensions

  if (containerWidth <= 0 || containerHeight <= 0 || videoWidth <= 0 || videoHeight <= 0) {
    return { x: 0, y: 0 }
  }

  const coverScale = Math.max(containerWidth / videoWidth, containerHeight / videoHeight)
  const renderedWidth = videoWidth * coverScale
  const renderedHeight = videoHeight * coverScale
  const offsetX = (containerWidth - renderedWidth) / 2
  const offsetY = (containerHeight - renderedHeight) / 2

  return {
    x: offsetX + (1 - landmark.x) * renderedWidth,
    y: offsetY + landmark.y * renderedHeight,
  }
}
