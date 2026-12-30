/* ==========================================================================
   VEXEDUS Reusable Camera, Orbital, Free-Fly & Sequence Controller (v2.0)
   - Supports "object" inspection orbit (rotates subject) AND "camera" 360°
     orbital dolly/pitch around terrain scenes (like Battle of Hydaspes)
     and spacetime/astrophysics scenes.
   - True radial zoom toward target with smooth damping and min/max clamping.
   - Smoothly interpolated camera presets & cinematic tour paths that yield
     immediately upon user pointer/wheel/touch input.
   - Optional Free-Fly mode (drag look + WASD / on-screen movement).
   - Preserves VR head-tracking separation on child camera inside cameraRig.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusCameraController = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function createController(THREE, options) {
    const opts = options || {};
    const rig = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(opts.fov || 46, opts.aspect || 1, 0.1, 180);
    rig.add(camera);

    const posGoal = new THREE.Vector3(0, 0.1, 4.95);
    const defaultPos = new THREE.Vector3(0, 0.1, 4.95);
    const targetGoal = new THREE.Vector3(0, 0, 0);
    const defaultTarget = new THREE.Vector3(0, 0, 0);
    const targetCur = new THREE.Vector3(0, 0, 0);
    const headDeltaQ = new THREE.Quaternion();

    // Camera-orbit spherical state (used when orbitMode === "camera")
    let orbitMode = opts.orbitMode || "object"; // "object" | "camera"
    let camYawGoal = 0;
    let camYawCur = 0;
    let camPitchGoal = 0.25;
    let camPitchCur = 0.25;
    let camDistGoal = 4.95;
    let camDistCur = 4.95;

    // Subject rotation state (used when orbitMode === "object")
    let targetRotY = 0;
    let targetRotX = 0;
    let curRotY = 0;
    let curRotX = 0;
    let defaultRotY = 0;
    let defaultRotX = 0;

    let minZ = opts.minDist || 1.9;
    let maxZ = opts.maxDist || 18.0;
    let vrMode = false;
    let autoRotate = false;
    let userInteracting = false;
    let freeFlyMode = false;
    let freeYaw = 0;
    let freePitch = -0.1;

    // Cinematic tour sequencer
    let tourFrames = [];
    let tourActive = false;
    let tourIndex = 0;
    let tourTimer = 0;
    let onTourStopCb = () => {};

    // Pre-allocated scratch math objects (zero allocations in update loop)
    const tmpSensorQ = new THREE.Quaternion();
    const tmpBaseInvQ = new THREE.Quaternion();
    const tmpDeltaQ = new THREE.Quaternion();
    const tmpTargetQ = new THREE.Quaternion();
    const tmpLookMat = new THREE.Matrix4();
    const tmpWorldUp = new THREE.Vector3(0, 1, 0);
    const tmpRight = new THREE.Vector3();
    const tmpUp = new THREE.Vector3();
    const tmpForward = new THREE.Vector3();
    const tmpOffset = new THREE.Vector3();
    const tmpEuler = new THREE.Euler(0, 0, 0, "YXZ");
    const tmpBox = new THREE.Box3();
    const tmpCenter = new THREE.Vector3();
    const tmpSize = new THREE.Vector3();
    let baseHeadQ = null;

    rig.position.copy(posGoal);

    function syncSphericalFromPosGoal() {
      tmpOffset.subVectors(posGoal, targetGoal);
      const r = Math.max(0.05, tmpOffset.length());
      camDistGoal = Math.max(minZ, Math.min(maxZ, r));
      camYawGoal = Math.atan2(tmpOffset.x, tmpOffset.z);
      camPitchGoal = Math.asin(Math.max(-0.98, Math.min(0.98, tmpOffset.y / r)));
    }

    function applySphericalToPosGoal() {
      const cosP = Math.cos(camPitchGoal);
      posGoal.set(
        targetGoal.x + camDistGoal * cosP * Math.sin(camYawGoal),
        targetGoal.y + camDistGoal * Math.sin(camPitchGoal),
        targetGoal.z + camDistGoal * cosP * Math.cos(camYawGoal)
      );
    }

    function flyTo(pose, immediate) {
      if (!pose) return;
      if (freeFlyMode) {
        freeFlyMode = false;
      }
      if (Array.isArray(pose.pos)) {
        posGoal.set(pose.pos[0], pose.pos[1], pose.pos[2]);
      }
      if (Array.isArray(pose.target)) {
        targetGoal.set(pose.target[0], pose.target[1], pose.target[2]);
      }
      if (orbitMode === "camera") {
        syncSphericalFromPosGoal();
        if (immediate) {
          camYawCur = camYawGoal;
          camPitchCur = camPitchGoal;
          camDistCur = camDistGoal;
        }
      }
      if (!vrMode) {
        if (typeof pose.rotY === "number") targetRotY = pose.rotY;
        if (typeof pose.rotX === "number") targetRotX = pose.rotX;
      }
      if (immediate) {
        rig.position.copy(posGoal);
        targetCur.copy(targetGoal);
        curRotY = targetRotY;
        curRotX = targetRotX;
      }
    }

    function setDefaultPose(pose) {
      if (!pose) return;
      if (Array.isArray(pose.pos)) defaultPos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
      if (Array.isArray(pose.target)) defaultTarget.set(pose.target[0], pose.target[1], pose.target[2]);
      defaultRotY = typeof pose.rotY === "number" ? pose.rotY : 0;
      defaultRotX = typeof pose.rotX === "number" ? pose.rotX : 0;
    }

    function reset(immediate) {
      stopTour("reset");
      freeFlyMode = false;
      flyTo({
        pos: [defaultPos.x, defaultPos.y, defaultPos.z],
        target: [defaultTarget.x, defaultTarget.y, defaultTarget.z],
        rotY: defaultRotY,
        rotX: defaultRotX
      }, immediate);
    }

    function focusOnObject(obj, distFactor) {
      if (!obj) return;
      stopTour("focus");
      tmpBox.setFromObject(obj);
      if (tmpBox.isEmpty()) return;
      tmpBox.getCenter(tmpCenter);
      tmpBox.getSize(tmpSize);
      const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z, 0.35);
      const dist = Math.max(minZ, Math.min(maxZ, maxDim * (distFactor || 2.1)));
      targetGoal.copy(tmpCenter);
      if (orbitMode === "camera") {
        camDistGoal = dist;
        camPitchGoal = Math.max(0.18, Math.min(0.85, camPitchGoal));
        applySphericalToPosGoal();
      } else {
        posGoal.set(tmpCenter.x * 0.65, tmpCenter.y + maxDim * 0.14, Math.max(minZ, dist));
      }
    }

    function yieldToUserInput() {
      if (tourActive) stopTour("user-input");
    }

    function orbitBy(dx, dy) {
      yieldToUserInput();
      if (freeFlyMode) {
        freeYaw -= dx * 0.85;
        freePitch = Math.max(-1.25, Math.min(1.25, freePitch - dy * 0.75));
        return;
      }
      if (orbitMode === "camera") {
        camYawGoal -= dx;
        camPitchGoal = Math.max(-0.08, Math.min(1.38, camPitchGoal + dy));
        applySphericalToPosGoal();
      } else {
        targetRotY += dx;
        targetRotX = Math.max(-1.2, Math.min(1.2, targetRotX + dy));
      }
    }

    function panBy(dx, dy) {
      yieldToUserInput();
      tmpRight.set(1, 0, 0).applyQuaternion(rig.quaternion);
      tmpUp.set(0, 1, 0).applyQuaternion(rig.quaternion);
      targetGoal.addScaledVector(tmpRight, -dx);
      targetGoal.addScaledVector(tmpUp, dy);
      posGoal.addScaledVector(tmpRight, -dx);
      posGoal.addScaledVector(tmpUp, dy);
    }

    function zoomBy(delta) {
      yieldToUserInput();
      if (freeFlyMode) {
        tmpForward.set(0, 0, -1).applyQuaternion(rig.quaternion);
        posGoal.addScaledVector(tmpForward, -delta * 1.4);
        return;
      }
      if (orbitMode === "camera") {
        camDistGoal = Math.max(minZ, Math.min(maxZ, camDistGoal + delta));
        applySphericalToPosGoal();
      } else {
        tmpOffset.subVectors(posGoal, targetGoal);
        const cur = Math.max(0.05, tmpOffset.length());
        const next = Math.max(minZ, Math.min(maxZ, cur + delta));
        tmpOffset.multiplyScalar(next / cur);
        posGoal.copy(targetGoal).add(tmpOffset);
      }
    }

    function moveFree(forwardDelta, strafeDelta, verticalDelta) {
      if (!freeFlyMode) return;
      yieldToUserInput();
      tmpForward.set(0, 0, -1).applyQuaternion(rig.quaternion);
      tmpRight.set(1, 0, 0).applyQuaternion(rig.quaternion);
      posGoal.addScaledVector(tmpForward, forwardDelta);
      posGoal.addScaledVector(tmpRight, strafeDelta);
      posGoal.y = Math.max(-4.5, Math.min(18.0, posGoal.y + (verticalDelta || 0)));
    }

    function setOrbitMode(mode) {
      orbitMode = mode === "camera" ? "camera" : "object";
      if (orbitMode === "camera") {
        syncSphericalFromPosGoal();
        camYawCur = camYawGoal;
        camPitchCur = camPitchGoal;
        camDistCur = camDistGoal;
        targetRotY = 0;
        targetRotX = 0;
        curRotY = 0;
        curRotX = 0;
      }
    }

    function setFreeFly(on) {
      freeFlyMode = !!on;
      if (freeFlyMode) {
        stopTour("free-fly");
        tmpEuler.setFromQuaternion(rig.quaternion, "YXZ");
        freeYaw = tmpEuler.y;
        freePitch = Math.max(-1.25, Math.min(1.25, tmpEuler.x));
      } else if (orbitMode === "camera") {
        syncSphericalFromPosGoal();
      }
    }

    function startTour(frames, callbacks) {
      if (!Array.isArray(frames) || frames.length === 0) return;
      tourFrames = frames.slice();
      tourActive = true;
      tourIndex = 0;
      tourTimer = 0;
      freeFlyMode = false;
      onTourStopCb = callbacks && typeof callbacks.onStop === "function" ? callbacks.onStop : () => {};
      if (tourFrames[0] && tourFrames[0].pose) flyTo(tourFrames[0].pose, false);
    }

    function stopTour(reason) {
      if (!tourActive) return;
      tourActive = false;
      const cb = onTourStopCb;
      onTourStopCb = () => {};
      cb(reason || "stopped");
    }

    function setRotationLimits(minD, maxD) {
      minZ = minD;
      maxZ = maxD;
    }

    function setVrMode(on) {
      vrMode = !!on;
      baseHeadQ = null;
      headDeltaQ.identity();
      if (vrMode) {
        stopTour("vr");
        freeFlyMode = false;
        rig.position.copy(posGoal);
        targetCur.copy(targetGoal);
      } else {
        camera.quaternion.identity();
      }
    }

    function recenterVr() {
      baseHeadQ = null;
      headDeltaQ.identity();
    }

    function applyHeadPose(w, x, y, z) {
      if (!vrMode) return;
      tmpSensorQ.set(x, y, z, w).normalize();
      if (!baseHeadQ) {
        baseHeadQ = tmpSensorQ.clone();
        return;
      }
      tmpBaseInvQ.copy(baseHeadQ).invert();
      tmpDeltaQ.copy(tmpBaseInvQ).multiply(tmpSensorQ).invert();
      headDeltaQ.slerp(tmpDeltaQ, 0.22);
    }

    function update(dt, subjectGroup, secondaryGroup) {
      const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
      const damp = 1 - Math.exp(-safeDt * 5.2);

      if (tourActive && tourFrames.length > 0 && !userInteracting && !vrMode) {
        const curFrame = tourFrames[tourIndex];
        const dur = (curFrame && curFrame.durationSec) || 4.0;
        tourTimer += safeDt;
        if (tourTimer >= dur) {
          tourTimer = 0;
          tourIndex = (tourIndex + 1) % tourFrames.length;
          if (tourFrames[tourIndex] && tourFrames[tourIndex].pose) {
            flyTo(tourFrames[tourIndex].pose, false);
          }
        }
      }

      if (autoRotate && !vrMode && !userInteracting && !freeFlyMode && !tourActive) {
        if (orbitMode === "camera") {
          camYawGoal += safeDt * 0.22;
          applySphericalToPosGoal();
        } else {
          targetRotY += safeDt * 0.24;
        }
      }

      if (orbitMode === "camera") {
        curRotY += (0 - curRotY) * damp;
        curRotX += (0 - curRotX) * damp;
        camYawCur += (camYawGoal - camYawCur) * damp;
        camPitchCur += (camPitchGoal - camPitchCur) * damp;
        camDistCur += (camDistGoal - camDistCur) * damp;
      } else {
        curRotY += (targetRotY - curRotY) * damp;
        curRotX += (targetRotX - curRotX) * damp;
      }

      if (subjectGroup) {
        subjectGroup.rotation.y = curRotY;
        subjectGroup.rotation.x = curRotX;
      }
      if (secondaryGroup && secondaryGroup.visible) {
        secondaryGroup.rotation.y = curRotY;
        secondaryGroup.rotation.x = curRotX;
      }

      if (freeFlyMode && !vrMode) {
        rig.position.lerp(posGoal, damp);
        tmpEuler.set(freePitch, freeYaw, 0, "YXZ");
        tmpTargetQ.setFromEuler(tmpEuler);
        rig.quaternion.slerp(tmpTargetQ, damp);
      } else {
        rig.position.lerp(posGoal, damp);
        targetCur.lerp(targetGoal, damp);
        tmpLookMat.lookAt(rig.position, targetCur, tmpWorldUp);
        tmpTargetQ.setFromRotationMatrix(tmpLookMat);
        rig.quaternion.slerp(tmpTargetQ, damp);
      }

      if (vrMode) {
        camera.quaternion.copy(headDeltaQ);
      } else {
        camera.quaternion.identity();
      }
    }

    return {
      rig,
      camera,
      flyTo,
      setDefaultPose,
      reset,
      focusOnObject,
      orbitBy,
      panBy,
      zoomBy,
      moveFree,
      setOrbitMode,
      getOrbitMode() { return orbitMode; },
      setFreeFly,
      isFreeFly() { return freeFlyMode; },
      startTour,
      stopTour,
      isTourPlaying() { return tourActive; },
      setRotationLimits,
      setVrMode,
      recenterVr,
      applyHeadPose,
      update,
      setAutoRotate(flag) { autoRotate = !!flag; },
      isAutoRotate() { return autoRotate; },
      setInteracting(flag) {
        userInteracting = !!flag;
        if (userInteracting) yieldToUserInput();
      },
      getDistance() { return rig.position.distanceTo(targetCur); },
      getState() { return { rotY: curRotY, rotX: curRotX, dist: rig.position.distanceTo(targetCur), vrMode, freeFlyMode, tourActive, orbitMode }; }
    };
  }

  return { createController };
});
