/// <reference lib="webworker" />

import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { normalizeHandResult } from '../hand-tracking/normalizeResult'
import type {
  HandTrackingWorkerRequest,
  HandTrackingWorkerResponse,
} from '../hand-tracking/workerMessages'

const workerScope: DedicatedWorkerGlobalScope = self as DedicatedWorkerGlobalScope
let handLandmarker: HandLandmarker | null = null
let activeSessionId = 0

function postResponse(response: HandTrackingWorkerResponse) {
  workerScope.postMessage(response)
}

function getSafeErrorMessage(phase: 'initialization' | 'detection') {
  return phase === 'initialization'
    ? 'The hand-tracking model could not be loaded.'
    : 'Hand tracking stopped after an inference error.'
}

async function initialize(message: Extract<HandTrackingWorkerRequest, { type: 'initialize' }>) {
  activeSessionId = message.sessionId
  handLandmarker?.close()
  handLandmarker = null

  try {
    const fileset = await FilesetResolver.forVisionTasks(message.wasmBaseUrl, true)
    const detector = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: message.modelUrl,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numHands: message.config.maxHands,
      minHandDetectionConfidence: message.config.minHandDetectionConfidence,
      minHandPresenceConfidence: message.config.minHandPresenceConfidence,
      minTrackingConfidence: message.config.minTrackingConfidence,
    })

    if (message.sessionId !== activeSessionId) {
      detector.close()
      return
    }

    handLandmarker = detector
    postResponse({ type: 'ready', sessionId: message.sessionId })
  } catch (error: unknown) {
    console.error('Hand Landmarker initialization failed.', error)
    postResponse({
      type: 'error',
      sessionId: message.sessionId,
      phase: 'initialization',
      message: getSafeErrorMessage('initialization'),
    })
  }
}

function detect(message: Extract<HandTrackingWorkerRequest, { type: 'detect' }>) {
  try {
    if (!handLandmarker || message.sessionId !== activeSessionId) return

    const startedAt = performance.now()
    const result = handLandmarker.detectForVideo(message.frame, message.timestampMs)
    const inferenceDurationMs = performance.now() - startedAt

    postResponse({
      type: 'result',
      sessionId: message.sessionId,
      requestId: message.requestId,
      result: normalizeHandResult(result, message.timestampMs, inferenceDurationMs),
    })
  } catch (error: unknown) {
    console.error('Hand Landmarker inference failed.', error)
    postResponse({
      type: 'error',
      sessionId: message.sessionId,
      requestId: message.requestId,
      phase: 'detection',
      message: getSafeErrorMessage('detection'),
    })
  } finally {
    message.frame.close()
  }
}

function dispose(sessionId: number) {
  if (sessionId === activeSessionId) {
    activeSessionId += 1
    handLandmarker?.close()
    handLandmarker = null
  }

  postResponse({ type: 'disposed', sessionId })
}

workerScope.onmessage = (event: MessageEvent<HandTrackingWorkerRequest>) => {
  const message = event.data

  if (message.type === 'initialize') void initialize(message)
  if (message.type === 'detect') detect(message)
  if (message.type === 'dispose') dispose(message.sessionId)
}
