// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HandTrackingResult } from '../hand-tracking/types'
import type {
  HandTrackingWorkerRequest,
  HandTrackingWorkerResponse,
} from '../hand-tracking/workerMessages'
import { useHandTracking } from './useHandTracking'

const EMPTY_RESULT: HandTrackingResult = {
  timestampMs: 100,
  inferenceDurationMs: 5,
  hands: [],
}

class MockWorker {
  static instances: MockWorker[] = []

  onmessage: ((event: MessageEvent<HandTrackingWorkerResponse>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  messages: HandTrackingWorkerRequest[] = []
  terminate = vi.fn()

  constructor() {
    MockWorker.instances.push(this)
  }

  postMessage(message: HandTrackingWorkerRequest) {
    this.messages.push(message)
  }

  emit(message: HandTrackingWorkerResponse) {
    this.onmessage?.({ data: message } as MessageEvent<HandTrackingWorkerResponse>)
  }
}

let animationFrameCallbacks = new Map<number, FrameRequestCallback>()
let nextAnimationFrameId = 1

function createVideo() {
  return {
    readyState: 4,
    videoWidth: 1280,
    videoHeight: 720,
    currentTime: 1,
  } as HTMLVideoElement
}

function latestWorker() {
  const worker = MockWorker.instances.at(-1)
  if (!worker) throw new Error('Expected a worker instance.')
  return worker
}

function sessionId(worker: MockWorker) {
  const initialization = worker.messages.find((message) => message.type === 'initialize')
  if (!initialization) throw new Error('Expected an initialization message.')
  return initialization.sessionId
}

async function runNextAnimationFrame(timestamp: number) {
  const entry = animationFrameCallbacks.entries().next().value
  if (!entry) throw new Error('Expected an animation frame callback.')
  const [id, callback] = entry
  animationFrameCallbacks.delete(id)
  await act(async () => {
    callback(timestamp)
    await Promise.resolve()
  })
}

describe('useHandTracking', () => {
  beforeEach(() => {
    MockWorker.instances = []
    animationFrameCallbacks = new Map()
    nextAnimationFrameId = 1
    vi.stubGlobal('Worker', MockWorker)
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
    vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => {
      const id = nextAnimationFrameId++
      animationFrameCallbacks.set(id, callback)
      return id
    }))
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => {
      animationFrameCallbacks.delete(id)
    }))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('starts idle and does not create a worker while the camera is inactive', () => {
    const onResult = vi.fn()
    const onClear = vi.fn()
    const { result } = renderHook(() =>
      useHandTracking({ active: false, video: null, onResult, onClear }),
    )

    expect(result.current.status).toBe('idle')
    expect(MockWorker.instances).toHaveLength(0)
  })

  it('reports unsupported browser primitives when the camera becomes active', () => {
    vi.stubGlobal('Worker', undefined)
    const onResult = vi.fn()
    const onClear = vi.fn()
    const video = createVideo()
    const { result } = renderHook(() =>
      useHandTracking({ active: true, video, onResult, onClear }),
    )

    expect(result.current.status).toBe('unsupported')
    expect(result.current.message).toContain('Web Worker')
  })

  it('loads a worker only after the camera and video are active', () => {
    const onResult = vi.fn()
    const onClear = vi.fn()
    const { result, rerender } = renderHook(
      ({ active, video }: { active: boolean; video: HTMLVideoElement | null }) =>
        useHandTracking({ active, video, onResult, onClear }),
      {
        initialProps: {
          active: false,
          video: null,
        } as { active: boolean; video: HTMLVideoElement | null },
      },
    )

    rerender({ active: true, video: createVideo() })

    expect(result.current.status).toBe('loading')
    expect(MockWorker.instances).toHaveLength(1)
    expect(latestWorker().messages[0]?.type).toBe('initialize')
  })

  it('allows only one inference in flight and resumes after a result', async () => {
    const video = createVideo()
    const onResult = vi.fn()
    const onClear = vi.fn()
    renderHook(() => useHandTracking({ active: true, video, onResult, onClear }))
    const worker = latestWorker()
    const activeSessionId = sessionId(worker)

    act(() => worker.emit({ type: 'ready', sessionId: activeSessionId }))
    await runNextAnimationFrame(100)
    const firstDetectCount = worker.messages.filter((message) => message.type === 'detect').length
    video.currentTime = 2
    await runNextAnimationFrame(200)

    expect(firstDetectCount).toBe(1)
    expect(worker.messages.filter((message) => message.type === 'detect')).toHaveLength(1)

    act(() => worker.emit({
      type: 'result',
      sessionId: activeSessionId,
      requestId: 1,
      result: EMPTY_RESULT,
    }))
    await runNextAnimationFrame(300)

    expect(worker.messages.filter((message) => message.type === 'detect')).toHaveLength(2)
  })

  it('ignores stale results and clears detection state after stopping', () => {
    const video = createVideo()
    const onResult = vi.fn()
    const onClear = vi.fn()
    const { result, rerender } = renderHook(
      ({ active }: { active: boolean }) =>
        useHandTracking({ active, video: active ? video : null, onResult, onClear }),
      { initialProps: { active: true } },
    )
    const worker = latestWorker()
    const activeSessionId = sessionId(worker)
    const handResult: HandTrackingResult = {
      ...EMPTY_RESULT,
      hands: [{
        index: 0,
        handedness: 'left',
        handednessConfidence: 0.9,
        landmarks: [],
      }],
    }

    act(() => worker.emit({ type: 'result', sessionId: activeSessionId, requestId: 1, result: handResult }))
    expect(result.current.summary.count).toBe(1)

    rerender({ active: false })
    act(() => worker.emit({ type: 'result', sessionId: activeSessionId, requestId: 2, result: handResult }))

    expect(result.current.status).toBe('idle')
    expect(result.current.summary.count).toBe(0)
    expect(onResult).toHaveBeenCalledOnce()
    expect(onClear).toHaveBeenCalled()
  })

  it('ignores results from a worker replaced by a restarted session', () => {
    const onResult = vi.fn()
    const onClear = vi.fn()
    const firstVideo = createVideo()
    const secondVideo = createVideo()
    const { result, rerender } = renderHook(
      ({ video }: { video: HTMLVideoElement }) =>
        useHandTracking({ active: true, video, onResult, onClear }),
      { initialProps: { video: firstVideo } },
    )
    const firstWorker = latestWorker()
    const firstSessionId = sessionId(firstWorker)

    rerender({ video: secondVideo })
    expect(MockWorker.instances).toHaveLength(2)

    act(() => firstWorker.emit({
      type: 'result',
      sessionId: firstSessionId,
      requestId: 1,
      result: {
        ...EMPTY_RESULT,
        hands: [{
          index: 0,
          handedness: 'right',
          handednessConfidence: 0.95,
          landmarks: [],
        }],
      },
    }))

    expect(result.current.summary.count).toBe(0)
    expect(onResult).not.toHaveBeenCalled()
  })

  it('surfaces worker initialization errors without affecting the camera owner', () => {
    const onResult = vi.fn()
    const onClear = vi.fn()
    const video = createVideo()
    const { result } = renderHook(() =>
      useHandTracking({ active: true, video, onResult, onClear }),
    )
    const worker = latestWorker()

    act(() => worker.emit({
      type: 'error',
      sessionId: sessionId(worker),
      phase: 'initialization',
      message: 'The hand-tracking model could not be loaded.',
    }))

    expect(result.current.status).toBe('error')
    expect(result.current.message).toContain('model could not be loaded')
  })

  it('disposes and terminates the worker during cleanup', () => {
    vi.useFakeTimers()
    const onResult = vi.fn()
    const onClear = vi.fn()
    const { unmount } = renderHook(() =>
      useHandTracking({ active: true, video: createVideo(), onResult, onClear }),
    )
    const worker = latestWorker()
    const activeSessionId = sessionId(worker)

    unmount()

    expect(worker.messages).toContainEqual({ type: 'dispose', sessionId: activeSessionId })
    vi.runAllTimers()
    expect(worker.terminate).toHaveBeenCalledOnce()
  })

  it('sends no new frames after cleanup', async () => {
    const onResult = vi.fn()
    const onClear = vi.fn()
    const { unmount } = renderHook(() =>
      useHandTracking({ active: true, video: createVideo(), onResult, onClear }),
    )
    const worker = latestWorker()
    const activeSessionId = sessionId(worker)
    act(() => worker.emit({ type: 'ready', sessionId: activeSessionId }))
    unmount()

    const detectCount = worker.messages.filter((message) => message.type === 'detect').length
    for (const callback of animationFrameCallbacks.values()) callback(100)
    await waitFor(() => {
      expect(worker.messages.filter((message) => message.type === 'detect')).toHaveLength(detectCount)
    })
  })
})
