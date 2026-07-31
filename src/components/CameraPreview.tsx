import { useEffect, useRef } from 'react'

interface CameraPreviewProps {
  stream: MediaStream
}

export function CameraPreview({ stream }: CameraPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    video.srcObject = stream

    return () => {
      if (video.srcObject === stream) video.srcObject = null
    }
  }, [stream])

  return (
    <video
      ref={videoRef}
      className="camera-preview"
      aria-label="Live camera preview"
      autoPlay
      playsInline
      muted
    />
  )
}
