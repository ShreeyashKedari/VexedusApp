/* ==========================================================================
   NeuroSync — Knowledge & Curriculum Intelligence Pack: Chemistry
   Covers VSEPR Molecular Geometry, Polarity, Activation Energy & Catalysis.
   Simplified educational reaction kinetics & classical ball-and-stick/orbital models.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncChemistryKnowledge = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PROVENANCE_STD = {
    source: "General Chemistry — VSEPR Theory & Collision Kinetics (VEXEDUS Authored)",
    license: "Original VEXEDUS educational content",
    verified: false,
    note: "3D ball-and-stick bonds and kinetic collision spheres are simplified educational models, not ab-initio quantum wavefunctions."
  };

  const VERIFIED_ENTITIES = [
    "chem-central-atom",
    "chem-outer-atom",
    "chem-covalent-bond",
    "chem-lone-pair",
    "chem-reaction-chamber"
  ];

  const domains = {
    chemistry: { id: "chemistry", title: "Chemical Sciences", subjects: ["general-chemistry"] }
  };

  const subjects = {
    "general-chemistry": { id: "general-chemistry", domainId: "chemistry", title: "Molecular Structure & Kinetics", topics: ["vsepr-and-reactions"] }
  };

  const topics = {
    "vsepr-and-reactions": {
      id: "vsepr-and-reactions",
      subjectId: "general-chemistry",
      title: "VSEPR Shapes, Polarity & Reaction Energy",
      conceptIds: ["chem.vsepr-shape", "chem.lone-pairs", "chem.polarity", "chem.activation-energy", "chem.catalysis"]
    }
  };

  const concepts = {
    "chem.vsepr-shape": {
      id: "chem.vsepr-shape",
      topicId: "vsepr-and-reactions",
      title: "Valence Electron Pair Repulsion (VSEPR)",
      summary: "Electron regions around a central atom repel each other in 3D space, creating predictable angles (180° linear, 109.5° tetrahedral).",
      difficulty: 1,
      prerequisites: [],
      related: ["chem.lone-pairs", "chem.polarity"],
      meshes: ["chem-central-atom", "chem-covalent-bond"],
      lessonIndex: 0,
      learningObjectives: ["Identify linear vs tetrahedral 3D bond geometry", "Explain why 3D repulsion beats flat 2D Lewis drawings"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["recall", "conceptual"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "chem.lone-pairs": {
      id: "chem.lone-pairs",
      topicId: "vsepr-and-reactions",
      title: "Lone-Pair Electron Repulsion",
      summary: "Non-bonding lone pairs occupy more angular space than shared bonds, compressing H₂O to 104.5° (bent) and NH₃ to 107°.",
      difficulty: 2,
      prerequisites: ["chem.vsepr-shape"],
      related: ["chem.polarity"],
      meshes: ["chem-lone-pair", "chem-central-atom"],
      lessonIndex: 1,
      learningObjectives: ["Predict why H₂O is bent rather than 180° linear", "Locate lone-pair orbitals on the 3D molecule"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "practical"], requires3dId: true, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "chem.polarity": {
      id: "chem.polarity",
      topicId: "vsepr-and-reactions",
      title: "Symmetry & Molecular Polarity",
      summary: "A molecule is polar when polar bond dipoles do not cancel symmetrically (H₂O is polar; symmetric CO₂ and CH₄ are nonpolar).",
      difficulty: 2,
      prerequisites: ["chem.vsepr-shape", "chem.lone-pairs"],
      related: [],
      meshes: ["chem-outer-atom", "chem-covalent-bond"],
      lessonIndex: 2,
      learningObjectives: ["Compare asymmetric H₂O against symmetric CO₂", "Distinguish polar bonds from net molecular polarity"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "reasoning"], requires3dId: false, requiresReasoning: true },
      provenance: PROVENANCE_STD
    },
    "chem.activation-energy": {
      id: "chem.activation-energy",
      topicId: "vsepr-and-reactions",
      title: "Collision Theory & Activation Energy",
      summary: "Reactant collisions only form products when colliding molecules carry enough kinetic energy (≥ E_a) and proper orientation to break old bonds.",
      difficulty: 2,
      prerequisites: ["chem.vsepr-shape"],
      related: ["chem.catalysis"],
      meshes: ["chem-reaction-chamber"],
      lessonIndex: 3,
      learningObjectives: ["Explain why higher temperature boosts successful collision fraction", "Connect bond breaking to activation energy E_a"],
      masteryCriteria: { minEvidence: 3, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["conceptual", "application"], requires3dId: false, requiresReasoning: false },
      provenance: PROVENANCE_STD
    },
    "chem.catalysis": {
      id: "chem.catalysis",
      topicId: "vsepr-and-reactions",
      title: "Catalysts & Reaction Pathways",
      summary: "A catalyst speeds up a reaction by providing an alternative pathway with lower activation energy E_a, without being consumed.",
      difficulty: 3,
      prerequisites: ["chem.activation-energy"],
      related: [],
      meshes: ["chem-reaction-chamber"],
      lessonIndex: 4,
      learningObjectives: ["Explain how catalysts increase reaction rate without raising temperature", "Avoid the misconception that catalysts are consumed or change final ΔH"],
      masteryCriteria: { minEvidence: 2, minIndependent: 2, minAccuracy: 0.75, requiredDimensions: ["reasoning", "application"], requires3dId: false, requiresReasoning: true },
      provenance: PROVENANCE_STD
    }
  };

  const curriculum = {
    id: "vexedus-chemistry-v1",
    experienceId: "chemistry",
    title: "Chemistry — Molecular Geometry & Kinetics",
    difficultyLevels: ["foundation", "standard", "applied"],
    sequence: ["chem.vsepr-shape", "chem.lone-pairs", "chem.polarity", "chem.activation-energy", "chem.catalysis"],
    lessonConceptMap: [["chem.vsepr-shape"], ["chem.lone-pairs"], ["chem.polarity"], ["chem.activation-energy"], ["chem.catalysis"]],
    provenance: PROVENANCE_STD
  };

  const misconceptions = {
    "water-is-linear": {
      id: "water-is-linear",
      conceptId: "chem.lone-pairs",
      label: "Assuming H₂O is linear (180°) because H–O–H has two outer atoms",
      description: "Two unseen lone pairs on oxygen repel the O–H bonds downward into a 104.5° bent shape.",
      recommendedStrategy: "demonstration-3d"
    },
    "polar-bonds-always-polar-molecule": {
      id: "polar-bonds-always-polar-molecule",
      conceptId: "chem.polarity",
      label: "Assuming any molecule with polar bonds must be polar overall",
      description: "In CO₂, two strong C=O bond dipoles point 180° apart and cancel out completely.",
      recommendedStrategy: "worked-example"
    },
    "catalyst-consumed-or-yield": {
      id: "catalyst-consumed-or-yield",
      conceptId: "chem.catalysis",
      label: "Thinking catalysts get used up or supply extra energy to increase equilibrium yield",
      description: "Catalysts lower the activation energy barrier by offering an alternate surface/pathway and emerge chemically unchanged.",
      recommendedStrategy: "analogy"
    }
  };

  const instructionVariants = {
    "chem.vsepr-shape": {
      direct: "Negatively charged electron clouds around a central atom push as far apart in 3D as geometry allows: 2 regions give 180° linear (CO₂); 4 regions give 109.5° tetrahedral (CH₄).",
      "demonstration-3d": "Switch between CO₂ and CH₄ in the 3D Molecule Lab and drag around all three axes to see why tetrahedral angles beat 90° flat squares."
    },
    "chem.lone-pairs": {
      direct: "Lone pairs belong to one nucleus, so their electron clouds spread wider and push bonding pairs closer together—shrinking CH₄'s 109.5° down to 107° in NH₃ and 104.5° in H₂O.",
      "demonstration-3d": "Turn Lone Pairs ON while inspecting H₂O in the 3D Lab—the two translucent violet electron lobes visibly occupy the top of the tetrahedron, forcing the hydrogens into a bent 104.5° V-shape."
    },
    "chem.polarity": {
      direct: "Net dipole moment equals the 3D vector sum of individual bond polarities. Symmetric geometries cancel equal pulls; bent or pyramidal shapes leave a net charged pole.",
      "worked-example": "Compare CO₂ vs H₂O: O=C=O pulls equally left and right (+x and −x cancel → nonpolar). Bent H₂O has both O–H dipoles pointing upward toward oxygen → strong net dipole!"
    },
    "chem.activation-energy": {
      direct: "Molecules bounce constantly, yet react only if collision energy meets or exceeds the activation barrier E_a needed to stretch and break existing bonds.",
      "demonstration-3d": "Open the Reaction Chamber trial and slide Temperature from 300 K up to 950 K to watch fast collisions turn into H₂O."
    },
    "chem.catalysis": {
      direct: "A catalyst lowers activation energy E_a by offering an alternate mechanism (such as holding reactants on a surface), accelerating the reaction without being consumed.",
      analogy: "Think of digging a tunnel through a mountain pass instead of climbing the peak. The starting and ending altitudes (ΔH) stay identical, yet far more travelers cross per minute!"
    }
  };

  const items = [
    {
      id: "chem-q-vsepr-tetra",
      conceptId: "chem.vsepr-shape",
      format: "mcq",
      dimension: "recall",
      difficulty: 1,
      diagnostic: true,
      prompt: "Why does methane (CH₄) adopt a 109.5° tetrahedral 3D shape instead of a flat 90° cross?",
      options: [
        "Gravity pulls three hydrogens downward",
        "Four electron bonding regions maximize distance in 3D space at 109.5°",
        "Carbon atoms can only bond at 90° on Earth",
        "Hydrogen atoms attract each other tightly"
      ],
      answer: 1,
      distractorMisconceptions: {},
      hint: "Think about spacing 4 points as far apart on a sphere, not a flat page.",
      explanation: "Maximizing 3D separation between four electron domains places them at tetrahedral 109.5° corners."
    },
    {
      id: "chem-q-water-shape",
      conceptId: "chem.lone-pairs",
      format: "mcq",
      dimension: "conceptual",
      difficulty: 2,
      diagnostic: true,
      prompt: "Why is a water molecule (H₂O) bent (~104.5°) instead of straight (180°) like CO₂?",
      options: [
        "Hydrogen atoms are heavier than oxygen",
        "Oxygen carries two unshared lone pairs that repel the O–H bonds downward",
        "Water molecules always contain triple bonds",
        "Hydrogen forms ionic crystals at room temperature"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "water-is-linear", 2: "water-is-linear" },
      hint: "Count the electron pairs on the central oxygen atom—not just the two bonds.",
      explanation: "Oxygen has 2 bonding pairs + 2 lone pairs; lone-pair repulsion compresses the H–O–H angle to 104.5°."
    },
    {
      id: "chem-id-lone-pair",
      conceptId: "chem.lone-pairs",
      format: "interactive-3d-id",
      dimension: "practical",
      difficulty: 2,
      prompt: "Identify the component in the 3D molecule that represents unshared valence electrons compressing bond angles.",
      expectedMeshes: ["chem-lone-pair"],
      hint: "Look for the translucent electron cloud lobe attached only to the central atom.",
      explanation: "Lone-pair lobes represent non-bonding electron domains on oxygen or nitrogen."
    },
    {
      id: "chem-q-polarity-co2",
      conceptId: "chem.polarity",
      format: "scenario",
      dimension: "reasoning",
      difficulty: 2,
      diagnostic: true,
      prompt: "Both C=O bonds in CO₂ are strongly polar, yet CO₂ gas as a whole is nonpolar. Why?",
      options: [
        "Carbon has higher electronegativity than oxygen",
        "Its 180° linear symmetry causes the two equal opposite bond dipoles to cancel",
        "Double bonds never create polarity",
        "CO₂ absorbs electrons from surrounding air"
      ],
      answer: 1,
      distractorMisconceptions: { 2: "polar-bonds-always-polar-molecule" },
      hint: "Add two equal arrows pointing 180° in opposite directions.",
      explanation: "Linear symmetry cancels both opposing C=O dipoles, yielding zero net molecular dipole."
    },
    {
      id: "chem-p-temp-collision",
      conceptId: "chem.activation-energy",
      format: "prediction",
      dimension: "application",
      difficulty: 2,
      prompt: "Prediction: In the 2H₂ + O₂ reaction chamber at 320 K (far below ignition), almost no product forms. Raising Temperature to 900 K increases rate primarily because:",
      options: [
        "A much larger fraction of collisions exceed activation energy E_a",
        "The molecules shrink to half their atomic radius",
        "Activation energy barrier increases proportionally",
        "Oxygen turns into helium"
      ],
      answer: 0,
      distractorMisconceptions: {},
      hint: "Think about kinetic energy distribution vs the threshold E_a.",
      explanation: "Higher temperature dramatically expands the population of molecules colliding with energy ≥ E_a."
    },
    {
      id: "chem-q-catalyst",
      conceptId: "chem.catalysis",
      format: "reasoning",
      dimension: "reasoning",
      difficulty: 3,
      diagnostic: true,
      prompt: "How does a platinum catalyst accelerate 2H₂ + O₂ → 2H₂O at lower temperatures?",
      options: [
        "It gets burned up as extra fuel to heat the chamber",
        "It provides an alternative reaction pathway with a lower activation energy E_a without being consumed",
        "It changes the chemical formula of water",
        "It increases the energy barrier so molecules bounce harder"
      ],
      answer: 1,
      distractorMisconceptions: { 0: "catalyst-consumed-or-yield", 3: "catalyst-consumed-or-yield" },
      hint: "Compare climbing over a mountain pass versus taking a tunnel.",
      explanation: "A catalyst lowers activation energy E_a via an alternate mechanism and remains unconsumed at the end."
    },
    {
      id: "chem-wr-polarity",
      conceptId: "chem.polarity",
      format: "written-reasoning",
      dimension: "conceptual",
      difficulty: 3,
      prompt: "Why is H₂O a polar molecule while CO₂ is nonpolar, even though both contain 3 atoms?",
      rubricKeywords: [
        { group: "geometry", terms: ["bent", "linear", "180", "104", "lone pair", "shape", "symmetry"], weight: 0.45 },
        { group: "dipoles", terms: ["dipole", "cancel", "pull", "opposite", "net"], weight: 0.35 },
        { group: "electrons", terms: ["electronegative", "oxygen", "charge", "polar"], weight: 0.20 }
      ],
      hint: "Contrast CO₂'s symmetric 180° linear geometry (dipoles cancel) with H₂O's bent shape from lone pairs.",
      explanation: "CO₂ is 180° linear so its opposing C=O dipoles cancel; H₂O is bent (104.5°) due to lone pairs so its dipoles reinforce into a net dipole.",
      limitation: "Evaluated locally with rubric keyword matching (not semantic AI grading)."
    }
  ];

  const defaultQuizIds = [
    "chem-q-vsepr-tetra",
    "chem-q-water-shape",
    "chem-q-polarity-co2",
    "chem-p-temp-collision",
    "chem-q-catalyst"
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
