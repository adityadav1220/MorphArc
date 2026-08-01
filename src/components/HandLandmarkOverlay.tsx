import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { HAND_CONNECTIONS } from '../hand-tracking/connections'
import { mapMirroredLandmarkToPreview } from '../hand-tracking/coordinates'
import type { HandTrackingResult } from '../hand-tracking/types'

export interface HandLandmarkOverlayHandle {
  draw: (result: HandTrackingResult) => void
  clear: () => void
}

interface HandLandmarkOverlayProps {
  video: HTMLVideoElement | null
}

const HAND_COLORS = [
  { line: 'rgba(122, 234, 213, 0.78)', point: '#b9fff1' },
  { line: 'rgba(129, 164, 255, 0.78)', point: '#d0ddff' },
] as const

export const HandLandmarkOverlay = forwardRef<HandLandmarkOverlayHandle, HandLandmarkOverlayProps>(
  function HandLandmarkOverlay({ video }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const latestResultRef = useRef<HandTrackingResult | null>(null)

    const render = useCallback((result: HandTrackingResult | null) => {
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')
      if (!canvas || !context) return

      const bounds = canvas.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      const pixelWidth = Math.max(1, Math.round(bounds.width * pixelRatio))
      const pixelHeight = Math.max(1, Math.round(bounds.height * pixelRatio))

      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }

      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, bounds.width, bounds.height)

      if (!result || result.hands.length === 0 || !video) return

      const dimensions = {
        containerWidth: bounds.width,
        containerHeight: bounds.height,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
      }

      result.hands.forEach((hand, handIndex) => {
        const colors = HAND_COLORS[handIndex % HAND_COLORS.length]
        const points = hand.landmarks.map((landmark) =>
          mapMirroredLandmarkToPreview(landmark, dimensions),
        )

        context.lineWidth = 1.35
        context.lineCap = 'round'
        context.lineJoin = 'round'
        context.strokeStyle = colors.line

        HAND_CONNECTIONS.forEach(([startIndex, endIndex]) => {
          const start = points[startIndex]
          const end = points[endIndex]
          if (!start || !end) return

          context.beginPath()
          context.moveTo(start.x, start.y)
          context.lineTo(end.x, end.y)
          context.stroke()
        })

        context.fillStyle = colors.point
        points.forEach((point, pointIndex) => {
          context.beginPath()
          context.arc(point.x, point.y, pointIndex === 0 ? 2.8 : 2.1, 0, Math.PI * 2)
          context.fill()
        })
      })
    }, [video])

    useImperativeHandle(ref, () => ({
      draw: (result) => {
        latestResultRef.current = result
        render(result)
      },
      clear: () => {
        latestResultRef.current = null
        render(null)
      },
    }))

    useLayoutEffect(() => {
      const canvas = canvasRef.current
      if (!canvas || typeof ResizeObserver === 'undefined') return

      const observer = new ResizeObserver(() => render(latestResultRef.current))
      observer.observe(canvas)
      return () => observer.disconnect()
    }, [render])

    return <canvas ref={canvasRef} className="hand-overlay" aria-hidden="true" />
  },
)
