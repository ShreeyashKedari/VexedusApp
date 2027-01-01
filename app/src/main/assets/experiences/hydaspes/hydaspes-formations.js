/* ==========================================================================
   VEXEDUS Hydaspes — Armies, Props, World-Space Motion & Picking
   - Manages 28 rigged CC0 GLB animation controllers (4 elephants, 10 hoplites,
     10 Paurava warriors, 4 Quaternius warhorses) + 8 calibrated camp tents.
   - Smooth continuous world-space displacement (no walk-in-place), velocity-
     aligned heading yaw, staggered animation phases, and corridor-safe paths
     (no hoplites inside river; no cavalry-phalanx clipping).
   - Upgraded dark-timber bronze-rimmed spoked chariots sinking subtly in
     Stage 5 mudflats, wind-rippled banners, flowing chevron tactical arrows,
     and soft contact-AO ground discs under all hero units & tents.
   - Registers all loaded GLB meshes with interactMgr for real raycast picking.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(
      require("./hydaspes-terrain.js"),
      require("./hydaspes-shaders.js")
    );
  } else {
    root.VexedusHydaspesFormations = factory(
      root.VexedusHydaspesTerrain,
      root.VexedusHydaspesShaders
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Terrain, Shaders) {
  "use strict";

  function lerp(a, b, k) {
    return a + (b - a) * Math.max(0, Math.min(1, k));
  }

  function lerpAngle(a, b, k) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.max(0, Math.min(1, k));
  }

  // Pure deterministic path solver — also exported for automated no-clip unit tests!
  function computeFormationTargets(tRaw) {
    const t = Math.max(0, Math.min(1, Number(tRaw) || 0));

    // Macedonian Phalanx center (stays clearly on west bank for t <= 0.22,
    // marches north to island ford, crosses safely east, engages center at t >= 0.65)
    let phX, phZ, phYaw;
    if (t <= 0.20) {
      const k = t / 0.20;
      phX = lerp(-4.55, -3.95, k);
      phZ = lerp(0.55, 0.20, k);
      phYaw = Math.PI / 2;
    } else if (t <= 0.34) {
      const k = (t - 0.20) / 0.14;
      phX = lerp(-3.95, -3.25, k);
      phZ = lerp(0.20, -4.60, k);
      phYaw = Math.atan2(0.7, -4.8);
    } else if (t <= 0.46) {
      // Cross straight east over the upstream wooded island ford
      const k = (t - 0.34) / 0.12;
      phX = lerp(-3.25, 0.85, k);
      phZ = -4.60;
      phYaw = Math.PI / 2;
    } else if (t <= 0.64) {
      // Advance south on the DRY eastern bank toward the Karri plain clash
      const k = (t - 0.46) / 0.18;
      phX = lerp(0.85, 1.38, k);
      phZ = lerp(-4.60, 0.05, k);
      phYaw = lerpAngle(0.12, Math.PI / 2, k);
    } else {
      const k = (t - 0.64) / 0.36;
      phX = lerp(1.38, 1.62, Math.min(1, k * 1.1));
      phZ = lerp(0.05, 0.28, Math.min(1, k * 1.1));
      phYaw = Math.PI / 2;
    }

    // Companion Cavalry wing — always holds clear north/flank lane away from phalanx
    let cavX, cavZ, cavYaw;
    if (t <= 0.20) {
      const k = t / 0.20;
      cavX = lerp(-5.45, -4.65, k);
      cavZ = lerp(-2.15, -2.55, k);
      cavYaw = Math.PI / 2;
    } else if (t <= 0.40) {
      const k = (t - 0.20) / 0.20;
      cavX = lerp(-4.65, -0.65, k);
      cavZ = lerp(-2.55, -5.05, k);
      cavYaw = Math.atan2(4.0, -2.5);
    } else if (t <= 0.62) {
      const k = (t - 0.40) / 0.22;
      cavX = lerp(-0.65, 3.35, k);
      cavZ = lerp(-5.05, -2.85, k);
      cavYaw = Math.atan2(4.0, 2.2);
    } else {
      const k = (t - 0.62) / 0.38;
      cavX = lerp(3.35, 5.25, k);
      cavZ = lerp(-2.85, -1.95, k);
      cavYaw = lerp(Math.atan2(1.9, 0.9), -Math.PI * 0.72, k);
    }

    // Enforce hard separation from phalanx center & keep east-bank ford clear
    const sepX = cavX - phX;
    const sepZ = cavZ - phZ;
    const sepDist = Math.hypot(sepX, sepZ);
    if (sepDist < 2.35) {
      const push = 2.35 - sepDist;
      const nx = sepDist > 0.01 ? sepX / sepDist : 0.4;
      const nz = sepDist > 0.01 ? sepZ / sepDist : -0.9;
      cavX += nx * push;
      cavZ += Math.min(-0.35, nz) * push;
    }

    // Paurava War Elephants center (firm eastern Karri plain facing West)
    const elX = t < 0.5 ? lerp(4.55, 3.72, t / 0.5) : lerp(3.72, 3.22, Math.min(1, (t - 0.5) / 0.32));
    const elZ = lerp(0.70, 0.30, Math.min(1, t / 0.65));
    const elYaw = -Math.PI / 2;

    // King Porus royal mount directly behind central elephants
    const porusX = elX + 1.55;
    const porusZ = elZ;

    // Alexander leads cavalry wing, approaching Porus cleanly during Stage 9–10 reconciliation
    let alexX = cavX + 0.55;
    let alexZ = cavZ + 0.12;
    let alexYaw = cavYaw;
    if (t >= 0.88) {
      const mk = Math.min(1, (t - 0.88) / 0.12);
      alexX = lerp(alexX, porusX - 1.75, mk);
      alexZ = lerp(alexZ, porusZ + 0.18, mk);
      alexYaw = Math.PI / 2;
    }

    // Mud-trapped southern chariots (sink subtly after t >= 0.35)
    const chX = t < 0.42 ? lerp(3.35, 2.75, t / 0.42) : 2.75;
    const mudSink = t >= 0.35 ? Math.min(1, (t - 0.35) / 0.25) : 0.18;

    return {
      phalanx: { x: phX, z: phZ, yaw: phYaw },
      cavalry: { x: cavX, z: cavZ, yaw: cavYaw },
      elephants: { x: elX, z: elZ, yaw: elYaw },
      porus: { x: porusX, z: porusZ, yaw: elYaw },
      alexander: { x: alexX, z: alexZ, yaw: alexYaw },
      chariots: { x: chX, z: 3.15, mudSink }
    };
  }

  function calibrateImportedMaterials(obj, kind) {
    obj.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        if (kind === "tent") {
          // Weathered linen canvas (fixes blown-out white tents under ACESFilmic)
          if (m.color) m.color.setRGB(0.68, 0.61, 0.50);
          if (typeof m.roughness === "number") m.roughness = 0.94;
          if (typeof m.metalness === "number") m.metalness = 0.0;
        } else if (kind === "elephant") {
          // Prevent chrome-black mirror look on armor plates while keeping rich sheen
          if (typeof m.roughness === "number") m.roughness = Math.max(0.38, m.roughness);
          if (typeof m.metalness === "number") m.metalness = Math.min(0.65, m.metalness);
          m.envMapIntensity = 0.85;
        } else if (kind === "soldier" || kind === "horse") {
          if (typeof m.roughness === "number") m.roughness = Math.max(0.42, m.roughness);
          m.envMapIntensity = 0.78;
        }
        m.needsUpdate = true;
      });
    });
  }

  function makeWoodCanvasTex(THREE) {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#3f2614";
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y++) {
      const shade = 44 + ((y * 19) % 24) + Math.round(Math.sin(y * 0.4) * 8);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade}, ${Math.max(12, shade - 18)})`;
      ctx.fillRect(0, y, 64, 1);
    }
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildChariotMesh(THREE, woodMat, bronzeMat, darkRimMat, wickerMat) {
    const ch = new THREE.Group();
    // Heavy plank deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.055, 0.36), woodMat);
    deck.position.y = 0.175;
    // Curved wicker front shield & bronze top lip
    const frontApron = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.28, 10, 1, true, Math.PI * 0.5, Math.PI), wickerMat);
    frontApron.position.set(-0.08, 0.31, 0);
    frontApron.rotation.y = Math.PI;
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 12, Math.PI), bronzeMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.rotation.z = Math.PI / 2;
    topRim.position.set(-0.08, 0.45, 0);
    // Side framing rails
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.032), woodMat);
    sideL.position.set(0.03, 0.27, -0.17);
    const sideR = sideL.clone();
    sideR.position.z = 0.17;
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.028, 0.042), bronzeMat);
    trimL.position.set(0.03, 0.37, -0.17);
    const trimR = trimL.clone();
    trimR.position.z = 0.17;
    // Axle, draft pole, curved yoke
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.56, 8), bronzeMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(0.02, 0.155, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.62, 6), woodMat);
    pole.rotation.z = Math.PI / 2 - 0.12;
    pole.position.set(-0.46, 0.22, 0);
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.40, 6), bronzeMat);
    yoke.rotation.x = Math.PI / 2;
    yoke.position.set(-0.75, 0.26, 0);
    // Mud-caked 8-spoke bronze-tyred wheels
    [-0.24, 0.24].forEach((wz) => {
      const wheel = new THREE.Group();
      wheel.position.set(0.02, 0.155, wz);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 8, 18), darkRimMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 8), bronzeMat);
      hub.rotation.x = Math.PI / 2;
      wheel.add(tire, hub);
      for (let sp = 0; sp < 4; sp++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.29, 0.014), woodMat);
        spoke.rotation.z = (sp * Math.PI) / 4;
        wheel.add(spoke);
      }
      ch.add(wheel);
    });
    ch.add(deck, frontApron, topRim, sideL, sideR, trimL, trimR, axle, pole, yoke);
    return ch;
  }

  function buildFormationsSystem(THREE, root, interactMgr, assetMgr, entityMeta, profile, createAnimationController) {
    const elephantCtrls = [];
    const macSoldierCtrls = [];
    const indSoldierCtrls = [];
    const horseCtrls = [];
    const heroElephants = [];
    const heroMacSoldiers = [];
    const heroIndSoldiers = [];
    const heroHorses = [];
    const aoDiscs = [];

    const heroGroupsRoot = new THREE.Group();
    const macPhalanxGroup = new THREE.Group();
    const cavWingGroup = new THREE.Group();
    const indInfantryGroup = new THREE.Group();
    const chariotsGroup = new THREE.Group();
    const tentsGroup = new THREE.Group();
    const banners = [];
    const campFires = [];
    const tentAnchors = [];
    root.add(heroGroupsRoot, macPhalanxGroup, cavWingGroup, indInfantryGroup, chariotsGroup, tentsGroup);

    const aoGeo = new THREE.PlaneGeometry(1, 1);
    aoGeo.rotateX(-Math.PI / 2);
    const aoMat = Shaders.createContactAoMaterial(THREE, 0.44);

    function attachAoDisc(parent, rx, rz, yOffset) {
      const disc = new THREE.Mesh(aoGeo, aoMat);
      disc.scale.set(rx, 1, rz);
      disc.position.y = yOffset || 0.025;
      disc.visible = !!profile.enableContactAo;
      disc.renderOrder = 1;
      parent.add(disc);
      aoDiscs.push(disc);
      return disc;
    }

    function enableShadowsOn(obj, cast) {
      obj.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = cast !== undefined ? cast : !!profile.shadowEnabled;
          o.receiveShadow = true;
        }
      });
    }

    // Camps, weathered standards & decoy campfires
    const addCampMeta = (baseX, baseZ, bannerHex, count, hasFire) => {
      const bMat = new THREE.MeshStandardMaterial({ color: bannerHex, side: THREE.DoubleSide, roughness: 0.65, metalness: 0.05 });
      const pMat = new THREE.MeshStandardMaterial({ color: 0x8f774d, metalness: 0.35, roughness: 0.52 });
      for (let i = 0; i < count; i++) {
        const x = baseX + ((i % 2) - 0.5) * 1.65;
        const z = baseZ + (Math.floor(i / 2) - 1.0) * 1.65;
        tentAnchors.push({ x, y: Terrain.terrainHeight(x, z), z, rotY: baseX < 0 ? 1.3 : -1.8 });
      }
      const by = Terrain.terrainHeight(baseX, baseZ);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.55, 8), pMat);
      pole.position.set(baseX, by + 0.76, baseZ);
      const clothGeo = new THREE.PlaneGeometry(0.60, 0.32, 6, 2);
      clothGeo.translate(0.30, 0, 0);
      const cloth = new THREE.Mesh(clothGeo, bMat);
      cloth.position.set(baseX, by + 1.30, baseZ);
      root.add(pole, cloth);
      banners.push({ cloth, clothGeo, baseVerts: Float32Array.from(clothGeo.attributes.position.array) });

      if (hasFire) {
        const fy = Terrain.terrainHeight(baseX + 1.15, baseZ - 0.25);
        const fireLight = new THREE.PointLight(0xff8c38, 1.25, 6.2);
        fireLight.position.set(baseX + 1.15, fy + 0.45, baseZ - 0.25);
        const ember = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.28, 7),
          new THREE.MeshBasicMaterial({ color: 0xffa842, transparent: true, opacity: 0.88 })
        );
        ember.position.set(baseX + 1.15, fy + 0.14, baseZ - 0.25);
        root.add(fireLight, ember);
        campFires.push({ light: fireLight, ember });
      }
    };
    addCampMeta(-9.2, 2.2, 0x2c66a8, 4, true);
    addCampMeta(9.4, 1.0, 0xc26e12, 4, true);

    // Sarissa Pikes for Macedonian Phalanx
    const phCount = 10;
    const phPikeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.009, 0.013, 1.65, 6),
      new THREE.MeshStandardMaterial({ color: 0x6f5a38, metalness: 0.28, roughness: 0.56 }),
      phCount
    );
    phPikeInst.castShadow = !!profile.shadowEnabled;
    root.add(phPikeInst);

    // Upgraded ancient timber & bronze spoked war chariots on southern mudflat
    const woodTex = makeWoodCanvasTex(THREE);
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x9b744f, roughness: 0.80, metalness: 0.08 });
    const wickerMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x826040, roughness: 0.88, metalness: 0.05, side: THREE.DoubleSide });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb88b47, roughness: 0.38, metalness: 0.65 });
    const darkRimMat = new THREE.MeshStandardMaterial({ color: 0x423020, roughness: 0.62, metalness: 0.32 });
    const chariotUnits = [];
    for (let i = 0; i < 4; i++) {
      const ch = buildChariotMesh(THREE, woodMat, bronzeMat, darkRimMat, wickerMat);
      enableShadowsOn(ch);
      attachAoDisc(ch, 0.86, 0.68, 0.02);
      chariotsGroup.add(ch);
      chariotUnits.push(ch);
    }

    // Leader Anchor Groups (refined thin translucent rings + royal mounts)
    const alexGroup = new THREE.Group();
    const alexCrest = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.46, 28),
      new THREE.MeshBasicMaterial({ color: 0x38cfc4, side: THREE.DoubleSide, transparent: true, opacity: 0.52, depthWrite: false })
    );
    alexCrest.rotation.x = -Math.PI / 2;
    alexCrest.position.y = 0.03;
    alexGroup.add(alexCrest);
    attachAoDisc(alexGroup, 0.82, 0.50, 0.02);
    root.add(alexGroup);

    const porusGroup = new THREE.Group();
    const porusBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.74, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.58, depthWrite: false })
    );
    porusBeacon.rotation.x = -Math.PI / 2;
    porusBeacon.position.y = 0.03;
    porusGroup.add(porusBeacon);
    attachAoDisc(porusGroup, 1.32, 0.90, 0.02);
    root.add(porusGroup);

    // Animated Grounded Tactical Route Arrows (flowing chevron shader)
    const arrowGroup = new THREE.Group();
    const arrowMats = [];
    const buildGroundedArrow = (pts2d, colorHex, radius) => {
      const pts3 = pts2d.map(([x, z]) => new THREE.Vector3(x, Terrain.terrainHeight(x, z) + 0.16, z));
      const curve = new THREE.CatmullRomCurve3(pts3);
      const geo = new THREE.TubeGeometry(curve, 52, radius, 6, false);
      const mat = new THREE.ShaderMaterial({
        vertexShader: Shaders.ARROW_VERTEX,
        fragmentShader: Shaders.ARROW_FRAGMENT,
        uniforms: {
          uTime: { value: 0.0 },
          uColor: { value: new THREE.Color(colorHex) },
          uOpacity: { value: 0.82 }
        },
        transparent: true,
        depthWrite: false
      });
      arrowMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 3;
      arrowGroup.add(m);
    };
    buildGroundedArrow([[-4.5, 1.2], [-4.8, -2.5], [-3.2, -4.6], [-0.2, -4.5], [1.2, -1.6]], 0x38cfc4, 0.055);
    buildGroundedArrow([[1.2, -2.8], [4.5, -2.5], [5.8, 0.4], [3.9, 1.85]], 0x60a5fa, 0.052);
    arrowGroup.visible = false;
    root.add(arrowGroup);

    // World-space movement & animation state
    let goalT = 0;
    let curT = 0;
    let activeElClip = "Idle";
    let activeMacClip = "Idle";
    let activeIndClip = "Idle";
    let activeHorseClip = "Idle";

    const mPos = new THREE.Vector3();
    const mSc = new THREE.Vector3();
    const mMat = new THREE.Matrix4();
    const pikeCarryQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, -0.34));
    const pikeBraceQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.10, 0, -1.24));
    const tmpPikeQ = new THREE.Quaternion();

    function setClipOnAll(ctrls, clipName) {
      for (let i = 0; i < ctrls.length; i++) {
        ctrls[i].crossFadeTo(clipName, 0.34, { loop: true });
      }
    }

    function applyStageClips(t) {
      if (t < 0.22) {
        activeElClip = "Idle"; activeMacClip = "Idle"; activeIndClip = "Idle"; activeHorseClip = "Idle";
      } else if (t < 0.45) {
        activeElClip = "Idle"; activeMacClip = "March"; activeIndClip = "Idle"; activeHorseClip = "Walk";
      } else if (t < 0.58) {
        activeElClip = "Walk"; activeMacClip = "March"; activeIndClip = "March"; activeHorseClip = "Gallop";
      } else if (t < 0.70) {
        activeElClip = "Trumpet"; activeMacClip = "SpearBrace"; activeIndClip = "Guard"; activeHorseClip = "Gallop";
      } else if (t < 0.87) {
        activeElClip = "Charge"; activeMacClip = "SpearBrace"; activeIndClip = "Guard"; activeHorseClip = "Gallop";
      } else {
        activeElClip = "Idle"; activeMacClip = "Idle"; activeIndClip = "Idle"; activeHorseClip = "Idle";
      }
      setClipOnAll(elephantCtrls, activeElClip);
      setClipOnAll(macSoldierCtrls, activeMacClip);
      setClipOnAll(indSoldierCtrls, activeIndClip);
      setClipOnAll(horseCtrls, activeHorseClip);
    }

    function applyTransforms(t, smoothHeading) {
      const f = computeFormationTargets(t);
      const braceFactor = (activeMacClip === "SpearBrace") ? 1.0 : 0.0;
      tmpPikeQ.copy(pikeCarryQ).slerp(pikeBraceQ, braceFactor);

      // Macedonian Hoplites (2 staggered ranks)
      for (let i = 0; i < heroMacSoldiers.length; i++) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        const x = f.phalanx.x + 0.35 - row * 0.58;
        const z = f.phalanx.z + (col - 2) * 0.56 + row * 0.22;
        const y = Terrain.terrainHeight(x, z);
        const h = heroMacSoldiers[i];
        h.position.set(x, y, z);
        h.rotation.y = smoothHeading ? lerpAngle(h.rotation.y, f.phalanx.yaw, 0.16) : f.phalanx.yaw;
        if (i < phCount) {
          mPos.set(x + (braceFactor > 0.5 ? 0.36 : 0.24), y + (braceFactor > 0.5 ? 0.48 : 0.72), z + 0.06);
          mSc.setScalar(1);
          mMat.compose(mPos, tmpPikeQ, mSc);
          phPikeInst.setMatrixAt(i, mMat);
        }
      }
      phPikeInst.instanceMatrix.needsUpdate = true;

      // Companion Cavalry wing (animated Quaternius warhorses)
      for (let i = 0; i < heroHorses.length; i++) {
        const h = heroHorses[i];
        const x = f.cavalry.x - 0.50 - (i % 2) * 0.78;
        const z = f.cavalry.z + (i - 1) * 0.80;
        const y = Terrain.terrainHeight(x, z);
        h.position.set(x, y, z);
        h.rotation.y = smoothHeading ? lerpAngle(h.rotation.y, f.cavalry.yaw, 0.16) : f.cavalry.yaw;
      }

      // Alexander lead mount
      alexGroup.position.set(f.alexander.x, Terrain.terrainHeight(f.alexander.x, f.alexander.z), f.alexander.z);
      alexGroup.rotation.y = smoothHeading ? lerpAngle(alexGroup.rotation.y, f.alexander.yaw, 0.16) : f.alexander.yaw;

      // Paurava War Elephants
      for (let i = 0; i < heroElephants.length; i++) {
        const e = heroElephants[i];
        const x = f.elephants.x + (i === 1 ? -0.18 : 0.30);
        const z = f.elephants.z + (i - 1) * 1.68;
        e.position.set(x, Terrain.terrainHeight(x, z), z);
        e.rotation.y = f.elephants.yaw;
      }

      // King Porus royal mount
      porusGroup.position.set(f.porus.x, Terrain.terrainHeight(f.porus.x, f.porus.z), f.porus.z);
      porusGroup.rotation.y = f.porus.yaw;

      // Paurava / Indian infantry cleanly behind Porus
      for (let i = 0; i < heroIndSoldiers.length; i++) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        const x = f.porus.x + 1.25 + row * 0.64;
        const z = f.elephants.z + (col - 2) * 0.74 + row * 0.24;
        const w = heroIndSoldiers[i];
        w.position.set(x, Terrain.terrainHeight(x, z), z);
        w.rotation.y = f.elephants.yaw;
      }

      // Mud-trapped timber war chariots (sunk subtly into soaked clay flats)
      for (let i = 0; i < chariotUnits.length; i++) {
        const x = f.chariots.x + (i % 2) * 1.18;
        const z = f.chariots.z + Math.floor(i / 2) * 1.08;
        const sink = f.chariots.mudSink * (i === 0 || i === 2 ? 0.085 : 0.055);
        chariotUnits[i].position.set(x, Terrain.terrainHeight(x, z) - sink, z);
        chariotUnits[i].rotation.y = 0.10 * (i % 2 ? -1 : 1);
        chariotUnits[i].rotation.z = (i % 2 ? -0.055 : 0.065) * f.chariots.mudSink;
        chariotUnits[i].rotation.x = 0.03 * f.chariots.mudSink;
      }

      return f;
    }

    function populateFromGlbs([elGlb, macGlb, indGlb, horseGlb, tentGlb]) {
      // 1. War Elephants (3 line + 1 royal mount)
      if (elGlb && elGlb.scene) {
        for (let i = 0; i < 3; i++) {
          const inst = assetMgr.cloneWithSkeleton(elGlb.scene);
          inst.scale.setScalar(0.46);
          calibrateImportedMaterials(inst, "elephant");
          enableShadowsOn(inst);
          attachAoDisc(inst, 2.35, 1.45, 0.04);
          heroGroupsRoot.add(inst);
          heroElephants.push(inst);
          if (createAnimationController && elGlb.animations.length) {
            const ctrl = createAnimationController(inst, elGlb.animations);
            ctrl.play("Idle", { loop: true });
            ctrl.update(0.27 * i); // staggered organic phase
            elephantCtrls.push(ctrl);
          }
        }
        const royalInst = assetMgr.cloneWithSkeleton(elGlb.scene);
        royalInst.scale.setScalar(0.56);
        calibrateImportedMaterials(royalInst, "elephant");
        enableShadowsOn(royalInst);
        porusGroup.add(royalInst);
        if (createAnimationController && elGlb.animations.length) {
          const ctrl = createAnimationController(royalInst, elGlb.animations);
          ctrl.play("Idle", { loop: true });
          ctrl.update(0.41);
          elephantCtrls.push(ctrl);
        }
      }

      // 2. Macedonian Hoplites (10 rigged soldiers)
      if (macGlb && macGlb.scene) {
        for (let i = 0; i < 10; i++) {
          const inst = assetMgr.cloneWithSkeleton(macGlb.scene);
          inst.scale.setScalar(0.48);
          calibrateImportedMaterials(inst, "soldier");
          enableShadowsOn(inst);
          attachAoDisc(inst, 0.72, 0.62, 0.03);
          macPhalanxGroup.add(inst);
          heroMacSoldiers.push(inst);
          if (createAnimationController && macGlb.animations.length) {
            const ctrl = createAnimationController(inst, macGlb.animations);
            ctrl.play("Idle", { loop: true });
            ctrl.update(0.13 * i);
            macSoldierCtrls.push(ctrl);
          }
        }
      }

      // 3. Paurava / Indian Infantry (10 rigged soldiers)
      if (indGlb && indGlb.scene) {
        for (let i = 0; i < 10; i++) {
          const inst = assetMgr.cloneWithSkeleton(indGlb.scene);
          inst.scale.setScalar(0.48);
          calibrateImportedMaterials(inst, "soldier");
          enableShadowsOn(inst);
          attachAoDisc(inst, 0.72, 0.62, 0.03);
          indInfantryGroup.add(inst);
          heroIndSoldiers.push(inst);
          if (createAnimationController && indGlb.animations.length) {
            const ctrl = createAnimationController(inst, indGlb.animations);
            ctrl.play("Idle", { loop: true });
            ctrl.update(0.17 * i);
            indSoldierCtrls.push(ctrl);
          }
        }
      }

      // 4. Quaternius Animated Warhorses (Alexander mount + 3 Companion wing)
      if (horseGlb && horseGlb.scene) {
        const leadMount = assetMgr.cloneWithSkeleton(horseGlb.scene);
        leadMount.scale.setScalar(0.54);
        calibrateImportedMaterials(leadMount, "horse");
        enableShadowsOn(leadMount);
        alexGroup.add(leadMount);
        if (createAnimationController && horseGlb.animations.length) {
          const ctrl = createAnimationController(leadMount, horseGlb.animations);
          ctrl.play("Idle", { loop: true });
          ctrl.update(0.19);
          horseCtrls.push(ctrl);
        }
        for (let i = 0; i < 3; i++) {
          const inst = assetMgr.cloneWithSkeleton(horseGlb.scene);
          inst.scale.setScalar(0.48);
          calibrateImportedMaterials(inst, "horse");
          enableShadowsOn(inst);
          attachAoDisc(inst, 1.35, 0.70, 0.03);
          cavWingGroup.add(inst);
          heroHorses.push(inst);
          if (createAnimationController && horseGlb.animations.length) {
            const ctrl = createAnimationController(inst, horseGlb.animations);
            ctrl.play("Idle", { loop: true });
            ctrl.update(0.23 * (i + 1));
            horseCtrls.push(ctrl);
          }
        }
      }

      // 5. Camp Tents (calibrated canvas albedo)
      if (tentGlb && tentGlb.scene) {
        tentAnchors.forEach((ta) => {
          const inst = tentGlb.scene.clone(true);
          inst.scale.setScalar(0.40);
          calibrateImportedMaterials(inst, "tent");
          enableShadowsOn(inst);
          inst.position.set(ta.x, ta.y - 0.02, ta.z);
          inst.rotation.y = ta.rotY;
          attachAoDisc(inst, 2.2, 2.2, 0.05);
          tentsGroup.add(inst);
        });
      }

      // Register entities AFTER GLBs are mounted so raycast picking hits real geometry!
      if (interactMgr) {
        interactMgr.registerEntity("hyd-macedonian-phalanx", macPhalanxGroup, entityMeta["hyd-macedonian-phalanx"]);
        interactMgr.registerEntity("hyd-companion-cavalry", cavWingGroup, entityMeta["hyd-companion-cavalry"]);
        interactMgr.registerEntity("hyd-indian-elephants", heroGroupsRoot, entityMeta["hyd-indian-elephants"]);
        interactMgr.registerEntity("hyd-indian-chariots", chariotsGroup, entityMeta["hyd-indian-chariots"]);
        interactMgr.registerEntity("hyd-alexander", alexGroup, entityMeta["hyd-alexander"]);
        interactMgr.registerEntity("hyd-porus", porusGroup, entityMeta["hyd-porus"]);
      }

      applyTransforms(0, false);
      applyStageClips(0);
    }

    function applyProfile(nextProfile) {
      phPikeInst.castShadow = !!nextProfile.shadowEnabled;
      for (let i = 0; i < aoDiscs.length; i++) {
        aoDiscs[i].visible = !!nextProfile.enableContactAo;
      }
      [heroGroupsRoot, macPhalanxGroup, cavWingGroup, indInfantryGroup, chariotsGroup, tentsGroup].forEach((g) => {
        enableShadowsOn(g, !!nextProfile.shadowEnabled);
      });
    }

    function setProgress(t, immediate) {
      goalT = Math.max(0, Math.min(1, Number(t) || 0));
      if (immediate) {
        curT = goalT;
        applyTransforms(curT, false);
      }
      applyStageClips(goalT);
    }

    const clashCenterOut = new THREE.Vector3(2.2, 0.2, 0.3);
    function update(dt, simTime, storm) {
      // Smooth continuous world-space displacement between stage keyframes (fixes walk-in-place)
      if (Math.abs(goalT - curT) > 0.0005 && dt > 0) {
        const step = Math.sign(goalT - curT) * Math.min(Math.abs(goalT - curT), dt * 0.14);
        curT += step;
      } else {
        curT = goalT;
      }
      const f = applyTransforms(curT, dt > 0);
      clashCenterOut.set(
        (f.phalanx.x + f.elephants.x) * 0.5,
        0.2,
        (f.phalanx.z + f.elephants.z) * 0.5
      );

      // Cloth banner vertex ripple
      const windStr = 0.025 + storm * 0.055;
      for (let i = 0; i < banners.length; i++) {
        const b = banners[i];
        const pos = b.clothGeo.attributes.position;
        const base = b.baseVerts;
        for (let v = 0; v < pos.count; v++) {
          const bx = base[v * 3];
          const by = base[v * 3 + 1];
          const pin = Math.max(0, bx / 0.60);
          pos.setZ(v, Math.sin(simTime * (3.8 + storm * 2.5) - bx * 8.0 + by * 2.0 + i) * windStr * pin);
        }
        pos.needsUpdate = true;
      }

      // Campfire flicker
      for (let i = 0; i < campFires.length; i++) {
        const cf = campFires[i];
        const flick = 0.80 + Math.sin(simTime * 9.5 + i * 2.1) * 0.20;
        cf.light.intensity = (0.75 + storm * 0.95) * flick;
        cf.ember.scale.set(1, flick, 1);
      }

      // Animated flowing arrow chevrons
      for (let i = 0; i < arrowMats.length; i++) {
        arrowMats[i].uniforms.uTime.value = simTime;
      }

      return clashCenterOut;
    }

    return {
      populateFromGlbs,
      applyProfile,
      setProgress,
      setArrowsVisible(v) { arrowGroup.visible = !!v; },
      setElephantClip(clip) { activeElClip = clip; setClipOnAll(elephantCtrls, clip); },
      setSoldierClip(macClip, indClip) {
        if (macClip) { activeMacClip = macClip; setClipOnAll(macSoldierCtrls, macClip); }
        if (indClip) { activeIndClip = indClip; setClipOnAll(indSoldierCtrls, indClip); }
      },
      setHorseClip(clip) { activeHorseClip = clip; setClipOnAll(horseCtrls, clip); },
      getActiveElClip() { return activeElClip; },
      getGroupPositions() {
        return {
          porus: porusGroup.position,
          alexander: alexGroup.position,
          leadElephant: heroElephants[1] ? heroElephants[1].position : null
        };
      },
      update
    };
  }

  return {
    computeFormationTargets,
    buildFormationsSystem
  };
});
