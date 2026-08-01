import { useCallback, useEffect, useRef, useState } from 'react'
import { getHandTrackingAssetUrls, HAND_TRACKING_CONFIG } from '../hand-tracking/config'
import type {
  HandTrackingStatus,
  HandTrackingSummary,
  HandTrackingResult,
} from '../hand-tracking/types'
import type {
  HandTrackingWorkerRequest,
  HandTrackingWorkerResponse,
} from '../hand-tracking/workerMessages'

const EMPTY_SUMMARY: HandTrackingSummary = { count: 0, handedness: [] }

const STATUS_MESSAGES: Record<HandTrackingStatus, string> = {
  idle: 'Waiting for camera.',
  loading: 'Loading hand model…',
  ready: 'Hand tracker ready. Hold one or both hands inside the camera frame.',
  tracking: 'Hand tracking is active.',
  error: 'Hand tracking is unavailable. The camera can still be used.',
  unsupported: 'Hand tracking requires Web Worker and ImageBitmap support.',
}

interface UseHandTrackingOptions {
  active: boolean
  video: HTMLVideoElement | null
  onResult: (result: HandTrackingResult) => void
  onClear: () => void
}

export interface HandTrackingController {
  status: HandTrackingStatus
  message: string
  summary: HandTrackingSummary
  retry: () => void
}

function supportsHandTracking() {
  return (
    typeof Worker !== 'undefined' &&
    typeof createImageBitmap === 'function' &&
    typeof requestAnimationFrame === 'function'
  )
}

function summaryKey(summary: HandTrackingSummary) {
  return `${summary.count}:${summary.handedness.join(',')}`
}

