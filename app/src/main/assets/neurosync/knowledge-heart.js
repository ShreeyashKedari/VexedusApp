/* ==========================================================================
   NeuroSync — Knowledge Intelligence & Curriculum Intelligence Pack
   First domain: Human Heart & Circulatory System (Maharashtra HSC Class XII)
   Distinguishes reusable knowledge graph nodes from curriculum sequencing.
   Maps strictly to the 11 verified BodyParts3D meshes in heart.glb.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncHeartKnowledge = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PROVENANCE_STD = {
    source: "Maharashtra State Board HSC Class XII Biology — Circulation & BodyParts3D (DBCLS)",
    license: "CC BY 4.0 (geometry); original authored pedagogy",
    verified: false,
    note: "Review textbook alignment before formal classroom certification."
  };

  const VERIFIED_MESHES = [
    "right-atrium", "left-atrium", "ventricular-wall", "right-ventricle",
    "left-ventricle", "ascending-aorta", "aortic-arch", "pulmonary-trunk",
    "superior-vena-cava", "left-coronary", "right-coronary"
  ];

  // Reusable Knowledge Graph (independent of any single curriculum order)
  const domains = {
    "life-sciences": {
      id: "life-sciences",
      title: "Life Sciences",
      subjects: ["biology"]
    }
  };

  const subjects = {
    biology: {
      id: "biology",
      domainId: "life-sciences",
      title: "Biology",
      topics: ["human-circulatory-system"]
    }
  };

  const topics = {
    "human-circulatory-system": {
      id: "human-circulatory-system",
      subjectId: "biology",
      title: "Human Circulatory System",
      conceptIds: [
        "heart.overview",
        "heart.chambers",
        "heart.valves",
        "heart.pulmonary-circuit",
        "heart.systemic-circuit",
        "heart.double-circulation",
        "heart.cardiac-cycle",
        "heart.coronary-supply"
      ]
    }
  };

  const concepts = {
    "heart.overview": {
      id: "heart.overview",
      topicId: "human-circulatory-system",
      title: "Heart Role & Thoracic Location",
      summary: "Muscular dual pump situated in the mediastinum between the lungs, slightly left of midline.",
      difficulty: 1,
      prerequisites: [],
      related: ["heart.chambers", "heart.coronary-supply"],
      meshes: ["right-atrium", "right-ventricle", "left-ventricle", "ascending-aorta", "aortic-arch", "superior-vena-cava"],
      lessonIndex: 0,
      learningObjectives: ["Locate the heart in the thorax", "Explain why blood must be continuously pumped rather than created"],
      masteryCriteria: {
        minEvidence: 2,
        minIndependent: 2,
        minAccuracy: 0.75,
        requiredDimensions: ["recall", "conceptual"],
        requires3dId: false,
        requiresReasoning: false
      },
      provenance: PROVENANCE_STD
    },
    "heart.chambers": {
      id: "heart.chambers",
      topicId: "human-circulatory-system",
      title: "Four Chambers & Septum",
      summary: "Atria receive returning blood; ventricles pump blood onward; the muscular septum separates right and left sides.",
      difficulty: 1,
      prerequisites: ["heart.overview"],
      related: ["heart.valves", "heart.pulmonary-circuit", "heart.systemic-circuit"],
      meshes: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall"],
      lessonIndex: 1,
      learningObjectives: ["Distinguish receiving atria from pumping ventricles", "Explain why the left ventricular wall is thicker", "Identify heart chambers on the 3D model"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["recall", "conceptual", "practical"],
        requires3dId: true,
        requiresReasoning: false
      },
      provenance: PROVENANCE_STD
    },
    "heart.valves": {
      id: "heart.valves",
      topicId: "human-circulatory-system",
      title: "One-Way Heart Valves",
      summary: "Tricuspid, mitral (bicuspid), pulmonary and aortic valves open and close passively by pressure gradients to prevent backflow.",
      difficulty: 2,
      prerequisites: ["heart.chambers"],
      related: ["heart.cardiac-cycle"],
      meshes: ["right-atrium", "right-ventricle", "left-atrium", "left-ventricle", "pulmonary-trunk", "ascending-aorta"],
      lessonIndex: 2,
      learningObjectives: ["Match each valve to its chamber junction", "Explain pressure-driven passive closure (no separate closing muscle)"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["recall", "reasoning"],
        requires3dId: false,
        requiresReasoning: true
      },
      provenance: PROVENANCE_STD
    },
    "heart.pulmonary-circuit": {
      id: "heart.pulmonary-circuit",
      topicId: "human-circulatory-system",
      title: "Pulmonary Circulation",
      summary: "Deoxygenated blood travels SVC/IVC -> right atrium -> right ventricle -> pulmonary trunk to the lungs, returning oxygenated to the left atrium.",
      difficulty: 2,
      prerequisites: ["heart.chambers"],
      related: ["heart.systemic-circuit", "heart.double-circulation"],
      meshes: ["superior-vena-cava", "right-atrium", "right-ventricle", "pulmonary-trunk"],
      lessonIndex: 3,
      learningObjectives: ["Trace oxygen-poor blood from vena cava to lungs", "Explain why pulmonary arteries carry oxygen-poor blood"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["recall", "conceptual", "practical"],
        requires3dId: true,
        requiresReasoning: false
      },
      provenance: PROVENANCE_STD
    },
    "heart.systemic-circuit": {
      id: "heart.systemic-circuit",
      topicId: "human-circulatory-system",
      title: "Systemic Circulation",
      summary: "Oxygenated blood is driven by the thick left ventricle into the ascending aorta and aortic arch to supply all body tissues.",
      difficulty: 2,
      prerequisites: ["heart.chambers"],
      related: ["heart.pulmonary-circuit", "heart.double-circulation"],
      meshes: ["left-atrium", "left-ventricle", "ascending-aorta", "aortic-arch", "ventricular-wall"],
      lessonIndex: 3,
      learningObjectives: ["Trace oxygenated blood from left atrium through aorta", "Relate left-ventricular wall thickness to systemic pressure"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["recall", "application"],
        requires3dId: true,
        requiresReasoning: false
      },
      provenance: PROVENANCE_STD
    },
    "heart.double-circulation": {
      id: "heart.double-circulation",
      topicId: "human-circulatory-system",
      title: "Double Circulation",
      summary: "Blood passes through the heart twice in one complete circuit: once through the pulmonary loop and once through the systemic loop.",
      difficulty: 3,
      prerequisites: ["heart.pulmonary-circuit", "heart.systemic-circuit"],
      related: ["heart.cardiac-cycle"],
      meshes: ["superior-vena-cava", "pulmonary-trunk", "ascending-aorta", "aortic-arch", "right-ventricle", "left-ventricle"],
      lessonIndex: 4,
      learningObjectives: ["Explain why double circulation keeps oxygen-rich and oxygen-poor blood separate", "Apply double circulation to clinical/physiological scenarios"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["conceptual", "reasoning", "transfer"],
        requires3dId: false,
        requiresReasoning: true
      },
      provenance: PROVENANCE_STD
    },
    "heart.cardiac-cycle": {
      id: "heart.cardiac-cycle",
      topicId: "human-circulatory-system",
      title: "The Cardiac Cycle",
      summary: "Coordinated sequence of atrial systole, ventricular systole and joint diastole driven by contraction (systole) and relaxation (diastole).",
      difficulty: 3,
      prerequisites: ["heart.chambers", "heart.valves"],
      related: ["heart.double-circulation"],
      meshes: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall"],
      lessonIndex: 5,
      learningObjectives: ["Define systole and diastole", "Sequence valve states across atrial systole, ventricular systole, and joint diastole"],
      masteryCriteria: {
        minEvidence: 3,
        minIndependent: 2,
        minAccuracy: 0.80,
        requiredDimensions: ["recall", "reasoning", "application"],
        requires3dId: false,
        requiresReasoning: true
      },
      provenance: PROVENANCE_STD
    },
    "heart.coronary-supply": {
      id: "heart.coronary-supply",
      topicId: "human-circulatory-system",
      title: "Coronary Blood Supply",
      summary: "Left and right coronary arteries branch from the base of the aorta to deliver oxygen-rich blood to the myocardium itself.",
      difficulty: 2,
      prerequisites: ["heart.overview", "heart.systemic-circuit"],
      related: ["heart.systemic-circuit"],
      meshes: ["left-coronary", "right-coronary", "ascending-aorta"],
      lessonIndex: 0,
      learningObjectives: ["Explain why the heart muscle needs its own blood vessels", "Locate coronary arteries on the 3D heart surface"],
      masteryCriteria: {
        minEvidence: 2,
        minIndependent: 2,
        minAccuracy: 0.75,
        requiredDimensions: ["conceptual", "practical"],
        requires3dId: true,
        requiresReasoning: false
      },
      provenance: PROVENANCE_STD
    }
  };

  // Curriculum Intelligence: explicit pathway over the reusable knowledge graph
  const curriculum = {
    id: "hsc-xii-heart-v1",
    title: "Maharashtra HSC Class XII — Human Heart",
    difficultyLevels: ["foundation", "standard", "applied"],
    sequence: [
      "heart.overview",
      "heart.chambers",
      "heart.valves",
      "heart.pulmonary-circuit",
      "heart.systemic-circuit",
      "heart.double-circulation",
      "heart.cardiac-cycle",
      "heart.coronary-supply"
    ],
    lessonConceptMap: [
      ["heart.overview", "heart.coronary-supply"],
      ["heart.chambers"],
      ["heart.valves"],
      ["heart.pulmonary-circuit", "heart.systemic-circuit"],
      ["heart.double-circulation"],
      ["heart.cardiac-cycle"]
    ],
    provenance: PROVENANCE_STD
  };

  // Structured Misconception Catalog
  const misconceptions = {
    "atria-vs-ventricles-role": {
      id: "atria-vs-ventricles-role",
      conceptId: "heart.chambers",
      label: "Confusing receiving atria with pumping ventricles",
      description: "Assuming ventricles receive returning blood directly or that atria pump blood out to the body/lungs.",
      recommendedStrategy: "analogy"
    },
    "valve-active-muscle": {
      id: "valve-active-muscle",
      conceptId: "heart.valves",
      label: "Thinking valves are actively pulled shut by separate muscles",
      description: "Heart valves respond passively to chamber-to-chamber pressure differences rather than actively contracting.",
      recommendedStrategy: "worked-example"
    },
    "pulmonary-artery-oxygenation": {
      id: "pulmonary-artery-oxygenation",
      conceptId: "heart.pulmonary-circuit",
      label: "Assuming every artery carries oxygen-rich blood",
      description: "Arteries carry blood AWAY from the heart. The pulmonary artery carries oxygen-poor blood toward the lungs.",
      recommendedStrategy: "demonstration-3d"
    },
    "systemic-wall-thickness": {
      id: "systemic-wall-thickness",
      conceptId: "heart.systemic-circuit",
      label: "Underestimating why the left ventricle wall is thickest",
      description: "Systemic circulation demands much higher pressure across the entire body than the short pulmonary loop.",
      recommendedStrategy: "socratic"
    },
    "single-circuit-confusion": {
      id: "single-circuit-confusion",
      conceptId: "heart.double-circulation",
      label: "Treating double circulation as two hearts or one loop",
      description: "Double circulation means one four-chambered heart sends blood through two connected loops per full body cycle.",
      recommendedStrategy: "analogy"
    },
    "systole-diastole-swap": {
      id: "systole-diastole-swap",
      conceptId: "heart.cardiac-cycle",
      label: "Swapping systole (contraction) and diastole (relaxation)",
      description: "Systole is active contraction pushing blood forward; diastole is relaxation allowing passive refilling.",
      recommendedStrategy: "retrieval"
    },
    "coronary-internal-soak": {
      id: "coronary-internal-soak",
      conceptId: "heart.coronary-supply",
      label: "Thinking chamber blood directly feeds the thick myocardium",
      description: "The muscular wall is too thick for diffusion from chamber blood; coronary arteries deliver dedicated oxygen supply.",
      recommendedStrategy: "demonstration-3d"
    }
  };

  // Instruction Intelligence: authored multi-strategy explanations per concept
  const instructionVariants = {
    "heart.overview": {
      direct: "The human heart sits between the lungs, slightly left of the midline. It continuously drives blood around the body so cells receive oxygen and nutrients while waste departs.",
      analogy: "Think of the heart as a tireless dual water-pump station roughly the size of your fist—it does not manufacture fluid; it maintains pressure so circulation never stops.",
      "demonstration-3d": "Rotate the thorax context in Lesson 1 to see how the heart sits protected behind the sternum between both lungs with the great vessels exiting upward."
    },
    "heart.chambers": {
      direct: "Upper chambers (atria) receive returning blood; lower chambers (ventricles) generate pumping pressure. A muscular septum keeps the right and left blood streams separate.",
      analogy: "Imagine a two-story duplex house with a solid dividing wall. Upstairs rooms (atria) are entry foyers; downstairs rooms (ventricles) are powerful launch bays.",
      socratic: "If blood entering the left ventricle must travel to your toes while right-ventricular blood only travels to the nearby lungs, which lower chamber needs thicker walls—and why?",
      "demonstration-3d": "Switch on Cutaway in the 3D Lab to fade the outer ventricular wall and compare the compact right ventricle against the thicker left ventricle."
    },
    "heart.valves": {
      direct: "Four one-way valves enforce forward flow: tricuspid (RA→RV), mitral/bicuspid (LA→LV), pulmonary (RV→lungs), and aortic (LV→body). Pressure differences open and shut them.",
      "worked-example": "Example: During ventricular systole, pressure inside the left ventricle jumps above the left atrium. That pressure slams the mitral valve shut and pushes the aortic valve open—zero separate closing muscle required.",
      socratic: "What happens to blood flow direction if the pressure behind a one-way swinging door suddenly drops lower than the pressure in front of it?",
      "demonstration-3d": "Pause or watch the Beat animation in Lesson 3 with Cutaway active. Notice the AV valve indicators close just as the ventricles squeeze."
    },
    "heart.pulmonary-circuit": {
      direct: "Deoxygenated blood enters the right atrium via the venae cavae, flows to the right ventricle, and leaves via the pulmonary trunk/arteries toward the lungs.",
      analogy: "Vessel names follow DIRECTION, not oxygen color: Arteries = Away from the heart (think 'A' for Away). Veins = returning to the heart. The pulmonary artery simply leaves the heart carrying used blood to get refilled.",
      "demonstration-3d": "Enable Flow and inspect the blue pathway in the 3D Lab: trace Superior Vena Cava → Right Atrium → Right Ventricle → Pulmonary Trunk."
    },
    "heart.systemic-circuit": {
      direct: "Oxygenated blood returns from the lungs to the left atrium, drops into the left ventricle, and is ejected through the ascending aorta and aortic arch to the entire body.",
      socratic: "Why would a drop in left-ventricular muscle strength reduce oxygen delivery to your brain faster than a minor change in right-atrial wall thickness?",
      "demonstration-3d": "Follow the red pathway in the 3D Lab: Left Atrium → Left Ventricle → Ascending Aorta → Aortic Arch curving posteriorly over the heart."
    },
    "heart.double-circulation": {
      direct: "Blood passes through the heart twice during one complete trip: once through the right heart to the lungs (pulmonary) and once through the left heart to the body (systemic).",
      analogy: "Picture a figure-8 race track whose crossover station is the heart. Every runner visits the heart before the gas-exchange pit stop (lungs) and again before the main city lap (body).",
      "worked-example": "Trace 1 RBC: Body → Right Heart (visit #1) → Lungs (gains O₂) → Left Heart (visit #2) → Body. Two visits per full cycle = double circulation.",
      socratic: "If the muscular septum had a large opening mixing both sides, how would that affect oxygen efficiency in the systemic circuit?"
    },
    "heart.cardiac-cycle": {
      direct: "One heartbeat is a coordinated cycle: atrial systole pushes extra blood into ventricles, ventricular systole ejects blood into arteries, and joint diastole lets all four chambers refill.",
      retrieval: "Anchor word: S = Systole = Squeeze (contraction). D = Diastole = Dilate/Relax (refilling). Recall which valves are OPEN during ventricular squeeze.",
      "worked-example": "At 1 beat/sec in slow-motion Lab mode: (1) 0–0.16s Atria squeeze, AV open; (2) 0.16–0.46s Ventricles squeeze, AV shut & semilunar open; (3) 0.46–1.0s Joint diastole refilling.",
      "demonstration-3d": "Turn Beat on and watch the live phase pill switch between Atrial systole, Ventricular systole, and Joint diastole."
    },
    "heart.coronary-supply": {
      direct: "Left and right coronary arteries branch off the base of the ascending aorta to deliver oxygen-rich blood directly to the myocardium (heart muscle cells).",
      analogy: "A busy restaurant kitchen cannot rely on tasting steam from plates heading to customers—it needs its own dedicated supply line right beside the stove.",
      "demonstration-3d": "Select 'Coronary arteries' in the Structures tab with Cutaway off to inspect the golden vessels wrapping across the exterior heart wall."
    }
  };

  // Multi-format Assessment Intelligence Item Bank
  // Dimensions: recall | conceptual | reasoning | application | practical | retention | transfer
  const items = [
    // --- Diagnostic & Recall / Conceptual (aligned with core 6 quiz slots + richer coverage) ---
    {
      id: "q-chambers-receive",
      conceptId: "heart.chambers",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "Which chambers receive blood returning to the heart?",
      options: ["Ventricles", "Atria", "Aorta", "Septum"],
      answer: 1,
      distractorMisconceptions: { 0: "atria-vs-ventricles-role" },
      hint: "Think of the two UPPER entry chambers before blood moves downward.",
      explanation: "The right and left atria receive blood returning from the body and lungs before passing it to the ventricles."
    },
    {
      id: "q-chambers-thickness",
      conceptId: "heart.chambers",
      format: "scenario",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "When comparing the lower chambers on a cutaway heart, the left ventricle wall is noticeably thicker than the right ventricle wall. Why?",
      options: [
        "It stores twice as much blood volume per beat",
        "It must generate high pressure to pump blood throughout the entire body",
        "It pumps blood upward against gravity only to the lungs",
        "It contracts twice for every one right-ventricle beat"
      ],
      answer: 1,
      distractorMisconceptions: { 2: "atria-vs-ventricles-role" },
      hint: "Compare the distance and resistance of the systemic loop versus the lung loop.",
      explanation: "Both ventricles eject roughly the same volume per beat, but the left ventricle drives high-pressure systemic circulation to the whole body."
    },
    {
      id: "q-valves-tricuspid",
      conceptId: "heart.valves",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "Which valve lies between the right atrium and right ventricle?",
      options: ["Mitral", "Aortic", "Tricuspid", "Pulmonary"],
      answer: 2,
      distractorMisconceptions: {},
      hint: "Right side has three cusps ('tri-'). Left AV valve is mitral/bicuspid.",
      explanation: "The tricuspid valve guards the right atrioventricular opening to prevent backward flow into the right atrium."
    },
    {
      id: "q-valves-mechanism",
      conceptId: "heart.valves",
      format: "reasoning",
      dimension: "reasoning",
      difficulty: 2,
      prompt: "What causes the heart valves to snap shut and prevent backward blood flow?",
      options: [
        "Dedicated sphincter muscles pulling each leaflet tight",
        "Pressure differences across the valve pushing the flaps closed passively",
        "Electrical nerves directly contracting the valve leaflets",
        "Oxygen bubbles reversing direction in the atrium"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "valve-active-muscle", 2: "valve-active-muscle" },
      hint: "Do valves behave like motorized doors or passive one-way swinging gates?",
      explanation: "Heart valves close passively when pressure ahead of the valve exceeds pressure behind it."
    },
    {
      id: "q-pulm-vessel",
      conceptId: "heart.pulmonary-circuit",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "Which vessel carries oxygen-poor blood from the right ventricle to the lungs?",
      options: ["Pulmonary artery", "Pulmonary vein", "Aorta", "Superior vena cava"],
      answer: 0,
      distractorMisconceptions: { 1: "pulmonary-artery-oxygenation", 2: "pulmonary-artery-oxygenation" },
      hint: "Remember: 'Artery' means leaving the heart, regardless of oxygen level.",
      explanation: "The pulmonary artery (trunk) leaves the right ventricle carrying oxygen-poor blood to the lungs for gas exchange."
    },
    {
      id: "q-pulm-exception",
      conceptId: "heart.pulmonary-circuit",
      format: "scenario",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "A student says 'All arteries carry oxygen-rich blood.' Which vessel disproves that claim?",
      options: ["Ascending aorta", "Left coronary artery", "Pulmonary artery", "Aortic arch"],
      answer: 2,
      distractorMisconceptions: { 0: "pulmonary-artery-oxygenation", 1: "pulmonary-artery-oxygenation" },
      hint: "Which artery heads to the lungs to pick up oxygen?",
      explanation: "The pulmonary artery carries deoxygenated blood away from the right ventricle to the lungs."
    },
    {
      id: "q-systemic-chamber",
      conceptId: "heart.systemic-circuit",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "Which chamber pumps oxygenated blood into the ascending aorta?",
      options: ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"],
      answer: 3,
      distractorMisconceptions: { 1: "atria-vs-ventricles-role", 2: "atria-vs-ventricles-role" },
      hint: "Lower chamber on the oxygen-rich left side.",
      explanation: "The thick-walled left ventricle drives oxygenated blood through the aortic valve into the aorta."
    },
    {
      id: "q-systemic-transfer",
      conceptId: "heart.systemic-circuit",
      format: "scenario",
      dimension: "application",
      difficulty: 3,
      prompt: "If a narrowing occurs in the aortic arch valve exit, which upstream chamber faces the greatest immediate pressure overload?",
      options: ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"],
      answer: 3,
      distractorMisconceptions: { 1: "systemic-wall-thickness" },
      hint: "Which chamber pushes directly through the aortic valve?",
      explanation: "The left ventricle ejects directly through the aortic valve, so exit narrowing dramatically increases its pumping workload."
    },
    {
      id: "q-double-def",
      conceptId: "heart.double-circulation",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 2,
      diagnostic: true,
      prompt: "What defines double circulation in humans?",
      options: [
        "Two separate hearts pump simultaneously",
        "Blood passes through the heart twice in one complete circuit",
        "Blood goes around the body twice before reaching the lungs",
        "Valves pump blood in both directions"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "single-circuit-confusion", 2: "single-circuit-confusion" },
      hint: "Count how many times one red blood cell enters the heart per full loop.",
      explanation: "Blood passes through the right side (pulmonary loop) and then the left side (systemic loop)—two heart visits per complete circuit."
    },
    {
      id: "q-double-transfer",
      conceptId: "heart.double-circulation",
      format: "scenario",
      dimension: "transfer",
      difficulty: 3,
      prompt: "Unlike fish with a single-loop heart, why does double circulation benefit active mammals?",
      options: [
        "It prevents blood from ever entering capillaries",
        "It re-pressurizes oxygenated blood after lung capillaries before systemic delivery",
        "It merges oxygen-rich and oxygen-poor blood to save energy",
        "It removes the need for heart valves"
      ],
      answer: 1,
      distractorMisconceptions: { 2: "single-circuit-confusion" },
      hint: "Blood loses pressure passing through delicate lung capillaries.",
      explanation: "Returning to the left heart lets oxygenated blood be boosted back to high pressure for fast whole-body delivery without mixing streams."
    },
    {
      id: "q-cycle-systole",
      conceptId: "heart.cardiac-cycle",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "What does 'systole' mean in the cardiac cycle?",
      options: ["Relaxation", "Passive filling", "Contraction", "Gas exchange"],
      answer: 2,
      distractorMisconceptions: { 0: "systole-diastole-swap", 1: "systole-diastole-swap" },
      hint: "Remember: S = Systole = Squeeze.",
      explanation: "Systole is active contraction pushing blood onward; diastole is relaxation allowing chambers to refill."
    },
    {
      id: "q-cycle-reasoning",
      conceptId: "heart.cardiac-cycle",
      format: "reasoning",
      dimension: "reasoning",
      difficulty: 3,
      prompt: "During ventricular systole, what is the coordinated state of the AV valves (tricuspid/mitral) and semilunar valves (pulmonary/aortic)?",
      options: [
        "Both sets wide open",
        "AV valves closed; semilunar valves open",
        "AV valves open; semilunar valves closed",
        "Both sets locked shut for the entire squeeze"
      ],
      answer: 1,
      distractorMisconceptions: { 2: "systole-diastole-swap" },
      hint: "Blood must exit into the great arteries without leaking backward into the atria.",
      explanation: "Rising ventricular pressure slams AV valves shut (preventing backflow) and forces semilunar valves open to eject blood into the pulmonary trunk and aorta."
    },
    {
      id: "q-overview-pump",
      conceptId: "heart.overview",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 1,
      prompt: "Which statement accurately describes the heart's primary biological job?",
      options: [
        "It manufactures new red blood cells every second",
        "It continuously pumps blood to circulate oxygen, nutrients, and wastes",
        "It performs gas exchange directly inside the ventricles",
        "It filters nitrogenous waste out of blood"
      ],
      answer: 1,
      distractorMisconceptions: {},
      hint: "Bone marrow makes blood cells; lungs exchange gases; kidneys filter wastes.",
      explanation: "The heart is a muscular pump maintaining circulation; other organs handle cell production, gas exchange, and filtration."
    },
    {
      id: "q-coronary-need",
      conceptId: "heart.coronary-supply",
      format: "conceptual",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "Why does the heart require coronary arteries if its chambers are already full of blood?",
      options: [
        "Chamber blood has no oxygen anywhere",
        "The thick myocardium cannot absorb enough oxygen by diffusion from chamber blood alone",
        "Coronary arteries only drain waste into the lungs",
        "Chamber blood never touches the left side"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "coronary-internal-soak" },
      hint: "Think about how thick the left ventricular muscle wall is.",
      explanation: "Thick cardiac muscle demands a dedicated high-oxygen arterial supply branching off the base of the aorta."
    },
    // --- Interactive 3D Mesh Identification Challenges (uses real BodyParts3D mesh names) ---
    {
      id: "id-3d-left-ventricle",
      conceptId: "heart.chambers",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Identify the thick-walled chamber that drives oxygenated blood into systemic circulation.",
      expectedMeshes: ["left-ventricle", "ventricular-wall"],
      hint: "Look at the viewer's RIGHT side (anatomical left) lower pumping chamber.",
      explanation: "The left ventricle forms the muscular apex and powers systemic circulation."
    },
    {
      id: "id-3d-pulmonary-trunk",
      conceptId: "heart.pulmonary-circuit",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Select the great vessel carrying oxygen-poor blood upward from the right ventricle to the lungs.",
      expectedMeshes: ["pulmonary-trunk"],
      hint: "Look for the blue-tinted vessel emerging anteriorly in front of the ascending aorta.",
      explanation: "The pulmonary trunk carries deoxygenated blood from the right ventricle toward the pulmonary arteries."
    },
    {
      id: "id-3d-aortic-arch",
      conceptId: "heart.systemic-circuit",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Select the vessel segment that arches over the top of the heart to distribute oxygenated blood.",
      expectedMeshes: ["aortic-arch", "ascending-aorta"],
      hint: "It sits at the very top curving backward over the pulmonary trunk.",
      explanation: "The ascending aorta rises from the left ventricle and curves into the aortic arch."
    },
    {
      id: "id-3d-coronary",
      conceptId: "heart.coronary-supply",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Select either coronary artery supplying oxygen-rich blood directly to the myocardium.",
      expectedMeshes: ["left-coronary", "right-coronary"],
      hint: "Golden surface vessels wrapping across the outer muscular wall.",
      explanation: "The left and right coronary arteries branch from the aortic root to nourish heart muscle."
    },
    // --- Written Reasoning Prompt (honestly labeled as rubric-keyword-assisted) ---
    {
      id: "wr-double-circulation",
      conceptId: "heart.double-circulation",
      format: "written-reasoning",
      dimension: "reasoning",
      difficulty: 3,
      prompt: "In 1–2 sentences, explain WHY double circulation keeps oxygen delivery efficient.",
      rubricKeywords: [
        { group: "separation", terms: ["separate", "separation", "mix", "mixing", "keep apart"], weight: 0.4 },
        { group: "loops", terms: ["lung", "pulmonary", "body", "systemic", "twice", "two"], weight: 0.35 },
        { group: "pressure", terms: ["pressure", "oxygen", "efficient", "high"], weight: 0.25 }
      ],
      hint: "Mention keeping oxygen-rich & oxygen-poor blood separate and boosting pressure for the body.",
      explanation: "Keeping the pulmonary and systemic loops separate prevents mixing of oxygenated and deoxygenated blood while allowing the left ventricle to re-pressurize blood before systemic delivery.",
      limitation: "Evaluated locally with rubric keyword matching (not semantic AI grading). Treat as formative feedback; educator review recommended for formal grading."
    }
  ];

  // Classic 6-item quiz view keeps compatibility with existing quiz entry while feeding real NeuroSync evidence
  const defaultQuizIds = [
    "q-chambers-receive",
    "q-valves-tricuspid",
    "q-pulm-vessel",
    "q-double-def",
    "q-cycle-systole",
    "q-systemic-chamber"
  ];

  function getConcept(id) { return concepts[id] || null; }
  function getItemsForConcept(conceptId) { return items.filter((it) => it.conceptId === conceptId); }
  function getItem(id) { return items.find((it) => it.id === id) || null; }
  function getInstruction(conceptId, strategy) {
    const bank = instructionVariants[conceptId];
    if (!bank) return null;
    if (strategy && bank[strategy]) return { strategy, text: bank[strategy] };
    const firstKey = Object.keys(bank)[0];
    return firstKey ? { strategy: firstKey, text: bank[firstKey] } : null;
  }

  return {
    VERIFIED_MESHES,
    domains,
    subjects,
    topics,
    concepts,
    curriculum,
    misconceptions,
    instructionVariants,
    items,
    defaultQuizIds,
    getConcept,
    getItemsForConcept,
    getItem,
    getInstruction
  };
});
