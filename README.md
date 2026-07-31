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
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Webcam connection and hand tracking
- Left-hand movement for model rotation
- Right-hand pinch gestures for zoom
- Gestures for selecting, moving, resetting, and inspecting model components
- User-supplied 3D model support

Hand detection, gesture recognition, and custom model uploads are **not implemented yet**.

## Technology stack

- React
- TypeScript (strict mode)
- Vite
- Three.js
- React Three Fiber
- Drei

## Local development

Requires a current Node.js LTS release and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Drag to rotate the view, scroll to zoom, and use **Reset View** to restore the initial camera position.

### Using the camera

1. Select **Enable Camera**. MorphArc will then ask the browser for video-only camera permission.
2. Allow access through the browser permission prompt to see a mirrored live preview.
3. Select **Stop Camera** to release every active camera track and clear the preview.
4. If access is denied or no camera is available, follow the status message and use **Retry** after resolving the issue.

Camera permission is required for the preview. Deployed sites generally need HTTPS for browser camera access; `localhost` is treated as a secure context for local development.

### Privacy

The current implementation displays the local camera stream only inside your browser. It does not upload, transmit, or store video, and it never requests microphone access.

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

3D viewer and webcam-preview foundation. The scene, temporary mouse interaction, and explicit local camera preview are implemented. Hand tracking and gesture controls are not implemented yet.
