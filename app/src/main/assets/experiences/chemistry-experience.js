/* ==========================================================================
   VEXEDUS Experience 3 — Chemistry: Molecular Geometry & Reaction Kinetics (v1.5)
   Demonstrates the Universal Immersive Engine in Chemistry:
     - 4 Real VSEPR 3D Molecules (H2O, CO2, CH4, NH3) with PBR CPK spheres,
       single/double covalent bonds, toggleable lone-pair electron lobes,
       net polarity arrow, and Exploded View offset interpolation
     - Raycaster selection on central/outer atoms, bonds & lone pairs
     - Interactive Kinetic Reaction Chamber (2H2 + O2 -> 2H2O) with real-time
       Temperature (K) and Catalyst (lower E_a) variables + collision SFX
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusChemistryExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const ENTITY_META = {
    "chem-central-atom": { title: "Central Atom", summary: "Forms the molecular core; its total electron domains (bonds + lone pairs) dictate 3D VSEPR geometry.", conceptId: "chem.vsepr-shape" },
    "chem-outer-atom": { title: "Terminal Atom", summary: "Bonded outer atom pulling or sharing valence electron density along the covalent bond axis.", conceptId: "chem.polarity" },
    "chem-covalent-bond": { title: "Covalent Bond", summary: "Shared electron pair region connecting nuclei at specific VSEPR angles.", conceptId: "chem.vsepr-shape" },
    "chem-lone-pair": { title: "Non-Bonding Lone Pair", summary: "Unshared electron cloud occupying wider angular volume, compressing adjacent bond angles.", conceptId: "chem.lone-pairs" },
    "chem-reaction-chamber": { title: "Kinetic Reaction Chamber", summary: "Simulates molecular collisions; reactions occur when collision kinetic energy overcomes activation barrier E_a.", conceptId: "chem.activation-energy" }
  };

  const structures = [
    { name: "All components", desc: "Complete VSEPR 3D molecular representation with bonds and lone pairs.", parts: Object.keys(ENTITY_META), cut: false, rot: [0.3, 0.2], dist: 4.5 },
    { name: "Central atom", desc: ENTITY_META["chem-central-atom"].summary, parts: ["chem-central-atom"], cut: false, rot: [0.15, 0.1], dist: 3.6 },
    { name: "Covalent bonds", desc: ENTITY_META["chem-covalent-bond"].summary, parts: ["chem-covalent-bond"], cut: false, rot: [0.45, 0.2], dist: 3.8 },
    { name: "Lone pairs", desc: ENTITY_META["chem-lone-pair"].summary, parts: ["chem-lone-pair"], cut: false, rot: [0.85, 0.3], dist: 3.9 },
    { name: "Terminal atoms", desc: ENTITY_META["chem-outer-atom"].summary, parts: ["chem-outer-atom"], cut: false, rot: [-0.35, 0.2], dist: 4.1 }
  ];

  const stages = [
    {
      id: "chem-1",
      title: "3D Valence Electron Repulsion",
      text: "Electron domains around a central atom repel each other into 3D space—not flat 2D lines. Switch between CO₂ (180° linear) and CH₄ (109.5° tetrahedral) to compare symmetric shapes.",
      key: "PRINCIPLE · Electron clouds maximize 3D angular separation.",
      voice: "Molecules are three-dimensional structures shaped by electron repulsion. Around a central atom, shared bonds push as far apart as 3D space allows—producing straight one-hundred-eighty-degree lines in carbon dioxide and one-hundred-nine-point-five-degree tetrahedra in methane.",
      conceptId: "chem.vsepr-shape",
      cameraPose: { pos: [0, 0.35, 4.4], target: [0, 0, 0], rotY: 0.3, rotX: 0.2 },
      highlight: ["chem-central-atom", "chem-covalent-bond"],
      labels: ["chem-central-atom", "chem-covalent-bond"],
      mode: "molecule", molecule: "CH4", showLonePairs: true
    },
    {
      id: "chem-2",
      title: "Lone-Pair Electron Compression",
      text: "Unshared lone pairs stay closer to one nucleus and spread wider than shared bonds. In H₂O, oxygen's two lone pairs compress the H–O–H angle down to 104.5°.",
      key: "RULE · Lone-pair repulsion > bond-pair repulsion.",
      voice: "Water has only two outer hydrogens, yet it is bent instead of straight. Why? Oxygen holds two invisible lone pairs shown here as violet clouds. Because they repel strongly from above, they push the two hydrogen bonds downward into a one-hundred-four-point-five-degree bend.",
      conceptId: "chem.lone-pairs",
      cameraPose: { pos: [0, 0.25, 4.1], target: [0, 0.05, 0], rotY: 0.65, rotX: 0.22 },
      highlight: ["chem-lone-pair"],
      labels: ["chem-lone-pair", "chem-central-atom"],
      mode: "molecule", molecule: "H2O", showLonePairs: true
    },
    {
      id: "chem-3",
      title: "Symmetry & Polarity",
      text: "Polar bonds do not automatically create a polar molecule. Symmetric CO₂ cancels two equal C=O pulls; bent H₂O leaves an asymmetric net electrical dipole pointing toward oxygen.",
      key: "COMPARE · Bent H₂O = polar  |  Linear CO₂ = nonpolar",
      voice: "Shape controls electrical polarity. In carbon dioxide, two strong oxygen pulls point in opposite directions and cancel out completely. In bent water, both pulls tilt upward together—creating a polar molecule capable of dissolving salts and sustaining life.",
      conceptId: "chem.polarity",
      cameraPose: { pos: [0, 0.2, 4.3], target: [0, 0, 0], rotY: 0.15, rotX: 0.14 },
      highlight: ["chem-outer-atom", "chem-covalent-bond"],
      labels: ["chem-outer-atom", "chem-covalent-bond"],
      mode: "molecule", molecule: "H2O", showLonePairs: true
    },
    {
      id: "chem-4",
      title: "Collision Theory & Activation Energy",
      text: "Chemical reactions require colliding molecules to exceed activation energy E_a to break initial bonds. Raise the chamber Temperature slider to boost kinetic energy and watch 2H₂ + O₂ form water.",
      key: "KINETICS · Higher Temperature → more collisions ≥ E_a.",
      voice: "Welcome to the virtual reaction chamber. Hydrogen and oxygen molecules bounce constantly at room temperature without reacting because collisions lack enough energy to break existing bonds. Slide temperature upward and watch high-energy collisions form water molecules.",
      conceptId: "chem.activation-energy",
      cameraPose: { pos: [0, 0.8, 5.4], target: [0, 0, 0], rotY: 0.22, rotX: 0.18 },
      highlight: ["chem-reaction-chamber"],
      labels: ["chem-reaction-chamber"],
      mode: "reaction"
    },
    {
      id: "chem-5",
      title: "Catalysts Lower the Barrier",
      text: "A platinum catalyst provides an alternative pathway with lower activation energy E_a, enabling rapid reaction at much lower temperatures without being consumed.",
      key: "EXPERIMENT · Predict how Catalyst ON changes rate at moderate temperature.",
      voice: "Instead of heating a mixture to extreme temperatures, chemists use a catalyst. Enable the catalyst plate below to lower the activation energy barrier—allowing moderate-temperature collisions to form water rapidly while the catalyst surface remains unchanged.",
      conceptId: "chem.catalysis",
      cameraPose: { pos: [0, 0.6, 5.2], target: [0, -0.2, 0], rotY: -0.25, rotX: 0.24 },
      highlight: ["chem-reaction-chamber"],
      labels: ["chem-reaction-chamber"],
      mode: "reaction"
    }
  ];

  const experienceDef = {
    id: "chemistry",
    title: "Molecules & Chemical Reactions",
    subtitle: "VSEPR 3D Geometry, Lone Pairs & Activation Energy",
    subject: "Chemistry",
    category: "chemistry",
    ambience: "chemistry",
    neurosyncKey: "vxNeuroSyncState_chemistry_v1",
    minDist: 2.3,
    maxDist: 9.0,
    environment: { type: "molecular-lab", supportsBackdropSwitch: true },
    scientificDisclosure: {
      classification: "simplified-educational-simulation",
      summary: "VSEPR ball-and-stick models, violet lone-pair lobes, and kinetic hard-sphere reaction collisions are simplified educational representations (not quantum-mechanical electron wavefunctions)."
    },
    assets: [{ kind: "procedural-pbr", id: "vsepr-and-kinetics" }],
    cutawayEntityIds: ["chem-lone-pair"],
    accentResolver() { return 0x2f5f55; },
    structures,
    stages,
    simulation: {
      id: "chemistry",
      title: "Molecule & Reaction Variables",
      params: {
        molecule: {
          label: "Molecule Structure",
          type: "select",
          options: [
            { value: "H2O", label: "H₂O (Water)" },
            { value: "CO2", label: "CO₂ (Linear)" },
            { value: "CH4", label: "CH₄ (Methane)" },
            { value: "NH3", label: "NH₃ (Ammonia)" }
          ],
          default: "H2O"
        },
        temperatureK: { label: "Chamber Temp (K)", type: "range", min: 250, max: 1200, step: 25, unit: "K", default: 350 },
        catalyst: { label: "Platinum Catalyst (lowers E_a)", type: "toggle", default: false },
        exploded: { label: "Exploded View", type: "range", min: 0, max: 1, step: 0.1, unit: "", default: 0 }
      },
      experiment: {
        prompt: "Predict what happens when you switch Platinum Catalyst ON at 450 K:",
        choices: [
          { id: "faster", label: "Rate rises sharply (lower E_a)" },
          { id: "slower", label: "Rate slows down" },
          { id: "consumed", label: "Catalyst turns into extra H₂O" }
        ],
        actionLabel: "Run 4s Kinetics Trial",
        conceptId: "chem.catalysis"
      }
    },
    legend: [
      { color: "#e64956", label: "Oxygen (O)" },
      { color: "#f1f5f9", label: "Hydrogen (H)" },
      { color: "#8c6fe6", label: "Lone-pair orbital lobe" }
    ],
    loadingNote: "Building procedural PBR molecules & reaction chamber.",

    mount(api) {
      const { THREE, envRoot, root, assetMgr, interactMgr, simManager, setLabels } = api;
      const SimMgr = (typeof window !== "undefined" && window.VexedusSimulationManager) || null;
      const MOLECULES = SimMgr ? SimMgr.MOLECULES : {};

      api.setSceneBackground(0x111a24, 12, 34);
      envRoot.add(new THREE.HemisphereLight(0xf6fbff, 0x3b4d63, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.55); key.position.set(4, 6, 5); envRoot.add(key);
      const fill = new THREE.DirectionalLight(0x88c9f2, 0.75); fill.position.set(-4, 2, 3); envRoot.add(fill);

      const labBump = assetMgr.getProceduralBumpMap("metal");
      const molGroup = new THREE.Group();
      const chamberGroup = new THREE.Group();
      root.add(molGroup, chamberGroup);
      chamberGroup.visible = false;

      let currentMolId = "H2O";
      let reactionMode = false;
      let lonePairsVisible = true;
      let productCount = 0;

      function addBond(parent, p1Arr, p2Arr, order, mat) {
        const p1 = new THREE.Vector3(p1Arr[0], p1Arr[1], p1Arr[2]);
        const p2 = new THREE.Vector3(p2Arr[0], p2Arr[1], p2Arr[2]);
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

        const offsets = order === 2 ? [-0.075, 0.075] : [0];
        offsets.forEach((off) => {
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(order === 2 ? 0.065 : 0.09, order === 2 ? 0.065 : 0.09, len, 14), mat);
          cyl.position.copy(mid);
          cyl.position.z += off;
          cyl.quaternion.copy(quat);
          parent.add(cyl);
          interactMgr.registerEntity("chem-covalent-bond", cyl, ENTITY_META["chem-covalent-bond"]);
        });
      }

      function buildMolecule(molId) {
        currentMolId = molId;
        while (molGroup.children.length > 0) {
          const c = molGroup.children.pop();
          assetMgr.disposeObject3D(c);
        }
        const def = MOLECULES[molId] || MOLECULES.H2O;
        if (!def) return;

        // Central atom
        const cMat = new THREE.MeshStandardMaterial({ color: def.central.color, roughness: 0.32, metalness: 0.08, bumpMap: labBump, bumpScale: 0.008 });
        const central = new THREE.Mesh(new THREE.SphereGeometry(def.central.radius, 28, 22), cMat);
        central.position.set(def.central.pos[0], def.central.pos[1], def.central.pos[2]);
        molGroup.add(central);
        interactMgr.registerEntity("chem-central-atom", central, {
          title: def.central.name + " (" + def.central.el + ")",
          summary: def.summary,
          conceptId: "chem.vsepr-shape",
          explodeVec: [0, 0, 0]
        });

        // Bond material
        const bondMat = new THREE.MeshStandardMaterial({ color: 0x5c738a, roughness: 0.38, metalness: 0.25 });

        // Outer atoms & covalent bonds
        def.outers.forEach((out) => {
          const oMat = new THREE.MeshStandardMaterial({ color: out.color, roughness: 0.34, metalness: 0.05, bumpMap: labBump, bumpScale: 0.006 });
          const atom = new THREE.Mesh(new THREE.SphereGeometry(out.radius, 24, 18), oMat);
          atom.position.set(out.pos[0], out.pos[1], out.pos[2]);
          molGroup.add(atom);
          const dir = new THREE.Vector3(out.pos[0] - def.central.pos[0], out.pos[1] - def.central.pos[1], out.pos[2] - def.central.pos[2]).normalize();
          interactMgr.registerEntity("chem-outer-atom", atom, {
            title: out.name + " (" + out.el + ")",
            summary: def.name + " (" + def.formula + ") · Angle: " + def.bondAngle + " · " + def.polarity,
            conceptId: "chem.polarity",
            explodeVec: dir.multiplyScalar(0.55).toArray()
          });
          addBond(molGroup, def.central.pos, out.pos, out.bondOrder || 1, bondMat);
        });

        // Lone pairs
        const lpMat = new THREE.MeshStandardMaterial({ color: 0x8c6fe6, transparent: true, opacity: 0.44, roughness: 0.25, depthWrite: false });
        (def.lonePairs || []).forEach((lp) => {
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), lpMat);
          lobe.position.set(lp[0], lp[1], lp[2]);
          lobe.scale.set(0.85, 1.25, 0.85);
          lobe.visible = lonePairsVisible;
          molGroup.add(lobe);
          interactMgr.registerEntity("chem-lone-pair", lobe, {
            title: "Lone-Pair Electron Cloud",
            summary: "Non-bonding electron domain compressing bond angles to " + def.bondAngle + ".",
            conceptId: "chem.lone-pairs",
            explodeVec: [lp[0] * 0.45, lp[1] * 0.45, lp[2] * 0.45]
          });
        });

        api.emitPhase(def.formula + " · " + def.geometry, "#38cfc4");
      }

      // Build Reaction Chamber (2H2 + O2 -> 2H2O)
      const boxWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(3.8, 2.5, 2.6)),
        new THREE.LineBasicMaterial({ color: 0x5c89a8, transparent: true, opacity: 0.65 })
      );
      chamberGroup.add(boxWire);

      const chamberPlate = new THREE.Mesh(
        new THREE.BoxGeometry(3.75, 0.14, 2.55),
        new THREE.MeshStandardMaterial({ color: 0x3a4a5a, metalness: 0.65, roughness: 0.35 })
      );
      chamberPlate.position.y = -1.24;
      chamberGroup.add(chamberPlate);
      interactMgr.registerEntity("chem-reaction-chamber", chamberPlate, ENTITY_META["chem-reaction-chamber"]);

      // Animated reactant & product particles inside chamber
      const particles = [];
      const hMat = new THREE.MeshStandardMaterial({ color: 0xd2dde8, roughness: 0.35 });
      const oMat = new THREE.MeshStandardMaterial({ color: 0xe64956, roughness: 0.35 });
      const h2oMat = new THREE.MeshStandardMaterial({ color: 0x38cfc4, emissive: 0x104c47, emissiveIntensity: 0.4, roughness: 0.3 });
      const pGeo = new THREE.SphereGeometry(0.12, 14, 12);

      for (let i = 0; i < 16; i++) {
        const isO2 = i < 6;
        const m = new THREE.Mesh(pGeo, isO2 ? oMat : hMat);
        m.scale.setScalar(isO2 ? 1.25 : 0.9);
        const px = ((i * 1.37) % 3.0) - 1.5;
        const py = ((i * 0.91) % 1.8) - 0.9;
        const pz = ((i * 1.13) % 2.0) - 1.0;
        m.position.set(px, py, pz);
        chamberGroup.add(m);
        particles.push({
          mesh: m,
          isO2,
          reacted: false,
          vx: Math.cos(i * 1.7) * 1.2,
          vy: Math.sin(i * 2.3) * 1.1,
          vz: Math.cos(i * 2.9) * 1.0
        });
      }

      buildMolecule("H2O");

      setLabels([
        { id: "chem-central-atom", title: "CENTRAL ATOM", sub: "Core electron domain", labelPos: [-1.5, 1.05, 0], anchorPos: [0, 0.12, 0], color: "#e64956" },
        { id: "chem-outer-atom", title: "TERMINAL ATOM", sub: "Polar / covalent pull", labelPos: [1.5, -0.9, 0], anchorPos: [0.88, -0.54, 0], color: "#38cfc4" },
        { id: "chem-covalent-bond", title: "COVALENT BOND", sub: "Shared electron pair", labelPos: [-1.55, -0.85, 0.3], anchorPos: [-0.44, -0.22, 0], color: "#9eb2c4" },
        { id: "chem-lone-pair", title: "LONE PAIR ORBITAL", sub: "Compresses angle", labelPos: [1.5, 1.0, 0.4], anchorPos: [0, 0.72, 0.56], color: "#8c6fe6" },
        { id: "chem-reaction-chamber", title: "REACTION CHAMBER", sub: "2H₂ + O₂ → 2H₂O", labelPos: [0, 1.65, 0], anchorPos: [0, 1.25, 0], color: "#e5b567" }
      ]);

      let trialTimer = 0;
      let trialCb = null;
      let trialPred = null;

      function resetParticles() {
        productCount = 0;
        particles.forEach((p, idx) => {
          p.reacted = false;
          p.mesh.material = p.isO2 ? oMat : hMat;
          p.mesh.scale.setScalar(p.isO2 ? 1.25 : 0.9);
          p.mesh.position.set(((idx * 1.37) % 3.0) - 1.5, ((idx * 0.91) % 1.8) - 0.9, ((idx * 1.13) % 2.0) - 1.0);
        });
      }

      return {
        setBackdrop(kind) {
          const isLight = kind === "light";
          api.setSceneBackground(isLight ? 0xcad7e4 : 0x111a24, 12, 34);
        },
        onStage(stage) {
          reactionMode = stage.mode === "reaction";
          molGroup.visible = !reactionMode;
          chamberGroup.visible = reactionMode;
          if (stage.molecule && stage.molecule !== currentMolId) {
            simManager.setParam("chemistry", "molecule", stage.molecule);
            buildMolecule(stage.molecule);
          }
          if (typeof stage.showLonePairs === "boolean") {
            lonePairsVisible = stage.showLonePairs;
          }
          if (reactionMode) {
            api.emitPhase("Reaction Kinetics", "#e5b567");
          } else {
            const def = MOLECULES[currentMolId] || MOLECULES.H2O;
            api.emitPhase(def.formula + " · " + def.geometry, "#38cfc4");
          }
        },
        onCutaway(cutOn) {
          lonePairsVisible = !cutOn;
          const lpEnt = interactMgr.getEntity("chem-lone-pair");
          if (lpEnt) lpEnt.meshes.forEach((m) => { m.visible = lonePairsVisible; });
        },
        onSimParamChange(keyChanged, val) {
          if (keyChanged === "molecule") {
            reactionMode = false;
            molGroup.visible = true;
            chamberGroup.visible = false;
            buildMolecule(String(val));
          } else if (keyChanged === "temperatureK" || keyChanged === "catalyst") {
            reactionMode = true;
            molGroup.visible = false;
            chamberGroup.visible = true;
            if (keyChanged === "catalyst") {
              chamberPlate.material.color.setHex(val ? 0x38cfc4 : 0x3a4a5a);
              chamberPlate.material.emissive.setHex(val ? 0x114944 : 0x000000);
            }
            api.emitPhase("Reaction Kinetics", "#e5b567");
          } else if (keyChanged === "exploded") {
            reactionMode = false;
            molGroup.visible = true;
            chamberGroup.visible = false;
            interactMgr.setExploded(Number(val) || 0);
          }
        },
        setReactionMode(on) {
          reactionMode = !!on;
          molGroup.visible = !reactionMode;
          chamberGroup.visible = reactionMode;
          api.emitPhase(reactionMode ? "Reaction Kinetics" : (MOLECULES[currentMolId] || MOLECULES.H2O).formula, "#38cfc4");
        },
        runExperiment(predChoice, onDone) {
          reactionMode = true;
          molGroup.visible = false;
          chamberGroup.visible = true;
          resetParticles();
          trialTimer = 4.0;
          trialPred = predChoice || null;
          trialCb = onDone || null;
          api.emitObserve({ conceptId: "chem.catalysis", type: "simulation.explored", outcome: { note: "Reaction chamber run" } });
        },
        getTelemetryReadout() {
          const t = simManager.getReadouts("chemistry");
          if (reactionMode) {
            return [
              { label: "Temp", value: t.temperatureK + " K" },
              { label: "Barrier E_a", value: t.activationEnergyKj + " kJ/mol" },
              { label: "Collisions ≥ E_a", value: t.successFractionPct + "%" },
              { label: "H₂O formed", value: productCount + " / 16" }
            ];
          }
          const def = MOLECULES[currentMolId] || MOLECULES.H2O;
          return [
            { label: "Formula", value: def.formula },
            { label: "Shape", value: def.geometry },
            { label: "Bond Angle", value: def.bondAngle },
            { label: "Polarity", value: def.polarity }
          ];
        },
        update(dt) {
          if (!reactionMode || dt <= 0) return;
          const t = simManager.getReadouts("chemistry");
          const speedScale = Math.sqrt(t.temperatureK / 300) * 1.45;

          for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.mesh.position.x += p.vx * dt * speedScale;
            p.mesh.position.y += p.vy * dt * speedScale;
            p.mesh.position.z += p.vz * dt * speedScale;

            if (Math.abs(p.mesh.position.x) > 1.72) { p.vx *= -1; p.mesh.position.x = Math.sign(p.mesh.position.x) * 1.72; }
            if (p.mesh.position.y > 1.08) { p.vy *= -1; p.mesh.position.y = 1.08; }
            if (p.mesh.position.y < -1.04) {
              p.vy *= -1;
              p.mesh.position.y = -1.04;
              // Surface / energetic collision reaction trigger
              if (!p.reacted && Math.random() < t.effectiveFraction * 0.25) {
                p.reacted = true;
                p.mesh.material = h2oMat;
                p.mesh.scale.setScalar(1.35);
                productCount++;
                api.emitAudioCue("bondBreak", p.mesh.position.x * 0.4);
                api.emitAudioCue("bondForm", p.mesh.position.x * 0.4);
              }
            }
            if (Math.abs(p.mesh.position.z) > 1.12) { p.vz *= -1; p.mesh.position.z = Math.sign(p.mesh.position.z) * 1.12; }
          }

          if (trialTimer > 0) {
            trialTimer -= dt;
            if (trialTimer <= 0 && trialCb) {
              const cb = trialCallbackSafe(trialCb);
              trialCb = null;
              const actual = t.effectiveFraction >= 0.14 ? "faster" : "slower";
              cb({ actual, predicted: trialPred, correct: trialPred === actual });
            }
          }
        },
        dispose() {}
      };

      function trialCallbackSafe(fn) { return fn; }
    }
  };

  return experienceDef;
});
