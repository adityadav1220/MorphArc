import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'permission-denied'
  | 'not-found'
  | 'unsupported'
  | 'error'

export interface CameraController {
  status: CameraStatus
  stream: MediaStream | null
  message: string
  start: () => Promise<void>
  stop: () => void
}

const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30, max: 30 },
    facingMode: { ideal: 'user' },
  },
}

const STATUS_MESSAGES: Record<CameraStatus, string> = {
  idle: 'Camera is not connected.',
  requesting: 'Waiting for camera permission.',
  active: 'Camera is connected.',
  'permission-denied':
    'Camera access was denied. Allow camera access in your browser site controls, then retry.',
  'not-found': 'No usable camera was detected. Connect a camera and try again.',
  unsupported: 'Camera access is unavailable in this browser or context.',
  error: 'The camera could not be started. Check that it is available, then retry.',
}

function supportsCameraApi() {
  return (
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices !== undefined &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  )
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

function getErrorStatus(error: unknown): CameraStatus {
  if (!(error instanceof DOMException)) return 'error'

  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
    return 'permission-denied'
  }

  if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
    return 'not-found'
  }

  return 'error'
}

export function useCamera(): CameraController {
  const [status, setStatus] = useState<CameraStatus>(() =>
    supportsCameraApi() ? 'idle' : 'unsupported',
  )
  const [stream, setStream] = useState<MediaStream | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  const releaseCurrentStream = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    setStream(null)
  }, [])

  const stop = useCallback(() => {
    requestIdRef.current += 1
    releaseCurrentStream()

    if (mountedRef.current) {
      setStatus(supportsCameraApi() ? 'idle' : 'unsupported')
    }
  }, [releaseCurrentStream])

  const start = useCallback(async () => {
    requestIdRef.current += 1
    const requestId = requestIdRef.current
    releaseCurrentStream()

    if (!supportsCameraApi()) {
      if (mountedRef.current) setStatus('unsupported')
      return
    }

    setStatus('requesting')

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS)

      if (!mountedRef.current || requestId !== requestIdRef.current) {
        stopStream(nextStream)
        return
      }

      streamRef.current = nextStream
      setStream(nextStream)
      setStatus('active')
    } catch (error: unknown) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return

      const nextStatus = getErrorStatus(error)
      setStatus(nextStatus)

      if (import.meta.env.DEV && nextStatus === 'error') {
        console.error('Unable to start camera.', error)
      }
    }
  }, [releaseCurrentStream])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      stopStream(streamRef.current)
      streamRef.current = null
    }
  }, [])

  return {
    status,
    stream,
    message: STATUS_MESSAGES[status],
    start,
    stop,
  }
}
