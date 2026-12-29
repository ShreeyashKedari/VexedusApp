# VEXEDUS — Virtual Experiential Education System

VEXEDUS is an offline-capable Android learning platform. The first curriculum experience is the Maharashtra HSC Class XII Biology topic Human Circulatory System / Human Heart.

## Platform shell
- Home dashboard, curriculum browser, experience library, progress dashboard, student profile and assessments.
- Coming-soon modules for Physics, Chemistry, Mathematics, Geography, brain, solar system, electricity and cell biology.
- Local-device learning progress and quiz score.
- Native Android Text-to-Speech bridge for narrated lessons.
- The installed learning experience runs from local app assets without a runtime network connection.

## First interactive experience
- Bundled Three.js runtime and GLB heart model.
- Touch orbit and zoom, reset view and auto-rotation.
- A designed 3D virtual laboratory environment.
- Six guided lessons and an anatomy field guide.
- Six-question knowledge check with instant feedback.
- Voice narration using the Android system speech engine.

## Build
GitHub Actions downloads the pinned Three.js runtime, GLTFLoader and heart model during the build, bundles them into the APK, then runs the Android Gradle build.

## Third-party assets and attribution
- Heart model: OrganUI heart-3d, using BodyParts3D source model, copyright Database Center for Life Science (DBCLS), CC BY 4.0. Bundled locally for offline use. Source project: https://github.com/organui/heart-3d
- Three.js: https://threejs.org/ — MIT License. GLTFLoader is distributed as part of Three.js under the same license.

The model is an educational visualization, not a diagnostic or clinical tool. Anatomy labels and lesson text should be reviewed against the current Maharashtra State Board textbook before formal classroom use.