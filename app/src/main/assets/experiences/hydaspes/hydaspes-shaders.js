/* ==========================================================================
   VEXEDUS Hydaspes — GLSL ES 1.00 Shader Library (Three.js r128 compatible)
   Includes:
     1. Terrain layered world-space PBR (via MeshStandardMaterial onBeforeCompile)
     2. Monsoon Hydaspes river (Gerstner + flow advection + Beer-Lambert depth +
        Fresnel reflection + shoreline foam + rain ripples + shader LOD 0/1/2)
     3. Rayleigh/Mie-inspired atmospheric sky dome + lightning glow
     4. High-altitude layered storm cloud canopy (outside primary sightlines)
     5. Animated wind-swaying foliage vertex patch + feathered contact AO shader
     6. Grounded flowing tactical route arrow shader
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHydaspesShaders = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  // Compact deterministic GLSL hash & FBM block shared across shaders
  const GLSL_NOISE = `
    float hydHash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float hydNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hydHash21(i);
      float b = hydHash21(i + vec2(1.0, 0.0));
      float c = hydHash21(i + vec2(0.0, 1.0));
      float d = hydHash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float hydFbm3(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 3; i++) {
        v += a * hydNoise(p);
        p = rot * p * 2.07 + vec2(17.1, 31.7);
        a *= 0.5;
      }
      return v;
    }
    float hydFbm4(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += a * hydNoise(p);
        p = rot * p * 2.03 + vec2(11.3, 27.9);
        a *= 0.5;
      }
      return v;
    }
  `;

  /* ---------------- 1. Layered World-Space Terrain PBR Patch ---------------- */
  function createLayeredTerrainMaterial(THREE, uniformsRef) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0,
      dithering: true
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMudWet = uniformsRef.uMudWet;
      shader.uniforms.uStorm = uniformsRef.uStorm;
      shader.uniforms.uTime = uniformsRef.uTime;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec4 aSurface;
          varying vec4 vHydSurface;
          varying vec3 vHydWorldPos;
          varying vec3 vHydWorldNormal;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vHydSurface = aSurface;
          vec4 hydWp = modelMatrix * vec4(transformed, 1.0);
          vHydWorldPos = hydWp.xyz;
          vHydWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uMudWet;
          uniform float uStorm;
          uniform float uTime;
          varying vec4 vHydSurface;
          varying vec3 vHydWorldPos;
          varying vec3 vHydWorldNormal;
          ${GLSL_NOISE}`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec2 wp = vHydWorldPos.xz;
            float camDist = length(cameraPosition - vHydWorldPos);
            float detailFade = 1.0 - smoothstep(10.0, 36.0, camDist);

            // Domain-warped macro noise (eliminates visible tiling at all ranges)
            vec2 warp = vec2(hydFbm3(wp * 0.14), hydFbm3(wp * 0.14 + vec2(7.3, -4.1))) - 0.5;
            float macro = hydFbm3(wp * 0.24 + warp * 1.35);
            float mid = hydFbm3(wp * 1.15 - warp * 0.65);
            float micro = hydNoise(wp * 6.5) * detailFade + 0.5 * (1.0 - detailFade);
            float pebble = smoothstep(0.68, 0.90, hydNoise(wp * 9.5 + vec2(3.1, 8.7))) * detailFade;

            float slope = clamp(1.0 - abs(vHydWorldNormal.y), 0.0, 1.0);
            float wetBase = clamp(vHydSurface.x, 0.0, 1.0);
            float trample = clamp(vHydSurface.y, 0.0, 1.0);
            float sandMask = clamp(vHydSurface.z, 0.0, 1.0);
            float elev = vHydSurface.w;

            // Linear-space calibrated natural pigments (matched for ACESFilmic + sRGB)
            vec3 colGrassDeep = vec3(0.068, 0.118, 0.038);
            vec3 colGrassOlive = vec3(0.118, 0.158, 0.056);
            vec3 colGrassDry = vec3(0.185, 0.168, 0.072);
            vec3 colSoilDry = vec3(0.168, 0.126, 0.076);
            vec3 colSand = vec3(0.245, 0.195, 0.118);
            vec3 colMudDry = vec3(0.118, 0.084, 0.052);
            vec3 colMudWet = vec3(0.052, 0.036, 0.024);
            vec3 colGravel = vec3(0.145, 0.132, 0.112);
            vec3 colTrampled = vec3(0.108, 0.076, 0.046);

            // Base plain grass vs warm Karri dry savannah grass
            vec3 grass = mix(colGrassDeep, colGrassOlive, smoothstep(0.28, 0.72, macro));
            grass = mix(grass, colGrassDry, smoothstep(0.55, 0.92, mid * 0.65 + smoothstep(2.0, 9.0, vHydWorldPos.x) * 0.48));
            grass *= 0.84 + 0.30 * micro;

            // Sandy river rises & crossing bars
            vec3 sand = colSand * (0.85 + 0.28 * micro);
            vec3 baseCol = mix(grass, sand, clamp(sandMask * (0.65 + 0.55 * mid), 0.0, 1.0));

            // Dry soil patches breaking up large plains
            float soilPatch = smoothstep(0.56, 0.82, macro * 0.75 + (1.0 - elev) * 0.25) * 0.55;
            baseCol = mix(baseCol, colSoilDry * (0.85 + 0.28 * micro), soilPatch);

            // Slope gravel / eroded riverbank stone
            float rockMask = smoothstep(0.12, 0.34, slope + (mid - 0.5) * 0.08);
            baseCol = mix(baseCol, colGravel * (0.82 + 0.32 * micro) + vec3(0.03) * pebble, rockMask);

            // Trampled battle-line earth + mud ruts in formation corridors
            float trampleMask = clamp(trample * (0.62 + 0.65 * mid), 0.0, 1.0);
            baseCol = mix(baseCol, colTrampled * (0.80 + 0.35 * micro), trampleMask);

            // Monsoon-soaked mudflats & puddles (dark porous wet clay)
            float puddleNoise = smoothstep(0.50, 0.76, hydFbm3(wp * 0.95 + warp * 0.8));
            float wetness = clamp(wetBase * (0.55 + 0.45 * uMudWet) + uStorm * 0.16 * (1.0 - elev * 0.45), 0.0, 1.0);
            float puddle = clamp(wetBase * uMudWet * puddleNoise * smoothstep(0.22, 0.02, slope), 0.0, 1.0);
            vec3 mudCol = mix(colMudDry, colMudWet, wetness);
            baseCol = mix(baseCol, mudCol * (0.84 + 0.30 * micro), smoothstep(0.18, 0.82, wetBase * (0.72 + 0.42 * mid)));
            // Wetness darkening & sky sheen hint inside puddles
            baseCol *= mix(1.0, 0.58, puddle * 0.85);
            baseCol += vec3(0.022, 0.030, 0.042) * puddle * (0.5 + 0.5 * uStorm);

            // Distant macro variation fading seamlessly into plains
            float macroHue = 0.86 + 0.24 * hydNoise(wp * 0.065);
            diffuseColor.rgb = baseCol * macroHue;
          }`
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = roughness;
          {
            vec2 wpR = vHydWorldPos.xz;
            float rNoise = hydFbm3(wpR * 0.95 + vec2(4.2, 1.8));
            float wetBaseR = clamp(vHydSurface.x, 0.0, 1.0);
            float trampleR = clamp(vHydSurface.y, 0.0, 1.0);
            float slopeR = clamp(1.0 - abs(vHydWorldNormal.y), 0.0, 1.0);
            float puddleR = clamp(wetBaseR * uMudWet * smoothstep(0.48, 0.75, rNoise) * smoothstep(0.24, 0.02, slopeR), 0.0, 1.0);

            float rGrass = 0.88 + 0.08 * rNoise;
            float rMud = mix(0.62, 0.20, clamp(wetBaseR * (0.5 + 0.55 * uMudWet), 0.0, 1.0));
            float rPuddle = 0.07;
            float rTrample = mix(0.84, 0.38, uMudWet * 0.75);

            roughnessFactor = mix(rGrass, rTrample, clamp(trampleR * 0.8, 0.0, 1.0));
            roughnessFactor = mix(roughnessFactor, rMud, smoothstep(0.18, 0.80, wetBaseR));
            roughnessFactor = mix(roughnessFactor, rPuddle, puddleR);
            roughnessFactor = clamp(roughnessFactor, 0.06, 0.98);
          }`
        );
    };
    mat.customProgramCacheKey = () => "hydaspes-layered-terrain-v1";
    return mat;
  }

  /* ---------------- 2. Monsoon Hydaspes River GLSL Shader ---------------- */
  const RIVER_VERTEX = `
    precision highp float;
    attribute float aDepth;
    attribute vec2 aFlowDir;
    uniform float uTime;
    uniform float uStorm;
    uniform float uLod;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vDepth;
    varying vec2 vFlowDir;

    void main() {
      vUv = uv;
      vDepth = aDepth;
      vFlowDir = normalize(aFlowDir);

      vec3 pos = position;
      // Subtle Gerstner-inspired surface displacement scaled by river depth & storm
      float shoreMask = smoothstep(0.0, 0.28, aDepth);
      float amp = mix(0.018, 0.055, uStorm) * shoreMask;

      float p1 = (pos.x * 2.1 + pos.y * 1.45) - uTime * (2.6 + uStorm * 1.3);
      float p2 = (-pos.x * 1.7 + pos.y * 2.8) - uTime * (3.4 + uStorm * 1.6);
      float dZ = (sin(p1) * 0.6 + sin(p2) * 0.4) * amp;
      float dX = 0.0;
      float dY = 0.0;

      vec3 n = vec3(0.0, 0.0, 1.0);
      if (uLod > 0.5) {
        dX = cos(p1) * amp * 0.35;
        dY = cos(p2) * amp * 0.25;
        n = normalize(vec3(
          -cos(p1) * 2.1 * amp * 0.9 + cos(p2) * 1.7 * amp * 0.5,
          -cos(p1) * 1.45 * amp * 0.9 - cos(p2) * 2.8 * amp * 0.5,
          1.0
        ));
      }
      pos += vec3(dX, dY, dZ);
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const RIVER_FRAGMENT = `
    precision highp float;
    uniform float uTime;
    uniform float uStorm;
    uniform float uNight;
    uniform float uLod;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyHorizon;
    uniform vec3 uSkyZenith;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;

    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying float vDepth;
    varying vec2 vFlowDir;

    ${GLSL_NOISE}

    float waveHeight(vec2 p, vec2 flow, float speed) {
      vec2 f1 = p * 1.45 - flow * uTime * speed;
      vec2 f2 = vec2(p.x * 2.35 - p.y * 1.15, p.x * 1.15 + p.y * 2.35) - flow * uTime * (speed * 1.32);
      float w = hydFbm3(f1) * 0.62 + hydNoise(f2) * 0.38;
      if (uLod > 1.5) {
        vec2 f3 = p * 4.9 - flow * uTime * (speed * 1.85) + vec2(uTime * 0.35, -uTime * 0.25);
        w = w * 0.72 + hydNoise(f3) * 0.28;
      }
      return w;
    }

    void main() {
      vec2 flow = normalize(vFlowDir);
      float speed = 0.85 + uStorm * 0.85;
      float eps = 0.085;
      vec2 wp = vWorldPos.xz;

      // Multi-layer animated normal perturbation via finite differences
      float hC = waveHeight(wp, flow, speed);
      float hX = waveHeight(wp + vec2(eps, 0.0), flow, speed);
      float hZ = waveHeight(wp + vec2(0.0, eps), flow, speed);
      float bumpStrength = mix(0.28, 0.62, uStorm);
      vec3 N = normalize(vNormalW + vec3((hC - hX) * bumpStrength / eps * 0.08, 0.0, (hC - hZ) * bumpStrength / eps * 0.08));

      // Raindrop concentric ripples during storm (DESKTOP_HIGH & ANDROID_STANDARD)
      float rainRipple = 0.0;
      if (uLod > 0.5 && uStorm > 0.22) {
        vec2 cell = floor(wp * 2.8);
        vec2 local = fract(wp * 2.8) - 0.5;
        float tOff = hydHash21(cell) * 6.283;
        float phase = fract(uTime * 1.15 + tOff);
        float d = length(local);
        float ring = smoothstep(0.05, 0.0, abs(d - phase * 0.42)) * (1.0 - phase);
        rainRipple = ring * uStorm * 0.65;
        N = normalize(N + vec3(local.x, 0.0, local.y) * rainRipple * 1.1);
      }

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(uSunDir);
      float NoV = clamp(dot(N, V), 0.02, 1.0);
      float fresnel = pow(max(1.0 - NoV, 0.0001), 4.0) * 0.82 + 0.06;

      // Sky/storm reflection lookup
      vec3 R = reflect(-V, N);
      float rH = clamp(R.y, 0.0001, 1.0);
      vec3 reflCol = mix(uSkyHorizon, uSkyZenith, pow(rH, 0.55));

      // Beer-Lambert-inspired monsoon Himalayan silt water tinting (shallow olive-brown -> deep slate teal)
      float depth01 = clamp(vDepth / 0.55, 0.0001, 1.0);
      vec3 shallowClear = vec3(0.115, 0.145, 0.105);
      vec3 shallowStorm = vec3(0.085, 0.095, 0.078);
      vec3 deepClear = vec3(0.018, 0.058, 0.082);
      vec3 deepStorm = vec3(0.014, 0.032, 0.048);
      vec3 shallowCol = mix(shallowClear, shallowStorm, uStorm);
      vec3 deepCol = mix(deepClear, deepStorm, uStorm);
      vec3 bodyCol = mix(shallowCol, deepCol, pow(depth01, 0.68));
      bodyCol *= mix(1.0, 0.45, uNight);

      // Combine refracted silt body with sky reflection
      vec3 col = mix(bodyCol, reflCol * mix(0.88, 0.52, uNight), fresnel);

      // Subsurface backlight scatter through crests
      float crest = smoothstep(0.55, 0.88, hC) * smoothstep(0.10, 0.40, vDepth);
      col += vec3(0.035, 0.068, 0.062) * crest * (1.0 - uNight * 0.7);

      // Restrained directional sun/moon specular glint
      vec3 H = normalize(L + V);
      float specPow = mix(92.0, 38.0, uStorm);
      float spec = pow(max(dot(N, H), 0.0001), specPow);
      col += uSunColor * spec * mix(0.85, 0.24, uStorm) * mix(1.0, 0.4, uNight);

      // Shoreline foam & whitewater rapids along carved riverbanks + island
      float foamNoise = hydNoise(wp * 4.2 - flow * uTime * 1.45);
      float shoreFoam = (1.0 - smoothstep(0.02, 0.19 + foamNoise * 0.14, vDepth)) * smoothstep(0.0, 0.025, vDepth);
      float rapidFoam = smoothstep(0.68, 0.94, hC + uStorm * 0.12) * smoothstep(0.15, 0.45, vDepth) * (0.28 + uStorm * 0.45);
      float foam = clamp(shoreFoam * (0.62 + 0.38 * foamNoise) + rapidFoam + rainRipple * 0.28, 0.0, 1.0);
      vec3 foamCol = mix(vec3(0.44, 0.49, 0.50), vec3(0.28, 0.33, 0.38), uStorm) * mix(1.0, 0.45, uNight);
      col = mix(col, foamCol, foam * 0.68);

      // Smooth linear fog matching scene.fog
      float dist = length(cameraPosition - vWorldPos);
      float fogF = smoothstep(uFogNear, uFogFar, dist);
      col = mix(col, uFogColor, fogF);

      // Soft shoreline feathering so water meets mud cleanly with zero sawtooth clip
      float alpha = smoothstep(0.0, 0.055, vDepth) * mix(0.86, 0.96, depth01);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* ---------------- 3. Rayleigh/Mie Sky Dome Shader ---------------- */
  const SKY_VERTEX = `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const SKY_FRAGMENT = `
    precision highp float;
    uniform float uStorm;
    uniform float uNight;
    uniform float uLightning;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uZenithColor;
    varying vec3 vWorldDir;

    void main() {
      vec3 d = normalize(vWorldDir);
      float h = clamp(d.y, 0.0001, 1.0);
      float mu = max(dot(d, normalize(uSunDir)), 0.0001);

      // Rayleigh zenith-to-horizon gradient
      vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.48));

      // Mie forward haze scatter around low sun / dusk horizon
      float mieGlow = pow(mu, 6.0) * 0.32 + pow(mu, 48.0) * 0.42;
      float sunDisk = smoothstep(0.9982, 0.9994, mu) * (1.0 - uStorm * 0.85) * (1.0 - uNight * 0.9);
      float horizonBand = exp(-abs(d.y - 0.03) * 9.0) * (1.0 - uStorm * 0.55) * (1.0 - uNight * 0.72);

      col += uSunColor * mieGlow * (1.0 - uStorm * 0.68) * (1.0 - uNight * 0.85);
      col += uSunColor * (sunDisk * 1.45 + horizonBand * 0.16);

      // Restrained distant storm-sheet lightning glow high in the sky
      col += vec3(0.42, 0.50, 0.68) * uLightning * smoothstep(0.05, 0.55, h);

      // Ground hemisphere blend
      if (d.y < 0.0) {
        col = mix(uHorizonColor, uHorizonColor * 0.45, clamp(-d.y * 5.0, 0.0, 1.0));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* ---------------- 4. Layered Storm Cloud Canopy Shader ---------------- */
  const CLOUD_VERTEX = `
    varying vec3 vDir;
    varying vec2 vCloudUv;
    void main() {
      vDir = normalize(position);
      vCloudUv = position.xz / max(abs(position.y) + 8.0, 6.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const CLOUD_FRAGMENT = `
    precision highp float;
    uniform float uTime;
    uniform float uStorm;
    uniform float uNight;
    uniform float uLightning;
    uniform float uLayerScale;
    uniform float uLayerSpeed;
    uniform float uOpacityScale;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    varying vec3 vDir;
    varying vec2 vCloudUv;

    ${GLSL_NOISE}

    void main() {
      // Strictly keep clouds above primary sightlines (y > 0.12 => never occlude armies/river/leaders)
      float elevMask = smoothstep(0.11, 0.34, vDir.y);
      if (elevMask <= 0.005) discard;

      vec2 uv = vCloudUv * uLayerScale + vec2(uTime * uLayerSpeed, uTime * uLayerSpeed * 0.35);
      float n = hydFbm4(uv);
      float coverage = mix(0.58, 0.32, uStorm);
      float density = smoothstep(coverage, coverage + 0.36, n);

      float mu = max(dot(normalize(vDir), normalize(uSunDir)), 0.0001);
      vec3 litBase = mix(vec3(0.58, 0.62, 0.66), vec3(0.16, 0.20, 0.26), uStorm);
      vec3 darkUnder = mix(vec3(0.28, 0.31, 0.36), vec3(0.055, 0.072, 0.102), uStorm);
      vec3 cCol = mix(darkUnder, litBase, smoothstep(0.32, 0.85, n));

      // Silver-lining forward scatter & golden dusk rim
      cCol += uSunColor * pow(mu, 4.0) * (1.0 - density * 0.45) * mix(0.32, 0.09, uStorm) * (1.0 - uNight * 0.8);
      cCol *= mix(1.0, 0.28, uNight);
      cCol += vec3(0.45, 0.56, 0.78) * uLightning * smoothstep(0.35, 0.90, n) * 0.9;

      float alpha = density * elevMask * uOpacityScale * mix(0.46, 0.86, uStorm);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(cCol, alpha);
    }
  `;

  /* ---------------- 5. Animated Wind-Sway Foliage Patch ---------------- */
  function patchFoliageWind(mat, windUniformRef, phaseAmp) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniformRef.uTime;
      shader.uniforms.uWindStrength = windUniformRef.uWind;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uWindTime;
          uniform float uWindStrength;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float wPhase = 0.0;
          #ifdef USE_INSTANCING
            wPhase = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5;
          #endif
          float hFactor = clamp(position.y + 0.35, 0.0, 1.0);
          float sway = sin(uWindTime * 1.9 + wPhase) * ${(phaseAmp || 0.055).toFixed(4)} * uWindStrength * hFactor;
          transformed.x += sway;
          transformed.z += sway * 0.55;`
        );
    };
    mat.customProgramCacheKey = () => "hydaspes-foliage-wind-" + (phaseAmp || 0.055);
  }

  /* ---------------- 6. Flowing Tactical Arrow Shader ---------------- */
  const ARROW_VERTEX = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const ARROW_FRAGMENT = `
    precision mediump float;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float flow = fract(vUv.x * 7.0 - uTime * 1.15);
      float chevron = smoothstep(0.10, 0.32, flow) * (1.0 - smoothstep(0.68, 0.92, flow));
      float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
      float alpha = (0.34 + 0.66 * chevron) * smoothstep(0.0, 0.25, edge) * uOpacity;
      gl_FragColor = vec4(uColor * (0.85 + 0.45 * chevron), alpha);
    }
  `;

  /* ---------------- 7. Soft Contact AO Decal Material ---------------- */
  function createContactAoMaterial(THREE, opacity) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: typeof opacity === "number" ? opacity : 0.42 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.18, 1.0, d)) * uOpacity;
          gl_FragColor = vec4(0.02, 0.025, 0.02, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
  }

  return {
    GLSL_NOISE,
    createLayeredTerrainMaterial,
    RIVER_VERTEX,
    RIVER_FRAGMENT,
    SKY_VERTEX,
    SKY_FRAGMENT,
    CLOUD_VERTEX,
    CLOUD_FRAGMENT,
    patchFoliageWind,
    ARROW_VERTEX,
    ARROW_FRAGMENT,
    createContactAoMaterial
  };
});
