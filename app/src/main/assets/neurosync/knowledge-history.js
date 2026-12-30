/* ==========================================================================
   NeuroSync — Knowledge Intelligence Pack: World & Ancient History
   Topic: Battle of the Hydaspes (326 BCE) — Alexander (Sikandar) & King Porus (Puru)
   Plug-and-play module consumed by the existing preserved NeuroSync engine.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncHistoryKnowledge = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PROVENANCE_HIST = {
    source: "Classical & South Asian Historiography Summary (Arrian, Plutarch, Diodorus — Secondary Accounts)",
    license: "Original authored VEXEDUS balanced historical pedagogy",
    verified: false,
    note: "Exact troop numbers, weather timing details, and post-battle speeches vary across ancient secondary sources."
  };

  const VERIFIED_ENTITIES = [
    "hyd-river",
    "hyd-macedonian-phalanx",
    "hyd-companion-cavalry",
    "hyd-indian-elephants",
    "hyd-indian-chariots",
    "hyd-alexander",
    "hyd-porus"
  ];

  const domains = {
    humanities: { id: "humanities", title: "History & Cultures", subjects: ["history"] }
  };

  const subjects = {
    history: { id: "history", domainId: "humanities", title: "History", topics: ["hydaspes-326bce"] }
  };

  const topics = {
    "hydaspes-326bce": {
      id: "hydaspes-326bce",
      subjectId: "history",
      title: "Battle of the Hydaspes (326 BCE)",
      conceptIds: [
        "hist.geography-monsoon",
        "hist.night-crossing",
        "hist.elephant-tactics",
        "hist.phalanx-flanking",
        "hist.porus-reconciliation"
      ]
    }
  };

  const concepts = {
    "hist.geography-monsoon": {
      id: "hist.geography-monsoon",
      topicId: "hydaspes-326bce",
      title: "Monsoon River & Muddy Terrain",
      summary: "The swollen Hydaspes (Jhelum) river prevented a direct frontal crossing, while rain-soaked mud later hampered wheeled war chariots.",
      difficulty: 1,
      prerequisites: [],
      related: ["hist.night-crossing"],
      meshes: ["hyd-river", "hyd-indian-chariots"],
      lessonIndex: 1,
      learningObjectives: ["Explain how monsoon floods shaped tactical choices", "Relate muddy ground to wheeled chariot mobility loss"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["recall", "conceptual"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_HIST
    },
    "hist.night-crossing": {
      id: "hist.night-crossing",
      topicId: "hydaspes-326bce",
      title: "Feints & Night Upstream Crossing",
      summary: "Alexander left decoy campfires and Craterus holding the main west bank while moving a strike force upstream past a wooded island at night.",
      difficulty: 2,
      prerequisites: ["hist.geography-monsoon"],
      related: ["hist.phalanx-flanking"],
      meshes: ["hyd-river", "hyd-alexander"],
      lessonIndex: 3,
      learningObjectives: ["Describe why decoy patrols lowered enemy alertness", "Locate the northern crossing path on the river bend"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "practical"], requires3dId: true, requiresReasoning: false },
      provenance: PROVENANCE_HIST
    },
    "hist.elephant-tactics": {
      id: "hist.elephant-tactics",
      topicId: "hydaspes-326bce",
      title: "Porus's War Elephant Line & Defense",
      summary: "King Porus stationed war elephants at regular intervals across the center—deterring horses from charging straight ahead and stiffening his central line.",
      difficulty: 2,
      prerequisites: ["hist.geography-monsoon"],
      related: ["hist.phalanx-flanking"],
      meshes: ["hyd-indian-elephants", "hyd-porus"],
      lessonIndex: 5,
      learningObjectives: ["Explain how elephants deterred Macedonian horses", "Analyze the strengths and limits of center elephant charges"],
      masteryCriteria: { minEvidence: 3, minIndependent: 2, minAccuracy: 0.80, requiredDimensions: ["recall", "conceptual", "practical"], requires3dId: true, requiresReasoning: false },
      provenance: PROVENANCE_HIST
    },
    "hist.phalanx-flanking": {
      id: "hist.phalanx-flanking",
      topicId: "hydaspes-326bce",
      title: "Cavalry Flanking & Phalanx Cohesion",
      summary: "While Companion cavalry enveloped the Paurava wings, long sarissa pikes held disciplined rows against the frontal elephant push.",
      difficulty: 3,
      prerequisites: ["hist.night-crossing", "hist.elephant-tactics"],
      related: ["hist.porus-reconciliation"],
      meshes: ["hyd-companion-cavalry", "hyd-macedonian-phalanx"],
      lessonIndex: 6,
      learningObjectives: ["Explain how combined infantry + cavalry overcame heavy center shock", "Trace flanking paths on the Strategic Map"],
      masteryCriteria: { minEvidence: 3, minIndependent: 2, minAccuracy: 0.80, requiredDimensions: ["conceptual", "reasoning"], requires3dId: false, requiresReasoning: true },
      provenance: PROVENANCE_HIST
    },
    "hist.porus-reconciliation": {
      id: "hist.porus-reconciliation",
      topicId: "hydaspes-326bce",
      title: "Dignity, Reconciliation & Legacy",
      summary: "Fighting with personal bravery until wounded, Porus earned Alexander's respect and retained rule of an expanded Paurava kingdom as a regional ally.",
      difficulty: 2,
      prerequisites: ["hist.phalanx-flanking"],
      related: [],
      meshes: ["hyd-alexander", "hyd-porus"],
      lessonIndex: 8,
      learningObjectives: ["Evaluate why diplomatic confirmation stabilized the eastern border", "Recognize historiography limits in quoted speeches"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "application"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_HIST
    }
  };

  const curriculum = {
    id: "vexedus-history-hydaspes-v1",
    title: "Battle of the Hydaspes (326 BCE) — Alexander & Porus",
    difficultyLevels: ["foundation", "standard"],
    sequence: [
      "hist.geography-monsoon",
      "hist.night-crossing",
      "hist.elephant-tactics",
      "hist.phalanx-flanking",
      "hist.porus-reconciliation"
    ],
    lessonConceptMap: [
      ["hist.geography-monsoon"],
      ["hist.geography-monsoon"],
      ["hist.elephant-tactics"],
      ["hist.night-crossing"],
      ["hist.night-crossing", "hist.phalanx-flanking"],
      ["hist.elephant-tactics"],
      ["hist.phalanx-flanking"],
      ["hist.phalanx-flanking"],
      ["hist.porus-reconciliation"],
      ["hist.porus-reconciliation"]
    ],
    provenance: PROVENANCE_HIST
  };

  const items = {
    "hist-q-river-role": {
      id: "hist-q-river-role",
      conceptId: "hist.geography-monsoon",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 1,
      prompt: "Why could Alexander not simply march straight across the Hydaspes (Jhelum) directly facing Porus's camp?",
      options: [
        "Monsoon floods made the river deep and fast, and elephants waiting on the far bank would panic horses mid-water",
        "Porus built a stone fortress wall across the entire river channel",
        "The Hydaspes dried up completely during May–July"
      ],
      answer: 0,
      distractorMisconceptions: { 1: "river-stone-wall", 2: "river-dry-bed" },
      hint: "Remember what monsoon rains did to river depth and how horses react to unknown large animals.",
      explanation: "Deep monsoon currents plus Porus guarding the opposite bank with war elephants made an unopposed frontal landing hazardous.",
      provenance: PROVENANCE_HIST
    },
    "hist-q-chariots-mud": {
      id: "hist-q-chariots-mud",
      conceptId: "hist.geography-monsoon",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "How did heavy monsoon rains affect the Paurava wheeled war chariots during the clash?",
      options: [
        "Chariot wheels sank deeply in mudflats, reducing speed and maneuverability",
        "Rain gave wooden wheels higher traction than dry sand",
        "Chariots crossed the river before nightfall"
      ],
      answer: 0,
      hint: "Compare heavy narrow wooden wheels in wet soaked river clay vs dry turf.",
      explanation: "Heavy rain-soaked riverbank mud trapped narrow chariot wheels, blunting their rapid flanking potential.",
      provenance: PROVENANCE_HIST
    },
    "hist-id-elephants": {
      id: "hist-id-elephants",
      conceptId: "hist.elephant-tactics",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 1,
      prompt: "Identify King Porus's central tactical formation that intimidated opposing cavalry horses.",
      expectedMeshes: ["hyd-indian-elephants", "hyd-porus"],
      hint: "Look in the center of the eastern line facing the Macedonian pike block.",
      explanation: "King Porus deployed a formidable line of war elephants across his center to anchor infantry and deter enemy cavalry.",
      provenance: PROVENANCE_HIST
    },
    "hist-id-river-bend": {
      id: "hist-id-river-bend",
      conceptId: "hist.night-crossing",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Select the natural geographical barrier that forced the night upstream flanking crossing.",
      expectedMeshes: ["hyd-river"],
      hint: "It separates the west Macedonian camp from the eastern plains.",
      explanation: "The swollen Hydaspes (Jhelum) River divided both armies until Alexander crossed upstream under storm cover.",
      provenance: PROVENANCE_HIST
    },
    "hist-wr-envelopment": {
      id: "hist-wr-envelopment",
      conceptId: "hist.phalanx-flanking",
      format: "written-reasoning",
      dimension: "reasoning",
      difficulty: 3,
      prompt: "Explain briefly why Macedonian cavalry focused on the flanks while infantry sarissas engaged Porus's elephant center.",
      rubricKeywords: [
        { group: "cavalry-flank", terms: ["flank", "wing", "horses", "cavalry", "side", "surround", "circle", "पार्श्व", "घुड़सवार"], weight: 0.5 },
        { group: "elephants-front", terms: ["elephant", "fright", "panic", "pike", "sarissa", "phalanx", "हाथी", "भाले"], weight: 0.5 }
      ],
      hint: "Horses feared rushing straight at war elephants; long pikes and loose skirmish spacing helped hold center while cavalry enveloped.",
      explanation: "Horses hesitated to charge elephants head-on, so Companion cavalry defeated Porus's cavalry wings first and encircled the center held by long sarissa pikes.",
      limitation: "Evaluated locally with rubric keyword matching (not semantic AI grading).",
      provenance: PROVENANCE_HIST
    },
    "hist-q-reconciliation": {
      id: "hist-q-reconciliation",
      conceptId: "hist.porus-reconciliation",
      format: "mcq",
      dimension: "application",
      difficulty: 2,
      prompt: "Why is confirming King Porus (Puru) as ruler/ally after the battle regarded as shrewd strategy as well as respect?",
      options: [
        "Governing a distant river frontier required a respected local leader who had proven courage and authority",
        "Porus surrendered before a single skirmish took place",
        "Macedonian troops decided to settle permanently at the Jhelum bank"
      ],
      answer: 0,
      hint: "Think about governing thousands of kilometers from Macedonia without local rebellion.",
      explanation: "Respecting Porus's bravery and leaving him as allied king turned a resilient adversary into a stabilizing partner along the Punjab frontier.",
      provenance: PROVENANCE_HIST
    }
  };

  const instructions = {
    "hist.geography-monsoon": {
      direct: "Notice the wide blue river and dark muddy flats along the eastern bank.",
      analogy: "Monsoon floods turned the river into a rushing highway—too swift to bridge directly under enemy eyes.",
      socratic: "If you led horse cavalry, why would you avoid landing right beside waiting war elephants?",
      "worked-example": "Step 1: Monsoon snowmelt + rain swells the Jhelum. Step 2: Heavy clay slows chariots. Step 3: Search upstream for a sheltered crossing bend."
    },
    "hist.night-crossing": {
      direct: "Look upstream at the wooded island crossing arc taken under storm cover.",
      analogy: "Decoy campfires acted like leaving the porch light on while slipping out the side gate.",
      socratic: "What risk did Alexander leave behind on the west bank by splitting his army?",
      "worked-example": "1. Craterus holds decoy camp. 2. Strike wing marches upstream behind hill ridges. 3. Boats cross silently during thunderstorm."
    },
    "hist.elephant-tactics": {
      direct: "Tap the towering central elephant silhouettes—Porus commanded directly behind this living wall.",
      analogy: "War elephants acted like mobile armored towers discouraging horses from approaching.",
      "demonstration-3d": "Select Strategic Map or Elephant Focus to compare Porus's center spacing."
    },
    "hist.phalanx-flanking": {
      direct: "Companion cavalry swings around the edges while long pikes brace in the center.",
      analogy: "Like pinching an envelope closed from both edges once its sides lose cavalry cover.",
      "worked-example": "Step 1: Cavalry defeats wing squadrons. Step 2: Sarissa block weathers elephant shock. Step 3: Wings close inward into double envelopment."
    },
    "hist.porus-reconciliation": {
      direct: "Historical chronicles report Alexander admiring Porus's stand; exact wording comes from later writers.",
      analogy: "Winning a battle is tactical; securing peace miles from home requires political trust."
    }
  };

  const misconceptions = {
    "river-stone-wall": { id: "river-stone-wall", conceptId: "hist.geography-monsoon", title: "Misconceives natural river defense as stone wall", correction: "The river channel itself plus Porus's elephants on the eastern bank blocked direct crossing." },
    "river-dry-bed": { id: "river-dry-bed", conceptId: "hist.geography-monsoon", title: "Confuses dry season with monsoon flood", correction: "May–July Himalayan snowmelt and monsoon storms swelled the Hydaspes to flood stage." }
  };

  return {
    id: "history-hydaspes",
    domains,
    subjects,
    topics,
    concepts,
    curriculum,
    items,
    instructions,
    misconceptions,
    verifiedMeshes: VERIFIED_ENTITIES,
    defaultQuizIds: ["hist-q-river-role", "hist-q-chariots-mud", "hist-id-elephants", "hist-id-river-bend", "hist-wr-envelopment", "hist-q-reconciliation"],
    getConcept(id) { return concepts[id] || null; },
    getItem(id) { return items[id] || null; },
    getItemsForConcept(cid) { return Object.values(items).filter((x) => x.conceptId === cid); },
    getInstruction(cid, strategy) {
      const bundle = instructions[cid];
      if (!bundle) return null;
      return { strategy, text: bundle[strategy] || bundle.direct || "" };
    }
  };
});
