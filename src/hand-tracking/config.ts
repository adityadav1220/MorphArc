export const HAND_TRACKING_CONFIG = {
  maxHands: 2,
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
  targetFramesPerSecond: 18,
} as const

export function getHandTrackingAssetUrls() {
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin)

  return {
    modelUrl: new URL('models/hand_landmarker.task', baseUrl).href,
    wasmBaseUrl: new URL('wasm/', baseUrl).href,
  }
}
