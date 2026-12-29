/* ==========================================================================
   VEXEDUS Experience 2 — Physics: Schwarzschild Black Holes & Spacetime (v1.5)
   Demonstrates the Universal Immersive Engine in Astrophysics:
     - GLSL Lensing Sky Sphere + Relativistic-inspired Accretion Disk Shader
     - Event Horizon causal boundary (r_s = 2GM/c²), Photon Sphere (1.5 r_s),
       ISCO (3 r_s), Dynamic Flamm's Paraboloid Spacetime Curvature Grid, and
       Light-Ray Deflection Geodesic Arcs
     - Interactive Orbital Probe Experiment with Prediction + SI Telemetry
     - Raycaster selection on all 5 structures + NeuroSync Physics integration
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusBlackHoleExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SKY_VERTEX = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const SKY_FRAGMENT = `
    precision mediump float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uStrength;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float starLayer(vec2 p, float scale, float threshold) {
      vec2 cell = floor(p * scale);
      vec2 local = fract(p * scale);
      float seed = hash21(cell);
      vec2 pt = vec2(hash21(cell + seed * 3.17), hash21(cell + seed * 9.73));
      float d = length(local - pt);
      return (1.0 - smoothstep(0.002, 0.022, d)) * step(threshold, seed) * (0.4 + seed * 2.2);
    }

    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p);
      vec2 dir = p / max(r, 0.0001);
      float bend = min(0.28, uStrength * 0.016 / max(r, 0.04));
      vec2 warped = p + dir * bend;
      float stars = starLayer(warped, 64.0, 0.980) + starLayer(warped, 120.0, 0.990);
      float einsteinGlow = exp(-abs(r - 0.21) * 42.0) * uStrength * 0.22;
      vec3 bg = vec3(0.015, 0.028, 0.052);
      vec3 col = bg + stars * vec3(0.68, 0.84, 1.0) + einsteinGlow * vec3(0.24, 0.65, 0.85);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const DISK_VERTEX = `
    varying vec2 vUv;
    varying float vRadius;
    varying float vAngle;
    void main() {
      vUv = uv;
      vRadius = length(position.xy);
      vAngle = atan(position.y, position.x);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const DISK_FRAGMENT = `
    precision mediump float;
    varying vec2 vUv;
    varying float vRadius;
    varying float vAngle;
    uniform float uTime;
    uniform float uMass;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float inner = 1.45;
      float outer = 4.6;
      float radialT = clamp((vRadius - inner) / (outer - inner), 0.0, 1.0);
      float spin = vAngle - uTime * (0.65 + 3.0 / max(uMass, 3.0)) * (1.25 - radialT * 0.6);
      vec2 q = vec2(spin * 2.4, radialT * 7.0);
      float turb = noise(q) + 0.5 * noise(q * 2.3 + uTime * 0.14);
      float bands = 0.65 + 0.35 * sin(spin * 14.0 + turb * 5.0);
      float heat = 1.0 - smoothstep(0.0, 1.0, radialT);
      float doppler = 0.78 + 0.32 * cos(vAngle - 0.5);

      vec3 edge = vec3(0.24, 0.06, 0.04);
      vec3 mid = vec3(0.92, 0.36, 0.12);
      vec3 hot = vec3(1.0, 0.92, 0.74);
      vec3 col = mix(edge, mid, smoothstep(0.0, 0.65, heat));
      col = mix(col, hot, smoothstep(0.7, 1.0, heat));

      float alpha = smoothstep(0.0, 0.12, radialT) * (1.0 - smoothstep(0.75, 1.0, radialT));
      float bright = (0.28 + heat * 0.85) * bands * doppler * (0.55 + 0.45 * turb);
      gl_FragColor = vec4(col * bright, alpha * 0.85);
    }
  `;

  const ENTITY_META = {
    "bh-horizon": { title: "Event Horizon (r_s)", summary: "A one-way causal boundary in spacetime at r_s = 2GM/c²—not a physical crust or wall.", conceptId: "bh.horizon" },
    "bh-photon-sphere": { title: "Photon Sphere (1.5 r_s)", summary: "Unstable shell where grazing photons circle the black hole before escaping or falling in.", conceptId: "bh.lensing" },
    "bh-accretion-disk": { title: "Accretion Disk & ISCO (3 r_s)", summary: "Infalling plasma heated by friction spiraling down to the Innermost Stable Circular Orbit.", conceptId: "bh.accretion" },
    "bh-spacetime-grid": { title: "Spacetime Curvature Embedding", summary: "Flamm's paraboloid embedding visualizing radial spatial curvature around mass M.", conceptId: "bh.orbits" },
    "bh-probe": { title: "Test Probe & Clock", summary: "Measures orbital stability and gravitational time dilation √(1 − r_s/r) relative to distant observers.", conceptId: "bh.time-dilation" }
  };

  const structures = [
    { name: "All structures", desc: "Complete Schwarzschild black-hole environment (visual radii normalized relative to r_s; SI values calculated live below).", parts: Object.keys(ENTITY_META), cut: false, rot: [0.35, 0.28], dist: 7.4 },
    { name: "Event horizon", desc: ENTITY_META["bh-horizon"].summary, parts: ["bh-horizon"], cut: false, rot: [0.1, 0.18], dist: 4.3 },
    { name: "Photon sphere", desc: ENTITY_META["bh-photon-sphere"].summary, parts: ["bh-photon-sphere"], cut: false, rot: [0.25, 0.22], dist: 4.8 },
    { name: "Accretion disk", desc: ENTITY_META["bh-accretion-disk"].summary, parts: ["bh-accretion-disk"], cut: false, rot: [0.45, 0.42], dist: 6.8 },
    { name: "Spacetime curvature", desc: ENTITY_META["bh-spacetime-grid"].summary, parts: ["bh-spacetime-grid"], cut: false, rot: [0.3, 0.55], dist: 8.2 },
    { name: "Test probe", desc: ENTITY_META["bh-probe"].summary, parts: ["bh-probe"], cut: false, rot: [0.2, 0.35], dist: 6.2 }
  ];

  const stages = [
    {
      id: "bh-1",
      title: "The Event Horizon",
      text: "At the Schwarzschild radius r_s = 2GM/c², escape velocity reaches the speed of light. Nothing—not even light—can travel outward across this causal boundary. It is a region of spacetime, not a physical wall.",
      key: "EQUATION · r_s = 2GM / c²  (scales linearly with mass M)",
      voice: "Welcome to the Schwarzschild black hole environment. That dark central sphere marks the event horizon—a one-way causal boundary in spacetime, not a solid crust. Increase the black hole mass slider to see the calculated Schwarzschild radius grow in real kilometers.",
      conceptId: "bh.horizon",
      cameraPose: { pos: [0, 1.4, 6.8], target: [0, 0, 0], rotY: 0.2, rotX: 0.22 },
      highlight: ["bh-horizon"],
      labels: ["bh-horizon"],
      showGrid: false, showRays: false, showDisk: true
    },
    {
      id: "bh-2",
      title: "Gravitational Lensing & Photon Sphere",
      text: "Curved spacetime bends passing light rays. At r = 1.5 r_s (the golden photon sphere), light can loop around the black hole in unstable circular orbits—producing lensed arcs of background stars.",
      key: "CONCEPT · Photon sphere = 1.5 r_s  (visual lensing is an educational shader approximation)",
      voice: "Notice how distant background stars bend around the shadow. Light rays follow curved spacetime geodesics. Grazing rays at one point five times the Schwarzschild radius circle along the golden photon sphere before escaping or plunging inward.",
      conceptId: "bh.lensing",
      cameraPose: { pos: [0, 0.6, 5.2], target: [0, 0, 0], rotY: 0.35, rotX: 0.08 },
      highlight: ["bh-photon-sphere"],
      labels: ["bh-photon-sphere", "bh-horizon"],
      showGrid: false, showRays: true, showDisk: false
    },
    {
      id: "bh-3",
      title: "Accretion Disk & ISCO",
      text: "Gas with angular momentum orbits in a glowing disk heated by internal friction. Inside 3 r_s—the Innermost Stable Circular Orbit (ISCO)—circular paths become unstable and matter spirals rapidly across the horizon.",
      key: "THRESHOLD · Schwarzschild ISCO = 3 r_s",
      voice: "Infalling plasma cannot drop straight inward when it carries sideways spin. It flattens into a superheated accretion disk. Once matter crosses the innermost stable circular orbit at three Schwarzschild radii, stable circular paths disappear and the gas plunges inward.",
      conceptId: "bh.accretion",
      cameraPose: { pos: [0, 2.2, 7.2], target: [0, 0, 0], rotY: 0.4, rotX: 0.35 },
      highlight: ["bh-accretion-disk"],
      labels: ["bh-accretion-disk"],
      showGrid: false, showRays: false, showDisk: true
    },
    {
      id: "bh-4",
      title: "Spacetime Curvature & Orbits",
      text: "Far outside r_s, gravity equals any star of the same mass M. Toggle or inspect the spacetime embedding grid and launch the test probe: only trajectories dipping near or inside 3 r_s face capture.",
      key: "EXPERIMENT · Predict Probe outcome (Orbit vs Escape vs Capture) and launch",
      voice: "A black hole is not a cosmic vacuum cleaner. Far from the horizon, planets orbit normally just as around any equal-mass star. Use the Orbit Experiment sliders below to pick a probe radius and speed, predict its path, and launch it across the curved spacetime grid.",
      conceptId: "bh.orbits",
      cameraPose: { pos: [0, 3.0, 8.2], target: [0, -0.3, 0], rotY: 0.25, rotX: 0.48 },
      highlight: ["bh-spacetime-grid", "bh-probe"],
      labels: ["bh-spacetime-grid", "bh-probe"],
      showGrid: true, showRays: false, showDisk: true
    },
    {
      id: "bh-5",
      title: "Gravitational Time Dilation",
      text: "A clock hovering at radius r > r_s ticks slower as observed from afar by √(1 − r_s / r). Local astronauts feel normal time on their wristwatch, even while distant observers see their signals stretched.",
      key: "FORMULA · τ_rate = √(1 − r_s / r) relative to a distant observer",
      voice: "As our test probe approaches the horizon, its clock ticks slower relative to a distant spacecraft by the square root of one minus r_s over r. Locally, time still feels completely ordinary—the difference appears when comparing signals back to distant observers.",
      conceptId: "bh.time-dilation",
      cameraPose: { pos: [0, 1.8, 6.2], target: [0, 0, 0], rotY: -0.25, rotX: 0.26 },
      highlight: ["bh-probe", "bh-horizon"],
      labels: ["bh-probe", "bh-horizon"],
      showGrid: true, showRays: false, showDisk: true
    }
  ];

  const experienceDef = {
    id: "blackhole",
    title: "Black Holes & Spacetime",
    subtitle: "Schwarzschild Geometry, Lensing & Orbital Capture",
    subject: "Physics",
    category: "physics",
    ambience: "space",
    neurosyncKey: "vxNeuroSyncState_physics_v1",
    minDist: 2.8,
    maxDist: 13.0,
    environment: { type: "space-observatory", supportsBackdropSwitch: false },
    scientificDisclosure: {
      classification: "validated-math-visual-approximation",
      summary: "Assumes non-rotating, uncharged Schwarzschild black hole in SI units. Accretion disk, lensing shader, and Flamm-inspired grid are educational approximations. Space vacuum carries no sound; observatory audio is designed sonification."
    },
    assets: [{ kind: "procedural-glsl", id: "schwarzschild-scene" }],
    cutawayEntityIds: ["bh-accretion-disk"],
    accentResolver() { return 0x1b4e66; },
    structures,
    stages,
    simulation: {
      id: "blackhole",
      title: "Schwarzschild & Probe Experiment",
      params: {
        massSolar: { label: "Black Hole Mass (M☉)", type: "range", min: 3, max: 65, step: 1, unit: "M☉", default: 10 },
        probeRadiusRs: { label: "Probe Start Radius (r/r_s)", type: "range", min: 1.4, max: 8.0, step: 0.2, unit: "r_s", default: 4.0 },
        tangentialSpeedC: { label: "Launch Speed (v/c)", type: "range", min: 0.08, max: 0.72, step: 0.02, unit: "c", default: 0.36 }
      },
      experiment: {
        prompt: "Predict the test probe's trajectory for your chosen radius and launch speed:",
        choices: [
          { id: "orbit", label: "Bound / Precessing Orbit" },
          { id: "escape", label: "Escapes Gravity" },
          { id: "capture", label: "Spirals past Horizon" }
        ],
        actionLabel: "Launch Probe",
        conceptId: "bh.orbits"
      }
    },
    legend: [
      { color: "#0c1118", label: "Event horizon (1 r_s)" },
      { color: "#e5b567", label: "Photon sphere (1.5 r_s)" },
      { color: "#38cfc4", label: "ISCO (3 r_s) & Probe" }
    ],
    loadingNote: "Compiling GLSL gravitational lensing & accretion shaders.",

    mount(api) {
      const { THREE, envRoot, root, interactMgr, simManager, getQualityConfig, setLabels } = api;
      const SimMgr = (typeof window !== "undefined" && window.VexedusSimulationManager) || null;

      api.setSceneBackground(0x060b14, 18, 65);
      envRoot.add(new THREE.AmbientLight(0x6c88a8, 0.55));
      const key = new THREE.PointLight(0xffb478, 2.2, 35); key.position.set(0, 1.5, 0); envRoot.add(key);
      const rim = new THREE.DirectionalLight(0x6cc4ff, 0.9); rim.position.set(-5, 6, 4); envRoot.add(rim);

      // Lensing Sky Sphere (world backdrop)
      const skyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uStrength: { value: 0.9 } },
        side: THREE.BackSide,
        depthWrite: false
      });
      envRoot.add(new THREE.Mesh(new THREE.SphereGeometry(42, 24, 16), skyMat));

      // Starfield particles scaled by Quality Tier
      const qCfg = getQualityConfig();
      const sCount = qCfg.starCount;
      const sGeo = new THREE.BufferGeometry();
      const sPos = new Float32Array(sCount * 3);
      for (let i = 0; i < sCount; i++) {
        const a = i * 2.399963, r = 20 + (i % 37) * 0.55;
        sPos[i * 3] = Math.cos(a) * r;
        sPos[i * 3 + 1] = Math.sin(a * 1.37) * r * 0.55;
        sPos[i * 3 + 2] = Math.sin(a) * r;
      }
      sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      envRoot.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xb7d8f7, size: 0.08, transparent: true, opacity: 0.78, depthWrite: false })));

      // Event Horizon causal boundary (r = 1.0 in normalized r_s units)
      const horizonGroup = new THREE.Group();
      const horizonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 32, 24),
        new THREE.MeshBasicMaterial({ color: 0x020306 })
      );
      const horizonRim = new THREE.Mesh(
        new THREE.SphereGeometry(1.03, 32, 24),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, transparent: true, opacity: 0.16, wireframe: true })
      );
      horizonGroup.add(horizonMesh, horizonRim);
      root.add(horizonGroup);
      interactMgr.registerEntity("bh-horizon", horizonGroup, ENTITY_META["bh-horizon"]);

      // Photon Sphere (1.5 r_s)
      const photonRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.024, 12, qCfg.segments),
        new THREE.MeshBasicMaterial({ color: 0xe5b567, transparent: true, opacity: 0.85 })
      );
      photonRing.rotation.x = Math.PI / 2;
      root.add(photonRing);
      interactMgr.registerEntity("bh-photon-sphere", photonRing, ENTITY_META["bh-photon-sphere"]);

      // ISCO indicator ring (3.0 r_s)
      const iscoRing = new THREE.Mesh(
        new THREE.RingGeometry(2.97, 3.03, qCfg.segments),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
      );
      iscoRing.rotation.x = -Math.PI / 2;
      root.add(iscoRing);

      // GLSL Accretion Disk
      const diskMat = new THREE.ShaderMaterial({
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uMass: { value: 10.0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      const diskMesh = new THREE.Mesh(new THREE.RingGeometry(1.45, 4.6, qCfg.segments, 24), diskMat);
      diskMesh.rotation.x = Math.PI / 2;
      root.add(diskMesh);
      interactMgr.registerEntity("bh-accretion-disk", diskMesh, ENTITY_META["bh-accretion-disk"]);

      // Flamm's Paraboloid Spacetime Embedding Grid (deforms with mass)
      const gridGeo = new THREE.PlaneGeometry(14, 14, 34, 34);
      gridGeo.rotateX(-Math.PI / 2);
      const gridMat = new THREE.MeshBasicMaterial({ color: 0x3d88b5, wireframe: true, transparent: true, opacity: 0.34 });
      const spacetimeGrid = new THREE.Mesh(gridGeo, gridMat);
      spacetimeGrid.position.y = -0.35;
      root.add(spacetimeGrid);
      interactMgr.registerEntity("bh-spacetime-grid", spacetimeGrid, ENTITY_META["bh-spacetime-grid"]);

      function deformGrid(massSolar) {
        const posAttr = gridGeo.attributes.position;
        const depthScale = 0.55 + (massSolar / 65) * 1.15;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getZ(i);
          const r = Math.hypot(x, z);
          const well = -depthScale * 2.2 / Math.max(0.95, r);
          posAttr.setY(i, Math.max(-2.6, well));
        }
        posAttr.needsUpdate = true;
      }
      deformGrid(10);

      // Geodesic Light Ray Deflection Curves (for Lensing stage)
      const raysGroup = new THREE.Group();
      [-2.2, -1.65, 1.65, 2.2].forEach((offset) => {
        const sign = offset < 0 ? -1 : 1;
        const bend = Math.abs(offset) < 1.8 ? 0.92 : 0.42;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-6.0, 0.05, offset),
          new THREE.Vector3(-2.0, 0.05, offset * 0.88),
          new THREE.Vector3(0.0, 0.05, offset - sign * bend),
          new THREE.Vector3(2.5, 0.05, offset - sign * bend * 1.6),
          new THREE.Vector3(5.8, 0.05, offset - sign * bend * 2.4)
        ]);
        raysGroup.add(new THREE.Mesh(
          new THREE.TubeGeometry(curve, 36, 0.024, 6, false),
          new THREE.MeshBasicMaterial({ color: 0xf4d284, transparent: true, opacity: 0.78 })
        ));
      });
      raysGroup.visible = false;
      root.add(raysGroup);

      // Orbiting Test Probe + Trajectory Trail
      const probeGroup = new THREE.Group();
      const probeMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0x38cfc4, emissive: 0x165c57, emissiveIntensity: 0.65, roughness: 0.3 })
      );
      probeGroup.add(probeMesh);
      root.add(probeGroup);
      interactMgr.registerEntity("bh-probe", probeGroup, ENTITY_META["bh-probe"]);

      const maxTrailPts = 90;
      const trailGeo = new THREE.BufferGeometry();
      const trailPos = new Float32Array(maxTrailPts * 3);
      trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
      trailGeo.setDrawRange(0, 0);
      const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0x6ce1d7, transparent: true, opacity: 0.82 }));
      root.add(trailLine);

      let probeState = SimMgr ? SimMgr.createBlackHoleProbeState(simManager.getParams("blackhole")) : { active: false, x: 4, z: 0, trail: [[4, 0]], outcome: "orbiting" };
      let lastOutcome = probeState.outcome;
      let trialPrediction = null;
      let trialCallback = null;

      function syncProbeVisual() {
        probeMesh.position.set(probeState.x, 0.08, probeState.z);
        const pts = probeState.trail || [];
        for (let i = 0; i < pts.length && i < maxTrailPts; i++) {
          trailPos[i * 3] = pts[i][0];
          trailPos[i * 3 + 1] = 0.08;
          trailPos[i * 3 + 2] = pts[i][1];
        }
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.setDrawRange(0, Math.min(pts.length, maxTrailPts));
      }
      syncProbeVisual();

      setLabels([
        { id: "bh-horizon", title: "EVENT HORIZON", sub: "1.0 r_s causal boundary", labelPos: [-1.8, 1.35, 0], anchorPos: [-0.85, 0.45, 0], color: "#38cfc4" },
        { id: "bh-photon-sphere", title: "PHOTON SPHERE", sub: "1.5 r_s unstable light orbit", labelPos: [2.1, 1.15, 0], anchorPos: [1.5, 0, 0], color: "#e5b567" },
        { id: "bh-accretion-disk", title: "ACCRETION DISK", sub: "ISCO at 3.0 r_s", labelPos: [2.6, -1.1, 0.5], anchorPos: [2.9, 0, 0.4], color: "#e86874" },
        { id: "bh-spacetime-grid", title: "SPACETIME CURVATURE", sub: "Embedding geometry", labelPos: [-2.6, -1.45, 1.2], anchorPos: [-2.2, -0.75, 1.0], color: "#56a0f5" },
        { id: "bh-probe", title: "TEST PROBE", sub: "Orbit & clock rate", labelPos: [2.2, 1.65, 1.4], anchorPos: [3.2, 0.1, 0], color: "#38cfc4" }
      ]);

      return {
        onStage(stage) {
          spacetimeGrid.visible = stage.showGrid !== false;
          raysGroup.visible = !!stage.showRays;
          diskMesh.visible = stage.showDisk !== false;
        },
        setGridVisible(on) { spacetimeGrid.visible = !!on; },
        isGridVisible() { return spacetimeGrid.visible; },
        setRaysVisible(on) { raysGroup.visible = !!on; },
        onSimParamChange(keyChanged, val) {
          if (keyChanged === "massSolar") deformGrid(Number(val) || 10);
          if (keyChanged === "probeRadiusRs" || keyChanged === "tangentialSpeedC") {
            const p = simManager.getParams("blackhole");
            probeMesh.position.set(p.probeRadiusRs, 0.08, 0);
          }
        },
        runExperiment(predictionChoice, onComplete) {
          const p = simManager.getParams("blackhole");
          probeState = SimMgr.createBlackHoleProbeState(p);
          lastOutcome = "in-flight";
          trialPrediction = predictionChoice || null;
          trialCallback = onComplete || null;
          syncProbeVisual();
          api.emitAudioCue("orbitLaunch", 0);
          api.emitObserve({ conceptId: "bh.orbits", type: "simulation.explored", outcome: { note: "Probe launched" } });
        },
        getTelemetryReadout() {
          const t = simManager.getReadouts("blackhole");
          return [
            { label: "r_s (SI)", value: t.rsKm.toFixed(1) + " km" },
            { label: "ISCO (3 r_s)", value: t.iscoKm.toFixed(1) + " km" },
            { label: "Clock √(1−r_s/r)", value: (t.timeRateRatio * 100).toFixed(1) + "%" },
            { label: "Probe", value: probeState.outcome }
          ];
        },
        update(dt, simTime) {
          const params = simManager.getParams("blackhole");
          const m = Number(params.massSolar) || 10;
          const visualScale = 0.85 + Math.log10(Math.max(3, m) / 3) * 0.25;
          horizonGroup.scale.setScalar(visualScale);

          skyMat.uniforms.uTime.value = simTime;
          skyMat.uniforms.uStrength.value = 0.7 + (m / 65) * 0.65;
          diskMat.uniforms.uTime.value = simTime;
          diskMat.uniforms.uMass.value = m;

          if (dt > 0 && SimMgr && probeState.active) {
            SimMgr.stepBlackHoleProbe(probeState, dt);
            syncProbeVisual();

            if (probeState.outcome !== lastOutcome) {
              lastOutcome = probeState.outcome;
              if (probeState.outcome === "captured") {
                api.emitAudioCue("horizonCross", 0);
                api.emitPhase("Horizon Crossed", "#e86874");
              } else if (probeState.outcome === "escaped") {
                api.emitPhase("Probe Escaped", "#56a0f5");
              } else if (probeState.outcome === "orbiting") {
                api.emitPhase("Stable / Precessing Orbit", "#38cfc4");
              }
              if (trialCallback && (probeState.outcome === "captured" || probeState.outcome === "escaped" || probeState.outcome === "orbiting")) {
                const actual = probeState.outcome === "captured" ? "capture" : probeState.outcome === "escaped" ? "escape" : "orbit";
                const cb = trialCallback;
                trialCallback = null;
                cb({ actual, predicted: trialPrediction, correct: trialPrediction === actual });
              }
            }
          }
        },
        dispose() {}
      };
    }
  };

  return experienceDef;
});
