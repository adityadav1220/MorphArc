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
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Left-hand movement for model rotation
- Right-hand pinch gestures for zoom
- Gestures for selecting, moving, resetting, and inspecting model components
- User-supplied 3D model support

Gesture recognition, hand-controlled model interaction, and custom model uploads are **not implemented yet**.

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

3D viewer, webcam preview, and real-time hand-landmark visualization foundation. Hand gestures do not control the model yet; gesture recognition and 3D interaction remain future work.
