import { useCallback, useEffect, useRef } from 'react'

interface CameraPreviewProps {
  stream: MediaStream
  onVideoElement: (video: HTMLVideoElement | null) => void
}

export function CameraPreview({ stream, onVideoElement }: CameraPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const setVideoRef = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video
    onVideoElement(video)
  }, [onVideoElement])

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
      ref={setVideoRef}
      className="camera-preview"
      aria-label="Live camera preview"
      autoPlay
      playsInline
      muted
    />
  )
}
