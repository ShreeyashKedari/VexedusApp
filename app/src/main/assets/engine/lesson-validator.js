/* ==========================================================================
   VEXEDUS Universal Lesson & Experience Definition Validator (v1.5)
   Validates structured experience configs before runtime mounting so missing
   assets, invalid camera/stage specs, or missing scientific provenance
   surface clear diagnostic errors instead of silent runtime failures.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusLessonValidator = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const VALID_SCIENTIFIC_CLASSIFICATIONS = new Set([
    "anatomical-mesh-simplified-dynamics",
    "validated-math-visual-approximation",
    "simplified-educational-simulation",
    "conceptual-visualization",
    "historical-procedural-reconstruction"
  ]);

  function validateExperience(def) {
    const errors = [];
    const warnings = [];
    if (!def || typeof def !== "object") {
      return { valid: false, errors: ["Experience definition must be an object"], warnings };
    }

    if (!def.id || typeof def.id !== "string") errors.push("Missing experience id");
    if (!def.title || typeof def.title !== "string") errors.push("Missing experience title");
    if (!def.subject || typeof def.subject !== "string") errors.push("Missing subject domain");
    if (!def.environment || typeof def.environment.type !== "string") {
      errors.push("Missing environment.type specification");
    }
    if (!def.scientificDisclosure || typeof def.scientificDisclosure.classification !== "string") {
      errors.push("Missing scientificDisclosure.classification");
    } else if (!VALID_SCIENTIFIC_CLASSIFICATIONS.has(def.scientificDisclosure.classification)) {
      warnings.push("Unrecognized scientific classification: " + def.scientificDisclosure.classification);
    }

    if (!Array.isArray(def.stages) || def.stages.length === 0) {
      errors.push("Experience must define at least one stage");
    } else {
      def.stages.forEach((st, idx) => {
        if (!st || typeof st !== "object") {
          errors.push("Stage " + idx + " is not an object");
          return;
        }
        if (!st.title || typeof st.title !== "string") errors.push("Stage " + idx + " missing title");
        if (!st.text || typeof st.text !== "string") errors.push("Stage " + idx + " missing text");
        if (!st.voice || typeof st.voice !== "string") warnings.push("Stage " + idx + " has no voice narration script");
        if (st.cameraPose) {
          if (!Array.isArray(st.cameraPose.pos) || st.cameraPose.pos.length !== 3) {
            errors.push("Stage " + idx + " cameraPose.pos must be [x,y,z]");
          }
          if (!Array.isArray(st.cameraPose.target) || st.cameraPose.target.length !== 3) {
            errors.push("Stage " + idx + " cameraPose.target must be [x,y,z]");
          }
        }
      });
    }

    if (Array.isArray(def.assets)) {
      def.assets.forEach((asset, i) => {
        if (!asset || !asset.kind) errors.push("Asset " + i + " missing kind");
        if (asset && asset.kind === "glb" && !asset.url) errors.push("GLB asset " + i + " missing url");
      });
    }

    if (def.simulation && def.simulation.params) {
      Object.keys(def.simulation.params).forEach((k) => {
        const p = def.simulation.params[k];
        if (p.type === "range" && (typeof p.min !== "number" || typeof p.max !== "number" || p.min >= p.max)) {
          errors.push("Simulation param '" + k + "' has invalid min/max range");
        }
      });
    }

    if (Array.isArray(def.cinematicSequence)) {
      const seen = new Set();
      const validCam = new Set([
        "approach", "orbit", "trackTarget", "dolly", "zoom",
        "establishing", "closeUp", "flyThrough", "interpolate", "focus"
      ]);
      def.cinematicSequence.forEach((cue, i) => {
        if (!cue || typeof cue !== "object") {
          errors.push("Cinematic cue " + i + " must be an object");
          return;
        }
        if (!cue.id || typeof cue.id !== "string") errors.push("Cinematic cue " + i + " missing id");
        else if (seen.has(cue.id)) errors.push("Duplicate cinematic cue id: " + cue.id);
        else seen.add(cue.id);
        if (cue.camera && (!cue.camera.action || !validCam.has(cue.camera.action))) {
          errors.push("Cinematic cue '" + (cue.id || i) + "' has invalid camera action");
        }
        if (cue.trigger === "event" && !cue.triggerEvent) {
          errors.push("Cinematic cue '" + (cue.id || i) + "' missing triggerEvent");
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  return {
    VALID_SCIENTIFIC_CLASSIFICATIONS,
    validateExperience
  };
});
