# MorphArc

**Explore 3D with your hands**

MorphArc is the foundation of a browser-based application for exploring and manipulating 3D models with intuitive hand gestures detected through a webcam.

**Live app:** [morpharc.vercel.app](https://morpharc.vercel.app)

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
- Left-hand pinch-and-move model rotation with preserved orientation after release
- Frame-rate-independent pitch/yaw damping and combined camera/model Reset View
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Right-hand pinch gestures for zoom
- Gestures for selecting, moving, resetting, and inspecting model components
- User-supplied 3D model support

Right-hand zoom, MediaPipe Gesture Recognizer, and custom model uploads are **not implemented**. Left-hand pinch movement rotates the demo model, while mouse orbit and zoom controls remain available.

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
- The diagnostics panel and overlay continue to visualize both signals. Left-pinch movement controls model rotation; the right-hand signal remains diagnostics-only.

Gesture thresholds and smoothing values are centralized in `src/gestures/config.ts`. Model sensitivity, direction, pitch limits, and damping are centralized in `src/model-interaction/config.ts` for physical tuning.

## Gesture-controlled model rotation

The left pinch acts as an engagement clutch. MorphArc captures the model's current orientation when the established pinch state becomes active, then maps the existing smoothed, origin-relative movement to yaw and pitch. Repeating the same tracking sample cannot accumulate rotation. Releasing the pinch or losing the hand preserves the final orientation and requires a fresh engagement baseline.

The mirrored preview's horizontal direction and camera coordinates' downward-positive vertical direction are corrected by explicit configuration multipliers. Pitch is clamped to a comfortable range, while yaw remains free for full inspection. React Three Fiber applies the target to a dedicated parent group using exponential, frame-rate-independent damping. The object's subtle floating animation remains on its child group and cannot overwrite gesture rotation.

```text
MediaPipe worker → GestureEngine → GestureRotationController
                                      ↓
                         R3F controlled parent group
                                      ↓
                         animated DemoObject child
```

The controller subscribes directly to `GestureEngine`. Gesture samples update mutable targets without React component-state updates; only low-frequency status changes notify the interface. OrbitControls continue to manipulate the camera independently.

### Manual rotation check

1. Enable the camera and hold the left hand clearly inside the preview.
2. Pinch the left thumb and index finger and wait for **Model rotation: Active**.
3. Move the pinch right and left; confirm horizontal model rotation.
4. Move the pinch up and down; confirm vertical model tilt.
5. Release the pinch; confirm the model remains at its final orientation.
6. Pinch again; confirm rotation continues from that orientation rather than resetting.
7. Remove the left hand; confirm the model remains still.
8. Drag and scroll with the mouse; confirm OrbitControls still rotate and zoom the camera.
9. Select **Reset View**; confirm both the camera view and model orientation reset.
10. If reset was pressed during a pinch, release and pinch again; old movement must not restore the prior orientation.
11. Move only the right-hand pinch; confirm it neither zooms nor rotates the model.

### Gesture troubleshooting

- **Reversed handedness:** Keep both hands separated and fully visible; crossed or overlapping hands can make handedness ambiguous.
- **Hands too close:** Move farther from the camera so the palm and all fingertips remain in frame.
- **Poor lighting:** Face an even light source and avoid strong backlighting.
- **Pinch does not activate:** Hold the thumb and index tips together steadily for several frames rather than tapping quickly.
- **Unstable distance:** Keep the palm facing the camera and reduce rapid depth changes.
- **Overlap or occlusion:** Separate the hands and uncover the thumb, index finger, and palm-width landmarks.
- **Horizontal rotation reversed:** Change `horizontalDirection` in `src/model-interaction/config.ts` after confirming preview mirroring is applied only once.
- **Vertical tilt reversed:** Change `verticalDirection` in the same configuration file.
- **Rotation too slow or sensitive:** Adjust the horizontal and vertical sensitivity values conservatively.
- **Rotation continues after release:** Confirm the diagnostic pinch state returns through Releasing to Inactive and that the hand remains reliably classified.
- **Jump when pinch activates:** Hold the pinch steady through activation; the controller ignores the first active sample and captures a new baseline.
- **Jump after Reset View:** Release the active pinch before engaging again; Reset View blocks samples from the old pinch origin until release.
- **Decorative motion obscures control:** Reduce the child float/roll animation in `src/components/DemoObject.tsx`; gesture pitch and yaw remain isolated on its parent group.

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

3D viewer, webcam preview, hand-landmark visualization, gesture diagnostics, and left-hand pinch-and-move model rotation. Mouse camera controls remain active. Right-hand distance is calculated for diagnostics but does not zoom or otherwise control the scene.
