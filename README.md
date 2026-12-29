# VEXEDUS — Black Hole Expedition (Native Android prototype)

This is a native Android Studio project, not a website. The scene is rendered directly by OpenGL ES 3.0 on the phone GPU. It has no runtime HTTP server, no web page, no CDN, and no network permission. Android's rotation-vector sensor drives the view in phone-headset mode.

## Features
- Native GLSurfaceView + OpenGL ES 3.0 fragment shader.
- Numerical backward integration of Schwarzschild null-geodesic equations in the shader (u'' + u = 3Mu²).
- Schwarzschild critical impact parameter b = 3√3 M, setting the photon-sphere/shadow scale.
- Thin equatorial emitting disk with radial temperature profile and simplified Doppler brightening.
- Procedural starfield, turbulent emission, photon-ring glow and filmic tone mapping.
- Side-by-side phone VR and rotation-vector sensor tracking (3DoF; no positional tracking or lens-distortion calibration).
- Six tutor explanations.

## Cloud APK build
A GitHub Actions workflow builds a debug APK on pushes to main/master. Open **Actions**, select **Build VEXEDUS Android APK**, then download the **vexedus-black-hole-debug-apk** artifact after a successful run.

The workflow uses JDK 17, Gradle 8.9, Android SDK 35 and runs :app:assembleDebug.

## Scientific limitations
This is an educational approximation, not a full GR radiative-transfer renderer. It numerically integrates a Schwarzschild null-geodesic orbit equation in a 2D ray plane, with simplified camera geometry, disk crossing, emission, Doppler weighting and background mapping. It omits Kerr spin, polarization, plasma opacity, full 3D transfer and calibrated headset optics. The central dark region is a computed ray-capture shadow; the singularity is not visible because it is hidden behind the event horizon.
