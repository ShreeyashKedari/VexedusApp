/* ==========================================================================
   NeuroSync — Learner Development Intelligence (Foundation v1.0)
   Maintains an evidence-based, evolving learner state per competency.
   - Separates demonstrated mastery from inferred estimate & self-confidence.
   - Represents insufficient evidence explicitly (never fakes certainty).
   - Never collapses a learner into a single IQ score or permanent label.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.NeuroSyncLearnerModel = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SCHEMA_VERSION = 1;
  const DIMENSIONS = ["recall", "conceptual", "reasoning", "application", "practical", "retention", "transfer"];
  const STAGES = ["unassessed", "introduced", "developing", "competent", "proficient", "advanced"];
  const HOUR_MS = 3600 * 1000;
  const DEFAULT_REVIEW_HOURS = 72; // 3 days before retention check becomes due
  const MAX_EVENTS = 400;

  function createEmptyDimension() {
    return { attempts: 0, correct: 0, lastAt: null, score: null };
  }

  function createEmptyCompetency(conceptId) {
    const dims = {};
    for (let i = 0; i < DIMENSIONS.length; i++) dims[DIMENSIONS[i]] = createEmptyDimension();
    return {
      conceptId,
      introducedAt: null,
      explorations: 0,          // Activity counter — NEVER treated as mastery!
      evidenceCount: 0,         // Count of valid evaluative evidence items
      independentCount: 0,      // Correct or evaluated without hints
      hintAssistedCount: 0,
      hintRequests: 0,
      strategyHistory: [],
      dimensions: dims,
      demonstratedMastery: false,
      inferredEstimate: null,   // null when insufficient evidence
      uncertainty: 1.0,         // 1.0 = complete uncertainty; decreases with diverse independent evidence
      selfConfidenceSum: 0,
      selfConfidenceCount: 0,
      selfConfidenceAvg: null,  // Strictly separate from mastery
      stage: "unassessed",
      misconceptions: [],
      prerequisiteStatus: "unknown",
      lastAssessmentAt: null,
      retention: {
        status: "none",         // "none" | "fresh" | "due" | "overdue" | "verified"
        lastEvidenceAt: null,
        nextReviewAt: null,
        intervalHours: DEFAULT_REVIEW_HOURS,
        decayFactor: 1.0
      },
      lastRecommendation: null
    };
  }

  function createInitialState(learnerId, knowledge) {
    const competencies = {};
    if (knowledge && knowledge.concepts) {
      Object.keys(knowledge.concepts).forEach((cid) => {
        competencies[cid] = createEmptyCompetency(cid);
      });
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      learnerId: learnerId || "local-learner",
      createdAt: Date.now(),
      lastUpdated: Date.now(),
      competencies,
      events: [],
      interventions: [],
      corrections: [],
      revisions: []
    };
  }

  function recoverState(raw, learnerId, knowledge) {
    const fresh = createInitialState(learnerId, knowledge);
    if (!raw || typeof raw !== "object") return fresh;
    if (raw.schemaVersion !== SCHEMA_VERSION) return fresh;
    const state = {
      schemaVersion: SCHEMA_VERSION,
      learnerId: typeof raw.learnerId === "string" && raw.learnerId ? raw.learnerId : fresh.learnerId,
      createdAt: typeof raw.createdAt === "number" ? raw.createdAt : fresh.createdAt,
      lastUpdated: typeof raw.lastUpdated === "number" ? raw.lastUpdated : fresh.lastUpdated,
      competencies: {},
      events: Array.isArray(raw.events) ? raw.events.slice(-MAX_EVENTS) : [],
      interventions: Array.isArray(raw.interventions) ? raw.interventions.slice(-120) : [],
      corrections: Array.isArray(raw.corrections) ? raw.corrections.slice(-100) : [],
      revisions: Array.isArray(raw.revisions) ? raw.revisions.slice(-100) : []
    };

    const rawComps = raw.competencies && typeof raw.competencies === "object" ? raw.competencies : {};
    const ids = new Set(Object.keys(fresh.competencies).concat(Object.keys(rawComps)));
    ids.forEach((cid) => {
      const base = createEmptyCompetency(cid);
      const src = rawComps[cid];
      if (!src || typeof src !== "object") {
        state.competencies[cid] = base;
        return;
      }
      Object.assign(base, src, { conceptId: cid });
      base.dimensions = {};
      DIMENSIONS.forEach((d) => {
        const sDim = src.dimensions && src.dimensions[d];
        base.dimensions[d] = sDim && typeof sDim === "object"
          ? {
              attempts: Number(sDim.attempts) || 0,
              correct: Number(sDim.correct) || 0,
              lastAt: typeof sDim.lastAt === "number" ? sDim.lastAt : null,
              score: typeof sDim.score === "number" ? sDim.score : null
            }
          : createEmptyDimension();
      });
      base.misconceptions = Array.isArray(src.misconceptions) ? src.misconceptions : [];
      base.strategyHistory = Array.isArray(src.strategyHistory) ? src.strategyHistory.slice(-20) : [];
      base.retention = Object.assign(
        { status: "none", lastEvidenceAt: null, nextReviewAt: null, intervalHours: DEFAULT_REVIEW_HOURS, decayFactor: 1.0 },
        src.retention && typeof src.retention === "object" ? src.retention : {}
      );
      state.competencies[cid] = base;
    });
    return state;
  }

  function ensureCompetency(state, conceptId) {
    if (!state.competencies[conceptId]) {
      state.competencies[conceptId] = createEmptyCompetency(conceptId);
    }
    return state.competencies[conceptId];
  }

  function weightedAccuracy(comp) {
    let totalW = 0;
    let totalScore = 0;
    const weights = {
      recall: 0.7,
      conceptual: 1.0,
      reasoning: 1.25,
      application: 1.2,
      practical: 1.15,
      retention: 1.2,
      transfer: 1.3
    };
    DIMENSIONS.forEach((d) => {
      const dim = comp.dimensions[d];
      if (!dim || dim.attempts === 0) return;
      const w = (weights[d] || 1) * Math.min(dim.attempts, 4);
      totalW += w;
      totalScore += w * (dim.correct / dim.attempts);
    });
    return totalW > 0 ? totalScore / totalW : null;
  }

  function updateRetentionStatus(comp, nowMs) {
    const ret = comp.retention;
    if (!ret.lastEvidenceAt || comp.evidenceCount === 0) {
      ret.status = "none";
      ret.decayFactor = 1.0;
      return;
    }
    const elapsedHours = Math.max(0, (nowMs - ret.lastEvidenceAt) / HOUR_MS);
    const interval = ret.intervalHours || DEFAULT_REVIEW_HOURS;
    if (elapsedHours >= interval * 2) {
      ret.status = "overdue";
      ret.decayFactor = 0.72;
    } else if (elapsedHours >= interval) {
      ret.status = "due";
      ret.decayFactor = 0.86;
    } else if (ret.status === "verified") {
      ret.decayFactor = 1.0;
    } else {
      ret.status = "fresh";
      ret.decayFactor = 1.0;
    }
    ret.nextReviewAt = ret.lastEvidenceAt + interval * HOUR_MS;
  }

  function hasActiveMisconception(comp) {
    return comp.misconceptions.some((m) => !m.resolved);
  }

  function evaluateStageAndMastery(comp, conceptDef, nowMs) {
    updateRetentionStatus(comp, nowMs);
    const criteria = (conceptDef && conceptDef.masteryCriteria) || {
      minEvidence: 2,
      minIndependent: 2,
      minAccuracy: 0.75,
      requiredDimensions: ["recall"],
      requires3dId: false,
      requiresReasoning: false
    };

    const rawAcc = weightedAccuracy(comp);
    if (comp.evidenceCount === 0 || rawAcc === null) {
      comp.inferredEstimate = null;
      comp.uncertainty = 1.0;
      comp.demonstratedMastery = false;
      comp.stage = comp.introducedAt ? "introduced" : "unassessed";
      return;
    }

    // Count distinct evaluated dimensions
    const coveredDims = DIMENSIONS.filter((d) => comp.dimensions[d].attempts > 0);
    const diversityBonus = Math.min(0.28, coveredDims.length * 0.08);
    const evidenceDrop = Math.min(0.45, comp.evidenceCount * 0.11);
    const miscPenalty = hasActiveMisconception(comp) ? 0.16 : 0;
    const retentionPenalty = comp.retention.status === "overdue" ? 0.16 : comp.retention.status === "due" ? 0.08 : 0;

    comp.inferredEstimate = Number(Math.max(0, Math.min(1, rawAcc * comp.retention.decayFactor)).toFixed(3));
    comp.uncertainty = Number(Math.max(0.08, Math.min(1.0, 1.0 - evidenceDrop - diversityBonus + miscPenalty + retentionPenalty)).toFixed(3));

    const reqDimsMet = criteria.requiredDimensions.every((d) => comp.dimensions[d] && comp.dimensions[d].attempts > 0 && (comp.dimensions[d].correct / comp.dimensions[d].attempts) >= 0.6);
    const idMet = !criteria.requires3dId || (comp.dimensions.practical.correct > 0);
    const reasonMet = !criteria.requiresReasoning || (comp.dimensions.reasoning.correct > 0);
    const noActiveMisc = !hasActiveMisconception(comp);

    const meetsMastery =
      comp.evidenceCount >= criteria.minEvidence &&
      comp.independentCount >= criteria.minIndependent &&
      rawAcc >= criteria.minAccuracy &&
      reqDimsMet &&
      idMet &&
      reasonMet &&
      noActiveMisc;

    comp.demonstratedMastery = meetsMastery;

    // Assign descriptive stage (NEVER awarded solely from lesson opening)
    if (!meetsMastery) {
      comp.stage = comp.evidenceCount >= 1 ? "developing" : (comp.introducedAt ? "introduced" : "unassessed");
    } else if (comp.retention.status === "verified" && comp.dimensions.transfer.correct > 0 && comp.evidenceCount >= criteria.minEvidence + 1) {
      comp.stage = "advanced";
    } else if (comp.retention.status === "verified" || (rawAcc >= 0.90 && comp.evidenceCount >= criteria.minEvidence + 1 && coveredDims.length >= 3)) {
      comp.stage = "proficient";
    } else {
      comp.stage = "competent";
    }
  }

  function updatePrerequisites(state, knowledge) {
    if (!knowledge || !knowledge.concepts) return;
    Object.keys(knowledge.concepts).forEach((cid) => {
      const def = knowledge.concepts[cid];
      const comp = ensureCompetency(state, cid);
      if (!def.prerequisites || def.prerequisites.length === 0) {
        comp.prerequisiteStatus = "met";
        return;
      }
      let allMet = true;
      let anyMissing = false;
      let anyUnknown = false;
      for (let i = 0; i < def.prerequisites.length; i++) {
        const pComp = ensureCompetency(state, def.prerequisites[i]);
        if (pComp.stage === "competent" || pComp.stage === "proficient" || pComp.stage === "advanced") {
          continue;
        }
        allMet = false;
        if (pComp.evidenceCount === 0) anyUnknown = true;
        else if (hasActiveMisconception(pComp) || (pComp.inferredEstimate !== null && pComp.inferredEstimate < 0.6)) anyMissing = true;
      }
      comp.prerequisiteStatus = allMet ? "met" : anyMissing ? "missing" : anyUnknown ? "unknown" : "developing";
    });
  }

  function applyEventToModel(state, event, knowledge, nowMs) {
    const ts = event.timestamp || nowMs;
    state.events.push(event);
    if (state.events.length > MAX_EVENTS) state.events = state.events.slice(-MAX_EVENTS);
    state.lastUpdated = ts;

    const cid = event.conceptId;
    if (!cid) return;
    const comp = ensureCompetency(state, cid);
    const out = event.outcome || {};

    switch (event.type) {
      case "lesson.opened":
      case "structure.inspected":
      case "blood-route.step-explored":
      case "simulation.explored":
      case "vr.session-entered":
      case "vr.session-completed":
        if (!comp.introducedAt) comp.introducedAt = ts;
        comp.explorations += 1;
        break;
      case "hint.requested":
        comp.hintRequests += 1;
        break;
      case "strategy.switched":
        if (out.strategy) {
          comp.strategyHistory.push({ strategy: out.strategy, at: ts });
          if (comp.strategyHistory.length > 20) comp.strategyHistory.shift();
        }
        break;
      case "confidence.reported":
        if (typeof out.confidence === "number") {
          const cVal = Math.max(0, Math.min(1, out.confidence));
          comp.selfConfidenceSum += cVal;
          comp.selfConfidenceCount += 1;
          comp.selfConfidenceAvg = Number((comp.selfConfidenceSum / comp.selfConfidenceCount).toFixed(3));
        }
        break;
      case "assessment.submitted":
      case "assessment.corrected":
      case "identification.submitted":
      case "prediction.submitted":
      case "experiment.completed":
      case "reasoning.submitted":
      case "revision.completed": {
        if (!comp.introducedAt) comp.introducedAt = ts;
        const dimName = DIMENSIONS.includes(out.dimension)
          ? out.dimension
          : (event.type === "identification.submitted" ? "practical" : event.type === "prediction.submitted" || event.type === "experiment.completed" ? "application" : event.type === "reasoning.submitted" ? "reasoning" : event.type === "revision.completed" ? "retention" : "recall");
        const dim = comp.dimensions[dimName];
        const isCorrect = !!out.correct;
        const independent = out.isIndependent !== false && !out.hintUsed;
        const numericScore = typeof out.score === "number" ? out.score : (isCorrect ? 1 : 0);

        dim.attempts += 1;
        if (isCorrect) dim.correct += 1;
        dim.lastAt = ts;
        dim.score = Number(numericScore.toFixed(3));

        comp.evidenceCount += 1;
        if (independent) comp.independentCount += 1;
        else comp.hintAssistedCount += 1;
        comp.lastAssessmentAt = ts;
        comp.retention.lastEvidenceAt = ts;

        if (typeof out.confidence === "number") {
          const cVal = Math.max(0, Math.min(1, out.confidence));
          comp.selfConfidenceSum += cVal;
          comp.selfConfidenceCount += 1;
          comp.selfConfidenceAvg = Number((comp.selfConfidenceSum / comp.selfConfidenceCount).toFixed(3));
        }

        if (event.type === "revision.completed" && isCorrect) {
          comp.retention.status = "verified";
          comp.retention.intervalHours = Math.min(720, Math.round((comp.retention.intervalHours || DEFAULT_REVIEW_HOURS) * 2));
          state.revisions.push({ conceptId: cid, at: ts, correct: true, nextIntervalHours: comp.retention.intervalHours });
        } else if (event.type === "revision.completed" && !isCorrect) {
          comp.retention.status = "due";
          comp.retention.intervalHours = 24;
          state.revisions.push({ conceptId: cid, at: ts, correct: false, nextIntervalHours: 24 });
        }

        if (!isCorrect && out.misconceptionId) {
          let existing = comp.misconceptions.find((m) => m.id === out.misconceptionId);
          const meta = knowledge && knowledge.misconceptions ? knowledge.misconceptions[out.misconceptionId] : null;
          if (existing) {
            existing.count += 1;
            existing.resolved = false;
            existing.lastDetectedAt = ts;
            existing.evidenceIds.push(event.id);
          } else {
            comp.misconceptions.push({
              id: out.misconceptionId,
              label: meta ? meta.label : out.misconceptionId,
              detectedAt: ts,
              lastDetectedAt: ts,
              evidenceIds: [event.id],
              count: 1,
              resolved: false
            });
          }
        }
        break;
      }
      case "evidence.contested":
        state.corrections.push({
          id: "cor_" + ts.toString(36),
          targetEventId: out.targetEventId || null,
          conceptId: cid,
          note: out.note || "Learner requested review",
          at: ts
        });
        break;
    }

    const def = knowledge && knowledge.concepts ? knowledge.concepts[cid] : null;
    evaluateStageAndMastery(comp, def, ts);
    updatePrerequisites(state, knowledge);
  }

  function refreshAll(state, knowledge, nowMs) {
    Object.keys(state.competencies).forEach((cid) => {
      const def = knowledge && knowledge.concepts ? knowledge.concepts[cid] : null;
      evaluateStageAndMastery(state.competencies[cid], def, nowMs);
    });
    updatePrerequisites(state, knowledge);
  }

  return {
    SCHEMA_VERSION,
    DIMENSIONS,
    STAGES,
    DEFAULT_REVIEW_HOURS,
    createEmptyCompetency,
    createInitialState,
    recoverState,
    ensureCompetency,
    weightedAccuracy,
    updateRetentionStatus,
    hasActiveMisconception,
    evaluateStageAndMastery,
    updatePrerequisites,
    applyEventToModel,
    refreshAll
  };
});
