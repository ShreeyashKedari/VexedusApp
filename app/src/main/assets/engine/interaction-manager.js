/* ==========================================================================
   VEXEDUS Reusable 3D Object Interaction Manager (v1.5)
   - Unified Raycaster tap picking (ignores orbit drags >= 8px).
   - Supports component highlight, isolate, hide/reveal, cutaway transparency,
     and smooth exploded-view interpolation via userData.explodeVec.
   - Computes normalized horizontal screen projection [-1..+1] for spatial SFX.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusInteractionManager = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function createManager(THREE) {
    const raycaster = THREE ? new THREE.Raycaster() : null;
    const ndc = THREE ? new THREE.Vector2() : null;
    const tmpWorldPos = THREE ? new THREE.Vector3() : null;
    const tmpTargetPos = THREE ? new THREE.Vector3() : null;

    let interactables = []; // Array of Object3D registered with userData.vxEntity
    let entityMap = {};     // entityId -> metadata + meshes[]
    let explodeGoal = 0;
    let explodeCur = 0;
    let isolatedId = null;

    function clear() {
      interactables = [];
      entityMap = {};
      explodeGoal = 0;
      explodeCur = 0;
      isolatedId = null;
    }

    function registerEntity(entityId, meshOrGroup, meta) {
      if (!meshOrGroup) return;
      const entry = entityMap[entityId] || {
        id: entityId,
        title: (meta && meta.title) || entityId,
        summary: (meta && meta.summary) || "",
        conceptId: (meta && meta.conceptId) || null,
        hidden: false,
        meshes: []
      };
      const addMesh = (m) => {
        if (!m.isMesh) return;
        m.userData.vxEntityId = entityId;
        if (!m.userData.vxBasePos) m.userData.vxBasePos = m.position.clone();
        if (meta && Array.isArray(meta.explodeVec) && THREE) {
          m.userData.vxExplodeVec = new THREE.Vector3(meta.explodeVec[0], meta.explodeVec[1], meta.explodeVec[2]);
        }
        if (m.material && !m.userData.vxBaseMatSaved) {
          m.userData.vxBaseEmissive = m.material.emissive ? m.material.emissive.getHex() : 0x000000;
          m.userData.vxBaseEmissiveInt = typeof m.material.emissiveIntensity === "number" ? m.material.emissiveIntensity : 0;
          m.userData.vxBaseOpacity = typeof m.material.opacity === "number" ? m.material.opacity : 1;
          m.userData.vxBaseTransparent = !!m.material.transparent;
          m.userData.vxBaseMatSaved = true;
        }
        if (!entry.meshes.includes(m)) entry.meshes.push(m);
        if (!interactables.includes(m)) interactables.push(m);
      };
      if (meshOrGroup.isMesh) addMesh(meshOrGroup);
      else if (typeof meshOrGroup.traverse === "function") meshOrGroup.traverse(addMesh);
      entityMap[entityId] = entry;
    }

    function pick(clientX, clientY, domElement, camera) {
      if (!raycaster || !domElement || !camera || interactables.length === 0) return null;
      const rect = domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      for (let i = 0; i < hits.length; i++) {
        const obj = hits[i].object;
        if (!obj.visible) continue;
        const eid = obj.userData.vxEntityId;
        if (eid && entityMap[eid]) {
          // Calculate spatial pan X from hit point
          let panX = ndc.x;
          if (hits[i].point && tmpWorldPos) {
            tmpWorldPos.copy(hits[i].point).project(camera);
            panX = Math.max(-0.85, Math.min(0.85, tmpWorldPos.x));
          }
          return {
            entityId: eid,
            mesh: obj,
            meta: entityMap[eid],
            point: hits[i].point,
            panX
          };
        }
      }
      return null;
    }

    function applyVisualState(selectedIds, opts) {
      const o = opts || {};
      const list = Array.isArray(selectedIds) ? selectedIds : [];
      const hasSelection = list.length > 0;
      const cutawayIds = Array.isArray(o.cutawayIds) ? o.cutawayIds : [];

      Object.keys(entityMap).forEach((eid) => {
        const entry = entityMap[eid];
        const isSelected = hasSelection && list.includes(eid);
        const isIsolatedOut = isolatedId && isolatedId !== eid;
        const isCut = !!o.cutaway && cutawayIds.includes(eid);
        const noDim = !!o.noDim;
        const emInt = typeof o.emissiveIntensity === "number" ? o.emissiveIntensity : 0.55;

        entry.meshes.forEach((m) => {
          m.visible = !entry.hidden && !isIsolatedOut;
          const mat = m.material;
          if (!mat) return;
          const isCustomShader = !!mat.isShaderMaterial;
          if (isCut) {
            mat.transparent = true;
            mat.depthWrite = false;
            mat.opacity = isSelected ? 0.36 : 0.18;
          } else if (isCustomShader || noDim) {
            // Preserve solid opaque PBR armies and custom GLSL shaders intact
          } else if (hasSelection && !isSelected) {
            mat.transparent = true;
            mat.depthWrite = true;
            mat.opacity = 0.52;
          } else {
            mat.transparent = m.userData.vxBaseTransparent;
            mat.depthWrite = !m.userData.vxBaseTransparent || m.userData.vxBaseOpacity > 0.9;
            mat.opacity = m.userData.vxBaseOpacity;
          }
          if (mat.emissive) {
            if (isSelected && emInt > 0.001) {
              const accentHex = o.accentResolver ? o.accentResolver(eid) : 0x2a5464;
              mat.emissive.setHex(accentHex);
              mat.emissiveIntensity = emInt;
            } else {
              mat.emissive.setHex(m.userData.vxBaseEmissive || 0x000000);
              mat.emissiveIntensity = m.userData.vxBaseEmissiveInt || 0;
            }
          }
          if (!isCustomShader) mat.needsUpdate = true;
        });
      });
    }

    function setExploded(amount) {
      explodeGoal = Math.max(0, Math.min(1, Number(amount) || 0));
    }

    function setIsolated(entityId) {
      isolatedId = entityId || null;
    }

    function setEntityVisible(entityId, visible) {
      if (entityMap[entityId]) entityMap[entityId].hidden = !visible;
    }

    function updateExplode(dt) {
      if (Math.abs(explodeGoal - explodeCur) < 0.001) return;
      const damp = 1 - Math.exp(-dt * 6.0);
      explodeCur += (explodeGoal - explodeCur) * damp;
      Object.keys(entityMap).forEach((eid) => {
        entityMap[eid].meshes.forEach((m) => {
          if (!m.userData.vxBasePos || !m.userData.vxExplodeVec || !tmpTargetPos) return;
          tmpTargetPos.copy(m.userData.vxBasePos).addScaledVector(m.userData.vxExplodeVec, explodeCur);
          m.position.copy(tmpTargetPos);
        });
      });
    }

    return {
      clear,
      registerEntity,
      pick,
      applyVisualState,
      setExploded,
      setIsolated,
      setEntityVisible,
      updateExplode,
      getEntity(id) { return entityMap[id] || null; },
      getAllEntities() { return Object.values(entityMap); },
      getExploded() { return explodeGoal; }
    };
  }

  return { createManager };
});
