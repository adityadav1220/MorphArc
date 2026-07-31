# MorphArc

**Explore 3D with your hands**

MorphArc is the foundation of a browser-based application for exploring and manipulating 3D models with intuitive hand gestures detected through a webcam.

## Current capabilities

- Responsive, full-screen 3D viewer
- Interactive Three.js scene rendered through React Three Fiber
- Mouse drag orbit controls and bounded scroll zoom
- Reliable camera reset without reloading the page
- Status interface ready for future camera and gesture integrations
- Animated geometric demo object with lighting and spatial reference grid

## Planned capabilities

- Webcam connection and hand tracking
- Left-hand movement for model rotation
- Right-hand pinch gestures for zoom
- Gestures for selecting, moving, resetting, and inspecting model components
- User-supplied 3D model support

Webcam access, hand detection, gesture recognition, and custom model uploads are **not implemented yet**.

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

## Validation and production build

```bash
npm run lint
npm run typecheck
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Project status

Initial 3D viewer foundation. The scene and temporary mouse interaction are working; camera and gesture-control features are the next phase.
