import type { HandTrackingResult } from './types'

export interface HandTrackingWorkerConfig {
  maxHands: number
  minHandDetectionConfidence: number
  minHandPresenceConfidence: number
  minTrackingConfidence: number
}

export type HandTrackingWorkerRequest =
  | {
      type: 'initialize'
      sessionId: number
      modelUrl: string
      wasmBaseUrl: string
      config: HandTrackingWorkerConfig
    }
  | {
      type: 'detect'
      sessionId: number
      requestId: number
      timestampMs: number
      frame: ImageBitmap
    }
  | { type: 'dispose'; sessionId: number }

export type HandTrackingWorkerResponse =
  | { type: 'ready'; sessionId: number }
  | {
      type: 'result'
      sessionId: number
      requestId: number
      result: HandTrackingResult
    }
  | {
      type: 'error'
      sessionId: number
      requestId?: number
      phase: 'initialization' | 'detection'
      message: string
    }
  | { type: 'disposed'; sessionId: number }
