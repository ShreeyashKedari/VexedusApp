/* ==========================================================================
   VEXEDUS Experience 1 — Biology: The Human Heart (v1.5)
   Preserves the verified 11-part BodyParts3D heart.glb, thorax context,
   cutaway view, 4 simplified valve gates, blue/red blood-flow pathways, and
   stereoscopic VR—upgraded onto the Universal Immersive Engine with:
     - Raycaster tap-on-mesh inspection
     - Procedural organic myocardium micro-texture
     - BPM simulation variable (45-150 BPM)
     - Synchronized physiological lub-dub heartbeat Web Audio cues
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHeartExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const MESH_META = {
    "right-atrium": { title: "Right Atrium", summary: "Upper right receiving chamber accepting oxygen-poor blood from the superior and inferior venae cavae.", conceptId: "heart.chambers", explodeVec: [-0.32, 0.14, 0.10] },
    "left-atrium": { title: "Left Atrium", summary: "Posterior upper chamber receiving oxygen-rich blood from the pulmonary veins before passing it through the mitral valve.", conceptId: "heart.chambers", explodeVec: [0.30, 0.14, -0.22] },
    "right-ventricle": { title: "Right Ventricle", summary: "Anterior pumping chamber driving oxygen-poor blood through the pulmonary valve into the pulmonary trunk.", conceptId: "heart.pulmonary-circuit", explodeVec: [-0.18, -0.18, 0.24] },
    "left-ventricle": { title: "Left Ventricle", summary: "Thick-walled systemic pump generating high pressure to push oxygenated blood into the ascending aorta.", conceptId: "heart.systemic-circuit", explodeVec: [0.24, -0.22, 0.14] },
    "ventricular-wall": { title: "Myocardium (Ventricular Wall)", summary: "Muscular heart wall—markedly thicker around the left ventricle to power whole-body circulation.", conceptId: "heart.chambers", explodeVec: [0.0, -0.26, 0.28] },
    "ascending-aorta": { title: "Ascending Aorta", summary: "Initial arterial trunk exiting the left ventricle past the aortic valve; branches into the coronary arteries.", conceptId: "heart.systemic-circuit", explodeVec: [-0.06, 0.24, 0.08] },
    "aortic-arch": { title: "Aortic Arch", summary: "Curved upper segment distributing oxygen-rich blood to head, arms, and descending systemic arteries.", conceptId: "heart.systemic-circuit", explodeVec: [0.08, 0.34, -0.14] },
    "pulmonary-trunk": { title: "Pulmonary Trunk", summary: "Great artery carrying oxygen-poor blood from the right ventricle toward the left and right lungs.", conceptId: "heart.pulmonary-circuit", explodeVec: [0.06, 0.24, 0.22] },
    "superior-vena-cava": { title: "Superior Vena Cava", summary: "Large systemic vein returning oxygen-poor blood from the head and upper body into the right atrium.", conceptId: "heart.pulmonary-circuit", explodeVec: [-0.28, 0.30, 0.04] },
    "left-coronary": { title: "Left Coronary Artery", summary: "Supplies oxygen-rich blood directly to the left ventricular myocardium.", conceptId: "heart.coronary-supply", explodeVec: [0.22, -0.05, 0.24] },
    "right-coronary": { title: "Right Coronary Artery", summary: "Supplies oxygen-rich blood directly to the right atrium and right ventricle muscle.", conceptId: "heart.coronary-supply", explodeVec: [-0.22, -0.05, 0.24] }
  };

  const structures = [
    { name: "All structures", desc: "Full 11-part anatomical view of the heart, great vessels and coronary arteries in standard anatomical orientation (the heart's right side appears on the viewer's left).", parts: Object.keys(MESH_META), cut: false, rot: [0, 0], dist: 4.55 },
    { name: "Right atrium", desc: MESH_META["right-atrium"].summary, parts: ["right-atrium", "superior-vena-cava"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { name: "Right ventricle", desc: MESH_META["right-ventricle"].summary, parts: ["right-ventricle", "pulmonary-trunk"], cut: true, rot: [0.12, 0.06], dist: 3.25 },
    { name: "Left atrium", desc: MESH_META["left-atrium"].summary, parts: ["left-atrium"], cut: true, rot: [2.6, -0.12], dist: 3.45 },
    { name: "Left ventricle", desc: MESH_META["left-ventricle"].summary, parts: ["left-ventricle", "ventricular-wall", "ascending-aorta"], cut: true, rot: [-0.62, 0.08], dist: 3.35 },
    { name: "Great vessels", desc: "The superior vena cava returns venous blood; the pulmonary trunk carries deoxygenated blood to the lungs; the ascending aorta and aortic arch distribute oxygenated blood.", parts: ["ascending-aorta", "aortic-arch", "pulmonary-trunk", "superior-vena-cava"], cut: false, rot: [0.22, 0.22], dist: 3.9 },
    { name: "Coronary arteries", desc: "Left and right coronary arteries branch from the base of the aorta to supply oxygen-rich blood directly to the myocardium.", parts: ["left-coronary", "right-coronary"], cut: false, rot: [-0.25, 0.12], dist: 3.45 }
  ];

  const bloodRoute = [
    { title: "Superior Vena Cava", desc: "Deoxygenated blood returns from the upper body into the right heart.", color: "#56a0f5", parts: ["superior-vena-cava"], cut: false, rot: [0.35, 0.1], dist: 3.7 },
    { title: "Right Atrium", desc: "Receives venous blood and contracts during atrial systole.", color: "#56a0f5", parts: ["right-atrium"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { title: "Tricuspid Valve → Right Ventricle", desc: "One-way right AV valve opens as the right ventricle fills with O₂-poor blood.", color: "#e5b567", parts: ["right-ventricle"], cut: true, rot: [0.16, 0.05], dist: 3.25 },
    { title: "Pulmonary Valve → Pulmonary Trunk", desc: "Right ventricle pumps oxygen-poor blood toward the lungs for gas exchange.", color: "#56a0f5", parts: ["pulmonary-trunk"], cut: true, rot: [-0.1, 0.12], dist: 3.4 },
    { title: "Left Atrium", desc: "Oxygen-rich blood returns from the lungs via pulmonary veins.", color: "#e86874", parts: ["left-atrium"], cut: true, rot: [2.5, -0.1], dist: 3.45 },
    { title: "Mitral Valve → Left Ventricle", desc: "Thick muscular chamber receives oxygenated blood for systemic pumping.", color: "#e5b567", parts: ["left-ventricle", "ventricular-wall"], cut: true, rot: [-0.6, 0.08], dist: 3.35 },
    { title: "Aortic Valve → Aorta & Arch", desc: "Drives oxygenated blood into systemic circulation across the body.", color: "#e86874", parts: ["ascending-aorta", "aortic-arch"], cut: false, rot: [-0.2, 0.18], dist: 3.85 }
  ];

  const stages = [
    {
      id: "heart-1",
      title: "Meet the human heart",
      text: "The heart is a muscular organ in the chest, between the lungs and slightly left of the midline. It continuously pumps blood, delivering oxygen and nutrients to tissues and carrying waste products away.",
      key: "OBJECTIVE · Locate the heart and explain its role as a pump.",
      voice: "Before we look inside, picture what the heart does every second. It is a muscular pump, roughly the size of your fist, sitting between your lungs. Its job is not to make blood. Its job is to keep blood moving. That movement delivers oxygen and nutrients to your cells and carries carbon dioxide and other wastes away. Think of it as two pumps working side by side: one sends blood to the lungs, and the other sends blood around the body.",
      conceptId: "heart.overview",
      cameraPose: { pos: [0.0, 0.08, 4.95], target: [0.0, -0.02, 0.0], rotY: 0.0, rotX: 0.0 },
      cutaway: false,
      thorax: true,
      flow: false,
      valves: false,
      highlight: [],
      labels: ["superior-vena-cava", "aortic-arch", "right-atrium", "left-ventricle"]
    },
    {
      id: "heart-2",
      title: "The four chambers",
      text: "The heart has four chambers. The right atrium and left atrium receive blood. The right ventricle pumps blood to the lungs, while the left ventricle pumps oxygenated blood to the body. A muscular septum separates the two sides.",
      key: "REMEMBER · Atria receive. Ventricles pump.",
      voice: "Now imagine the heart divided into four rooms. The two upper rooms are called atria. They receive blood returning to the heart. The two lower rooms are ventricles, and they do the powerful pumping. The right side handles blood returning from the body and sends it to the lungs. The left side receives blood from the lungs and sends it out to the body. A muscular wall called the septum separates the two sides, helping keep the blood streams apart. Here is the simple rule: atria receive, ventricles pump.",
      conceptId: "heart.chambers",
      cameraPose: { pos: [0.0, 0.02, 3.55], target: [0.0, -0.16, 0.05], rotY: 0.12, rotX: 0.04 },
      cutaway: true,
      thorax: false,
      flow: false,
      valves: false,
      highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"],
      labels: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall"]
    },
    {
      id: "heart-3",
      title: "Valves keep blood moving forward",
      text: "The tricuspid valve lies between the right atrium and right ventricle. The mitral, or bicuspid, valve lies between the left atrium and left ventricle. Pulmonary and aortic semilunar valves guard the exits of the ventricles.",
      key: "KEY IDEA · Valves prevent the backward flow of blood.",
      voice: "A pump would be inefficient if blood could simply flow backwards. That is why the heart has valves. Think of each valve as a one-way door. The tricuspid valve sits between the right atrium and right ventricle. On the left, the mitral valve sits between the left atrium and left ventricle. At the exits, the pulmonary valve guards the route to the lungs, and the aortic valve guards the route to the body. Pressure differences open and close these valves. They do not need a separate muscle to pull them shut.",
      conceptId: "heart.valves",
      cameraPose: { pos: [0.05, -0.02, 3.15], target: [0.0, -0.05, 0.18], rotY: 0.08, rotX: 0.08 },
      cutaway: true,
      thorax: false,
      flow: true,
      valves: true,
      highlight: ["right-ventricle", "left-ventricle"],
      labels: ["tricuspid-valve", "mitral-valve", "pulmonary-valve", "aortic-valve"]
    },
    {
      id: "heart-4",
      title: "Follow the blood",
      text: "Blood from the body enters the right atrium through the venae cavae. It moves to the right ventricle and travels through the pulmonary artery to the lungs. Oxygenated blood returns through pulmonary veins to the left atrium, then the left ventricle.",
      key: "ROUTE · Body → right heart → lungs → left heart → body.",
      voice: "Let's follow one drop of blood. After delivering oxygen to your body, it returns with less oxygen through two large veins: the superior and inferior vena cava. It enters the right atrium, passes through the tricuspid valve, and reaches the right ventricle. The right ventricle pumps it through the pulmonary valve and pulmonary artery to the lungs. In the lungs, the blood releases carbon dioxide and picks up oxygen. It returns through the pulmonary veins to the left atrium, passes through the mitral valve, and enters the left ventricle. Finally, the left ventricle pumps it through the aortic valve into the aorta, which distributes it around the body. Notice the important exception: pulmonary arteries carry oxygen-poor blood, while pulmonary veins carry oxygen-rich blood.",
      conceptId: "heart.pulmonary-circuit",
      cameraPose: { pos: [0.18, 0.12, 3.65], target: [-0.04, 0.02, 0.05], rotY: 0.24, rotX: 0.02 },
      cutaway: true,
      thorax: false,
      flow: true,
      valves: true,
      highlight: ["superior-vena-cava", "right-atrium", "right-ventricle", "pulmonary-trunk", "left-atrium", "left-ventricle", "ascending-aorta", "aortic-arch"],
      labels: ["superior-vena-cava", "pulmonary-trunk", "aortic-arch", "right-atrium", "left-ventricle"]
    },
    {
      id: "heart-5",
      title: "Double circulation",
      text: "Pulmonary circulation carries blood between the heart and lungs. Systemic circulation carries blood between the heart and the rest of the body. Blood passes through the heart twice during one complete circuit.",
      key: "HSC CONCEPT · Pulmonary + systemic circulation = double circulation.",
      voice: "You have just followed two connected circuits. The first is pulmonary circulation: right side of the heart to the lungs, then back to the left side. The second is systemic circulation: left side of the heart to the body, then back to the right side. Because blood passes through the heart once on its way to the lungs and again on its way to the body, we call this double circulation. Keeping these circuits separate helps the body deliver oxygen efficiently.",
      conceptId: "heart.double-circulation",
      cameraPose: { pos: [0.0, 0.22, 4.15], target: [0.0, 0.05, 0.0], rotY: 0.0, rotX: 0.06 },
      cutaway: true,
      thorax: false,
      flow: true,
      valves: false,
      highlight: ["pulmonary-trunk", "aortic-arch", "ascending-aorta", "superior-vena-cava"],
      labels: ["pulmonary-trunk", "aortic-arch", "superior-vena-cava", "right-ventricle", "left-ventricle"]
    },
    {
      id: "heart-6",
      title: "The cardiac cycle",
      text: "One heartbeat is a cardiac cycle. It includes atrial systole, ventricular systole and joint diastole. Systole is contraction; diastole is relaxation. Coordinated chamber action and valve movement keep blood flowing in one direction.",
      key: "RECALL · Systole means contraction. Diastole means relaxation.",
      voice: "Now let's zoom out and watch how one heartbeat works. The cardiac cycle is one complete sequence of contraction and relaxation. First, the atria contract and push blood into the ventricles. Next, the ventricles contract and push blood out: the right ventricle towards the lungs, and the left ventricle towards the body. Then all four chambers relax and begin filling again. Systole means contraction. Diastole means relaxation. The valves respond to pressure changes, so blood moves forward rather than backwards. Every beat repeats this coordinated cycle.",
      conceptId: "heart.cardiac-cycle",
      cameraPose: { pos: [0.0, 0.06, 3.7], target: [0.0, -0.08, 0.05], rotY: -0.18, rotX: 0.05 },
      cutaway: true,
      thorax: false,
      flow: true,
      valves: true,
      highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"],
      labels: ["right-atrium", "right-ventricle", "left-ventricle", "aortic-arch"]
    }
  ];

  const experienceDef = {
    id: "heart",
    title: "The Human Heart",
    subtitle: "Cardiac Anatomy, Valves & Double Circulation",
    subject: "Biology",
    category: "anatomy",
    ambience: "heart",
    neurosyncKey: "vxNeuroSyncState_v1",
    minDist: 2.1,
    maxDist: 7.5,
    environment: { type: "anatomy-studio", supportsBackdropSwitch: true },
    scientificDisclosure: {
      classification: "anatomical-mesh-simplified-dynamics",
      summary: "BodyParts3D (© DBCLS, CC BY 4.0) 11-part geometry. Cardiac contraction amplitudes, valve leaflet indicators, and blood-flow particles are simplified educational models—not clinical hemodynamics."
    },
    assets: [{ kind: "glb", url: "heart.glb", expectedNodes: Object.keys(MESH_META) }],
    cutawayEntityIds: ["ventricular-wall"],
    accentResolver(eid) {
      return (eid === "pulmonary-trunk" || eid === "superior-vena-cava") ? 0x1c4b6e : 0x522119;
    },
    structures,
    bloodRoute,
    stages,
    simulation: {
      id: "heart",
      title: "Cardiac Rate & Cycle Controls",
      params: {
        bpm: { label: "Heart Rate (BPM)", type: "range", min: 45, max: 150, step: 5, unit: "BPM", default: 60 }
      }
    },
    legend: [
      { color: "#3a8ef6", label: "O₂-poor flow" },
      { color: "#e94b57", label: "O₂-rich flow" },
      { color: "#e5b567", label: "Simplified valves" }
    ],
    loadingNote: "Preparing 11-part BodyParts3D mesh locally.",

    async mount(api) {
      const { THREE, envRoot, root, secondaryRoot, assetMgr, interactMgr, simManager, setLabels } = api;

      const modelUrl = (typeof window !== "undefined" && window.location && window.location.hostname === "appassets.androidplatform.net")
        ? "https://appassets.androidplatform.net/assets/heart.glb"
        : "heart.glb";

      // Studio lighting & dome
      let backdropLight = true;
      function makeDomeTex(isLight) {
        const cv = document.createElement("canvas");
        cv.width = 256; cv.height = 256;
        const ctx = cv.getContext("2d");
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        if (isLight) {
          grad.addColorStop(0, "#c8d6e3"); grad.addColorStop(0.45, "#eef3f7"); grad.addColorStop(0.72, "#e2e9ef"); grad.addColorStop(1, "#b7c8d6");
        } else {
          grad.addColorStop(0, "#121d29"); grad.addColorStop(0.45, "#233344"); grad.addColorStop(0.78, "#1b2836"); grad.addColorStop(1, "#0d161f");
        }
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(cv);
      }

      envRoot.add(new THREE.HemisphereLight(0xf8fbff, 0x7b93aa, 1.15));
      const key = new THREE.DirectionalLight(0xfff5ec, 1.65); key.position.set(3.5, 5.0, 5.2); envRoot.add(key);
      const fill = new THREE.DirectionalLight(0xd2e6fb, 0.90); fill.position.set(-4.5, 1.2, 3.4); envRoot.add(fill);
      const rim = new THREE.DirectionalLight(0xffdfd4, 0.85); rim.position.set(0.2, 3.0, -4.8); envRoot.add(rim);

      const domeMat = new THREE.MeshBasicMaterial({ map: makeDomeTex(true), side: THREE.BackSide, depthWrite: false });
      envRoot.add(new THREE.Mesh(new THREE.SphereGeometry(28, 24, 16), domeMat));
      api.setSceneBackground(0xe5edf3, 14, 32);

      // Floor reference ring (subtle depth without fake stand)
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x6d8aa3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.21, 64), ringMat); r1.rotation.x = -Math.PI / 2; r1.position.y = -1.45;
      const r2 = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.64, 64), ringMat); r2.rotation.x = -Math.PI / 2; r2.position.y = -1.45;
      envRoot.add(r1, r2);

      // Orientational thorax silhouette in secondaryRoot
      const boneMat = new THREE.MeshStandardMaterial({ color: 0x8fa3b4, transparent: true, opacity: 0.25, roughness: 0.75, metalness: 0.05 });
      for (let i = 0; i < 7; i++) {
        const y = 0.98 - i * 0.30;
        const w = 1.18 + Math.sin(i * 0.42) * 0.22;
        for (const s of [-1, 1]) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.09, y, 0.82),
            new THREE.Vector3(s * w * 0.52, y + 0.08, 0.74),
            new THREE.Vector3(s * w, y - 0.02, 0.18),
            new THREE.Vector3(s * w * 0.92, y - 0.14, -0.58),
            new THREE.Vector3(s * 0.18, y - 0.18, -0.92)
          ]);
          secondaryRoot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 8, false), boneMat));
        }
      }
      const sternum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 1.95, 12), boneMat);
      sternum.position.set(0.04, 0.08, 0.85);
      secondaryRoot.add(sternum);

      // Load verified BodyParts3D GLB
      const loaded = await assetMgr.loadGlb(modelUrl);
      const raw = loaded.scene;
      const box = new THREE.Box3().setFromObject(raw);
      const sz = box.getSize(new THREE.Vector3());
      const ctr = box.getCenter(new THREE.Vector3());
      const normScale = 2.15 / Math.max(sz.x, sz.y, sz.z);

      raw.position.sub(ctr);
      raw.scale.setScalar(normScale);
      root.add(raw);
      root.updateMatrixWorld(true);

      const organicBump = assetMgr.getProceduralBumpMap("organic");
      const heartParts = {};
      const partBounds = {};

      raw.traverse((o) => {
        if (!o.isMesh || !o.name) return;
        if (o.material) {
          o.material = o.material.clone();
          o.material.side = THREE.DoubleSide;
          if (typeof o.material.roughness === "number") o.material.roughness = 0.48;
          if (typeof o.material.metalness === "number") o.material.metalness = 0.04;
          if (organicBump) {
            o.material.bumpMap = organicBump;
            o.material.bumpScale = 0.015;
          }
        }
        o.userData.baseScale = o.scale.clone();
        heartParts[o.name] = o;
        const mb = new THREE.Box3().setFromObject(o);
        partBounds[o.name] = { center: mb.getCenter(new THREE.Vector3()), size: mb.getSize(new THREE.Vector3()) };
        interactMgr.registerEntity(o.name, o, MESH_META[o.name] || { title: o.name });
      });

      const getAnchor = (name, off) => {
        const b = partBounds[name];
        if (!b) return new THREE.Vector3(off[0], off[1], off[2]);
        return new THREE.Vector3(b.center.x + off[0], b.center.y + off[1], b.center.z + off[2]);
      };

      const tricuspidPos = getAnchor("right-atrium", [0.14, -0.16, 0.12]).lerp(getAnchor("right-ventricle", [0, 0.18, 0]), 0.5);
      const mitralPos = getAnchor("left-atrium", [0.12, -0.12, 0.1]).lerp(getAnchor("left-ventricle", [0, 0.18, 0]), 0.5);
      const pulmonaryPos = getAnchor("right-ventricle", [0.06, 0.34, -0.02]).lerp(getAnchor("pulmonary-trunk", [0, -0.12, 0]), 0.5);
      const aorticPos = getAnchor("left-ventricle", [-0.12, 0.28, 0.02]).lerp(getAnchor("ascending-aorta", [0, -0.16, 0]), 0.5);

      // Simplified valve gates
      const valveGroup = new THREE.Group();
      root.add(valveGroup);
      const valveIndicators = {};
      const makeValve = (name, pos, rot) => {
        const vg = new THREE.Group(); vg.position.copy(pos); vg.rotation.set(rot[0], rot[1], rot[2]);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 10, 24), new THREE.MeshStandardMaterial({ color: 0xe5b567, emissive: 0x664912, emissiveIntensity: 0.35, roughness: 0.4 }));
        const leafMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, transparent: true, opacity: 0.86, side: THREE.DoubleSide, roughness: 0.45 });
        const leafGeo = new THREE.PlaneGeometry(0.105, 0.09);
        const l1 = new THREE.Mesh(leafGeo, leafMat); l1.position.set(-0.052, 0, 0);
        const l2 = new THREE.Mesh(leafGeo, leafMat); l2.position.set(0.052, 0, 0);
        vg.add(ring, l1, l2); valveGroup.add(vg);
        valveIndicators[name] = { l1, l2 };
      };
      makeValve("tricuspid", tricuspidPos, [Math.PI / 2, 0, 0]);
      makeValve("mitral", mitralPos, [Math.PI / 2, 0, 0]);
      makeValve("pulmonary", pulmonaryPos, [Math.PI / 2, 0.25, 0]);
      makeValve("aortic", aorticPos, [Math.PI / 2, -0.25, 0]);
      valveGroup.visible = false;

      // Blood flow tubes & beads
      const flowGroup = new THREE.Group();
      root.add(flowGroup);
      const flowParticles = [];
      const deoxPts = [getAnchor("superior-vena-cava", [0, 0.28, 0.02]), getAnchor("superior-vena-cava", [0, -0.16, 0.02]), getAnchor("right-atrium", [0.04, 0.08, 0.12]), tricuspidPos.clone(), getAnchor("right-ventricle", [0, -0.08, 0.12]), pulmonaryPos.clone(), getAnchor("pulmonary-trunk", [0.06, 0.12, 0.04]), getAnchor("pulmonary-trunk", [0.24, 0.28, -0.10])];
      const oxPts = [getAnchor("left-atrium", [0.38, 0.18, -0.18]), getAnchor("left-atrium", [0.02, 0.02, 0.05]), mitralPos.clone(), getAnchor("left-ventricle", [0.05, -0.10, 0.08]), aorticPos.clone(), getAnchor("ascending-aorta", [0, 0.14, 0.04]), getAnchor("aortic-arch", [0.02, 0.18, -0.05]), getAnchor("aortic-arch", [0.10, -0.05, -0.46])];

      const makeFlow = (pts, hex, tubeHex) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.02, 8, false), new THREE.MeshBasicMaterial({ color: tubeHex, transparent: true, opacity: 0.44, depthWrite: false })));
        const beadGeo = new THREE.SphereGeometry(0.042, 12, 10);
        const beadMat = new THREE.MeshBasicMaterial({ color: hex });
        for (let i = 0; i < 7; i++) {
          const bead = new THREE.Mesh(beadGeo, beadMat);
          flowGroup.add(bead);
          flowParticles.push({ mesh: bead, curve, offset: i / 7, speed: 0.20 });
        }
      };
      makeFlow(deoxPts, 0x4da3ff, 0x1f6fd1);
      makeFlow(oxPts, 0xff5964, 0xd93848);
      flowGroup.visible = false;

      // Register mesh-anchored callout labels
      const labelSpecs = [
        { id: "superior-vena-cava", title: "SUPERIOR VENA CAVA", sub: "Venous return", labelPos: [-1.38, 0.88, 0.22], anchorPos: getAnchor("superior-vena-cava", [-0.08, 0.08, 0.12]).toArray(), color: "#56a0f5" },
        { id: "aortic-arch", title: "AORTIC ARCH", sub: "Systemic artery", labelPos: [1.28, 0.92, 0.18], anchorPos: getAnchor("aortic-arch", [0.06, 0.12, 0.14]).toArray(), color: "#e86874" },
        { id: "pulmonary-trunk", title: "PULMONARY TRUNK", sub: "To lungs (O₂-poor)", labelPos: [1.38, 0.44, 0.34], anchorPos: getAnchor("pulmonary-trunk", [0.04, 0.08, 0.22]).toArray(), color: "#56a0f5" },
        { id: "right-atrium", title: "RIGHT ATRIUM", sub: "Receives venous blood", labelPos: [-1.42, 0.06, 0.38], anchorPos: getAnchor("right-atrium", [-0.12, 0.18, 0.26]).toArray(), color: "#38cfc4" },
        { id: "left-atrium", title: "LEFT ATRIUM", sub: "From lungs (O₂-rich)", labelPos: [1.42, 0.04, -0.08], anchorPos: getAnchor("left-atrium", [0.24, 0.12, 0.06]).toArray(), color: "#e86874" },
        { id: "right-ventricle", title: "RIGHT VENTRICLE", sub: "Pumps to lungs", labelPos: [-1.36, -0.56, 0.52], anchorPos: getAnchor("right-ventricle", [-0.08, -0.02, 0.26]).toArray(), color: "#56a0f5" },
        { id: "left-ventricle", title: "LEFT VENTRICLE", sub: "Pumps to body", labelPos: [1.38, -0.54, 0.32], anchorPos: getAnchor("left-ventricle", [0.18, -0.05, 0.22]).toArray(), color: "#e86874" },
        { id: "ventricular-wall", title: "MYOCARDIUM", sub: "Thick left wall", labelPos: [1.28, -0.98, 0.38], anchorPos: getAnchor("ventricular-wall", [0.32, -0.32, 0.28]).toArray(), color: "#e5b567" },
        { id: "ascending-aorta", title: "ASCENDING AORTA", sub: "Exits left ventricle", labelPos: [-1.28, 0.46, 0.28], anchorPos: getAnchor("ascending-aorta", [-0.06, 0.06, 0.18]).toArray(), color: "#e86874" },
        { id: "left-coronary", title: "LEFT CORONARY", sub: "Feeds heart muscle", labelPos: [1.34, -0.22, 0.52], anchorPos: getAnchor("left-coronary", [0.18, 0.08, 0.28]).toArray(), color: "#e5b567" },
        { id: "right-coronary", title: "RIGHT CORONARY", sub: "Feeds heart muscle", labelPos: [-1.38, -0.24, 0.50], anchorPos: getAnchor("right-coronary", [-0.22, 0.08, 0.28]).toArray(), color: "#e5b567" },
        { id: "tricuspid-valve", title: "TRICUSPID VALVE", sub: "Right AV gate", labelPos: [-1.38, -0.16, 0.42], anchorPos: tricuspidPos.toArray(), color: "#e5b567" },
        { id: "mitral-valve", title: "MITRAL VALVE", sub: "Left AV gate", labelPos: [1.38, -0.24, 0.34], anchorPos: mitralPos.toArray(), color: "#e5b567" },
        { id: "pulmonary-valve", title: "PULMONARY VALVE", sub: "RV exit gate", labelPos: [-1.34, 0.36, 0.44], anchorPos: pulmonaryPos.toArray(), color: "#e5b567" },
        { id: "aortic-valve", title: "AORTIC VALVE", sub: "LV exit gate", labelPos: [1.34, 0.42, 0.36], anchorPos: aorticPos.toArray(), color: "#e5b567" }
      ];
      setLabels(labelSpecs);

      let beatEnabled = true;
      let cycleAcc = 0;
      let lastPhase = "";
      let lubFired = false;
      let dubFired = false;
      const tmpPt = new THREE.Vector3();

      return {
        setBackdrop(kind) {
          backdropLight = kind === "light";
          api.setSceneBackground(backdropLight ? 0xe5edf3 : 0x1a2735, 14, 32);
          if (domeMat.map) domeMat.map.dispose();
          domeMat.map = makeDomeTex(backdropLight);
          domeMat.needsUpdate = true;
        },
        setBeatEnabled(on) {
          beatEnabled = !!on;
          if (!beatEnabled) {
            Object.keys(heartParts).forEach((n) => {
              if (heartParts[n].userData.baseScale) heartParts[n].scale.copy(heartParts[n].userData.baseScale);
            });
          }
        },
        setFlowVisible(on) { flowGroup.visible = !!on; },
        isFlowVisible() { return flowGroup.visible; },
        setThoraxVisible(on) { secondaryRoot.visible = !!on; },
        setValvesVisible(on) { valveGroup.visible = !!on; },
        onStage(stage) {
          secondaryRoot.visible = !!stage.thorax;
          flowGroup.visible = !!stage.flow;
          valveGroup.visible = !!stage.valves;
        },
        onCutaway(cutOn) {
          const st = api.timeline.getCurrentStage();
          valveGroup.visible = !!(st && st.valves) || (cutOn && api.timeline.getStageIndex() === 2);
        },
        getTelemetryReadout() {
          const t = simManager.getReadouts("heart");
          return [
            { label: "Rate", value: t.bpm + " BPM" },
            { label: "Cycle", value: t.cycleDurationSec + " s" },
            { label: "Est. Output*", value: t.illustrativeOutputLMin + " L/min" }
          ];
        },
        update(dt) {
          const params = simManager.getParams("heart");
          const hz = Math.max(0.5, (Number(params.bpm) || 60) / 60);
          if (beatEnabled && dt > 0) {
            const prevPhase = cycleAcc % 1.0;
            cycleAcc += dt * hz;
            const phase = cycleAcc % 1.0;
            if (phase < prevPhase) { lubFired = false; dubFired = false; }

            let phaseName = "Joint diastole", dotColor = "#38cfc4";
            let atrialSqueeze = 0, ventSqueeze = 0, vesselPulse = 0, avOpen = 0.68, slOpen = 0.0;
            if (phase < 0.16) {
              phaseName = "Atrial systole"; dotColor = "#e5b567";
              const t = Math.sin((phase / 0.16) * Math.PI);
              atrialSqueeze = t * 0.075; ventSqueeze = -t * 0.02; avOpen = 0.95;
            } else if (phase < 0.46) {
              phaseName = "Ventricular systole"; dotColor = "#e86874";
              if (!lubFired) { lubFired = true; api.emitAudioCue("heartbeatLub", -0.1); }
              const t = Math.sin(((phase - 0.16) / 0.30) * Math.PI);
              ventSqueeze = t * 0.085; atrialSqueeze = -t * 0.018; vesselPulse = t * 0.032; avOpen = 0.04; slOpen = 0.92;
            } else {
              if (!dubFired && phase >= 0.46) { dubFired = true; api.emitAudioCue("heartbeatDub", 0.1); }
              const t = Math.sin(((phase - 0.46) / 0.54) * Math.PI);
              avOpen = 0.45 + 0.25 * t; slOpen = 0.02;
            }

            if (phaseName !== lastPhase) {
              lastPhase = phaseName;
              api.emitPhase(phaseName, dotColor);
            }

            const scaleMesh = (name, s) => {
              const m = heartParts[name];
              if (m && m.userData.baseScale) {
                m.scale.set(m.userData.baseScale.x * (1 - s), m.userData.baseScale.y * (1 - s * 0.55), m.userData.baseScale.z * (1 - s));
              }
            };
            scaleMesh("right-atrium", atrialSqueeze);
            scaleMesh("left-atrium", atrialSqueeze);
            scaleMesh("right-ventricle", ventSqueeze);
            scaleMesh("left-ventricle", ventSqueeze);
            scaleMesh("ventricular-wall", ventSqueeze * 0.85);
            scaleMesh("ascending-aorta", -vesselPulse);
            scaleMesh("pulmonary-trunk", -vesselPulse);

            if (valveGroup.visible) {
              const avAng = avOpen * 0.95, slAng = slOpen * 0.95;
              valveIndicators.tricuspid.l1.rotation.y = avAng; valveIndicators.tricuspid.l2.rotation.y = -avAng;
              valveIndicators.mitral.l1.rotation.y = avAng; valveIndicators.mitral.l2.rotation.y = -avAng;
              valveIndicators.pulmonary.l1.rotation.y = slAng; valveIndicators.pulmonary.l2.rotation.y = -slAng;
              valveIndicators.aortic.l1.rotation.y = slAng; valveIndicators.aortic.l2.rotation.y = -slAng;
            }
          }

          if (flowGroup.visible && dt > 0) {
            for (let i = 0; i < flowParticles.length; i++) {
              const p = flowParticles[i];
              const t = (cycleAcc * p.speed * 1.15 + p.offset) % 1;
              p.curve.getPointAt(t, tmpPt);
              p.mesh.position.copy(tmpPt);
            }
          }
        },
        dispose() {}
      };
    }
  };

  return experienceDef;
});
