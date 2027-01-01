/* ==========================================================================
   VEXEDUS Hydaspes — Procedural Terrain, River Ribbon & Corridor-Safe Foliage
   - Deterministic domain-warped FBM + ridged noise + hydraulic erosion
     inspired valley shaping (western camp ridge, swollen Jhelum channel,
     upstream wooded crossing island, eastern mudflats & Karri plains).
   - Continuous non-uniform valley mesh (72m x 58m) eliminating floating
     square slab edges at all camera elevations.
   - Multi-layer distant Himalayan foothills silhouetted cleanly in horizon fog.
   - Corridor-safe instanced broadleaf trees (rich textured layered canopies),
     bankside reed clumps, and riverbed pebbles/boulders with wind motion.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./hydaspes-shaders.js"));
  } else {
    root.VexedusHydaspesTerrain = factory(root.VexedusHydaspesShaders);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Shaders) {
  "use strict";

  const WATER_LEVEL = -0.14;

  // Deterministic JS 2D value noise + FBM (kept in sync with scene placement queries)
  function hash2(ix, iz) {
    const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function noise2(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbm(x, z, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1.0;
    const n = octaves || 4;
    for (let i = 0; i < n; i++) {
      val += amp * noise2(x * freq, z * freq);
      const nx = x * 0.80 - z * 0.60;
      const nz = x * 0.60 + z * 0.80;
      x = nx + 5.7;
      z = nz + 9.2;
      freq *= 2.04;
      amp *= 0.5;
    }
    return val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function riverCenterX(z) {
    // Broad natural meandering Hydaspes channel extending smoothly north & south
    const bend = Math.sin(z * 0.26) * 1.18 + Math.cos(z * 0.11 + 0.6) * 0.45;
    const northCurve = z < -3.0 ? -Math.min(1.6, (-3.0 - z) * 0.11) : 0;
    return -1.55 + bend + northCurve;
  }

  function riverTangent(z) {
    const eps = 0.2;
    const dx = riverCenterX(z + eps) - riverCenterX(z - eps);
    const dz = eps * 2;
    const len = Math.hypot(dx, dz) || 1;
    // Flow direction roughly south (+Z) from Himalayan snowmelt
    return [dx / len, dz / len];
  }

  function riverHalfWidth(z) {
    // Swells slightly around the crossing island at z = -4.6
    const islandSwell = Math.exp(-((z + 4.6) * (z + 4.6)) / 6.5) * 0.46;
    const meanderSwell = 0.14 * Math.sin(z * 0.41 + 1.2);
    return 1.38 + islandSwell + meanderSwell;
  }

  function terrainHeight(x, z) {
    const rx = riverCenterX(z);
    const rw = riverHalfWidth(z);
    const dx = x - rx;
    const absD = Math.abs(dx);

    // Domain-warped micro-undulation & erosion rills
    const wx = x + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 1.8;
    const wz = z + (fbm(x * 0.12 + 4.3, z * 0.12 - 2.1, 2) - 0.5) * 1.8;
    const macro = fbm(wx * 0.11, wz * 0.11, 3) - 0.5;
    const micro = fbm(x * 0.42, z * 0.42, 2) - 0.5;
    const ridged = 1.0 - Math.abs(fbm(wx * 0.085, wz * 0.085, 3) * 2.0 - 1.0);

    // Wooded crossing island upstream at (rx + 0.12, -4.6)
    const islandDist = Math.hypot(x - (rx + 0.12), z + 4.6);
    const islandMask = 1.0 - smoothstep(0.45, 1.06, islandDist);

    // Carved riverbed profile with gently sloping mud banks
    let bed = 0;
    if (absD < rw + 0.55) {
      const t = Math.min(1, absD / rw);
      const carve = -(1.0 - t * t) * 0.62;
      const bankShoulder = smoothstep(rw * 0.78, rw + 0.55, absD);
      bed = carve * (1.0 - bankShoulder);
    }

    // Western ridge (Macedonian camp slope rising cleanly away from river)
    const westRise = dx < 0
      ? smoothstep(rw * 0.85, rw + 6.5, absD) * 1.55 + Math.max(0, -x - 10.5) * 0.11 * ridged
      : 0;

    // Eastern mudflats + Karri battle plains + distant gentle hills
    const eastBank = dx > 0
      ? smoothstep(rw * 0.85, rw + 2.6, absD) * 0.34 + smoothstep(6.0, 14.0, x) * 0.32
      : 0;
    const eastFarHills = dx > 0
      ? smoothstep(11.5, 26.0, x) * (1.1 + ridged * 2.2)
      : 0;

    // Gentle valley rim enclosing far north/south/east/west so no slab edge ever appears
    const distFromCenter = Math.hypot(x * 0.78, z * 0.92);
    const gorgeFade = smoothstep(rw + 0.8, rw + 10.5, absD);
    const valleyRim = smoothstep(14.5, 34.0, distFromCenter) * (0.62 + ridged * 2.1) * (0.14 + 0.86 * gorgeFade);

    const h = bed + westRise + eastBank + eastFarHills + valleyRim
      + macro * (0.28 + smoothstep(rw, rw + 6.0, absD) * 0.45)
      + micro * (0.04 + smoothstep(rw, rw + 2.5, absD) * 0.05);

    // Raise wooded crossing island cleanly above water level
    if (islandMask > 0.001) {
      const islandH = 0.24 + micro * 0.05;
      return h * (1.0 - islandMask) + islandH * islandMask;
    }

    return h;
  }

  function bankWetness(x, z, y) {
    const rx = riverCenterX(z);
    const rw = riverHalfWidth(z);
    const dx = x - rx;
    const absD = Math.abs(dx);
    const shoreWet = 1.0 - smoothstep(rw * 0.82, rw + 1.45, absD);
    // Broad monsoon mudflat zone on northeast/east bank (where chariots bog down)
    const mudflatEast = smoothstep(rw - 0.1, rw + 0.55, dx) * (1.0 - smoothstep(rw + 1.9, rw + 3.8, dx));
    const chariotBasin = Math.exp(-((x - 3.1) * (x - 3.1)) / 3.8 - ((z - 3.2) * (z - 3.2)) / 3.2) * 0.88;
    const lowElevWet = 1.0 - smoothstep(WATER_LEVEL + 0.02, WATER_LEVEL + 0.36, y);
    return Math.max(0, Math.min(1, Math.max(shoreWet, mudflatEast * 0.86, chariotBasin, lowElevWet * 0.82)));
  }

  function trampleFactor(x, z) {
    // Central clash corridor (Macedonian phalanx vs Paurava elephants) + cavalry sweep
    const clash = Math.exp(-((x - 2.2) * (x - 2.2)) / 3.4 - ((z - 0.35) * (z - 0.35)) / 4.2);
    const approach = Math.exp(-((x - 0.2) * (x - 0.2)) / 2.2 - ((z + 1.8) * (z + 1.8)) / 5.5) * 0.65;
    const westCampPad = Math.exp(-((x + 8.8) * (x + 8.8)) / 4.0 - ((z - 2.2) * (z - 2.2)) / 4.0) * 0.58;
    const eastCampPad = Math.exp(-((x - 9.0) * (x - 9.0)) / 4.0 - ((z - 1.0) * (z - 1.0)) / 4.0) * 0.58;
    return Math.max(0, Math.min(1, Math.max(clash * 0.82, approach, westCampPad, eastCampPad)));
  }

  function sandMask(x, z, y) {
    const rx = riverCenterX(z);
    const rw = riverHalfWidth(z);
    const dx = x - rx;
    // Sandy upstream ford bar + firmer eastern ridge sand
    const northFord = Math.exp(-((z + 4.4) * (z + 4.4)) / 5.5) * smoothstep(rw + 1.6, rw * 0.85, Math.abs(dx)) * 0.72;
    const eastSandRise = smoothstep(rw + 2.6, rw + 4.2, dx) * (1.0 - smoothstep(rw + 5.8, rw + 8.0, dx)) * smoothstep(0.08, 0.38, y) * 0.58;
    return Math.max(0, Math.min(1, Math.max(northFord, eastSandRise)));
  }

  // Non-uniform spacing: concentrates triangles in central battlefield while extending 72x58m seamlessly
  function warpCoord(u, halfSpan) {
    const s = u * 2.0 - 1.0; // -1..+1
    const curved = Math.sign(s) * (0.48 * Math.abs(s) + 0.52 * Math.pow(Math.abs(s), 2.1));
    return curved * halfSpan;
  }

  function buildFoliageCanvasTex(THREE) {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#263b1e";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const x = (i * 47.3) % 128;
      const y = (i * 83.7) % 128;
      const r = 3 + (i % 6);
      const tone = 38 + (i % 34);
      ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 1.48)}, ${Math.round(tone * 0.68)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.62, (i * 0.9) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildBarkCanvasTex(THREE) {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#3a291b";
    ctx.fillRect(0, 0, 64, 128);
    for (let x = 0; x < 64; x += 2) {
      const v = 38 + ((x * 29) % 24);
      ctx.fillStyle = `rgb(${v + 12}, ${v}, ${Math.max(12, v - 14)})`;
      ctx.fillRect(x, 0, 2, 128);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildTerrainSystem(THREE, profile, windUniformRef) {
    const terrainUniforms = {
      uMudWet: { value: 0.68 },
      uStorm: { value: 0.35 },
      uTime: { value: 0.0 }
    };

    const group = new THREE.Group();
    const halfW = 36;
    const halfD = 29;
    const segX = profile.terrainSegsX;
    const segZ = profile.terrainSegsZ;

    const vertCount = (segX + 1) * (segZ + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const surface = new Float32Array(vertCount * 4);
    const indices = [];

    let v = 0;
    for (let iz = 0; iz <= segZ; iz++) {
      const vz = iz / segZ;
      const z = warpCoord(vz, halfD);
      for (let ix = 0; ix <= segX; ix++) {
        const vx = ix / segX;
        const x = warpCoord(vx, halfW);
        const y = terrainHeight(x, z);
        positions[v * 3] = x;
        positions[v * 3 + 1] = y;
        positions[v * 3 + 2] = z;
        uvs[v * 2] = vx;
        uvs[v * 2 + 1] = vz;
        surface[v * 4] = bankWetness(x, z, y);
        surface[v * 4 + 1] = trampleFactor(x, z);
        surface[v * 4 + 2] = sandMask(x, z, y);
        surface[v * 4 + 3] = Math.max(0, Math.min(1, (y + 0.5) / 2.2));
        v++;
      }
    }
    const stride = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const terGeo = new THREE.BufferGeometry();
    terGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    terGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    terGeo.setAttribute("aSurface", new THREE.BufferAttribute(surface, 4));
    terGeo.setIndex(indices);
    terGeo.computeVertexNormals();

    const terMat = Shaders.createLayeredTerrainMaterial(THREE, terrainUniforms);
    const terMesh = new THREE.Mesh(terGeo, terMat);
    terMesh.receiveShadow = true;
    group.add(terMesh);

    // Seamless full-valley Jhelum River ribbon (extends z = -29..+29, zero dry cutoffs!)
    const waterUniforms = {
      uTime: { value: 0.0 },
      uStorm: { value: 0.35 },
      uNight: { value: 0.0 },
      uLod: { value: profile.waterLod },
      uSunDir: { value: new THREE.Vector3(0.55, 0.42, 0.72).normalize() },
      uSunColor: { value: new THREE.Color(0xffdfa6) },
      uSkyHorizon: { value: new THREE.Color(0x63798c) },
      uSkyZenith: { value: new THREE.Color(0x1f3652) },
      uFogColor: { value: new THREE.Color(0x3a4a58) },
      uFogNear: { value: 16.0 },
      uFogFar: { value: 56.0 }
    };

    const wSegX = profile.waterSegsX;
    const wSegZ = profile.waterSegsZ;
    const waterGeo = new THREE.PlaneGeometry(4.8, 58.0, wSegX, wSegZ);
    const wPos = waterGeo.attributes.position;
    const wDepth = new Float32Array(wPos.count);
    const wFlow = new Float32Array(wPos.count * 2);

    for (let i = 0; i < wPos.count; i++) {
      const lx = wPos.getX(i);
      const ly = wPos.getY(i);
      const zWorld = -ly; // after rotation.x = -PI/2, local +Y becomes -Z
      const cx = riverCenterX(zWorld);
      const xWorld = lx + cx;
      wPos.setX(i, xWorld);
      const bedY = terrainHeight(xWorld, zWorld);
      wDepth[i] = Math.max(0, WATER_LEVEL - bedY);
      const tan = riverTangent(zWorld);
      wFlow[i * 2] = tan[0];
      wFlow[i * 2 + 1] = tan[1];
    }
    waterGeo.setAttribute("aDepth", new THREE.BufferAttribute(wDepth, 1));
    waterGeo.setAttribute("aFlowDir", new THREE.BufferAttribute(wFlow, 2));
    waterGeo.computeVertexNormals();

    const waterMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.RIVER_VERTEX,
      fragmentShader: Shaders.RIVER_FRAGMENT,
      uniforms: waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = WATER_LEVEL;
    waterMesh.renderOrder = 2;
    group.add(waterMesh);

    // Multi-layered distant Himalayan foothills silhouettes (2 depth rings)
    const ridges = [];
    const ridgeSpecs = [
      { radius: 34, height: 8.5, baseColor: 0x26323d, opacity: 0.90, seed: 0.4, freqA: 5, freqB: 11 },
      { radius: 46, height: 14.5, baseColor: 0x31404f, opacity: 0.85, seed: 1.9, freqA: 4, freqB: 9 }
    ];
    ridgeSpecs.forEach((sp) => {
      const rGeo = new THREE.CylinderGeometry(sp.radius, sp.radius + 3.5, sp.height, 72, 2, true);
      const rp = rGeo.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const y = rp.getY(i);
        const ang = Math.atan2(rp.getZ(i), rp.getX(i));
        if (y > 0.5) {
          const ridge = 0.35 + Math.abs(Math.sin(ang * sp.freqA + sp.seed)) * 0.55 + Math.abs(Math.cos(ang * sp.freqB - sp.seed * 0.7)) * 0.32 + Math.sin(ang * 19.0 + sp.seed) * 0.1;
          rp.setY(i, ridge * sp.height * 0.78);
        } else if (y > -1.0) {
          rp.setY(i, 0.8 + Math.sin(ang * 7.0) * 0.4);
        } else {
          rp.setY(i, -3.5);
        }
      }
      rGeo.computeVertexNormals();
      const rMat = new THREE.MeshBasicMaterial({
        color: sp.baseColor,
        side: THREE.BackSide,
        transparent: true,
        opacity: sp.opacity,
        fog: true,
        depthWrite: false
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      group.add(rMesh);
      ridges.push({ mesh: rMesh, mat: rMat, baseColor: new THREE.Color(sp.baseColor) });
    });

    // Corridor-safe instanced vegetation (textured multi-cluster broadleaf trees + reeds + rocks)
    const maxTrees = 96;
    const leafTex = buildFoliageCanvasTex(THREE);
    const barkTex = buildBarkCanvasTex(THREE);

    const trunkGeo = new THREE.CylinderGeometry(0.042, 0.088, 0.62, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x6b543f, roughness: 0.94, metalness: 0.0 });
    const canopyLowerGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const canopyUpperGeo = new THREE.IcosahedronGeometry(0.26, 1);
    const canopySideGeo = new THREE.IcosahedronGeometry(0.22, 1);
    const canopyMatA = new THREE.MeshStandardMaterial({ map: leafTex, color: 0x9ab57c, roughness: 0.82, metalness: 0.0 });
    const canopyMatB = new THREE.MeshStandardMaterial({ map: leafTex, color: 0xb2ca8c, roughness: 0.78, metalness: 0.0 });
    Shaders.patchFoliageWind(canopyMatA, windUniformRef, 0.045);
    Shaders.patchFoliageWind(canopyMatB, windUniformRef, 0.058);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
    const canAInst = new THREE.InstancedMesh(canopyLowerGeo, canopyMatA, maxTrees);
    const canBInst = new THREE.InstancedMesh(canopyUpperGeo, canopyMatB, maxTrees);
    const canCInst = new THREE.InstancedMesh(canopySideGeo, canopyMatA, maxTrees);
    trunkInst.castShadow = true;
    canAInst.castShadow = true;
    canBInst.castShadow = true;
    canCInst.castShadow = false;
    canAInst.receiveShadow = true;

    const tmpM = new THREE.Matrix4();
    const tmpP = new THREE.Vector3();
    const tmpQ = new THREE.Quaternion();
    const tmpS = new THREE.Vector3();
    const tmpCol = new THREE.Color();

    // Build deterministic corridor-safe tree placements
    const treePlacements = [];
    // 1. Upstream wooded crossing island (14 trees)
    const islandCx = riverCenterX(-4.6) + 0.12;
    for (let i = 0; i < 14; i++) {
      const ang = i * 2.39996;
      const rad = 0.12 + Math.sqrt((i + 0.5) / 14) * 0.62;
      treePlacements.push({
        x: islandCx + Math.cos(ang) * rad,
        z: -4.6 + Math.sin(ang) * rad * 0.92,
        sc: 0.68 + hash2(i, 3) * 0.36
      });
    }
    // 2. Western & Eastern forested slopes + far north/south framing groves (never blocking armies/camera!)
    let seedIdx = 0;
    while (treePlacements.length < maxTrees && seedIdx < 600) {
      seedIdx++;
      const r1 = hash2(seedIdx * 1.7, 11.3);
      const r2 = hash2(seedIdx * 2.3, 29.1);
      const side = seedIdx % 3 === 0 ? "west" : (seedIdx % 3 === 1 ? "east" : "far");
      let tx = 0, tz = 0;
      if (side === "west") {
        tx = -6.8 - r1 * 12.5;
        tz = -14.0 + r2 * 26.0;
      } else if (side === "east") {
        tx = 7.6 + r1 * 13.0;
        tz = -13.0 + r2 * 25.0;
      } else {
        tx = -11.0 + r1 * 22.0;
        tz = (seedIdx % 2 === 0 ? -9.5 - r2 * 8.0 : 8.5 + r2 * 6.5);
      }
      // Keep clear of river channel & camps
      if (Math.abs(tx - riverCenterX(tz)) < riverHalfWidth(tz) + 0.85) continue;
      if (Math.hypot(tx + 8.8, tz - 2.2) < 2.2) continue;
      if (Math.hypot(tx - 9.0, tz - 1.0) < 2.2) continue;
      // Keep primary south camera sightline clean
      if (tz > 7.5 && Math.abs(tx) < 5.5) continue;
      treePlacements.push({ x: tx, z: tz, sc: 0.72 + hash2(seedIdx, 47.0) * 0.68 });
    }

    for (let i = 0; i < treePlacements.length; i++) {
      const tp = treePlacements[i];
      const y = terrainHeight(tp.x, tp.z);
      const sc = tp.sc;
      const yaw = hash2(i, 7) * Math.PI * 2;
      const tiltX = (hash2(i, 13) - 0.5) * 0.1;
      const tiltZ = (hash2(i, 17) - 0.5) * 0.1;
      tmpQ.setFromEuler(new THREE.Euler(tiltX, yaw, tiltZ));

      tmpP.set(tp.x, y + 0.28 * sc, tp.z);
      tmpS.set(sc, sc * (0.95 + hash2(i, 19) * 0.22), sc);
      tmpM.compose(tmpP, tmpQ, tmpS);
      trunkInst.setMatrixAt(i, tmpM);

      tmpP.set(tp.x, y + 0.66 * sc, tp.z);
      tmpS.set(sc * 1.18, sc * 0.74, sc * 1.08);
      tmpM.compose(tmpP, tmpQ, tmpS);
      canAInst.setMatrixAt(i, tmpM);

      tmpP.set(tp.x + Math.cos(yaw) * 0.14 * sc, y + 0.88 * sc, tp.z + Math.sin(yaw) * 0.14 * sc);
      tmpS.set(sc * 0.94, sc * 0.68, sc * 0.88);
      tmpM.compose(tmpP, tmpQ, tmpS);
      canBInst.setMatrixAt(i, tmpM);

      tmpP.set(tp.x - Math.cos(yaw) * 0.22 * sc, y + 0.62 * sc, tp.z - Math.sin(yaw) * 0.18 * sc);
      tmpS.set(sc * 0.85, sc * 0.64, sc * 0.82);
      tmpM.compose(tmpP, tmpQ, tmpS);
      canCInst.setMatrixAt(i, tmpM);

      // Subtle per-tree olive/emerald/monsoon hue variation
      const hueShift = (hash2(i, 31) - 0.5) * 0.18;
      tmpCol.setRGB(0.84 + hueShift * 0.6, 0.92 + hueShift * 0.4, 0.76 + hueShift * 0.25);
      if (canAInst.setColorAt) canAInst.setColorAt(i, tmpCol);
      tmpCol.setRGB(0.92 + hueShift * 0.5, 0.98 + hueShift * 0.25, 0.80);
      if (canBInst.setColorAt) canBInst.setColorAt(i, tmpCol);
      if (canCInst.setColorAt) canCInst.setColorAt(i, tmpCol);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canAInst.instanceMatrix.needsUpdate = true;
    canBInst.instanceMatrix.needsUpdate = true;
    canCInst.instanceMatrix.needsUpdate = true;
    if (canAInst.instanceColor) canAInst.instanceColor.needsUpdate = true;
    if (canBInst.instanceColor) canBInst.instanceColor.needsUpdate = true;
    if (canCInst.instanceColor) canCInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, canAInst, canBInst, canCInst);

    // Instanced Bankside Reeds / Tall Monsoon Grass Tufts
    const maxReeds = 160;
    const reedGeo = new THREE.ConeGeometry(0.030, 0.30, 4);
    reedGeo.translate(0, 0.14, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x3f4e2b, roughness: 0.92, metalness: 0.0 });
    Shaders.patchFoliageWind(reedMat, windUniformRef, 0.075);
    const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, maxReeds);
    let reedCountPlaced = 0;
    for (let i = 0; i < maxReeds; i++) {
      // Cluster reeds organically along banks instead of even spacing
      const clusterZ = -13.0 + Math.floor(i / 5) * 0.82 + (hash2(Math.floor(i / 5), 41) - 0.5) * 1.4;
      const z = clusterZ + (hash2(i, 53) - 0.5) * 0.55;
      const side = (Math.floor(i / 5) % 2 === 0) ? -1 : 1;
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      const x = rx + side * (rw + 0.08 + hash2(i, 59) * 0.65);
      const y = terrainHeight(x, z);
      if (y < WATER_LEVEL - 0.05) continue;
      const sc = 0.55 + hash2(i, 61) * 0.75;
      tmpQ.setFromEuler(new THREE.Euler((hash2(i, 67) - 0.5) * 0.42, hash2(i, 71) * Math.PI * 2, (hash2(i, 73) - 0.5) * 0.45));
      tmpP.set(x, y - 0.02, z);
      tmpS.set(sc * 0.85, sc, sc * 0.85);
      tmpM.compose(tmpP, tmpQ, tmpS);
      reedInst.setMatrixAt(reedCountPlaced++, tmpM);
    }
    reedInst.count = Math.min(reedCountPlaced, profile.reedCount);
    reedInst.instanceMatrix.needsUpdate = true;
    group.add(reedInst);

    // Instanced Riverbank Boulders & Mud Pebbles
    const maxRocks = 72;
    const rockGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b473f, roughness: 0.86, metalness: 0.04 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, maxRocks);
    rockInst.receiveShadow = true;
    for (let i = 0; i < maxRocks; i++) {
      const z = -13.0 + hash2(i, 83) * 26.0;
      const side = i % 2 === 0 ? -1 : 1;
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      const x = rx + side * (rw + 0.15 + hash2(i, 89) * 1.4);
      const y = terrainHeight(x, z);
      const sc = 0.45 + hash2(i, 97) * 1.35;
      tmpQ.setFromEuler(new THREE.Euler(hash2(i, 101) * 3, hash2(i, 103) * 3, hash2(i, 107) * 3));
      tmpP.set(x, y + 0.01 * sc, z);
      tmpS.set(sc * 1.25, sc * 0.62, sc * 0.95);
      tmpM.compose(tmpP, tmpQ, tmpS);
      rockInst.setMatrixAt(i, tmpM);
      const vShade = 0.72 + hash2(i, 109) * 0.42;
      tmpCol.setRGB(vShade, vShade * 0.96, vShade * 0.90);
      if (rockInst.setColorAt) rockInst.setColorAt(i, tmpCol);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    group.add(rockInst);

    function applyProfile(nextProfile) {
      const tc = Math.min(treePlacements.length, nextProfile.treeCount);
      trunkInst.count = tc;
      canAInst.count = tc;
      canBInst.count = tc;
      canCInst.count = tc;
      trunkInst.castShadow = !!nextProfile.shadowEnabled;
      canAInst.castShadow = !!nextProfile.shadowEnabled;
      canBInst.castShadow = !!nextProfile.shadowEnabled;
      reedInst.count = Math.min(reedCountPlaced, nextProfile.reedCount);
      rockInst.count = Math.min(maxRocks, nextProfile.rockCount);
      waterUniforms.uLod.value = nextProfile.waterLod;
    }
    applyProfile(profile);

    return {
      group,
      waterMesh,
      terMesh,
      terrainUniforms,
      waterUniforms,
      ridges,
      applyProfile,
      update(simTime, state) {
        terrainUniforms.uTime.value = simTime;
        terrainUniforms.uStorm.value = state.storm;
        terrainUniforms.uMudWet.value = state.mudWet;

        waterUniforms.uTime.value = simTime;
        waterUniforms.uStorm.value = state.storm;
        waterUniforms.uNight.value = state.night;
        waterUniforms.uSunDir.value.copy(state.sunDir);
        waterUniforms.uSunColor.value.copy(state.sunColor);
        waterUniforms.uSkyHorizon.value.copy(state.horizonColor);
        waterUniforms.uSkyZenith.value.copy(state.zenithColor);
        waterUniforms.uFogColor.value.copy(state.fogColor);
        waterUniforms.uFogNear.value = state.fogNear;
        waterUniforms.uFogFar.value = state.fogFar;

        for (let i = 0; i < ridges.length; i++) {
          const r = ridges[i];
          r.mat.color.copy(r.baseColor).lerp(state.horizonColor, 0.45 + state.storm * 0.25);
          if (state.night > 0.01) r.mat.color.multiplyScalar(1.0 - state.night * 0.62);
        }
      }
    };
  }

  return {
    WATER_LEVEL,
    riverCenterX,
    riverTangent,
    riverHalfWidth,
    terrainHeight,
    bankWetness,
    trampleFactor,
    sandMask,
    buildTerrainSystem
  };
});
