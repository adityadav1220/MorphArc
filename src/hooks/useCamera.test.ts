// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCamera } from './useCamera'

const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')

function setGetUserMedia(getUserMedia?: MediaDevices['getUserMedia']) {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: getUserMedia ? { getUserMedia } : undefined,
  })
}

function createMockStream(trackCount = 2) {
  const stops = Array.from({ length: trackCount }, () => vi.fn())
  const tracks = stops.map((stop) => ({ stop }) as unknown as MediaStreamTrack)
  const stream = { getTracks: () => tracks } as unknown as MediaStream

  return { stream, stops }
}

describe('useCamera', () => {
  beforeEach(() => {
    setGetUserMedia(vi.fn())
  })

  afterAll(() => {
    if (originalMediaDevices) {
      Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices)
    } else {
      Reflect.deleteProperty(navigator, 'mediaDevices')
    }
  })

  it('starts in the idle state when the camera API is available', () => {
    const { result } = renderHook(() => useCamera())

    expect(result.current.status).toBe('idle')
    expect(result.current.stream).toBeNull()
  })

  it('activates after a successful video-only camera request', async () => {
    const { stream } = createMockStream()
    const getUserMedia = vi.fn().mockResolvedValue(stream)
    setGetUserMedia(getUserMedia)
    const { result } = renderHook(() => useCamera())

    await act(() => result.current.start())

    expect(result.current.status).toBe('active')
    expect(result.current.stream).toBe(stream)
    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({ audio: false, video: expect.any(Object) }),
    )
  })

  it('maps denied permission to a helpful state', async () => {
    setGetUserMedia(
      vi.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError')),
    )
    const { result } = renderHook(() => useCamera())

    await act(() => result.current.start())

    expect(result.current.status).toBe('permission-denied')
    expect(result.current.message).toContain('browser site controls')
  })

  it('distinguishes a missing camera from denied permission', async () => {
    setGetUserMedia(
      vi.fn().mockRejectedValue(new DOMException('No camera', 'NotFoundError')),
    )
    const { result } = renderHook(() => useCamera())

    await act(() => result.current.start())

    expect(result.current.status).toBe('not-found')
  })

  it('reports unsupported environments without requesting access', () => {
    setGetUserMedia()
    const { result } = renderHook(() => useCamera())

    expect(result.current.status).toBe('unsupported')
  })

  it('stops every track and returns to idle', async () => {
    const { stream, stops } = createMockStream(3)
    setGetUserMedia(vi.fn().mockResolvedValue(stream))
    const { result } = renderHook(() => useCamera())
    await act(() => result.current.start())

    act(() => result.current.stop())

    expect(stops).toEqual([expect.any(Function), expect.any(Function), expect.any(Function)])
    stops.forEach((stop) => expect(stop).toHaveBeenCalledOnce())
    expect(result.current.status).toBe('idle')
    expect(result.current.stream).toBeNull()
  })

  it('stops active tracks when its owner unmounts', async () => {
    const { stream, stops } = createMockStream()
    setGetUserMedia(vi.fn().mockResolvedValue(stream))
    const { result, unmount } = renderHook(() => useCamera())
    await act(() => result.current.start())

    unmount()

    stops.forEach((stop) => expect(stop).toHaveBeenCalledOnce())
  })

  it('stops a late stream after a pending request is cancelled', async () => {
    const { stream, stops } = createMockStream(1)
    let resolveRequest: ((value: MediaStream) => void) | undefined
    const pendingRequest = new Promise<MediaStream>((resolve) => {
      resolveRequest = resolve
    })
    setGetUserMedia(vi.fn().mockReturnValue(pendingRequest))
    const { result } = renderHook(() => useCamera())

    act(() => {
      void result.current.start()
    })
    act(() => result.current.stop())
    await act(async () => resolveRequest?.(stream))

    await waitFor(() => expect(stops[0]).toHaveBeenCalledOnce())
    expect(result.current.status).toBe('idle')
    expect(result.current.stream).toBeNull()
  })
})