export function useHandTracking({
  active,
  video,
  onResult,
  onClear,
}: UseHandTrackingOptions): HandTrackingController {
  const [status, setStatus] = useState<HandTrackingStatus>('idle')
  const [message, setMessage] = useState(STATUS_MESSAGES.idle)
  const [summary, setSummary] = useState<HandTrackingSummary>(EMPTY_SUMMARY)
  const [retryToken, setRetryToken] = useState(0)
  const sessionIdRef = useRef(0)
  const summaryKeyRef = useRef(summaryKey(EMPTY_SUMMARY))

  const retry = useCallback(() => setRetryToken((token) => token + 1), [])

  useEffect(() => {
    if (!active) {
      sessionIdRef.current += 1
      summaryKeyRef.current = summaryKey(EMPTY_SUMMARY)
      setStatus('idle')
      setMessage(STATUS_MESSAGES.idle)
      setSummary(EMPTY_SUMMARY)
      onClear()
      return
    }

    if (!video) {
      setStatus('loading')
      setMessage(STATUS_MESSAGES.loading)
      onClear()
      return
    }

    if (!supportsHandTracking()) {
      setStatus('unsupported')
      setMessage(STATUS_MESSAGES.unsupported)
      setSummary(EMPTY_SUMMARY)
      onClear()
      return
    }

    const sessionId = ++sessionIdRef.current
    let worker: Worker

    try {
      worker = new Worker(new URL('../workers/handTracking.worker.ts', import.meta.url), {
        type: 'module',
        name: `morpharc-hand-tracking-${sessionId}`,
      })
    } catch (error: unknown) {
      console.error('Unable to create the hand-tracking worker.', error)
      setStatus('error')
      setMessage(STATUS_MESSAGES.error)
      onClear()
      return
    }

    let disposed = false
    let initialized = false
    let failed = false
    let inferenceInFlight = false
    let requestId = 0
    let animationFrameId = 0
    let lastCaptureAt = 0
    let lastVideoTime = -1
    let pendingBitmap: ImageBitmap | null = null
    const frameInterval = 1000 / HAND_TRACKING_CONFIG.targetFramesPerSecond

    summaryKeyRef.current = summaryKey(EMPTY_SUMMARY)
    setSummary(EMPTY_SUMMARY)
    setStatus('loading')
    setMessage(STATUS_MESSAGES.loading)
    onClear()

    const updateSummary = (result: HandTrackingResult) => {
      const nextSummary: HandTrackingSummary = {
        count: result.hands.length,
        handedness: result.hands.map((hand) => hand.handedness),
      }
      const nextKey = summaryKey(nextSummary)

      if (nextKey !== summaryKeyRef.current) {
        summaryKeyRef.current = nextKey
        setSummary(nextSummary)
      }
    }

    const fail = (nextMessage: string, technicalError?: unknown) => {
      if (disposed || failed) return
      failed = true
      inferenceInFlight = false
      setStatus('error')
      setMessage(nextMessage || STATUS_MESSAGES.error)
      setSummary(EMPTY_SUMMARY)
      onClear()

      if (technicalError !== undefined) {
        console.error('Hand tracking stopped.', technicalError)
      }
    }

    const captureFrame = async (now: number) => {
      animationFrameId = requestAnimationFrame((timestamp) => void captureFrame(timestamp))

      if (
        disposed ||
        failed ||
        !initialized ||
        inferenceInFlight ||
        now - lastCaptureAt < frameInterval ||
        video.readyState < 2 ||
        video.videoWidth === 0 ||
        video.videoHeight === 0 ||
        video.currentTime === lastVideoTime
      ) {
        return
      }

      inferenceInFlight = true
      lastCaptureAt = now
      lastVideoTime = video.currentTime

      try {
        const bitmap = await createImageBitmap(video)

        if (disposed || failed || sessionId !== sessionIdRef.current) {
          bitmap.close()
          inferenceInFlight = false
          return
        }

        pendingBitmap = bitmap
        requestId += 1
        const timestampMs = Math.max(now, lastCaptureAt)
        const request: HandTrackingWorkerRequest = {
          type: 'detect',
          sessionId,
          requestId,
          timestampMs,
          frame: bitmap,
        }
        worker.postMessage(request, [bitmap])
        pendingBitmap = null
      } catch (error: unknown) {
        pendingBitmap?.close()
        pendingBitmap = null
        fail('A camera frame could not be prepared for hand tracking.', error)
      }
    }

    worker.onmessage = (event: MessageEvent<HandTrackingWorkerResponse>) => {
      const response = event.data
      if (response.sessionId !== sessionId || disposed) return

      if (response.type === 'ready') {
        initialized = true
        setStatus('ready')
        setMessage(STATUS_MESSAGES.ready)
        return
      }

      if (response.type === 'result') {
        inferenceInFlight = false
        onResult(response.result)
        updateSummary(response.result)
        setStatus('tracking')
        setMessage(STATUS_MESSAGES.tracking)
        return
      }

      if (response.type === 'error') {
        fail(response.message)
      }
    }

    worker.onerror = (event) => {
      fail(STATUS_MESSAGES.error, event.error ?? event.message)
    }

    const { modelUrl, wasmBaseUrl } = getHandTrackingAssetUrls()
    const initializeRequest: HandTrackingWorkerRequest = {
      type: 'initialize',
      sessionId,
      modelUrl,
      wasmBaseUrl,
      config: {
        maxHands: HAND_TRACKING_CONFIG.maxHands,
        minHandDetectionConfidence: HAND_TRACKING_CONFIG.minHandDetectionConfidence,
        minHandPresenceConfidence: HAND_TRACKING_CONFIG.minHandPresenceConfidence,
        minTrackingConfidence: HAND_TRACKING_CONFIG.minTrackingConfidence,
      },
    }
    worker.postMessage(initializeRequest)
    animationFrameId = requestAnimationFrame((timestamp) => void captureFrame(timestamp))

    return () => {
      disposed = true
      sessionIdRef.current += 1
      cancelAnimationFrame(animationFrameId)
      pendingBitmap?.close()
      pendingBitmap = null
      onClear()

      const terminateWorker = () => worker.terminate()
      const terminationFallback = window.setTimeout(terminateWorker, 250)
      worker.onmessage = (event: MessageEvent<HandTrackingWorkerResponse>) => {
        if (event.data.type === 'disposed' && event.data.sessionId === sessionId) {
          window.clearTimeout(terminationFallback)
          terminateWorker()
        }
      }
      worker.postMessage({ type: 'dispose', sessionId } satisfies HandTrackingWorkerRequest)
    }
  }, [active, onClear, onResult, retryToken, video])

  return { status, message, summary, retry }
}
