/* ==========================================================================
   VEXEDUS Reusable Camera & VR Rig Controller (v1.5)
   Separates guided camera choreography / orbit / pan / zoom on cameraRig
   from mobile VR head-tracking rotation on the child camera.
   Zero per-frame heap allocations inside update().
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
    const camera = new THREE.PerspectiveCamera(opts.fov || 46, opts.aspect || 1, 0.1, 140);
    rig.add(camera);

    const posGoal = new THREE.Vector3(0, 0.08, 4.95);
    const targetGoal = new THREE.Vector3(0, 0, 0);
    const targetCur = new THREE.Vector3(0, 0, 0);
    const headDeltaQ = new THREE.Quaternion();

    const tmpSensorQ = new THREE.Quaternion();
    const tmpBaseInvQ = new THREE.Quaternion();
    const tmpDeltaQ = new THREE.Quaternion();
    const tmpTargetQ = new THREE.Quaternion();
    const tmpLookMat = new THREE.Matrix4();
    const tmpWorldUp = new THREE.Vector3(0, 1, 0);
    const tmpRight = new THREE.Vector3();
    const tmpUp = new THREE.Vector3();
    const tmpBox = new THREE.Box3();
    const tmpCenter = new THREE.Vector3();
    const tmpSize = new THREE.Vector3();

    let baseHeadQ = null;
    let targetRotY = 0;
    let targetRotX = 0;
    let curRotY = 0;
    let curRotX = 0;
    let minZ = opts.minDist || 1.9;
    let maxZ = opts.maxDist || 14.0;
    let vrMode = false;
    let autoRotate = false;
    let userInteracting = false;

    rig.position.copy(posGoal);

    function flyTo(pose, immediate) {
      if (!pose) return;
      if (Array.isArray(pose.pos)) posGoal.set(pose.pos[0], pose.pos[1], pose.pos[2]);
      if (Array.isArray(pose.target)) targetGoal.set(pose.target[0], pose.target[1], pose.target[2]);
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

    function focusOnObject(obj, distFactor) {
      if (!obj) return;
      tmpBox.setFromObject(obj);
      if (tmpBox.isEmpty()) return;
      tmpBox.getCenter(tmpCenter);
      tmpBox.getSize(tmpSize);
      const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z, 0.35);
      const dist = Math.max(minZ, Math.min(maxZ, maxDim * (distFactor || 2.1)));
      targetGoal.copy(tmpCenter);
      posGoal.set(tmpCenter.x * 0.65, tmpCenter.y + maxDim * 0.12, Math.max(minZ, dist));
    }

    function orbitBy(dx, dy) {
      targetRotY += dx;
      targetRotX = Math.max(-1.15, Math.min(1.15, targetRotX + dy));
    }

    function panBy(dx, dy) {
      tmpRight.set(1, 0, 0).applyQuaternion(rig.quaternion);
      tmpUp.set(0, 1, 0).applyQuaternion(rig.quaternion);
      targetGoal.addScaledVector(tmpRight, -dx);
      targetGoal.addScaledVector(tmpUp, dy);
      posGoal.addScaledVector(tmpRight, -dx);
      posGoal.addScaledVector(tmpUp, dy);
    }

    function zoomBy(delta) {
      posGoal.z = Math.max(minZ, Math.min(maxZ, posGoal.z + delta));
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
      const damp = 1 - Math.exp(-dt * 4.8);
      if (autoRotate && !vrMode && !userInteracting) {
        targetRotY += dt * 0.24;
      }
      curRotY += (targetRotY - curRotY) * damp;
      curRotX += (targetRotX - curRotX) * damp;

      if (subjectGroup) {
        subjectGroup.rotation.y = curRotY;
        subjectGroup.rotation.x = curRotX;
      }
      if (secondaryGroup && secondaryGroup.visible) {
        secondaryGroup.rotation.y = curRotY;
        secondaryGroup.rotation.x = curRotX;
      }

      rig.position.lerp(posGoal, damp);
      targetCur.lerp(targetGoal, damp);
      tmpLookMat.lookAt(rig.position, targetCur, tmpWorldUp);
      tmpTargetQ.setFromRotationMatrix(tmpLookMat);
      rig.quaternion.slerp(tmpTargetQ, damp);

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
      focusOnObject,
      orbitBy,
      panBy,
      zoomBy,
      setRotationLimits,
      setVrMode,
      recenterVr,
      applyHeadPose,
      update,
      setAutoRotate(flag) { autoRotate = !!flag; },
      isAutoRotate() { return autoRotate; },
      setInteracting(flag) { userInteracting = !!flag; },
      getState() { return { rotY: curRotY, rotX: curRotX, z: posGoal.z, vrMode }; }
    };
  }

  return { createController };
});
