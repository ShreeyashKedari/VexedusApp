# VEXEDUS v1.5 — Immersive Engine, Audio, Multi-Subject & NeuroSync Architecture

This document describes the implemented architecture in `VexedusBlackHole` (`v1.5`).

---

## 1. Universal Immersive Engine (`app/src/main/assets/engine/`)

Rather than hardcoding Three.js boilerplate per subject, lessons execute inside one reusable pipeline:

- [`lesson-validator.js`](../app/src/main/assets/engine/lesson-validator.js): Validates experience schemas (`id`, `title`, `subject`, `stages[]`, `scientificDisclosure`, entity lists, simulation bounds) before registration.
- [`asset-manager.js`](../app/src/main/assets/engine/asset-manager.js): Caches local `GLTFLoader` binary models, inspects named sub-meshes (`inspectModel`), generates deterministic procedural canvas PBR micro-bump textures (`getProceduralBumpMap` — no external textures or license conflicts), and performs recursive GPU disposal (`disposeObject3D`) on geometries, materials, textures, and `ShaderMaterial`s when switching subjects.
- [`camera-controller.js`](../app/src/main/assets/engine/camera-controller.js): Separates guided framing (`flyTo`, `focusOnObject`, `orbitBy`, `panBy`, `zoomBy`) on `cameraRig` from Android rotation-vector sensor orientation on the child `camera`, keeping VR head tracking smooth and non-fighting. Zero per-frame heap allocations inside `update()`.
- [`interaction-manager.js`](../app/src/main/assets/engine/interaction-manager.js): Unified `THREE.Raycaster` picking (`pick` with stereo panel panning coordinate), component highlighting, component isolation (`setIsolated`), cutaway opacity management, and smooth exploded-view interpolation (`setExploded` / `updateExplode`).
- [`timeline-engine.js`](../app/src/main/assets/engine/timeline-engine.js): Coordinates stage transitions, `play()`, `pause()`, `togglePause()`, `replayStage()`, variable speed (`0.5×`, `1.0×`, `1.5×`), and timed audio/interaction cues.
- [`simulation-manager.js`](../app/src/main/assets/engine/simulation-manager.js): Isolates scientific formulas from Three.js rendering (`schwarzschildRadiusMeters`, `escapeVelocityMs`, `gravitationalTimeRate`, dimensionless Paczynski-Wiita orbital probe integrator reproducing the Schwarzschild ISCO at `3 r_s`, VSEPR molecule tables, Arrhenius-inspired collision kinetics, and cardiology cycle metrics).
- [`experience-runtime.js`](../app/src/main/assets/engine/experience-runtime.js): Coordinates `WebGLRenderer` pixel-ratio & geometry budgets (`mobile`, `balanced`, `high`), `StereoCamera` VR split-screen rendering, 3D leader-line pill labels, lifecycle pausing (`visibilitychange`), and scene teardown.

---

## 2. Audio & Narration Architecture (`sound.js`, `audio/narration-manager.js`, `MainActivity.kt`)

- **Multi-Bus Mixer (`sound.js` / `VexedusAudio`)**: Web Audio procedural synthesis feeding separate `sfx`, `ambience`, and `music` gain buses into a `DynamicsCompressorNode` and `master` gain node. Respects Android ringer state, ducks ambience & music automatically while narration speaks, supports spatial `StereoPannerNode` cues, and cleanly stops all loops via `stopSceneAudio()` when leaving the 3D Lab or switching subjects.
- **Narration Controller (`audio/narration-manager.js`)**: Sentence-splitting queue (`splitSentences`) supporting Android offline `TextToSpeech` (with native voice discovery via `MainActivity.getVoices()` / `setVoice()`), Web `speechSynthesis` fallback, and a silent timer fallback so live captions remain functional even without a system TTS engine. Supports `Play/Pause`, `Resume`, `Stop`, `Prev Sentence`, `Replay Sentence`, `Next Sentence`, rate (`0.7×–1.35×`), and volume control.

---

## 3. Functional Multi-Subject Experiences (`app/src/main/assets/experiences/`)

1. **Biology — The Human Heart (`heart-experience.js`)**:
   - Preserves the verified 11-part BodyParts3D (`CC BY 4.0`) `heart.glb` anatomy, thorax context ribs, simplified leaflet valve rings, O₂-poor/O₂-rich particle pathways, and stereoscopic VR.
   - Adds Raycaster mesh tap inspection, procedural organic bump mapping, BPM variable (`45–150 BPM`), and lub-dub Web Audio cues synchronized to ventricular/atrial phase cycles.
2. **Physics — Black Holes & Spacetime (`blackhole-experience.js`)**:
   - Custom GLSL background lensing shader and rotating accretion-disk fragment shader (`precision mediump float` for mobile GPU compatibility).
   - Interactive Horizon (`1.0 r_s`), Photon Sphere (`1.5 r_s`), ISCO (`3.0 r_s`), light-ray deflection curves, mass-deforming spacetime curvature grid, and an interactive **Test Probe Experiment** (`orbit` vs `escape` vs `capture` prediction + SI telemetry).
3. **Chemistry — Molecules & Reactions (`chemistry-experience.js`)**:
   - Interactive 3D PBR VSEPR structures (`H₂O`, `CO₂`, `CH₄`, `NH₃`), toggleable violet lone-pair lobes (`Cutaway`), Exploded View offset slider, Raycaster atom/bond picking, and an interactive **2H₂ + O₂ Kinetic Reaction Chamber** demonstrating Temperature (`250–1200 K`) and Platinum Catalyst (`E_a` reduction without catalyst consumption).

---

## 4. NeuroSync Multi-Domain Integration

Existing NeuroSync v1.0 modules (`persistence.js`, `governance.js`, `learner-model.js`, `knowledge-heart.js`, `engine.js`) remain intact and backward-compatible (`vxNeuroSyncState_v1`). New packs (`knowledge-physics.js` at `vxNeuroSyncState_physics_v1` and `knowledge-chemistry.js` at `vxNeuroSyncState_chemistry_v1`) use the same engine factory, event provenance, and mastery framework. Simulation exploration (`simulation.explored`) records activity only and never awards competency mastery without diagnostic/reasoning/prediction evidence.

---

## 5. Known Limitations & Hardware Disclosure

- **Simulation simplifications**: Heart valve motion/contraction amplitudes, accretion disk turbulence shaders, curved light rays, and hard-sphere kinetic collisions are simplified educational visualizations rather than clinical CFD, ray-traced GRMHD, or quantum wavefunction solvers.
- **Physical Android validation**: APK compilation, asset bundling, unit tests, and desktop headless browser rendering are verified here; physical Android touchscreen, rotation-vector sensor head tracking, Chrome WebView GPU shader performance, and Android TTS `UtteranceProgressListener` callbacks require testing on physical Android hardware.
