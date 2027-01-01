/* ==========================================================================
   VEXEDUS Hydaspes — Atmosphere, Sky, Layered Clouds, Lighting & IBL
   - Rayleigh/Mie-inspired sky dome + high-altitude layered FBM cloud canopy
     strictly positioned outside primary sightlines (elevMask >= 0.11).
   - Procedural PMREMGenerator environment map (IBL) so bronze armor, pikes,
     and wet mud reflect sky illumination instead of chrome-black voids.
   - Smoothly interpolated stage moods (1..10): monsoon storm, night crossing,
     lightning pulses, golden-hour leader encounter, and dusk aftermath.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./hydaspes-shaders.js"));
  } else {
    root.VexedusHydaspesAtmosphere = factory(root.VexedusHydaspesShaders);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Shaders) {
  "use strict";

  const DEFAULT_MOOD = {
    storm: 0.35, night: 0.0, mist: 0.5, dust: 0.15, mudWet: 0.68,
    sunElev: 0.42, sunWarmth: 0.55, exposure: 1.04, fogDensity: 0.022,
    lightning: 0.0, gradeTint: [1, 1, 1]
  };

  function buildProceduralIbl(THREE, renderer) {
    if (!renderer || typeof THREE.PMREMGenerator !== "function" || typeof document === "undefined") return null;
    try {
      const cv = document.createElement("canvas");
      cv.width = 256;
      cv.height = 128;
      const ctx = cv.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0.0, "#314e72");   // monsoon zenith blue-slate
      g.addColorStop(0.42, "#7f96ad");  // cloud deck mid
      g.addColorStop(0.50, "#b8c0c4");  // bright hazy horizon band
      g.addColorStop(0.58, "#5e5746");  // warm plains bounce
      g.addColorStop(1.0, "#2f2c22");   // ground bounce
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);

      // Soft warm sun lobe in upper hemisphere
      const sunGrad = ctx.createRadialGradient(178, 38, 2, 178, 38, 38);
      sunGrad.addColorStop(0.0, "rgba(255, 238, 200, 0.92)");
      sunGrad.addColorStop(0.45, "rgba(245, 210, 155, 0.35)");
      sunGrad.addColorStop(1.0, "rgba(245, 210, 155, 0.0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, 256, 128);

      const eqTex = new THREE.CanvasTexture(cv);
      eqTex.mapping = THREE.EquirectangularReflectionMapping;
      if (THREE.sRGBEncoding) eqTex.encoding = THREE.sRGBEncoding;

      const pmrem = new THREE.PMREMGenerator(renderer);
      if (typeof pmrem.compileEquirectangularShader === "function") pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(eqTex);
      eqTex.dispose();
      pmrem.dispose();
      return rt;
    } catch (_e) {
      return null;
    }
  }

  function buildAtmosphereSystem(THREE, scene, renderer, profile) {
    const group = new THREE.Group();

    const hemi = new THREE.HemisphereLight(0x9fb8d4, 0x2c281c, 0.62);
    group.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe0ad, 1.25);
    sun.position.set(12, 13, 9);
    sun.castShadow = !!profile.shadowEnabled;
    sun.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
    sun.shadow.camera.near = 2.0;
    sun.shadow.camera.far = 42.0;
    sun.shadow.camera.left = -13.5;
    sun.shadow.camera.right = 13.5;
    sun.shadow.camera.top = 11.5;
    sun.shadow.camera.bottom = -11.5;
    sun.shadow.bias = profile.shadowBias;
    sun.shadow.normalBias = profile.shadowNormalBias;
    group.add(sun);

    const rimFill = new THREE.DirectionalLight(0x6b9ac4, 0.44);
    rimFill.position.set(-10, 6.5, -10);
    group.add(rimFill);

    // Subtle cool moon/storm bounce light used during Stage 4 night crossing
    const nightBounce = new THREE.DirectionalLight(0x6e91c4, 0.0);
    nightBounce.position.set(-8, 11, 5);
    group.add(nightBounce);

    // Sky Dome (Rayleigh + Mie scattering)
    const skyUniforms = {
      uStorm: { value: 0.35 },
      uNight: { value: 0.0 },
      uLightning: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.42, 0.72).normalize() },
      uSunColor: { value: new THREE.Color(0xffe0b0) },
      uHorizonColor: { value: new THREE.Color(0x6a7c8c) },
      uZenithColor: { value: new THREE.Color(0x1f3652) }
    };
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: Shaders.SKY_VERTEX,
      fragmentShader: Shaders.SKY_FRAGMENT,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(74, 32, 20), skyMat);
    group.add(skyDome);

    // Layered high-altitude cloud domes (strictly clipped above primary sightlines)
    const cloudLayers = [];
    const layerDefs = [
      { radius: 66, scale: 3.1, speed: 0.018, opacity: 0.85 },
      { radius: 60, scale: 5.4, speed: 0.032, opacity: 0.56 }
    ];
    layerDefs.forEach((ld, idx) => {
      const cUniforms = {
        uTime: { value: 0.0 },
        uStorm: { value: 0.35 },
        uNight: { value: 0.0 },
        uLightning: { value: 0.0 },
        uLayerScale: { value: ld.scale },
        uLayerSpeed: { value: ld.speed },
        uOpacityScale: { value: ld.opacity },
        uSunDir: skyUniforms.uSunDir,
        uSunColor: skyUniforms.uSunColor
      };
      const cMat = new THREE.ShaderMaterial({
        vertexShader: Shaders.CLOUD_VERTEX,
        fragmentShader: Shaders.CLOUD_FRAGMENT,
        uniforms: cUniforms,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false
      });
      const cMesh = new THREE.Mesh(new THREE.SphereGeometry(ld.radius, 28, 16), cMat);
      cMesh.visible = idx < profile.cloudLayers;
      cMesh.renderOrder = -1;
      group.add(cMesh);
      cloudLayers.push({ mesh: cMesh, uniforms: cUniforms });
    });

    // Procedural PMREM IBL Environment Map
    let prevEnv = scene ? scene.environment : null;
    let iblTarget = null;
    if (profile.useIbl && renderer && scene) {
      iblTarget = buildProceduralIbl(THREE, renderer);
      if (iblTarget && iblTarget.texture) {
        scene.environment = iblTarget.texture;
      }
    }

    // Current smoothly interpolated mood state
    const cur = Object.assign({}, DEFAULT_MOOD, { gradeTint: [1, 1, 1] });
    const goal = Object.assign({}, DEFAULT_MOOD, { gradeTint: [1, 1, 1] });
    let lightningFlash = 0;
    let lightningTimer = 2.6;
    let activeProfile = profile;

    // Color scratch objects (zero per-frame allocations)
    const cClearHor = new THREE.Color(0x7d92a4);
    const cStormHor = new THREE.Color(0x3a4856);
    const cNightHor = new THREE.Color(0x162232);
    const cDuskHor = new THREE.Color(0x9a7558);

    const cClearZen = new THREE.Color(0x213d62);
    const cStormZen = new THREE.Color(0x141d29);
    const cNightZen = new THREE.Color(0x070d16);

    const cSunCool = new THREE.Color(0xc5d8eb);
    const cSunWarm = new THREE.Color(0xffd79e);
    const cSunDusk = new THREE.Color(0xffab6e);

    const outHorizon = new THREE.Color();
    const outZenith = new THREE.Color();
    const outSun = new THREE.Color();
    const outFog = new THREE.Color();
    const outSunDir = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

    function setTargetMood(mood, immediate) {
      if (!mood) return;
      Object.keys(DEFAULT_MOOD).forEach((k) => {
        if (k === "gradeTint") {
          const t = Array.isArray(mood.gradeTint) ? mood.gradeTint : [1, 1, 1];
          goal.gradeTint[0] = t[0]; goal.gradeTint[1] = t[1]; goal.gradeTint[2] = t[2];
          if (immediate) { cur.gradeTint[0] = t[0]; cur.gradeTint[1] = t[1]; cur.gradeTint[2] = t[2]; }
        } else if (typeof mood[k] === "number") {
          goal[k] = mood[k];
          if (immediate) cur[k] = mood[k];
        }
      });
    }

    function applyProfile(nextProfile) {
      activeProfile = nextProfile;
      sun.castShadow = !!nextProfile.shadowEnabled;
      if (sun.shadow && sun.shadow.mapSize && sun.shadow.mapSize.width !== nextProfile.shadowSize) {
        sun.shadow.mapSize.set(nextProfile.shadowSize, nextProfile.shadowSize);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      sun.shadow.bias = nextProfile.shadowBias;
      sun.shadow.normalBias = nextProfile.shadowNormalBias;
      for (let i = 0; i < cloudLayers.length; i++) {
        cloudLayers[i].mesh.visible = i < nextProfile.cloudLayers;
      }
      if (scene) {
        if (nextProfile.useIbl && iblTarget) {
          scene.environment = iblTarget.texture;
        } else if (!nextProfile.useIbl) {
          scene.environment = null;
        }
      }
    }

    function update(dt, simTime) {
      const k = dt > 0 ? Math.min(1, 1 - Math.exp(-dt * 2.4)) : 1;
      cur.storm += (goal.storm - cur.storm) * k;
      cur.night += (goal.night - cur.night) * k;
      cur.mist += (goal.mist - cur.mist) * k;
      cur.dust += (goal.dust - cur.dust) * k;
      cur.mudWet += (goal.mudWet - cur.mudWet) * k;
      cur.sunElev += (goal.sunElev - cur.sunElev) * k;
      cur.sunWarmth += (goal.sunWarmth - cur.sunWarmth) * k;
      cur.exposure += (goal.exposure - cur.exposure) * k;
      cur.fogDensity += (goal.fogDensity - cur.fogDensity) * k;
      cur.lightning += (goal.lightning - cur.lightning) * k;
      for (let i = 0; i < 3; i++) {
        cur.gradeTint[i] += (goal.gradeTint[i] - cur.gradeTint[i]) * k;
      }

      // Restrained stochastic distant lightning during heavy monsoon storms
      if (activeProfile.enableLightning && cur.lightning > 0.12 && dt > 0) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningFlash = 0.55 + Math.sin(simTime * 19.3) * 0.25;
          lightningTimer = 3.2 + (Math.sin(simTime * 1.7) * 0.5 + 0.5) * 4.5;
        }
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 2.9);
      const effectiveFlash = activeProfile.enableLightning ? lightningFlash * cur.lightning : 0;

      // Compute sun direction (lower and warmer during leader encounter & dusk)
      const elevRad = 0.12 + cur.sunElev * 0.92;
      const azimRad = 0.62 - cur.sunWarmth * 0.35;
      outSunDir.set(
        Math.cos(elevRad) * Math.sin(azimRad),
        Math.sin(elevRad),
        Math.cos(elevRad) * Math.cos(azimRad)
      ).normalize();
      sun.position.copy(outSunDir).multiplyScalar(22.0);

      // Compute sky/fog colors
      outHorizon.copy(cClearHor).lerp(cStormHor, cur.storm);
      outHorizon.lerp(cDuskHor, cur.sunWarmth * (1 - cur.storm) * 0.48);
      outHorizon.lerp(cNightHor, cur.night);

      outZenith.copy(cClearZen).lerp(cStormZen, cur.storm);
      outZenith.lerp(cNightZen, cur.night);

      outSun.copy(cSunCool).lerp(cSunWarm, cur.sunWarmth).lerp(cSunDusk, Math.max(0, cur.sunWarmth - 0.6) * 1.5);
      sun.color.copy(outSun);
      sun.intensity = (1.35 * (1 - cur.storm * 0.44) * (1 - cur.night * 0.72)) + effectiveFlash * 0.85;
      hemi.intensity = (0.64 * (1 - cur.storm * 0.22) * (1 - cur.night * 0.52)) + effectiveFlash * 0.35;
      rimFill.intensity = 0.36 + cur.storm * 0.22 + effectiveFlash * 0.45;
      nightBounce.intensity = cur.night * 0.68;

      outFog.copy(outHorizon).lerp(outZenith, 0.14);
      const fogNear = Math.max(12, 26 - cur.fogDensity * 380);
      const fogFar = Math.max(32, 74 - cur.fogDensity * 760);

      if (scene) {
        scene.background.copy(outFog);
        scene.fog.color.copy(outFog);
        scene.fog.near = fogNear;
        scene.fog.far = fogFar;
      }

      if (renderer && typeof renderer.toneMappingExposure === "number") {
        renderer.toneMappingExposure = cur.exposure + effectiveFlash * 0.16;
      }

      skyUniforms.uStorm.value = cur.storm;
      skyUniforms.uNight.value = cur.night;
      skyUniforms.uLightning.value = effectiveFlash;
      skyUniforms.uSunDir.value.copy(outSunDir);
      skyUniforms.uSunColor.value.copy(outSun);
      skyUniforms.uHorizonColor.value.copy(outHorizon);
      skyUniforms.uZenithColor.value.copy(outZenith);

      for (let i = 0; i < cloudLayers.length; i++) {
        cloudLayers[i].uniforms.uTime.value = simTime;
        cloudLayers[i].uniforms.uStorm.value = cur.storm;
        cloudLayers[i].uniforms.uNight.value = cur.night;
        cloudLayers[i].uniforms.uLightning.value = effectiveFlash;
      }

      return {
        storm: cur.storm,
        night: cur.night,
        mist: cur.mist,
        dust: cur.dust,
        mudWet: cur.mudWet,
        exposure: cur.exposure,
        lightning: effectiveFlash,
        gradeTint: cur.gradeTint,
        sunDir: outSunDir,
        sunColor: outSun,
        horizonColor: outHorizon,
        zenithColor: outZenith,
        fogColor: outFog,
        fogNear,
        fogFar
      };
    }

    function dispose() {
      if (scene) scene.environment = prevEnv || null;
      if (iblTarget && typeof iblTarget.dispose === "function") {
        iblTarget.dispose();
        iblTarget = null;
      }
    }

    // Initialize immediately for frame 0
    update(0, 0);

    return {
      group,
      sun,
      hemi,
      setTargetMood,
      applyProfile,
      getCurrentState() { return cur; },
      update,
      dispose
    };
  }

  return {
    buildAtmosphereSystem
  };
});
