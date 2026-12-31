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

  const EASINGS = {
    linear(t) { return t; },
    easeInOutSine(t) { return -(Math.cos(Math.PI * t) - 1) / 2; },
    easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); },
    easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  };

  function createController(THREE, options) {
    const opts = options || {};
    const rig = new THREE.Group();
    const baseFov = opts.fov || 46;
    const camera = new THREE.PerspectiveCamera(baseFov, opts.aspect || 1, 0.1, 180);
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

    // Cinematic tour sequencer (legacy non-lesson showcase loop)
    let tourFrames = [];
    let tourActive = false;
    let tourIndex = 0;
    let tourTimer = 0;
    let onTourStopCb = () => {};

    // Autonomous cinematic choreography action runner (v2.1)
    let activeAction = null;
    let actionElapsed = 0;
    let actionPaused = false;
    let actionTokenCounter = 0;
    let fovGoal = baseFov;
    let fovCur = baseFov;
    let targetResolver = typeof opts.targetResolver === "function" ? opts.targetResolver : null;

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
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpC = new THREE.Vector3();
    const tmpP0 = new THREE.Vector3();
    const tmpP1 = new THREE.Vector3();
    const tmpP2 = new THREE.Vector3();
    const tmpP3 = new THREE.Vector3();
    const actionFromPos = new THREE.Vector3();
    const actionToPos = new THREE.Vector3();
    const actionFromTarget = new THREE.Vector3();
    const actionToTarget = new THREE.Vector3();
    const actionOffset = new THREE.Vector3();
    let baseHeadQ = null;

    rig.position.copy(posGoal);

    function clampPosToTarget(pos, target, floorY) {
      tmpOffset.subVectors(pos, target);
      const len = tmpOffset.length();
      if (!Number.isFinite(len) || len < 0.0001) {
        pos.set(target.x, target.y, target.z + minZ);
      } else if (len < minZ) {
        tmpOffset.multiplyScalar(minZ / len);
        pos.copy(target).add(tmpOffset);
      } else if (len > maxZ * 1.35) {
        tmpOffset.multiplyScalar((maxZ * 1.35) / len);
        pos.copy(target).add(tmpOffset);
      }
      if (typeof floorY === "number" && pos.y < floorY) pos.y = floorY;
    }

    function evalCatmullRom(out, pts, t) {
      const n = pts.length;
      if (n === 0) return out.set(0, 0, minZ);
      if (n === 1) return out.set(pts[0][0], pts[0][1], pts[0][2]);
      const scaled = Math.max(0, Math.min(1, t)) * (n - 1);
      const seg = Math.min(n - 2, Math.floor(scaled));
      const u = scaled - seg;
      const u2 = u * u;
      const u3 = u2 * u;

      const i0 = Math.max(0, seg - 1);
      const i1 = seg;
      const i2 = Math.min(n - 1, seg + 1);
      const i3 = Math.min(n - 1, seg + 2);

      tmpP0.set(pts[i0][0], pts[i0][1], pts[i0][2]);
      tmpP1.set(pts[i1][0], pts[i1][1], pts[i1][2]);
      tmpP2.set(pts[i2][0], pts[i2][1], pts[i2][2]);
      tmpP3.set(pts[i3][0], pts[i3][1], pts[i3][2]);

      out.set(
        0.5 * ((2 * tmpP1.x) + (-tmpP0.x + tmpP2.x) * u + (2 * tmpP0.x - 5 * tmpP1.x + 4 * tmpP2.x - tmpP3.x) * u2 + (-tmpP0.x + 3 * tmpP1.x - 3 * tmpP2.x + tmpP3.x) * u3),
        0.5 * ((2 * tmpP1.y) + (-tmpP0.y + tmpP2.y) * u + (2 * tmpP0.y - 5 * tmpP1.y + 4 * tmpP2.y - tmpP3.y) * u2 + (-tmpP0.y + 3 * tmpP1.y - 3 * tmpP2.y + tmpP3.y) * u3),
        0.5 * ((2 * tmpP1.z) + (-tmpP0.z + tmpP2.z) * u + (2 * tmpP0.z - 5 * tmpP1.z + 4 * tmpP2.z - tmpP3.z) * u2 + (-tmpP0.z + 3 * tmpP1.z - 3 * tmpP2.z + tmpP3.z) * u3)
      );
      return out;
    }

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
      if (activeAction) cancelAction("user-input");
    }

    function cancelAction(reason) {
      if (!activeAction) return;
      const done = activeAction.onCancel;
      activeAction = null;
      actionElapsed = 0;
      actionPaused = false;
      fovGoal = baseFov;
      if (typeof done === "function") done(reason || "cancelled");
    }

    function setActionPaused(paused) {
      actionPaused = !!paused;
    }

    function resolveTargetVec(spec, out) {
      if (spec.targetId && targetResolver) {
        const res = targetResolver(spec.targetId);
        if (res && typeof res.x === "number") {
          return out.set(res.x, res.y, res.z);
        }
        if (Array.isArray(res) && res.length === 3) {
          return out.set(res[0], res[1], res[2]);
        }
      }
      if (spec.entityId && targetResolver) {
        const res = targetResolver(spec.entityId);
        if (res && typeof res.x === "number") return out.set(res.x, res.y, res.z);
        if (Array.isArray(res) && res.length === 3) return out.set(res[0], res[1], res[2]);
      }
      if (Array.isArray(spec.target) && spec.target.length === 3) {
        return out.set(spec.target[0], spec.target[1], spec.target[2]);
      }
      return out.copy(targetGoal);
    }

    function playAction(spec, callbacks) {
      if (!spec || typeof spec !== "object" || !spec.action) return false;
      const valid = {
        approach: true, orbit: true, trackTarget: true, dolly: true, zoom: true,
        establishing: true, closeUp: true, flyThrough: true, interpolate: true, focus: true
      };
      if (!valid[spec.action]) return false;

      // Prevent overlapping camera sequences
      stopTour("choreography");
      if (activeAction) cancelAction("replaced");
      freeFlyMode = false;
      autoRotate = false;

      const token = ++actionTokenCounter;
      const cbs = callbacks || {};
      const dur = Math.max(0.05, Number(spec.durationSec) || 2.8);
      const easingFn = EASINGS[spec.easing] || EASINGS.easeInOutCubic;

      actionFromPos.copy(rig.position);
      actionFromTarget.copy(targetCur);
      resolveTargetVec(spec, actionToTarget);
      if (Array.isArray(spec.fromPos) && spec.fromPos.length === 3) {
        actionFromPos.set(spec.fromPos[0], spec.fromPos[1], spec.fromPos[2]);
      }
      if (Array.isArray(spec.fromTarget) && spec.fromTarget.length === 3) {
        actionFromTarget.set(spec.fromTarget[0], spec.fromTarget[1], spec.fromTarget[2]);
      }

      if (spec.action === "orbit" || spec.action === "establishing") {
        const radius = Math.max(minZ, Math.min(maxZ, Number(spec.radius) || rig.position.distanceTo(actionToTarget) || 6.5));
        const height = typeof spec.height === "number" ? spec.height : (spec.action === "establishing" ? 3.4 : rig.position.y);
        const curAngle = Math.atan2(actionFromPos.x - actionToTarget.x, actionFromPos.z - actionToTarget.z);
        const startA = typeof spec.startAngle === "number" ? spec.startAngle : curAngle;
        const endA = typeof spec.endAngle === "number" ? spec.endAngle : (startA + (spec.action === "establishing" ? 0.85 : Math.PI * 0.75));
        actionToPos.set(
          actionToTarget.x + Math.sin(endA) * radius,
          height,
          actionToTarget.z + Math.cos(endA) * radius
        );
        actionOffset.set(startA, endA, radius);
      } else if (spec.action === "approach" || spec.action === "closeUp") {
        const targetDist = Math.max(minZ, Math.min(maxZ, Number(spec.distance) || (spec.action === "closeUp" ? minZ + 0.55 : minZ + 1.8)));
        if (Array.isArray(spec.toPos) && spec.toPos.length === 3) {
          actionToPos.set(spec.toPos[0], spec.toPos[1], spec.toPos[2]);
        } else {
          tmpOffset.subVectors(actionFromPos, actionToTarget);
          if (tmpOffset.length() < 0.01) tmpOffset.set(0, 0.35, 1);
          tmpOffset.normalize().multiplyScalar(targetDist);
          actionToPos.copy(actionToTarget).add(tmpOffset);
          if (typeof spec.height === "number") actionToPos.y = spec.height;
        }
        clampPosToTarget(actionToPos, actionToTarget, spec.floorY);
      } else if (spec.action === "dolly") {
        if (Array.isArray(spec.toPos) && spec.toPos.length === 3) {
          actionToPos.set(spec.toPos[0], spec.toPos[1], spec.toPos[2]);
        } else if (Array.isArray(spec.offset) && spec.offset.length === 3) {
          actionToPos.set(actionFromPos.x + spec.offset[0], actionFromPos.y + spec.offset[1], actionFromPos.z + spec.offset[2]);
        } else {
          actionToPos.copy(actionFromPos);
        }
        if (spec.lockLookOffset) {
          actionToTarget.set(
            actionFromTarget.x + (actionToPos.x - actionFromPos.x),
            actionFromTarget.y + (actionToPos.y - actionFromPos.y),
            actionFromTarget.z + (actionToPos.z - actionFromPos.z)
          );
        }
      } else if (spec.action === "zoom") {
        const desiredDist = Math.max(minZ, Math.min(maxZ, Number(spec.distance) || rig.position.distanceTo(actionToTarget)));
        tmpOffset.subVectors(actionFromPos, actionToTarget);
        if (tmpOffset.length() < 0.01) tmpOffset.set(0, 0.2, 1);
        tmpOffset.normalize().multiplyScalar(desiredDist);
        actionToPos.copy(actionToTarget).add(tmpOffset);
        if (typeof spec.fov === "number") {
          fovGoal = Math.max(24, Math.min(72, spec.fov));
        }
      } else if (spec.action === "interpolate" || spec.action === "focus") {
        if (Array.isArray(spec.toPos) && spec.toPos.length === 3) {
          actionToPos.set(spec.toPos[0], spec.toPos[1], spec.toPos[2]);
        } else {
          const dist = Math.max(minZ, Math.min(maxZ, Number(spec.distance) || 4.2));
          tmpOffset.subVectors(actionFromPos, actionToTarget);
          if (tmpOffset.length() < 0.01) tmpOffset.set(0, 0.25, 1);
          tmpOffset.normalize().multiplyScalar(dist);
          actionToPos.copy(actionToTarget).add(tmpOffset);
        }
        clampPosToTarget(actionToPos, actionToTarget, spec.floorY);
      } else if (spec.action === "trackTarget") {
        const off = Array.isArray(spec.offset) && spec.offset.length === 3 ? spec.offset : [2.4, 1.8, 3.6];
        actionOffset.set(off[0], off[1], off[2]);
      } else if (spec.action === "flyThrough") {
        const wps = Array.isArray(spec.waypoints) ? spec.waypoints : [];
        if (wps.length < 2) return false;
      }

      if (typeof spec.fov === "number" && spec.action !== "zoom") {
        fovGoal = Math.max(24, Math.min(72, spec.fov));
      } else if (spec.action !== "zoom" && !spec.keepFov) {
        fovGoal = baseFov;
      }

      // When transitioning object-orbit subjects, smoothly zero subject spin so camera coordinates remain exact
      if (orbitMode === "object") {
        targetRotY = 0;
        targetRotX = 0;
      }

      activeAction = {
        token,
        spec,
        action: spec.action,
        durationSec: dur,
        easingFn,
        floorY: typeof spec.floorY === "number" ? spec.floorY : undefined,
        onComplete: typeof cbs.onComplete === "function" ? cbs.onComplete : null,
        onCancel: typeof cbs.onCancel === "function" ? cbs.onCancel : null
      };
      actionElapsed = 0;
      actionPaused = false;
      return true;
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
        cancelAction("free-fly");
        tmpEuler.setFromQuaternion(rig.quaternion, "YXZ");
        freeYaw = tmpEuler.y;
        freePitch = Math.max(-1.25, Math.min(1.25, tmpEuler.x));
      } else if (orbitMode === "camera") {
        syncSphericalFromPosGoal();
      }
    }

    function startTour(frames, callbacks) {
      if (!Array.isArray(frames) || frames.length === 0) return;
      cancelAction("tour");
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

      // Update active autonomous choreography action (zero allocations)
      if (activeAction && !actionPaused) {
        actionElapsed += safeDt;
        const rawT = Math.min(1, actionElapsed / activeAction.durationSec);
        const e = activeAction.easingFn(rawT);
        const spec = activeAction.spec;

        if (activeAction.action === "orbit" || activeAction.action === "establishing") {
          const startA = actionOffset.x;
          const endA = actionOffset.y;
          const radius = actionOffset.z;
          const ang = startA + (endA - startA) * e;
          const hStart = actionFromPos.y;
          const hEnd = actionToPos.y;
          posGoal.set(
            actionToTarget.x + Math.sin(ang) * radius,
            hStart + (hEnd - hStart) * e,
            actionToTarget.z + Math.cos(ang) * radius
          );
          targetGoal.lerpVectors(actionFromTarget, actionToTarget, e);
        } else if (activeAction.action === "flyThrough") {
          evalCatmullRom(tmpA, spec.waypoints, e);
          posGoal.copy(tmpA);
          if (spec.lookAhead && rawT < 0.98) {
            evalCatmullRom(tmpB, spec.waypoints, Math.min(1, e + 0.08));
            targetGoal.lerp(tmpB, 0.45);
          } else {
            resolveTargetVec(spec, tmpC);
            targetGoal.lerpVectors(actionFromTarget, tmpC, e);
          }
          clampPosToTarget(posGoal, targetGoal, activeAction.floorY);
        } else if (activeAction.action === "trackTarget") {
          resolveTargetVec(spec, tmpA);
          targetGoal.copy(tmpA);
          posGoal.set(
            tmpA.x + actionOffset.x,
            tmpA.y + actionOffset.y,
            tmpA.z + actionOffset.z
          );
          clampPosToTarget(posGoal, targetGoal, activeAction.floorY);
        } else {
          posGoal.lerpVectors(actionFromPos, actionToPos, e);
          targetGoal.lerpVectors(actionFromTarget, actionToTarget, e);
        }

        if (orbitMode === "camera") {
          syncSphericalFromPosGoal();
        }

        if (rawT >= 1 && activeAction.action !== "trackTarget") {
          const doneCb = activeAction.onComplete;
          activeAction = null;
          actionElapsed = 0;
          if (typeof doneCb === "function") doneCb();
        } else if (rawT >= 1 && activeAction.action === "trackTarget") {
          const doneCb = activeAction.onComplete;
          activeAction = null;
          actionElapsed = 0;
          if (typeof doneCb === "function") doneCb();
        }
      }

      if (tourActive && tourFrames.length > 0 && !userInteracting && !vrMode && !activeAction) {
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

      if (autoRotate && !vrMode && !userInteracting && !freeFlyMode && !tourActive && !activeAction) {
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

      // Smooth FOV interpolation (only updates projection matrix when changed meaningfully)
      if (Math.abs(fovGoal - fovCur) > 0.05) {
        fovCur += (fovGoal - fovCur) * damp;
        camera.fov = fovCur;
        if (typeof camera.updateProjectionMatrix === "function") camera.updateProjectionMatrix();
      }

      if (freeFlyMode && !vrMode) {
        rig.position.lerp(posGoal, damp);
        tmpEuler.set(freePitch, freeYaw, 0, "YXZ");
        tmpTargetQ.setFromEuler(tmpEuler);
        rig.quaternion.slerp(tmpTargetQ, damp);
      } else {
        const followRate = activeAction && activeAction.action === "trackTarget" ? (1 - Math.exp(-safeDt * 8.5)) : damp;
        rig.position.lerp(posGoal, followRate);
        targetCur.lerp(targetGoal, followRate);
        tmpLookMat.lookAt(rig.position, targetCur, tmpWorldUp);
        tmpTargetQ.setFromRotationMatrix(tmpLookMat);
        rig.quaternion.slerp(tmpTargetQ, followRate);
      }

      // Coexist cleanly with VR head tracking: rig handles choreography pose, child camera holds head delta quaternion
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
      playAction,
      cancelAction,
      setActionPaused,
      isActionActive() { return !!activeAction; },
      getActiveAction() { return activeAction ? { action: activeAction.action, elapsed: actionElapsed, durationSec: activeAction.durationSec } : null; },
      setTargetResolver(fn) { targetResolver = typeof fn === "function" ? fn : null; },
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
      getState() { return { rotY: curRotY, rotX: curRotX, dist: rig.position.distanceTo(targetCur), fov: fovCur, vrMode, freeFlyMode, tourActive, actionActive: !!activeAction, orbitMode }; }
    };
  }

  return { createController, EASINGS };
});
