# MediaPipe WASM runtime

These loader and WebAssembly files are copied unchanged from `@mediapipe/tasks-vision` 1.0.1. MorphArc serves them locally through Vite and passes this directory to `FilesetResolver.forVisionTasks()`.

Keeping the runtime local ensures the WASM files always match the pinned JavaScript package and avoids an external runtime CDN dependency.
