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
- Right-hand finger-distance zoom and simultaneous two-hand model interaction
- Frame-rate-independent rotation/scale damping and combined camera/model Reset View
- Mouse fallback controls that remain independent of gesture manipulation
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Gestures for selecting, moving, and inspecting model components
- User-supplied 3D model support

MediaPipe Gesture Recognizer and custom model uploads are **not implemented**. Left-hand pinch movement rotates the demo model, right-hand finger distance changes its scale, and mouse orbit and zoom controls remain available.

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

- The rotation engagement signal is a left thumb-tip/index-tip pinch.
- Pinch activation and release require consecutive samples and use separate thresholds to prevent boundary flicker.
- The left pinch midpoint is EMA-smoothed, and its horizontal and vertical movement from the activation point is calculated with a small dead zone.
- Right thumb-tip/index-tip distance is hand-size normalized, EMA-smoothed, and classified as increasing, decreasing, or stable.
- Both distances are divided by palm width between the index-finger MCP and pinky MCP, reducing changes caused by moving closer to the camera.
- Low-confidence, unknown, duplicate-handedness, incomplete, non-finite, stale, and discontinuous samples are withheld instead of being assigned to the wrong signal.
- The diagnostics panel and overlay visualize both signals. Left-pinch movement controls rotation and right-finger distance controls model scale.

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

## Gesture-controlled model zoom

When the first reliable right-hand distance arrives, MorphArc captures both that smoothed distance and the model's current target scale. Later samples map the origin-relative distance change to scale, so spreading the thumb and index finger zooms in and closing them zooms out without repeatedly accumulating the same input. The existing normalized-distance dead zone prevents drift around the baseline.

Scale is clamped from `0.55x` to `2.2x`. The default sensitivity is `1.35` model-scale units per palm-width-normalized distance unit, with a positive direction multiplier. The React Three Fiber frame loop damps the displayed uniform X/Y/Z scale toward the target. This changes the gesture-controlled model parent group—not the perspective camera—so mouse-wheel zoom remains handled independently by OrbitControls.

Hand loss, an unreliable signal, tracking loss, or a session restart ends zoom engagement and clears its baseline while preserving the current scale. A returning hand captures a new baseline from the preserved scale, preventing a jump. Reset View immediately restores scale `1`, clears the old zoom baseline, and makes the next reliable sample a fresh no-motion baseline.

```text
MediaPipe worker → GestureEngine ─┬→ GestureRotationController → model rotation
                                  └→ GestureZoomController     → model scale
                                                                    ↓
                                                               DemoObject
```

### Manual right-hand zoom check

1. Start MorphArc and enable the camera.
2. Hold the right hand clearly inside the frame, initially keeping the left hand out.
3. Hold thumb and index finger at a comfortable distance.
4. Slowly move them farther apart; confirm the model becomes larger.
5. Slowly move them closer together; confirm the model becomes smaller.
6. Hold the fingers steady; confirm the scale stops changing.
7. Remove the right hand; confirm zoom stops.
8. Bring the right hand back; confirm no jump occurs.
9. Exercise the maximum and minimum scale limits.
10. Add the left hand and pinch; confirm rotation and zoom work together.
11. Use mouse drag and wheel; confirm both mouse controls remain functional.
12. Press **Reset View**; confirm camera view, model rotation, and model scale return to defaults.

### Zoom troubleshooting

- **Zoom direction reversed:** Change `direction` in `src/model-interaction/config.ts` only after confirming handedness and preview mirroring.
- **Zoom too sensitive or too slow:** Tune `sensitivity` conservatively; do not change normalization to compensate.
- **Zoom continues while still:** Check the right-distance direction diagnostic and tune the existing normalized dead zone only with observed data.
- **Jump when the right hand appears or returns:** Keep the hand steady while the reliable baseline is captured and keep palm-width landmarks visible.
- **Jump after Reset View:** Keep the right hand steady for the first post-reset accepted sample, which establishes the fresh baseline.
- **Conflicting left/right classification:** Separate uncrossed hands, keep both palms visible, and avoid thumb/index occlusion.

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
11. Move only the right hand; confirm it changes scale without changing rotation.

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

3D viewer, webcam preview, hand-landmark visualization, gesture diagnostics, left-hand pinch-and-move rotation, and right-hand finger-distance model zoom. Both gestures can operate together while mouse camera controls remain active. Real-world behavior depends on lighting, hand visibility, camera quality, and occlusion.
