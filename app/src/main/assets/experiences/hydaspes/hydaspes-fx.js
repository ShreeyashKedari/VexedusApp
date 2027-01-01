/* ==========================================================================
   VEXEDUS Hydaspes — Pooled GPU Weather, Mist, Splash & DustFX System
   Driven by wind, storm intensity, mud wetness, battle progress, and quality
   profile budgets:
     - Slanted monsoon rain streaks (instanced thin feathered planes)
     - Riverbank raindrop splash ripple rings
     - Low drifting river mist puffs hugging the swollen Jhelum channel
     - Battlefield dust / mud kick-up puffs beneath advancing elephants/cavalry
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./hydaspes-terrain.js"));
  } else {
    root.VexedusHydaspesFx = factory(root.VexedusHydaspesTerrain);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Terrain) {
  "use strict";

  function makeSoftRadialTex(THREE, innerRgba, outerRgba) {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.55, innerRgba.replace(/[\d.]+\)$/, "0.35)"));
    g.addColorStop(1, outerRgba);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  function makeRingTex(THREE) {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext("2d");
    ctx.strokeStyle = "rgba(215, 232, 248, 0.85)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(32, 32, 22, 0, Math.PI * 2);
    ctx.stroke();
    return new THREE.CanvasTexture(cv);
  }

  function buildFxSystem(THREE, profile) {
    const group = new THREE.Group();

    const mPos = new THREE.Vector3();
    const mQ = new THREE.Quaternion();
    const mSc = new THREE.Vector3();
    const mMat = new THREE.Matrix4();
    const rainQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0, 0.24));
    const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const billboardQ = new THREE.Quaternion();

    // 1. Slanted Monsoon Rain Streaks
    const maxRain = 460;
    const rainGeo = new THREE.PlaneGeometry(0.012, 0.58);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xc2daf2,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, maxRain);
    const rainState = [];
    for (let i = 0; i < maxRain; i++) {
      rainState.push({
        x: ((i * 3.17) % 24) - 12,
        y: ((i * 1.93) % 8.5),
        z: ((i * 2.41) % 20) - 10,
        speed: 8.5 + (i % 5) * 1.1
      });
    }
    group.add(rainInst);

    // 2. Riverbank Raindrop Splash Rings
    const maxSplash = 64;
    const splashTex = makeRingTex(THREE);
    const splashGeo = new THREE.PlaneGeometry(0.32, 0.32);
    const splashMat = new THREE.MeshBasicMaterial({
      map: splashTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, maxSplash);
    const splashState = [];
    for (let i = 0; i < maxSplash; i++) {
      const z = -10 + ((i * 1.73) % 20);
      const rx = Terrain.riverCenterX(z);
      const offset = (((i * 0.618) % 1) * 2 - 1) * (Terrain.riverHalfWidth(z) - 0.18);
      splashState.push({ x: rx + offset, z, phase: (i * 0.37) % 1 });
    }
    group.add(splashInst);

    // 3. Low Drifting River Mist Sheets
    const maxMist = 38;
    const mistTex = makeSoftRadialTex(THREE, "rgba(186, 206, 224, 0.30)", "rgba(186, 206, 224, 0.0)");
    const mistGeo = new THREE.PlaneGeometry(4.2, 2.2);
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mistInst = new THREE.InstancedMesh(mistGeo, mistMat, maxMist);
    const mistState = [];
    for (let i = 0; i < maxMist; i++) {
      const z = -13 + (i / maxMist) * 26;
      const rx = Terrain.riverCenterX(z);
      mistState.push({
        baseX: rx + (((i * 0.37) % 1) - 0.5) * 2.2,
        z,
        y: 0.18 + (i % 4) * 0.16,
        phase: (i * 1.43) % (Math.PI * 2),
        scale: 0.85 + (i % 4) * 0.32
      });
    }
    group.add(mistInst);

    // 4. Battlefield Dust & Mud Splatter Puffs (driven by stage clash & movement)
    const maxDust = 96;
    const dustTex = makeSoftRadialTex(THREE, "rgba(176, 152, 118, 0.44)", "rgba(176, 152, 118, 0.0)");
    const dustGeo = new THREE.PlaneGeometry(0.65, 0.65);
    const dustMat = new THREE.MeshBasicMaterial({
      map: dustTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    const dustInst = new THREE.InstancedMesh(dustGeo, dustMat, maxDust);
    const dustState = [];
    for (let i = 0; i < maxDust; i++) {
      dustState.push({
        x: 2.0 + ((i * 0.71) % 3.2) - 1.6,
        z: ((i * 0.53) % 4.0) - 2.0,
        life: (i * 0.29) % 1.0,
        ox: (((i * 0.41) % 1) - 0.5) * 2.8,
        oz: (((i * 0.67) % 1) - 0.5) * 3.2,
        scale: 0.55 + (i % 5) * 0.22
      });
    }
    group.add(dustInst);

    let activeProfile = profile;
    function applyProfile(nextProfile) {
      activeProfile = nextProfile;
      rainInst.count = Math.min(maxRain, nextProfile.rainCount);
      splashInst.count = Math.min(maxSplash, nextProfile.splashCount);
      mistInst.count = Math.min(maxMist, nextProfile.mistCount);
      dustInst.count = Math.min(maxDust, nextProfile.dustCount);
      splashInst.visible = splashInst.count > 0;
    }
    applyProfile(profile);

    function update(dt, simTime, moodState, camera, anchorCenter) {
      const storm = moodState.storm;
      const mistAmt = moodState.mist;
      const dustAmt = moodState.dust;
      const night = moodState.night;

      if (camera) billboardQ.copy(camera.quaternion);

      // Rain
      rainInst.visible = storm > 0.14 && rainInst.count > 0;
      if (rainInst.visible) {
        rainMat.opacity = (0.08 + storm * 0.22) * (1 - night * 0.35);
        for (let i = 0; i < rainInst.count; i++) {
          const r = rainState[i];
          if (dt > 0) {
            r.y -= dt * (r.speed + storm * 5.2);
            r.x -= dt * (1.4 + storm * 1.3);
            if (r.y < 0.0) {
              r.y = 8.2;
              r.x = ((i * 3.17) % 24) - 12;
            }
          }
          mPos.set(r.x, r.y, r.z);
          mSc.set(1.0, 0.72 + storm * 0.78, 1.0);
          mMat.compose(mPos, rainQ, mSc);
          rainInst.setMatrixAt(i, mMat);
        }
        rainInst.instanceMatrix.needsUpdate = true;
      }

      // Splash ripples on river surface
      splashInst.visible = storm > 0.22 && splashInst.count > 0;
      if (splashInst.visible) {
        splashMat.opacity = (storm - 0.15) * 0.42 * (1 - night * 0.4);
        for (let i = 0; i < splashInst.count; i++) {
          const s = splashState[i];
          if (dt > 0) {
            s.phase += dt * (0.95 + storm * 0.85);
            if (s.phase >= 1) s.phase -= 1;
          }
          mPos.set(s.x, Terrain.WATER_LEVEL + 0.025, s.z);
          const sc = 0.22 + s.phase * 1.15;
          mSc.set(sc, sc, 1);
          mMat.compose(mPos, flatQ, mSc);
          splashInst.setMatrixAt(i, mMat);
        }
        splashInst.instanceMatrix.needsUpdate = true;
      }

      // Low river mist (oriented flat/gently above water to prevent hard bank intersections)
      mistInst.visible = mistAmt > 0.08 && mistInst.count > 0;
      if (mistInst.visible) {
        mistMat.opacity = mistAmt * (0.16 + storm * 0.08) * (1 - night * 0.42);
        for (let i = 0; i < mistInst.count; i++) {
          const m = mistState[i];
          const drift = Math.sin(simTime * 0.22 + m.phase) * 0.65;
          mPos.set(m.baseX + drift, Terrain.WATER_LEVEL + 0.14 + (i % 3) * 0.09, m.z);
          mSc.set(m.scale * 0.92, m.scale * 1.35, 1);
          mMat.compose(mPos, flatQ, mSc);
          mistInst.setMatrixAt(i, mMat);
        }
        mistInst.instanceMatrix.needsUpdate = true;
      }

      // Battlefield dust / wet mud puffs around active anchor
      dustInst.visible = dustAmt > 0.08 && dustInst.count > 0;
      if (dustInst.visible && anchorCenter) {
        // Mud-brown when wet, warm ochre dust when drier plains
        const wet = moodState.mudWet;
        dustMat.color.setRGB(
          0.66 - wet * 0.28,
          0.56 - wet * 0.24,
          0.42 - wet * 0.20
        );
        dustMat.opacity = dustAmt * (0.30 + wet * 0.12);
        for (let i = 0; i < dustInst.count; i++) {
          const d = dustState[i];
          if (dt > 0) {
            d.life += dt * 0.45;
            if (d.life >= 1.0) d.life -= 1.0;
          }
          const px = anchorCenter.x + d.ox + d.life * 0.42;
          const pz = anchorCenter.z + d.oz - d.life * 0.18;
          const py = Terrain.terrainHeight(px, pz) + 0.08 + d.life * (0.68 - wet * 0.22);
          const sc = d.scale * (0.45 + d.life * 1.15);
          mPos.set(px, py, pz);
          mSc.set(sc, sc, 1);
          mMat.compose(mPos, billboardQ, mSc);
          dustInst.setMatrixAt(i, mMat);
        }
        dustInst.instanceMatrix.needsUpdate = true;
      }
    }

    return {
      group,
      applyProfile,
      update
    };
  }

  return {
    buildFxSystem
  };
});
