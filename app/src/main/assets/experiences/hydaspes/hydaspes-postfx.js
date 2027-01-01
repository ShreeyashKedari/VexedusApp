/* ==========================================================================
   VEXEDUS Hydaspes — Lightweight Zero-Dependency Post-FX Compositor
   - Renders scene into a single WebGLRenderTarget (HalfFloat if available,
     fallback UnsignedByte) and composites a single fullscreen quad pass:
       • Optional soft 5-tap highlight bloom (DESKTOP_HIGH only)
       • Stage-driven weather color grading & contrast
       • Restrained lightning flash lift & cinematic vignette
       • Strictly NO motion blur (especially VR-safe)
   - Automatically bypassed in stereo VR mode and ANDROID_VR profile.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHydaspesPostFx = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const QUAD_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  const COMPOSITE_FRAG = `
    precision mediump float;
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uBloomEnabled;
    uniform float uBloomStrength;
    uniform vec3 uGradeTint;
    uniform float uStorm;
    uniform float uVignette;
    uniform float uLightning;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      if (uBloomEnabled > 0.5 && uBloomStrength > 0.001) {
        vec2 o = uTexelSize * 2.5;
        vec3 s1 = texture2D(tDiffuse, vUv + vec2(o.x, 0.0)).rgb;
        vec3 s2 = texture2D(tDiffuse, vUv - vec2(o.x, 0.0)).rgb;
        vec3 s3 = texture2D(tDiffuse, vUv + vec2(0.0, o.y)).rgb;
        vec3 s4 = texture2D(tDiffuse, vUv - vec2(0.0, o.y)).rgb;
        vec3 avg = (s1 + s2 + s3 + s4) * 0.25;
        float lum = dot(avg, vec3(0.2126, 0.7152, 0.0722));
        float hi = smoothstep(0.68, 1.0, lum);
        col += avg * hi * uBloomStrength;
      }

      // Match Three.js ACESFilmic + sRGB display encoding (RT writes linear RGB in r128)
      col = pow(max(col, vec3(0.0001)), vec3(1.0 / 1.95));

      // Stage weather tint + slight atmospheric contrast curve in display space
      col *= uGradeTint;
      float contrast = mix(1.04, 1.08, uStorm);
      col = (col - 0.5) * contrast + 0.5;
      col = max(col, vec3(0.0));

      // Subtle cinematic vignette (soft edges keeping armies & horizon legible)
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 1.15;
      col *= clamp(vig, 0.78, 1.0);

      // Restrained lightning lift
      col += vec3(0.14, 0.18, 0.26) * uLightning;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function createPostFx(THREE, profile) {
    let activeProfile = profile;
    let rt = null;
    let rtW = 0;
    let rtH = 0;
    let supported = false;
    let failed = false;
    let lastSceneStats = { drawCalls: 0, triangles: 0 };

    let fsScene = null;
    let fsCam = null;
    let fsMat = null;
    let fsGeo = null;
    const tmpSize = new THREE.Vector2();

    function initQuad() {
      if (fsScene) return;
      fsScene = new THREE.Scene();
      fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      fsGeo = new THREE.PlaneGeometry(2, 2);
      fsMat = new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: COMPOSITE_FRAG,
        uniforms: {
          tDiffuse: { value: null },
          uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
          uBloomEnabled: { value: 0 },
          uBloomStrength: { value: 0 },
          uGradeTint: { value: new THREE.Vector3(1, 1, 1) },
          uStorm: { value: 0.35 },
          uVignette: { value: 0.20 },
          uLightning: { value: 0.0 }
        },
        depthTest: false,
        depthWrite: false
      });
      fsScene.add(new THREE.Mesh(fsGeo, fsMat));
      supported = true;
    }

    function ensureTarget(renderer) {
      renderer.getDrawingBufferSize(tmpSize);
      const w = Math.max(2, Math.floor(tmpSize.x));
      const h = Math.max(2, Math.floor(tmpSize.y));
      if (rt && rtW === w && rtH === h) return rt;
      if (rt) { rt.dispose(); rt = null; }
      rtW = w;
      rtH = h;
      rt = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        stencilBuffer: false,
        depthBuffer: true
      });
      fsMat.uniforms.uTexelSize.value.set(1 / w, 1 / h);
      return rt;
    }

    function render(renderer, scene, camera, moodState, isVr) {
      const fx = activeProfile && activeProfile.postFx;
      if (isVr || failed || !fx || !fx.enabled || !renderer || !scene || !camera) {
        renderer.render(scene, camera);
        if (renderer.info && renderer.info.render) {
          lastSceneStats.drawCalls = renderer.info.render.calls;
          lastSceneStats.triangles = renderer.info.render.triangles;
        }
        return false;
      }
      try {
        initQuad();
        if (!supported) {
          renderer.render(scene, camera);
          return false;
        }
        const target = ensureTarget(renderer);
        const prevTarget = renderer.getRenderTarget();
        const prevTone = renderer.toneMapping;
        const prevEnc = renderer.outputEncoding;

        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        if (renderer.info && renderer.info.render) {
          lastSceneStats.drawCalls = renderer.info.render.calls;
          lastSceneStats.triangles = renderer.info.render.triangles;
        }

        // Composite directly as already display-encoded (avoid double tone mapping/gamma)
        renderer.setRenderTarget(prevTarget);
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.outputEncoding = THREE.LinearEncoding;
        fsMat.uniforms.tDiffuse.value = target.texture;
        fsMat.uniforms.uBloomEnabled.value = fx.bloom ? 1.0 : 0.0;
        fsMat.uniforms.uBloomStrength.value = fx.bloomStrength || 0.0;
        fsMat.uniforms.uVignette.value = fx.vignette || 0.0;
        if (moodState) {
          fsMat.uniforms.uStorm.value = moodState.storm || 0;
          fsMat.uniforms.uLightning.value = moodState.lightning || 0;
          if (moodState.gradeTint) {
            fsMat.uniforms.uGradeTint.value.set(moodState.gradeTint[0], moodState.gradeTint[1], moodState.gradeTint[2]);
          }
        }
        renderer.render(fsScene, fsCam);
        renderer.toneMapping = prevTone;
        renderer.outputEncoding = prevEnc;
        return true;
      } catch (_e) {
        failed = true;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return false;
      }
    }

    function applyProfile(nextProfile) {
      activeProfile = nextProfile;
    }

    function dispose() {
      if (rt) { rt.dispose(); rt = null; }
      if (fsGeo) { fsGeo.dispose(); fsGeo = null; }
      if (fsMat) { fsMat.dispose(); fsMat = null; }
      fsScene = null;
      fsCam = null;
    }

    return {
      render,
      applyProfile,
      getLastSceneStats() { return lastSceneStats; },
      dispose
    };
  }

  return {
    createPostFx
  };
});
