/* ==========================================================================
   NeuroSync — Knowledge & Curriculum Intelligence Pack: Physics (Black Holes)
   Assumptions: Schwarzschild non-rotating, uncharged black hole in SI units.
   Distinguishes validated mathematical equations from visual approximations.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncPhysicsKnowledge = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PROVENANCE_STD = {
    source: "General Relativity — Schwarzschild Metric (non-rotating, uncharged approximation)",
    license: "CC0 / Public scientific equations; original VEXEDUS pedagogy",
    verified: false,
    note: "Accretion disk & gravitational lensing visuals are educational approximations, not exact geodesic ray-tracing."
  };

  const VERIFIED_ENTITIES = [
    "bh-horizon",
    "bh-photon-sphere",
    "bh-accretion-disk",
    "bh-spacetime-grid",
    "bh-probe"
  ];

  const domains = {
    physics: { id: "physics", title: "Physical Sciences", subjects: ["relativity-astrophysics"] }
  };

  const subjects = {
    "relativity-astrophysics": { id: "relativity-astrophysics", domainId: "physics", title: "Relativity & Astrophysics", topics: ["schwarzschild-black-holes"] }
  };

  const topics = {
    "schwarzschild-black-holes": {
      id: "schwarzschild-black-holes",
      subjectId: "relativity-astrophysics",
      title: "Schwarzschild Black Holes & Spacetime",
      conceptIds: ["bh.horizon", "bh.lensing", "bh.accretion", "bh.orbits", "bh.time-dilation"]
    }
  };

  const concepts = {
    "bh.horizon": {
      id: "bh.horizon",
      topicId: "schwarzschild-black-holes",
      title: "Event Horizon & Schwarzschild Radius",
      summary: "The causal boundary at r_s = 2GM/c² beyond which even light cannot escape outward — a boundary in spacetime, not a physical material surface.",
      difficulty: 1,
      prerequisites: [],
      related: ["bh.lensing", "bh.time-dilation"],
      meshes: ["bh-horizon"],
      lessonIndex: 0,
      learningObjectives: ["Distinguish a causal boundary from a solid surface", "Predict how Schwarzschild radius scales linearly with mass M"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["recall", "conceptual"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "bh.lensing": {
      id: "bh.lensing",
      topicId: "schwarzschild-black-holes",
      title: "Gravitational Lensing & Photon Sphere",
      summary: "Curved spacetime deflects light rays; at r = 1.5 r_s (photon sphere), light orbits unstably in circles.",
      difficulty: 2,
      prerequisites: ["bh.horizon"],
      related: ["bh.accretion"],
      meshes: ["bh-photon-sphere", "bh-horizon"],
      lessonIndex: 1,
      learningObjectives: ["Locate the photon sphere at 1.5 r_s", "Explain why distant stars appear warped around massive objects"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "practical"], requires3dId: true, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "bh.accretion": {
      id: "bh.accretion",
      topicId: "schwarzschild-black-holes",
      title: "Accretion Disk & ISCO",
      summary: "Infalling plasma spirals inward through a glowing disk down to the Innermost Stable Circular Orbit (ISCO at 3 r_s for Schwarzschild).",
      difficulty: 2,
      prerequisites: ["bh.horizon"],
      related: ["bh.orbits"],
      meshes: ["bh-accretion-disk"],
      lessonIndex: 2,
      learningObjectives: ["Explain why orbiting matter heats up via friction/magnetic stresses", "Identify the ISCO at 3 r_s"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "bh.orbits": {
      id: "bh.orbits",
      topicId: "schwarzschild-black-holes",
      title: "Spacetime Curvature & Orbital Capture",
      summary: "Far outside r_s, gravity behaves nearly identically to any object of equal mass M; capture happens only when angular momentum or periapsis drops near the critical boundary.",
      difficulty: 2,
      prerequisites: ["bh.horizon"],
      related: ["bh.accretion", "bh.time-dilation"],
      meshes: ["bh-spacetime-grid", "bh-probe"],
      lessonIndex: 3,
      learningObjectives: ["Dispel the 'cosmic vacuum cleaner' myth", "Predict whether a probe orbits, escapes, or is captured from radius & speed"],
      masteryCriteria: { minEvidence: 3, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "application"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "bh.time-dilation": {
      id: "bh.time-dilation",
      topicId: "schwarzschild-black-holes",
      title: "Gravitational Time Dilation",
      summary: "For a stationary clock at radius r > r_s, proper time ticks slower relative to a distant observer by √(1 − r_s / r).",
      difficulty: 3,
      prerequisites: ["bh.horizon", "bh.orbits"],
      related: ["bh.lensing"],
      meshes: ["bh-probe", "bh-horizon"],
      lessonIndex: 4,
      learningObjectives: ["Apply √(1 − r_s/r) qualitatively near r_s", "Distinguish proper local clock rate from distant-observer clock rate"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["reasoning", "application"], requires3dId: false, requiresReasoning: true },
      provenance: PROVENANCE_STD
    }
  };

  const curriculum = {
    id: "vexedus-physics-bh-v1",
    experienceId: "blackhole",
    title: "Relativity — Black Holes & Spacetime",
    difficultyLevels: ["foundation", "standard", "applied"],
    sequence: ["bh.horizon", "bh.lensing", "bh.accretion", "bh.orbits", "bh.time-dilation"],
    lessonConceptMap: [["bh.horizon"], ["bh.lensing"], ["bh.accretion"], ["bh.orbits"], ["bh.time-dilation"]],
    provenance: PROVENANCE_STD
  };

  const misconceptions = {
    "horizon-solid-surface": {
      id: "horizon-solid-surface",
      conceptId: "bh.horizon",
      label: "Treating the event horizon as a physical solid crust or wall",
      description: "The event horizon is a one-way causal boundary in spacetime geometry, not a tangible membrane or surface.",
      recommendedStrategy: "analogy"
    },
    "cosmic-vacuum-myth": {
      id: "cosmic-vacuum-myth",
      conceptId: "bh.orbits",
      label: "Assuming black holes suck in all distant objects regardless of mass/distance",
      description: "Replacing the Sun with a 1-solar-mass black hole leaves Earth's gravitational orbit completely unchanged!",
      recommendedStrategy: "worked-example"
    },
    "time-stops-for-traveler": {
      id: "time-stops-for-traveler",
      conceptId: "bh.time-dilation",
      label: "Thinking an infalling traveler feels their own wristwatch freeze",
      description: "A local observer always sees their own wristwatch tick normally; gravitational time dilation compares clocks at different potentials as seen from afar.",
      recommendedStrategy: "socratic"
    }
  };

  const instructionVariants = {
    "bh.horizon": {
      direct: "For a non-rotating, uncharged black hole, the Schwarzschild radius r_s = 2GM/c² defines the event horizon—the causal boundary beyond which all future light cones tilt inward.",
      analogy: "Think of a river waterfall where water flows faster than your fastest boat speed past a painted buoy line. The buoy line is not a brick wall—nothing hits it—yet once crossed, no boat can paddle upstream.",
      "demonstration-3d": "Double the Black Hole Mass slider in the 3D Lab from 10 M☉ to 40 M☉ and observe r_s scale linearly by 4×."
    },
    "bh.lensing": {
      direct: "Spacetime curvature deflects light paths passing near a black hole. At r = 1.5 r_s lies the unstable photon sphere where grazing photons can orbit before escaping or spiraling inward.",
      "demonstration-3d": "Tap the Photon Sphere ring (1.5 r_s) and rotate behind the accretion disk to inspect the curved light-ray trajectories."
    },
    "bh.accretion": {
      direct: "Matter with angular momentum cannot fall straight in; it flattens into an accretion disk heating up from viscous and magnetic friction down to the ISCO (3 r_s).",
      analogy: "Water spinning around a drain circles rapidly instead of dropping straight down—releasing gravitational energy as heat and light before plunging past 3 r_s."
    },
    "bh.orbits": {
      direct: "Gravity outside a spherical mass M depends only on M and radius r. Stable circular orbits exist outside 3 r_s; inside 3 r_s, perturbations cause rapid plunge.",
      "worked-example": "Example: A probe at r = 5.0 r_s with circular orbital velocity keeps orbiting smoothly—just like a planet around a star of equal mass. Only dipping below 3 r_s or slowing tangential speed causes plunge."
    },
    "bh.time-dilation": {
      direct: "A clock held stationary at radius r ticks at rate √(1 − r_s/r) relative to a clock far away. As r approaches r_s, distant observers see the stationary clock slow toward zero.",
      socratic: "If your probe hovers near r = 1.25 r_s where √(1 − 1/1.25) = 0.45, does the probe's onboard sensor feel slow—or does Earth observe its radio ticks stretched out?"
    }
  };

  const items = [
    {
      id: "bh-q-horizon-nature",
      conceptId: "bh.horizon",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 1,
      diagnostic: true,
      prompt: "What physically exists at a black hole's event horizon (r_s)?",
      options: [
        "A solid dark crust of compressed iron",
        "A causal spacetime boundary where escape velocity equals the speed of light",
        "A reflective glass shell trapping plasma",
        "The point where gravity suddenly drops to zero"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "horizon-solid-surface", 2: "horizon-solid-surface" },
      hint: "Does an astronaut crossing a very large event horizon hit a wall?",
      explanation: "The event horizon is a causal boundary in spacetime geometry, not a material surface."
    },
    {
      id: "bh-q-horizon-scale",
      conceptId: "bh.horizon",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      prompt: "Using r_s = 2GM / c², if a Schwarzschild black hole's mass M triples, what happens to its Schwarzschild radius r_s?",
      options: ["Stays the same", "Triples (3×)", "Increases ninefold (9×)", "Shrinks to one-third"],
      answer: 1,
      distractorMisconceptions: {},
      hint: "Look at the exponent on M in r_s = 2GM / c².",
      explanation: "Schwarzschild radius scales linearly with mass M."
    },
    {
      id: "bh-q-photon-3d",
      conceptId: "bh.lensing",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Identify the unstable spherical boundary at 1.5 r_s where grazing light can loop temporarily.",
      expectedMeshes: ["bh-photon-sphere"],
      hint: "Look just outside the black horizon sphere, inside the accretion disk.",
      explanation: "The photon sphere sits at r = 1.5 r_s around a Schwarzschild black hole."
    },
    {
      id: "bh-q-lensing-why",
      conceptId: "bh.lensing",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "Why do background stars appear displaced or smeared into arcs near a massive black hole?",
      options: [
        "Accretion dust acts as a glass magnifying lens",
        "Curved spacetime bends light paths passing near the black hole",
        "Stars physically accelerate around the camera",
        "Air in space refracts starlight"
      ],
      answer: 1,
      distractorMisconceptions: {},
      hint: "Light follows null geodesics through curved spacetime.",
      explanation: "Gravitational lensing bends light trajectories as they pass through curved spacetime."
    },
    {
      id: "bh-q-accretion-isco",
      conceptId: "bh.accretion",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 2,
      prompt: "Why does matter spiraling into a black hole form a glowing accretion disk instead of falling straight radially?",
      options: [
        "Conservation of angular momentum flattens infalling gas while friction heats it",
        "Light pressure freezes all particles at the horizon",
        "The event horizon magnetically repels every atom",
        "Gravity pulls only in the equatorial plane"
      ],
      answer: 0,
      distractorMisconceptions: {},
      hint: "Think about an ice skater or water circling a drain.",
      explanation: "Angular momentum forces infalling matter into orbit; internal friction heats the disk intensely."
    },
    {
      id: "bh-q-sun-myth",
      conceptId: "bh.orbits",
      format: "scenario",
      dimension: "conceptual",
      difficulty: 2,
      diagnostic: true,
      prompt: "If the Sun instantaneously collapsed into a 1-solar-mass black hole (same mass M, tiny radius), what would happen to Earth's orbit?",
      options: [
        "Earth would immediately be sucked inside the event horizon",
        "Earth's orbit would remain unchanged (though Earth would freeze without sunlight)",
        "Earth would fly outward into deep space",
        "Earth would reverse orbital direction"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "cosmic-vacuum-myth" },
      hint: "At 1 AU (150 million km), does external gravity depend on the Sun's radius or its total mass M?",
      explanation: "At Earth's distance, the gravitational field of a 1 M☉ black hole equals that of our 1 M☉ Sun."
    },
    {
      id: "bh-p-probe-isco",
      conceptId: "bh.orbits",
      format: "prediction",
      dimension: "application",
      difficulty: 2,
      prompt: "Prediction: You release a test probe at r = 2.2 r_s (inside the 3 r_s ISCO) with gentle tangential speed. What happens?",
      options: [
        "It holds a permanent stable circular orbit",
        "It spirals inward and crosses the event horizon",
        "It bounces elastically off the horizon",
        "It escapes straight outward at c"
      ],
      answer: 1,
      distractorMisconceptions: { 2: "horizon-solid-surface" },
      hint: "Check whether r = 2.2 r_s is inside or outside the Schwarzschild ISCO (3 r_s).",
      explanation: "Inside the ISCO (3 r_s), circular orbits are unstable and perturbations drive rapid inspiral."
    },
    {
      id: "bh-q-time-dilation",
      conceptId: "bh.time-dilation",
      format: "reasoning",
      dimension: "reasoning",
      difficulty: 3,
      prompt: "According to √(1 − r_s/r), how does a stationary clock hovering just outside r_s behave as observed from far away?",
      options: [
        "Its ticks appear dramatically slowed down relative to distant clocks",
        "Its ticks run infinitely fast compared to distant clocks",
        "Both local and distant clocks run at identical rates everywhere",
        "The hovering astronaut watches their own wristwatch stop"
      ],
      answer: 0,
      distractorMisconceptions: { 3: "time-stops-for-traveler" },
      hint: "Evaluate √(1 − r_s/r) as r gets very close to r_s.",
      explanation: "As r → r_s, √(1 − r_s/r) approaches 0, so distant observers measure extreme slowing of stationary clocks near the horizon."
    },
    {
      id: "bh-wr-time-dilation",
      conceptId: "bh.time-dilation",
      format: "written-reasoning",
      dimension: "application",
      difficulty: 3,
      prompt: "Explain why two identical probes—one far away and one hovering at r = 1.25 r_s—disagree on elapsed time.",
      rubricKeywords: [
        { group: "gravity", terms: ["gravity", "gravitational", "potential", "spacetime", "curved", "mass"], weight: 0.35 },
        { group: "ratio", terms: ["slower", "slow", "dilation", "radius", "horizon", "1.25", "sqrt"], weight: 0.40 },
        { group: "observer", terms: ["distant", "far", "observer", "relative", "local", "compare"], weight: 0.25 }
      ],
      hint: "Mention deeper gravitational potential / curved spacetime slowing clock rate √(1 − r_s/r) relative to a distant observer.",
      explanation: "Deeper inside curved spacetime (closer to r_s), the factor √(1 − r_s/r) shrinks, so a distant observer measures the hovering clock ticking slower than their own.",
      limitation: "Evaluated locally with rubric keyword matching (not semantic AI grading)."
    }
  ];

  const defaultQuizIds = [
    "bh-q-horizon-nature",
    "bh-q-horizon-scale",
    "bh-q-lensing-why",
    "bh-q-accretion-isco",
    "bh-q-sun-myth",
    "bh-q-time-dilation"
  ];

  return {
    VERIFIED_ENTITIES,
    domains,
    subjects,
    topics,
    concepts,
    curriculum,
    misconceptions,
    instructionVariants,
    items,
    defaultQuizIds,
    getConcept(id) { return concepts[id] || null; },
    getItemsForConcept(cid) { return items.filter((it) => it.conceptId === cid); },
    getItem(id) { return items.find((it) => it.id === id) || null; },
    getInstruction(cid, strategy) {
      const bank = instructionVariants[cid];
      if (!bank) return null;
      if (strategy && bank[strategy]) return { strategy, text: bank[strategy] };
      const k = Object.keys(bank)[0];
      return k ? { strategy: k, text: bank[k] } : null;
    }
  };
});
