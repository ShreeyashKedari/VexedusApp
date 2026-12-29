/* ==========================================================================
   NeuroSync — Education Governance Intelligence (Foundation v1.0)
   Handles role boundaries, content provenance verification, evidence
   integrity digests, input sanitization, corrections, and privacy controls.
   Runs locally with zero cloud or account dependencies.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncGovernance = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const ROLES = {
    learner: {
      label: "Learner",
      permissions: ["read:content", "write:own-evidence", "read:own-model", "write:own-correction", "export:own-data", "delete:own-data"]
    },
    educator: {
      label: "Educator",
      permissions: ["read:content", "read:assigned-model", "write:review-note", "verify:subjective-assessment"]
    },
    guardian: {
      label: "Guardian",
      permissions: ["read:assigned-summary", "manage:privacy-settings", "export:child-data", "delete:child-data"]
    },
    institution: {
      label: "Institution",
      permissions: ["read:cohort-aggregate", "manage:curriculum-assignment"]
    },
    "curriculum-authority": {
      label: "Curriculum Authority",
      permissions: ["read:content", "approve:curriculum", "approve:competency-criteria"]
    },
    assessor: {
      label: "Assessor",
      permissions: ["read:content", "read:assigned-evidence", "verify:subjective-assessment"]
    },
    creator: {
      label: "Content Creator",
      permissions: ["read:content", "draft:content", "attach:provenance"]
    },
    admin: {
      label: "System Administrator",
      permissions: ["audit:integrity", "manage:policy"]
    }
  };

  const ALLOWED_EVENT_TYPES = new Set([
    "lesson.opened",
    "structure.inspected",
    "blood-route.step-explored",
    "simulation.explored",
    "vr.session-entered",
    "vr.session-completed",
    "hint.requested",
    "explanation.revisited",
    "strategy.switched",
    "assessment.submitted",
    "assessment.corrected",
    "identification.submitted",
    "prediction.submitted",
    "experiment.completed",
    "reasoning.submitted",
    "confidence.reported",
    "intervention.delivered",
    "intervention.verified",
    "revision.completed",
    "evidence.contested"
  ]);

  const ALLOWED_DATA_CLASSES = new Set(["minimal-educational"]);

  function hasPermission(role, permission) {
    const def = ROLES[role];
    return !!(def && def.permissions.includes(permission));
  }

  // Deterministic FNV-1a 32-bit digest for local tamper/corruption detection.
  // Note: NOT a cryptographic signature; documented as a local integrity check.
  function computeDigest(payload) {
    const text = typeof payload === "string" ? payload : stableStringify(payload);
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return "fnv1a-" + (hash >>> 0).toString(16).padStart(8, "0");
  }

  function stableStringify(obj) {
    if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
    if (Array.isArray(obj)) return "[" + obj.map(stableStringify).join(",") + "]";
    const keys = Object.keys(obj).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",") + "}";
  }

  function sanitizeOutcome(raw) {
    if (!raw || typeof raw !== "object") return {};
    const out = {};
    const scalarKeys = [
      "correct", "isIndependent", "dimension", "itemId", "selectedIndex",
      "selectedMesh", "expectedMesh", "strategy", "interventionId",
      "misconceptionId", "hintUsed", "confidence", "score", "note",
      "targetEventId", "reviewRequired", "evaluationMethod", "limitation",
      "lessonIndex", "durationMs", "responseExcerpt", "matchedTerms"
    ];
    for (let i = 0; i < scalarKeys.length; i++) {
      const k = scalarKeys[i];
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      const v = raw[k];
      if (v === undefined) continue;
      if (typeof v === "string") out[k] = v.slice(0, 280);
      else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
      else if (typeof v === "boolean" || v === null) out[k] = v;
      else if (Array.isArray(v)) out[k] = v.slice(0, 12).map((x) => (typeof x === "string" ? x.slice(0, 80) : x));
    }
    return out;
  }

  function validateEvent(raw, learnerId, nowMs) {
    if (!raw || typeof raw !== "object") {
      return { ok: false, error: "Event must be an object" };
    }
    if (!ALLOWED_EVENT_TYPES.has(raw.type)) {
      return { ok: false, error: "Disallowed event type: " + String(raw.type) };
    }
    const ts = typeof raw.timestamp === "number" && Number.isFinite(raw.timestamp)
      ? raw.timestamp
      : (typeof nowMs === "number" ? nowMs : Date.now());
    const event = {
      id: typeof raw.id === "string" && raw.id ? raw.id.slice(0, 64) : ("ev_" + ts.toString(36) + "_" + Math.floor(Math.random() * 0xffff).toString(36)),
      learnerId: String(raw.learnerId || learnerId || "local-learner").slice(0, 64),
      conceptId: raw.conceptId ? String(raw.conceptId).slice(0, 80) : null,
      activityId: raw.activityId ? String(raw.activityId).slice(0, 80) : null,
      type: raw.type,
      timestamp: ts,
      outcome: sanitizeOutcome(raw.outcome),
      context: {
        mode: raw.context && raw.context.mode ? String(raw.context.mode).slice(0, 32) : "standard",
        difficulty: raw.context && raw.context.difficulty ? String(raw.context.difficulty).slice(0, 24) : "standard",
        dataClass: "minimal-educational"
      },
      provenance: {
        source: raw.provenance && raw.provenance.source ? String(raw.provenance.source).slice(0, 64) : "vexedus-app",
        version: raw.provenance && raw.provenance.version ? String(raw.provenance.version).slice(0, 24) : "1.0",
        automated: !!(raw.provenance && raw.provenance.automated)
      }
    };
    event.integrity = computeDigest({
      id: event.id,
      learnerId: event.learnerId,
      conceptId: event.conceptId,
      activityId: event.activityId,
      type: event.type,
      timestamp: event.timestamp,
      outcome: event.outcome
    });
    return { ok: true, event };
  }

  function verifyEventIntegrity(event) {
    if (!event || typeof event !== "object" || !event.integrity) return false;
    const expected = computeDigest({
      id: event.id,
      learnerId: event.learnerId,
      conceptId: event.conceptId,
      activityId: event.activityId,
      type: event.type,
      timestamp: event.timestamp,
      outcome: event.outcome
    });
    return event.integrity === expected;
  }

  function verifyContentProvenance(item) {
    return !!(
      item &&
      item.provenance &&
      typeof item.provenance.source === "string" &&
      item.provenance.source.trim().length > 0 &&
      typeof item.provenance.license === "string" &&
      item.provenance.license.trim().length > 0
    );
  }

  function getPrivacyPolicy() {
    return {
      storage: "on-device-only",
      cloudSync: false,
      childSafeDefaults: true,
      allowedDataClasses: Array.from(ALLOWED_DATA_CLASSES),
      excludedData: ["location", "contacts", "biometrics", "camera", "microphone", "continuous-keystroke-surveillance"],
      integrityNote: "Events carry FNV-1a integrity digests for local corruption/tamper detection (not cryptographic signing).",
      roles: Object.keys(ROLES)
    };
  }

  return {
    ROLES,
    ALLOWED_EVENT_TYPES,
    hasPermission,
    computeDigest,
    validateEvent,
    verifyEventIntegrity,
    verifyContentProvenance,
    getPrivacyPolicy
  };
});
