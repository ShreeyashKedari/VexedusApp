/* ==========================================================================
   VEXEDUS Experience 3 — Chemistry: Molecular Geometry & Reaction Kinetics (v2.0)
   - 4 Interactive 3D PBR VSEPR Molecules (CH4, H2O, CO2, NH3)
   - Toggleable non-bonding lone-pair orbitals, Exploded View slider,
     Raycaster picking on atoms/bonds/orbitals
   - Kinetic Reaction Chamber (2H2 + O2 -> 2H2O) with Temperature & Platinum
     Catalyst controls and Instanced/PBR collision feedback
   - Bilingual English & Hindi beginner-friendly guided lessons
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
    "chem-central-atom": {
      title: "Central Atom", titleHi: "केंद्रीय परमाणु",
      summary: "Forms the molecular core; its total electron domains (bonds + lone pairs) dictate 3D VSEPR geometry.",
      summaryHi: "अणु का मुख्य केंद्र; इसके चारों ओर इलेक्ट्रॉन जोड़े अणु का 3D आकार तय करते हैं।",
      conceptId: "chem.vsepr-shape"
    },
    "chem-outer-atom": {
      title: "Terminal Atom", titleHi: "बाहरी परमाणु",
      summary: "Bonded outer atom pulling or sharing valence electron density along the covalent bond axis.",
      summaryHi: "सहसंयोजक बंध से जुड़ा बाहरी परमाणु जो इलेक्ट्रॉन खींचकर या बाँटकर ध्रुवता बनाता है।",
      conceptId: "chem.polarity"
    },
    "chem-covalent-bond": {
      title: "Covalent Bond", titleHi: "सहसंयोजक बंध",
      summary: "Shared electron pair region connecting nuclei at specific VSEPR angles.",
      summaryHi: "दो परमाणुओं के बीच साझा इलेक्ट्रॉन युग्म जो उन्हें निश्चित कोण पर जोड़ता है।",
      conceptId: "chem.vsepr-shape"
    },
    "chem-lone-pair": {
      title: "Non-Bonding Lone Pair", titleHi: "एकाकी इलेक्ट्रॉन युग्म (Lone Pair)",
      summary: "Unshared electron cloud occupying wider angular volume, compressing adjacent bond angles.",
      summaryHi: "बिना बंध वाला इलेक्ट्रॉन बादल जो ज़्यादा जगह घेरकर पास के बंध कोणों को दबाता है।",
      conceptId: "chem.lone-pairs"
    },
    "chem-reaction-chamber": {
      title: "Kinetic Reaction Chamber", titleHi: "रासायनिक अभिक्रिया कक्ष",
      summary: "Simulates molecular collisions; reactions occur when collision kinetic energy overcomes activation barrier E_a.",
      summaryHi: "अणुओं की टक्कर दर्शाता है; सक्रियण ऊर्जा E_a पार करने पर ही नया उत्पाद बनता है।",
      conceptId: "chem.activation-energy"
    }
  };

  const structures = [
    { name: "All components", nameHi: "सभी भाग", desc: "Complete VSEPR 3D molecular representation with bonds and lone pairs.", descHi: "सभी परमाणुओं, बंधों और एकाकी युग्मों सहित संपूर्ण 3D अणु संरचना।", parts: Object.keys(ENTITY_META), cut: false, rot: [0.3, 0.2], dist: 4.5 },
    { name: "Central atom", nameHi: "केंद्रीय परमाणु", desc: ENTITY_META["chem-central-atom"].summary, descHi: ENTITY_META["chem-central-atom"].summaryHi, parts: ["chem-central-atom"], cut: false, rot: [0.15, 0.1], dist: 3.6 },
    { name: "Covalent bonds", nameHi: "सहसंयोजक बंध", desc: ENTITY_META["chem-covalent-bond"].summary, descHi: ENTITY_META["chem-covalent-bond"].summaryHi, parts: ["chem-covalent-bond"], cut: false, rot: [0.45, 0.2], dist: 3.8 },
    { name: "Lone pairs", nameHi: "एकाकी युग्म", desc: ENTITY_META["chem-lone-pair"].summary, descHi: ENTITY_META["chem-lone-pair"].summaryHi, parts: ["chem-lone-pair"], cut: false, rot: [0.85, 0.3], dist: 3.9 },
    { name: "Terminal atoms", nameHi: "बाहरी परमाणु", desc: ENTITY_META["chem-outer-atom"].summary, descHi: ENTITY_META["chem-outer-atom"].summaryHi, parts: ["chem-outer-atom"], cut: false, rot: [-0.35, 0.2], dist: 4.1 }
  ];

  const stages = [
    {
      id: "chem-1",
      title: "3D Valence Electron Repulsion",
      titleHi: "अणुओं का त्रि-आयामी (3D) आकार",
      text: "Imagine four magnets repelling each other as far apart as 3D space allows. Electron pairs around a central atom do the same—creating a 109.5° tetrahedral pyramid in Methane (CH₄) rather than a flat cross.",
      textHi: "कल्पना करें कि चार चुंबक एक-दूसरे से अधिकतम दूरी पर रहना चाहते हैं। अणु के इलेक्ट्रॉन युग्म भी इसी तरह 3D स्थान में फैलते हैं, जिससे मेथेन (CH₄) चपटा नहीं बल्कि 109.5° का चतुष्फलकीय आकार लेता है।",
      key: "TAKEAWAY · Electron clouds spread as far apart in 3D space as possible.",
      keyHi: "मुख्य बात · इलेक्ट्रॉन बादल 3D में अधिकतम दूरी पर फैलते हैं।",
      voice: "Picture tying four balloons together at a center knot—they naturally pop outward into 3D space, not flat on a table. Electron bonds act the exact same way. In methane, four hydrogen atoms spread apart symmetrically at one hundred nine point five degrees. Switch molecules in the Experiment tab to see straight carbon dioxide too.",
      voiceHi: "चार गुब्बारों को एक साथ बाँधकर देखें—वे मेज़ पर चपटे नहीं रहते, बल्कि चारों दिशाओं में 3D फैल जाते हैं। अणुओं के इलेक्ट्रॉन बंध भी ऐसे ही विकर्षण से दूर रहते हैं। इसी कारण मेथेन 109.5 डिग्री के सुंदर 3D आकार में दिखती है।",
      conceptId: "chem.vsepr-shape",
      cameraPose: { pos: [0, 0.35, 4.4], target: [0, 0, 0], rotY: 0.3, rotX: 0.2 },
      highlight: ["chem-central-atom", "chem-covalent-bond"],
      labels: ["chem-central-atom", "chem-covalent-bond"],
      mode: "molecule", molecule: "CH4", showLonePairs: true
    },
    {
      id: "chem-2",
      title: "Lone-Pair Electron Compression",
      titleHi: "एकाकी युग्म का दबाव और जल का मुड़ाव",
      text: "Why is Water (H₂O) bent like a V instead of straight? Look at the translucent violet clouds on top of Oxygen—those two unshared lone pairs take extra room and push both hydrogens down to 104.5°.",
      textHi: "जल (H₂O) सीधी रेखा के बजाय V-आकार में मुड़ा क्यों है? ऑक्सीजन के ऊपर बैंगनी बादल देखें—ये दो एकाकी इलेक्ट्रॉन युग्म अधिक जगह घेरकर दोनों हाइड्रोजन बंधों को 104.5° पर नीचे धकेलते हैं।",
      key: "RULE · Lone-pair repulsion pushes stronger than shared bond pairs.",
      keyHi: "नियम · एकाकी युग्म का दबाव साझा बंध की तुलना में अधिक होता है।",
      voice: "Even though water only bonds to two hydrogens, it refuses to sit in a straight line. Look at the purple balloon-like clouds above red oxygen: those are unshared lone pairs. Think of them as bulky elbows crowding the room and squeezing the two hydrogen arms down to one hundred four point five degrees.",
      voiceHi: "जल में केवल दो हाइड्रोजन होने पर भी यह सीधा नहीं रहता। लाल ऑक्सीजन के ऊपर बैंगनी बादल देखें—ये बिना बँधे एकाकी इलेक्ट्रॉन युग्म हैं। ये अधिक जगह घेरकर दोनों हाइड्रोजन बंधों को 104.5 डिग्री पर मोड़ देते हैं।",
      conceptId: "chem.lone-pairs",
      cameraPose: { pos: [0, 0.25, 4.1], target: [0, 0.05, 0], rotY: 0.65, rotX: 0.22 },
      highlight: ["chem-lone-pair"],
      labels: ["chem-lone-pair", "chem-central-atom"],
      mode: "molecule", molecule: "H2O", showLonePairs: true
    },
    {
      id: "chem-3",
      title: "Symmetry & Polarity",
      titleHi: "सममिति और ध्रुवता (Polarity)",
      text: "In CO₂, two equal oxygen pulls tug in opposite directions (180°) and cancel out like a tied tug-of-war—making CO₂ nonpolar. In bent water, both pulls point upward together, giving water its net dipole.",
      textHi: "CO₂ में दोनों ऑक्सीजन बराबर और विपरीत दिशा (180°) में खींचते हैं, इसलिए खिंचाव कट जाता है और अणु अध्रुवीय रहता है। मुड़े हुए जल में खिंचाव एक ओर जुड़कर शुद्ध ध्रुवता बनाता है।",
      key: "COMPARE · Bent H₂O = Polar dipole  |  Linear CO₂ = Nonpolar balanced",
      keyHi: "तुलना · मुड़ा H₂O = ध्रुवीय  |  सीधा CO₂ = अध्रुवीय",
      voice: "Think of a tug-of-war rope. In straight carbon dioxide, two equal oxygens pull in exact opposite directions—the forces cancel, leaving the molecule nonpolar. In bent water, both hydrogens tilt downward so electrical charge stacks unevenly, letting water dissolve salts and power biology.",
      voiceHi: "इसे रस्साकशी के खेल जैसा समझें। सीधी CO₂ में दोनों ऑक्सीजन बिल्कुल विपरीत दिशा में बराबर जोर लगाते हैं, इसलिए कुल खिंचाव शून्य रहता है। लेकिन मुड़े हुए जल में आवेश असमान बँट जाता है, जिससे जल जीवन का श्रेष्ठ विलायक बनता है।",
      conceptId: "chem.polarity",
      cameraPose: { pos: [0, 0.2, 4.3], target: [0, 0, 0], rotY: 0.15, rotX: 0.14 },
      highlight: ["chem-outer-atom", "chem-covalent-bond"],
      labels: ["chem-outer-atom", "chem-covalent-bond"],
      mode: "molecule", molecule: "H2O", showLonePairs: true
    },
    {
      id: "chem-4",
      title: "Collision Theory & Activation Energy",
      titleHi: "टक्कर सिद्धांत और सक्रियण ऊर्जा (E_a)",
      text: "Molecules must collide harder than the activation barrier E_a to break old bonds and react. Slide Temperature up in the Experiment tab to speed up collisions and watch 2H₂ + O₂ turn into teal water.",
      textHi: "पुराने बंध तोड़कर नया अणु बनाने के लिए टकराने की न्यूनतम ऊर्जा (E_a) चाहिए। Experiment टैब में तापमान बढ़ाएँ और तेज़ टक्कर से पानी बनते देखें।",
      key: "KINETICS · Higher Temperature → higher kinetic energy → more collisions ≥ E_a.",
      keyHi: "सिद्धांत · अधिक तापमान → तेज़ गति → सक्रियण ऊर्जा पार करने वाली अधिक टक्करें।",
      voice: "Imagine rolling bowling balls toward a tall speed bump—slow balls simply bounce back. Room-temperature hydrogen and oxygen collide constantly without reacting because they lack activation energy. Turn up temperature in the Experiment tab so molecules hit hard enough to crest the hill and turn teal as new water.",
      voiceHi: "एक ऊँचे गति-अवरोधक की ओर लुढ़कती गेंदों की कल्पना करें—धीमी गेंदें टकराकर लौट आएँगी। कमरे के तापमान पर हाइड्रोजन और ऑक्सीजन बिना जुड़े टकराते रहते हैं। तापमान बढ़ाने पर उनकी ऊर्जा सक्रियण बाधा पार कर जाती है और जल बनता दिखता है।",
      conceptId: "chem.activation-energy",
      cameraPose: { pos: [0, 0.8, 5.4], target: [0, 0, 0], rotY: 0.22, rotX: 0.18 },
      highlight: ["chem-reaction-chamber"],
      labels: ["chem-reaction-chamber"],
      mode: "reaction"
    },
    {
      id: "chem-5",
      title: "Catalysts Lower the Barrier",
      titleHi: "उत्प्रेरक (Catalyst) ऊर्जा बाधा कम करते हैं",
      text: "Instead of heating the whole room, a Platinum Catalyst opens an easier mountain pass—slashing activation energy from 42 to 19 kJ/mol so reactions speed up dramatically without consuming the catalyst itself.",
      textHi: "ऊँचे पहाड़ पर चढ़ने के बजाय प्लेटिनम उत्प्रेरक एक सुगम सुरंग खोल देता है—जिससे E_a 42 से घटकर 19 kJ/mol हो जाता है और उत्प्रेरक स्वयं खर्च हुए बिना अभिक्रिया तेज़ कर देता है।",
      key: "EXPERIMENT · Predict how Platinum Catalyst ON alters reaction rate at 450 K.",
      keyHi: "प्रयोग · अनुमान लगाएँ कि प्लेटिनम उत्प्रेरक से अभिक्रिया दर क्यों बढ़ती है।",
      voice: "Instead of throwing extra fuel into a fire, chemists carve a lower tunnel through the mountain. Switch on the glowing teal Platinum Catalyst floor in the Experiment tab: it drops the activation barrier without getting used up, turning slow collisions into rapid water formation.",
      voiceHi: "पहाड़ पर चढ़ने से बेहतर है पहाड़ के नीचे सुगम रास्ता बना देना। Experiment टैब में चमकता प्लेटिनम उत्प्रेरक चालू करें: यह स्वयं खर्च हुए बिना सक्रियण ऊर्जा कम कर देता है, जिससे मध्यम तापमान पर भी तेज़ी से जल बनने लगता है।",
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
    orbitMode: "object",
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
          labelHi: "अणु संरचना",
          type: "select",
          options: [
            { value: "H2O", label: "H₂O (Water)" },
            { value: "CO2", label: "CO₂ (Linear)" },
            { value: "CH4", label: "CH₄ (Methane)" },
            { value: "NH3", label: "NH₃ (Ammonia)" }
          ],
          default: "H2O"
        },
        temperatureK: { label: "Chamber Temp (K)", labelHi: "कक्ष तापमान (K)", type: "range", min: 250, max: 1200, step: 25, unit: "K", default: 350 },
        catalyst: { label: "Platinum Catalyst (lowers E_a)", labelHi: "प्लेटिनम उत्प्रेरक (E_a घटाता है)", type: "toggle", default: false },
        exploded: { label: "Exploded View", labelHi: "विस्तारित दृश्य (Explode)", type: "range", min: 0, max: 1, step: 0.1, unit: "", default: 0 }
      },
      experiment: {
        prompt: "Predict what happens when you switch Platinum Catalyst ON at 450 K:",
        promptHi: "450 K पर प्लेटिनम उत्प्रेरक चालू करने पर क्या होगा?",
        choices: [
          { id: "faster", label: "Rate rises sharply (lower E_a)", labelHi: "दर तेज़ी से बढ़ेगी (कम E_a)" },
          { id: "slower", label: "Rate slows down", labelHi: "दर धीमी होगी" },
          { id: "consumed", label: "Catalyst turns into extra H₂O", labelHi: "उत्प्रेरक खर्च होकर H₂O बनेगा" }
        ],
        actionLabel: "Run 4s Kinetics Trial",
        actionLabelHi: "4 सेकंड परीक्षण चलाएँ",
        conceptId: "chem.catalysis"
      }
    },
    legend: [
      { color: "#e64956", label: "Oxygen (O)" },
      { color: "#d2dde8", label: "Hydrogen (H)" },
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

        const bondMat = new THREE.MeshStandardMaterial({ color: 0x5c738a, roughness: 0.38, metalness: 0.25 });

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

        const lpMat = new THREE.MeshStandardMaterial({ color: 0x8c6fe6, transparent: true, opacity: 0.44, roughness: 0.25, depthWrite: false });
        (def.lonePairs || []).forEach((lp) => {
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), lpMat);
          lobe.position.set(lp[0], lp[1], lp[2]);
          lobe.scale.set(0.85, 1.25, 0.85);
          lobe.visible = lonePairsVisible;
          molGroup.add(lobe);
          interactMgr.registerEntity("chem-lone-pair", lobe, {
            title: "Lone-Pair Electron Cloud",
            titleHi: "एकाकी इलेक्ट्रॉन युग्म",
            summary: "Non-bonding electron domain compressing bond angles to " + def.bondAngle + ".",
            summaryHi: "यह एकाकी इलेक्ट्रॉन युग्म बंध कोण को " + def.bondAngle + " तक दबाता है।",
            conceptId: "chem.lone-pairs",
            explodeVec: [lp[0] * 0.45, lp[1] * 0.45, lp[2] * 0.45]
          });
        });

        api.emitPhase(def.formula + " · " + def.geometry, "#38cfc4");
      }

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
        { id: "chem-central-atom", title: "CENTRAL ATOM", titleHi: "केंद्रीय परमाणु", sub: "Core electron domain", subHi: "मुख्य केंद्र", labelPos: [-1.5, 1.05, 0], anchorPos: [0, 0.12, 0], color: "#e64956" },
        { id: "chem-outer-atom", title: "TERMINAL ATOM", titleHi: "बाहरी परमाणु", sub: "Polar / covalent pull", subHi: "बंध परमाणु", labelPos: [1.5, -0.9, 0], anchorPos: [0.88, -0.54, 0], color: "#38cfc4" },
        { id: "chem-covalent-bond", title: "COVALENT BOND", titleHi: "सहसंयोजक बंध", sub: "Shared electron pair", subHi: "साझा युग्म", labelPos: [-1.55, -0.85, 0.3], anchorPos: [-0.44, -0.22, 0], color: "#9eb2c4" },
        { id: "chem-lone-pair", title: "LONE PAIR ORBITAL", titleHi: "एकाकी इलेक्ट्रॉन युग्म", sub: "Compresses angle", subHi: "कोण दबाता है", labelPos: [1.5, 1.0, 0.4], anchorPos: [0, 0.72, 0.56], color: "#8c6fe6" },
        { id: "chem-reaction-chamber", title: "REACTION CHAMBER", titleHi: "अभिक्रिया कक्ष", sub: "2H₂ + O₂ → 2H₂O", subHi: "2H₂ + O₂ → 2H₂O", labelPos: [0, 1.65, 0], anchorPos: [0, 1.25, 0], color: "#e5b567" }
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
            api.emitPhase(api.getLanguage() === "hi" ? "अभिक्रिया गतिकी" : "Reaction Kinetics", "#e5b567");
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
            api.emitPhase(api.getLanguage() === "hi" ? "अभिक्रिया गतिकी" : "Reaction Kinetics", "#e5b567");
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
          api.emitPhase(reactionMode ? (api.getLanguage() === "hi" ? "अभिक्रिया गतिकी" : "Reaction Kinetics") : (MOLECULES[currentMolId] || MOLECULES.H2O).formula, "#38cfc4");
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
