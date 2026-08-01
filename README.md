# MorphArc

**Explore 3D with your hands**

MorphArc is the foundation of a browser-based application for exploring and manipulating 3D models with intuitive hand gestures detected through a webcam.

## Current capabilities

- Responsive, full-screen 3D viewer
- Interactive Three.js scene rendered through React Three Fiber
- Mouse drag orbit controls and bounded scroll zoom
- Reliable camera reset without reloading the page
- Explicit camera permission request with a mirrored live webcam preview
- Manual camera stop and retry controls with clear lifecycle status
- Real-time MediaPipe Hand Landmarker inference in a dedicated Web Worker
- Mirrored landmark skeleton overlay for up to two hands
- Live hand count and left/right handedness reporting
- Geometry-based left-pinch and right-finger-distance diagnostics
- Hand-size normalization, hysteresis, dead zones, and EMA-smoothed signals
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Left-hand movement for model rotation
- Right-hand pinch gestures for zoom
- Gestures for selecting, moving, resetting, and inspecting model components
- User-supplied 3D model support

Hand-controlled model interaction, MediaPipe Gesture Recognizer, and custom model uploads are **not implemented**. Mouse controls remain the only way to manipulate the 3D view.

## Technology stack

- React
- TypeScript (strict mode)
- Vite
- Three.js
- React Three Fiber
- Drei
- MediaPipe Tasks Vision 1.0.1
- Vitest and React Testing Library

## Local development

Requires a current Node.js LTS release and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Drag to rotate the view, scroll to zoom, and use **Reset View** to restore the initial camera position.

### Using the camera

1. Select **Enable Camera**. MorphArc will then ask the browser for video-only camera permission.
2. Allow access through the browser permission prompt to see a mirrored live preview. The hand model then loads locally and tracking begins automatically.
3. Select **Stop Camera** to release every active camera track and clear the preview.
4. If access is denied or no camera is available, follow the status message and use **Retry** after resolving the issue.

Camera permission is required for the preview. Deployed sites generally need HTTPS for browser camera access; `localhost` is treated as a secure context for local development.

### Privacy

Camera access remains user initiated. The current implementation displays the local camera stream only inside your browser and sends selected frames only to a local Web Worker for MediaPipe inference. MorphArc does not intentionally upload, record, transmit, or store video frames, and it never requests microphone access. Selecting **Stop Camera** stops every media track and stops the tracking worker.

## Hand tracking architecture

- [`@mediapipe/tasks-vision`](https://www.npmjs.com/package/@mediapipe/tasks-vision) is pinned to version `1.0.1`.
- The official Google float16 Hand Landmarker model is stored at `public/models/hand_landmarker.task`.
- WASM loaders and binaries copied from the matching npm package are stored under `public/wasm/`; no runtime CDN is used.
- A Vite module worker owns detector initialization and synchronous `VIDEO`-mode inference away from React’s rendering thread.
- Frame capture is limited to approximately 18 FPS with at most one inference request in flight.
- Results are normalized into MorphArc-owned types before reaching the interface.
- The transparent canvas overlay mirrors horizontal coordinates once and accounts for `object-fit: cover` cropping.

The browser must support camera access, Web Workers, `ImageBitmap`, WebAssembly, and canvas rendering. Detection quality varies with lighting, occlusion, camera quality, and how fully each hand remains inside the frame.

## Gesture signal diagnostics

MorphArc interprets its application-owned hand landmarks with deterministic geometry; it does not use MediaPipe Gesture Recognizer or another gesture-classification model.

- The proposed rotation engagement signal is a left thumb-tip/index-tip pinch.
- Pinch activation and release require consecutive samples and use separate thresholds to prevent boundary flicker.
- The left pinch midpoint is EMA-smoothed, and its horizontal and vertical movement from the activation point is calculated with a small dead zone.
- Right thumb-tip/index-tip distance is normalized, smoothed, and classified as increasing, decreasing, or stable.
- Both distances are divided by palm width between the index-finger MCP and pinky MCP, reducing changes caused by moving closer to the camera.
- Low-confidence, unknown, duplicate-handedness, incomplete, non-finite, stale, and discontinuous samples are withheld instead of being assigned to the wrong signal.
- The diagnostics panel and overlay visualize these signals, but none of them affect the model or Three.js camera yet.

All thresholds and smoothing values are centralized in `src/gestures/config.ts` for later tuning after physical testing.

### Manual gesture check

1. Enable the camera and allow browser permission.
2. Hold both hands clearly inside the preview.
3. Pinch the left thumb and index finger together until **Rotation pinch** becomes active.
4. Move the active left pinch point horizontally and vertically and confirm the X/Y indicators respond.
5. Move the right thumb and index finger closer together and farther apart and confirm the distance direction changes.
6. Confirm the 3D object does not respond; use the mouse to verify rotation and zoom still work.
7. Stop and restart the camera and confirm pinch, movement, distance, and direction return to their initial states.

### Gesture troubleshooting

- **Reversed handedness:** Keep both hands separated and fully visible; crossed or overlapping hands can make handedness ambiguous.
- **Hands too close:** Move farther from the camera so the palm and all fingertips remain in frame.
- **Poor lighting:** Face an even light source and avoid strong backlighting.
- **Pinch does not activate:** Hold the thumb and index tips together steadily for several frames rather than tapping quickly.
- **Unstable distance:** Keep the palm facing the camera and reduce rapid depth changes.
- **Overlap or occlusion:** Separate the hands and uncover the thumb, index finger, and palm-width landmarks.

## Validation and production build

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Project status

3D viewer, webcam preview, hand-landmark visualization, and standalone gesture-signal diagnostics. Smoothed left-pinch movement and right-finger distance are calculated but intentionally do not control the model; mouse interaction remains the only active 3D control.
