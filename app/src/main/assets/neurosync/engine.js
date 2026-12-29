/* ==========================================================================
   NeuroSync — Central Adaptive Intelligence Engine (Foundation v1.0)
   Coordinates all 7 internal capabilities inside VEXEDUS:
     1. Knowledge Intelligence       (via knowledge pack)
     2. Curriculum Intelligence      (pathway, prerequisites, alternatives)
     3. Instruction Intelligence     (deterministic strategy selection)
     4. Experience Intelligence      (lesson/3D/VR/interactive coordination)
     5. Assessment Intelligence      (multi-format evaluation & honest limits)
     6. Learner Development          (via learner-model.js)
     7. Education Governance         (via governance.js)

   Core Loop: OBSERVE -> MODEL -> DIAGNOSE -> DECIDE -> ADAPT -> VERIFY -> UPDATE
   Deterministic, transparent, explainable. Never pretends to be neural AI.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(
      require("./persistence.js"),
      require("./governance.js"),
      require("./learner-model.js"),
      require("./knowledge-heart.js")
    );
  } else {
    root.NeuroSyncEngineFactory = factory(
      root.NeuroSyncPersistence,
      root.NeuroSyncGovernance,
      root.NeuroSyncLearnerModel,
      root.NeuroSyncHeartKnowledge
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Persistence, Governance, LearnerModel, DefaultKnowledge) {
  "use strict";

  const STORAGE_KEY = "vxNeuroSyncState_v1";

  function createEngine(options) {
    const opts = options || {};
    const knowledge = opts.knowledge || DefaultKnowledge;
    const storage = opts.storage || Persistence.createLocalStorageAdapter();
    const storageKey = opts.storageKey || STORAGE_KEY;
    const learnerId = opts.learnerId || "local-learner";
    const activeRole = opts.role || "learner";
    const clockFn = typeof opts.now === "function" ? opts.now : () => Date.now();
    const listeners = new Set();

    let state = loadState();
    LearnerModel.refreshAll(state, knowledge, clockFn());

    function loadState() {
      const raw = storage.get(storageKey);
      if (!raw) return LearnerModel.createInitialState(learnerId, knowledge);
      try {
        const parsed = JSON.parse(raw);
        return LearnerModel.recoverState(parsed, learnerId, knowledge);
      } catch (_e) {
        return LearnerModel.createInitialState(learnerId, knowledge);
      }
    }

    function persist() {
      storage.set(storageKey, JSON.stringify(state));
    }

    function emit(change) {
      listeners.forEach((fn) => {
        try { fn(change, state); } catch (_e) {}
      });
    }

    /* ---------------- 1. OBSERVE & MODEL ---------------- */
    function observe(rawEvent) {
      if (!Governance.hasPermission(activeRole, "write:own-evidence")) {
        return { ok: false, error: "Role lacks write:own-evidence permission" };
      }
      const nowMs = clockFn();
      const checked = Governance.validateEvent(rawEvent, learnerId, nowMs);
      if (!checked.ok) return checked;
      LearnerModel.applyEventToModel(state, checked.event, knowledge, nowMs);
      persist();
      emit({ kind: "event", event: checked.event });
      return { ok: true, event: checked.event };
    }

    /* ---------------- 2. ASSESSMENT INTELLIGENCE ---------------- */
    function evaluateAssessment(itemId, response, context) {
      const item = knowledge.getItem(itemId);
      if (!item) return { ok: false, error: "Unknown assessment item: " + itemId };
      const ctx = context || {};
      const nowMs = clockFn();
      const hintUsed = !!ctx.hintUsed;
      const confidence = typeof ctx.confidence === "number" ? Math.max(0, Math.min(1, ctx.confidence)) : null;

      let result = null;
      let eventType = "assessment.submitted";
      let outcome = {
        itemId: item.id,
        dimension: ctx.dimensionOverride || item.dimension,
        hintUsed,
        isIndependent: !hintUsed,
        confidence
      };

      if (item.format === "mcq" || item.format === "scenario" || item.format === "reasoning" || item.format === "prediction") {
        if (item.format === "prediction") eventType = "prediction.submitted";
        const selected = Number(response);
        const correct = selected === item.answer;
        const miscId = !correct && item.distractorMisconceptions && item.distractorMisconceptions[selected]
          ? item.distractorMisconceptions[selected]
          : null;
        outcome.selectedIndex = selected;
        outcome.correct = correct;
        outcome.score = correct ? 1 : 0;
        if (miscId) outcome.misconceptionId = miscId;
        outcome.evaluationMethod = "deterministic-key";
        result = {
          ok: true,
          correct,
          score: outcome.score,
          misconceptionId: miscId,
          explanation: item.explanation,
          hint: item.hint,
          evaluationMethod: "deterministic-key",
          limitation: null
        };
      } else if (item.format === "interactive-3d-id") {
        eventType = "identification.submitted";
        const meshName = String(response || "").trim();
        const correct = Array.isArray(item.expectedMeshes) && item.expectedMeshes.includes(meshName);
        outcome.selectedMesh = meshName;
        outcome.expectedMesh = item.expectedMeshes ? item.expectedMeshes[0] : null;
        outcome.correct = correct;
        outcome.score = correct ? 1 : 0;
        outcome.evaluationMethod = "mesh-name-match";
        result = {
          ok: true,
          correct,
          score: outcome.score,
          misconceptionId: null,
          explanation: item.explanation,
          hint: item.hint,
          evaluationMethod: "mesh-name-match",
          limitation: null
        };
      } else if (item.format === "written-reasoning") {
        eventType = "reasoning.submitted";
        const text = String(response || "").trim().toLowerCase();
        const matched = [];
        let score = 0;
        (item.rubricKeywords || []).forEach((rubric) => {
          const hit = rubric.terms.some((t) => text.includes(t));
          if (hit) {
            score += rubric.weight;
            matched.push(rubric.group);
          }
        });
        score = Number(Math.min(1, score).toFixed(3));
        const correct = score >= 0.65;
        outcome.correct = correct;
        outcome.score = score;
        outcome.responseExcerpt = String(response || "").slice(0, 180);
        outcome.matchedTerms = matched;
        outcome.reviewRequired = true;
        outcome.evaluationMethod = "rubric-keyword-assisted";
        outcome.limitation = item.limitation || "Keyword rubric only; educator review recommended.";
        result = {
          ok: true,
          correct,
          score,
          matchedGroups: matched,
          explanation: item.explanation,
          hint: item.hint,
          evaluationMethod: "rubric-keyword-assisted",
          reviewRequired: true,
          limitation: outcome.limitation
        };
      } else {
        return { ok: false, error: "Unsupported format: " + item.format };
      }

      if (ctx.isRevision) eventType = "revision.completed";

      const obs = observe({
        conceptId: item.conceptId,
        activityId: ctx.activityId || item.id,
        type: eventType,
        timestamp: nowMs,
        outcome,
        context: { mode: ctx.mode || "assessment", difficulty: item.difficulty === 3 ? "applied" : item.difficulty === 2 ? "standard" : "foundation" },
        provenance: { source: "neurosync-assessment", version: "1.0", automated: true }
      });

      result.event = obs.ok ? obs.event : null;
      result.conceptId = item.conceptId;
      result.diagnosis = diagnose(item.conceptId);

      // If linked to an active intervention, evaluate verification automatically!
      if (ctx.interventionId) {
        result.verification = verify(ctx.interventionId, {
          correct: result.correct,
          score: result.score,
          evidenceId: result.event ? result.event.id : null
        });
      }

      return result;
    }

    /* ---------------- 3. DIAGNOSE ---------------- */
    function diagnose(conceptId) {
      const nowMs = clockFn();
      LearnerModel.refreshAll(state, knowledge, nowMs);
      const def = knowledge.getConcept(conceptId);
      const comp = LearnerModel.ensureCompetency(state, conceptId);
      if (!def) return { conceptId, status: "unknown-concept", findings: [], uncertainty: 1.0, possibleCauses: [] };

      const findings = [];
      const possibleCauses = [];

      // Check active misconceptions
      const activeMisc = comp.misconceptions.filter((m) => !m.resolved);
      activeMisc.forEach((m) => {
        findings.push({
          type: "misconception",
          severity: "high",
          misconceptionId: m.id,
          label: m.label,
          evidenceCount: m.count
        });
        possibleCauses.push("Active misconception: " + m.label);
      });

      // Check missing prerequisite concepts
      const missingPrereqs = (def.prerequisites || []).filter((pid) => {
        const pc = LearnerModel.ensureCompetency(state, pid);
        return (pc.misconceptions.some((m) => !m.resolved)) || (pc.inferredEstimate !== null && pc.inferredEstimate < 0.6);
      });
      if (missingPrereqs.length > 0) {
        findings.push({
          type: "missing-prerequisite",
          severity: "high",
          prerequisites: missingPrereqs,
          label: "Prerequisite gap: " + missingPrereqs.map((p) => (knowledge.getConcept(p) ? knowledge.getConcept(p).title : p)).join(", ")
        });
        possibleCauses.push("Upstream prerequisite not yet secure.");
      }

      // Check retention decay
      if (comp.retention.status === "due" || comp.retention.status === "overdue") {
        findings.push({
          type: "weak-retention",
          severity: comp.retention.status === "overdue" ? "high" : "medium",
          status: comp.retention.status,
          label: comp.retention.status === "overdue" ? "Retention overdue — spaced revision needed" : "Retention check due"
        });
        possibleCauses.push("Time elapsed since last independent evidence exceeded review interval.");
      }

      // Check memorization without understanding (strong recall, weak conceptual/reasoning)
      const rDim = comp.dimensions.recall;
      const cDim = comp.dimensions.conceptual;
      const rsDim = comp.dimensions.reasoning;
      const rAcc = rDim.attempts > 0 ? rDim.correct / rDim.attempts : null;
      const cAcc = cDim.attempts > 0 ? cDim.correct / cDim.attempts : null;
      const rsAcc = rsDim.attempts > 0 ? rsDim.correct / rsDim.attempts : null;
      if (rAcc !== null && rAcc >= 0.75 && ((rsAcc !== null && rsAcc < 0.6) || (cAcc !== null && cAcc < 0.6))) {
        findings.push({
          type: "memorization-without-understanding",
          severity: "medium",
          label: "Recall is stronger than underlying reasoning/mechanism"
        });
        possibleCauses.push("Learner remembers factual terms but struggles to explain or apply the mechanism.");
      }

      // Check confidence calibration (overconfidence is NOT mastery!)
      if (comp.selfConfidenceAvg !== null && comp.inferredEstimate !== null) {
        if (comp.selfConfidenceAvg - comp.inferredEstimate >= 0.28) {
          findings.push({
            type: "overconfidence-gap",
            severity: "medium",
            label: "High self-confidence relative to demonstrated accuracy"
          });
          possibleCauses.push("Illusion of competence — learner feels confident before verifying understanding.");
        }
      }

      // Check practical 3D gap if required
      if (def.masteryCriteria && def.masteryCriteria.requires3dId && comp.evidenceCount > 0 && comp.dimensions.practical.correct === 0) {
        findings.push({
          type: "practical-3d-gap",
          severity: "low",
          label: "Anatomical 3D identification not yet demonstrated"
        });
        possibleCauses.push("Conceptual familiarity without spatial verification on the 3D heart model.");
      }

      // Check insufficient evidence
      if (comp.evidenceCount < (def.masteryCriteria ? def.masteryCriteria.minEvidence : 2)) {
        findings.push({
          type: "insufficient-evidence",
          severity: comp.evidenceCount === 0 ? "info" : "low",
          label: comp.evidenceCount === 0 ? "Not yet assessed" : "More diverse evidence needed before mastery"
        });
        possibleCauses.push("Limited independent assessment items observed.");
      }

      return {
        conceptId,
        title: def.title,
        stage: comp.stage,
        demonstratedMastery: comp.demonstratedMastery,
        inferredEstimate: comp.inferredEstimate,
        uncertainty: comp.uncertainty,
        selfConfidenceAvg: comp.selfConfidenceAvg,
        retentionStatus: comp.retention.status,
        prerequisiteStatus: comp.prerequisiteStatus,
        findings,
        possibleCauses
      };
    }

    /* ---------------- 4. DECIDE (Curriculum + Instruction + Experience) ---------------- */
    function pickStrategy(conceptId, diag) {
      const comp = LearnerModel.ensureCompetency(state, conceptId);
      const bank = knowledge.instructionVariants[conceptId] || {};
      const available = Object.keys(bank);
      const recent = comp.strategyHistory.length > 0 ? comp.strategyHistory[comp.strategyHistory.length - 1].strategy : null;

      // Priority 1: Misconception-specific authored strategy
      const miscFinding = diag.findings.find((f) => f.type === "misconception");
      if (miscFinding) {
        const meta = knowledge.misconceptions[miscFinding.misconceptionId];
        if (meta && meta.recommendedStrategy && bank[meta.recommendedStrategy]) {
          return meta.recommendedStrategy;
        }
      }

      // Priority 2: Shallow memorization -> Socratic or worked-example
      if (diag.findings.some((f) => f.type === "memorization-without-understanding")) {
        if (bank.socratic && recent !== "socratic") return "socratic";
        if (bank["worked-example"]) return "worked-example";
      }

      // Priority 3: Retention -> retrieval or spaced-revision
      if (diag.findings.some((f) => f.type === "weak-retention")) {
        if (bank.retrieval) return "retrieval";
        return "direct";
      }

      // Priority 4: 3D spatial gap -> demonstration-3d
      if (diag.findings.some((f) => f.type === "practical-3d-gap") && bank["demonstration-3d"]) {
        return "demonstration-3d";
      }

      // Priority 5: Rotate away from last used strategy if struggling
      if (comp.inferredEstimate !== null && comp.inferredEstimate < 0.7 && available.length > 1) {
        const alt = available.find((s) => s !== recent);
        if (alt) return alt;
      }

      return bank.direct ? "direct" : (available[0] || "direct");
    }

    function selectItemForAction(conceptId, actionType) {
      const list = knowledge.getItemsForConcept(conceptId);
      if (list.length === 0) return null;
      if (actionType === "demonstrate-3d" || actionType === "identify-3d") {
        return list.find((i) => i.format === "interactive-3d-id") || list[0];
      }
      if (actionType === "verify-reasoning") {
        return list.find((i) => i.format === "written-reasoning" || i.dimension === "reasoning") || list[0];
      }
      if (actionType === "challenge-transfer") {
        return list.find((i) => i.dimension === "transfer" || i.dimension === "application" || i.difficulty === 3) || list[list.length - 1];
      }
      if (actionType === "diagnostic-check") {
        return list.find((i) => i.diagnostic) || list[0];
      }
      return list[0];
    }

    function decide(options) {
      const nowMs = clockFn();
      LearnerModel.refreshAll(state, knowledge, nowMs);
      const seq = knowledge.curriculum.sequence;
      const focusConceptId = options && options.focusConceptId ? options.focusConceptId : null;
      const candidates = focusConceptId ? [focusConceptId] : seq;

      // Pass 1: Overdue or due spaced revision across already-assessed competencies
      for (let i = 0; i < candidates.length; i++) {
        const cid = candidates[i];
        const comp = LearnerModel.ensureCompetency(state, cid);
        if (comp.evidenceCount > 0 && (comp.retention.status === "overdue" || comp.retention.status === "due")) {
          const diag = diagnose(cid);
          const decision = {
            action: "spaced-revision",
            conceptId: cid,
            conceptTitle: knowledge.getConcept(cid).title,
            strategy: pickStrategy(cid, diag),
            experienceFormat: "quiz",
            itemId: (selectItemForAction(cid, "spaced-revision") || {}).id || null,
            lessonIndex: knowledge.getConcept(cid).lessonIndex,
            reason: comp.retention.status === "overdue"
              ? "Last evidence is overdue for review — quick recall check protects retention."
              : "Review interval reached — reinforcing memory before advancing.",
            evidenceSummary: { stage: comp.stage, estimate: comp.inferredEstimate, uncertainty: comp.uncertainty, retention: comp.retention.status },
            decidedAt: nowMs
          };
          comp.lastRecommendation = decision;
          return decision;
        }
      }

      // Pass 2: Active misconceptions (highest pedagogical priority after overdue retention)
      for (let i = 0; i < candidates.length; i++) {
        const cid = candidates[i];
        const diag = diagnose(cid);
        const misc = diag.findings.find((f) => f.type === "misconception");
        if (misc) {
          const strategy = pickStrategy(cid, diag);
          const def = knowledge.getConcept(cid);
          const decision = {
            action: "address-misconception",
            conceptId: cid,
            conceptTitle: def.title,
            misconceptionId: misc.misconceptionId,
            strategy,
            experienceFormat: strategy === "demonstration-3d" ? "3d-heart" : "quiz",
            itemId: (selectItemForAction(cid, "address-misconception") || {}).id || null,
            lessonIndex: def.lessonIndex,
            reason: "Detected misconception: " + misc.label + ". Switching to " + strategy + " instruction and follow-up check.",
            evidenceSummary: { stage: diag.stage, estimate: diag.inferredEstimate, uncertainty: diag.uncertainty },
            decidedAt: nowMs
          };
          LearnerModel.ensureCompetency(state, cid).lastRecommendation = decision;
          return decision;
        }
      }

      // Pass 3: Missing prerequisite -> reroute curriculum pathway
      for (let i = 0; i < candidates.length; i++) {
        const cid = candidates[i];
        const diag = diagnose(cid);
        const miss = diag.findings.find((f) => f.type === "missing-prerequisite");
        if (miss && miss.prerequisites.length > 0) {
          const prereqId = miss.prerequisites[0];
          const pDef = knowledge.getConcept(prereqId);
          const pDiag = diagnose(prereqId);
          const decision = {
            action: "remediate-prerequisite",
            conceptId: prereqId,
            blockedConceptId: cid,
            conceptTitle: pDef.title,
            strategy: pickStrategy(prereqId, pDiag),
            experienceFormat: "3d-heart",
            itemId: (selectItemForAction(prereqId, "diagnostic-check") || {}).id || null,
            lessonIndex: pDef.lessonIndex,
            reason: "Progress on " + knowledge.getConcept(cid).title + " depends on " + pDef.title + ", which needs reinforcement first.",
            evidenceSummary: { stage: pDiag.stage, estimate: pDiag.inferredEstimate, uncertainty: pDiag.uncertainty },
            decidedAt: nowMs
          };
          LearnerModel.ensureCompetency(state, cid).lastRecommendation = decision;
          return decision;
        }
      }

      // Pass 4: Memorization without understanding -> Socratic / worked example + reasoning check
      for (let i = 0; i < candidates.length; i++) {
        const cid = candidates[i];
        const diag = diagnose(cid);
        if (diag.findings.some((f) => f.type === "memorization-without-understanding")) {
          const def = knowledge.getConcept(cid);
          const strategy = pickStrategy(cid, diag);
          const decision = {
            action: "verify-reasoning",
            conceptId: cid,
            conceptTitle: def.title,
            strategy,
            experienceFormat: "quiz",
            itemId: (selectItemForAction(cid, "verify-reasoning") || {}).id || null,
            lessonIndex: def.lessonIndex,
            reason: "Recall is solid, but reasoning/conceptual depth lagged behind. Using " + strategy + " explanation before a reasoning check.",
            evidenceSummary: { stage: diag.stage, estimate: diag.inferredEstimate, uncertainty: diag.uncertainty },
            decidedAt: nowMs
          };
          LearnerModel.ensureCompetency(state, cid).lastRecommendation = decision;
          return decision;
        }
      }

      // Pass 5: Next unmastered concept in curriculum sequence
      for (let i = 0; i < candidates.length; i++) {
        const cid = candidates[i];
        const comp = LearnerModel.ensureCompetency(state, cid);
        const def = knowledge.getConcept(cid);
        if (comp.demonstratedMastery) continue;
        const diag = diagnose(cid);
        if (comp.evidenceCount === 0) {
          const decision = {
            action: "diagnostic-check",
            conceptId: cid,
            conceptTitle: def.title,
            strategy: "direct",
            experienceFormat: def.lessonIndex !== null ? "3d-heart" : "quiz",
            itemId: (selectItemForAction(cid, "diagnostic-check") || {}).id || null,
            lessonIndex: def.lessonIndex,
            reason: "No assessment evidence recorded yet for " + def.title + ". Start with a quick check or guided 3D inspection.",
            evidenceSummary: { stage: comp.stage, estimate: null, uncertainty: 1.0 },
            decidedAt: nowMs
          };
          comp.lastRecommendation = decision;
          return decision;
        }
        if (diag.findings.some((f) => f.type === "practical-3d-gap")) {
          const idItem = selectItemForAction(cid, "identify-3d");
          const decision = {
            action: "identify-3d",
            conceptId: cid,
            conceptTitle: def.title,
            strategy: "demonstration-3d",
            experienceFormat: "3d-heart",
            itemId: idItem ? idItem.id : null,
            lessonIndex: def.lessonIndex,
            reason: "Verify spatial understanding by locating " + def.title + " directly on the 3D heart model.",
            evidenceSummary: { stage: comp.stage, estimate: comp.inferredEstimate, uncertainty: comp.uncertainty },
            decidedAt: nowMs
          };
          comp.lastRecommendation = decision;
          return decision;
        }
        const decision = {
          action: "advance-evidence",
          conceptId: cid,
          conceptTitle: def.title,
          strategy: pickStrategy(cid, diag),
          experienceFormat: "quiz",
          itemId: (selectItemForAction(cid, "verify-reasoning") || {}).id || null,
          lessonIndex: def.lessonIndex,
          reason: "Developing competency — gather additional independent evidence on " + def.title + ".",
          evidenceSummary: { stage: comp.stage, estimate: comp.inferredEstimate, uncertainty: comp.uncertainty },
          decidedAt: nowMs
        };
        comp.lastRecommendation = decision;
        return decision;
      }

      // Pass 6: All targeted concepts mastered — offer transfer challenge
      const challengeCid = focusConceptId || (seq.includes("heart.double-circulation") ? "heart.double-circulation" : seq[seq.length - 1]);
      const cDef = knowledge.getConcept(challengeCid) || knowledge.getConcept(seq[seq.length - 1]);
      return {
        action: "challenge-transfer",
        conceptId: cDef.id,
        conceptTitle: cDef.title,
        strategy: "socratic",
        experienceFormat: "quiz",
        itemId: (selectItemForAction(cDef.id, "challenge-transfer") || {}).id || null,
        lessonIndex: cDef.lessonIndex,
        reason: "Core mastery criteria met across evaluated concepts. Try a transfer scenario to reach Advanced stage.",
        evidenceSummary: { stage: LearnerModel.ensureCompetency(state, cDef.id).stage },
        decidedAt: nowMs
      };
    }

    /* ---------------- 5. ADAPT (Build Intervention Package) ---------------- */
    function buildIntervention(decision) {
      const dec = decision || decide();
      const def = knowledge.getConcept(dec.conceptId);
      const instruction = knowledge.getInstruction(dec.conceptId, dec.strategy);
      const item = dec.itemId ? knowledge.getItem(dec.itemId) : null;
      const nowMs = clockFn();
      const defaultDirectives = {
        lessonIndex: def ? def.lessonIndex : 0,
        meshes: def && def.meshes ? def.meshes : [],
        cutaway: dec.conceptId === "heart.chambers" || dec.conceptId === "heart.valves" || dec.conceptId === "heart.cardiac-cycle",
        showFlow: dec.conceptId === "heart.pulmonary-circuit" || dec.conceptId === "heart.systemic-circuit" || dec.conceptId === "heart.double-circulation"
      };
      const intervention = {
        id: "int_" + nowMs.toString(36) + "_" + Math.floor(Math.random() * 0xffff).toString(36),
        action: dec.action,
        conceptId: dec.conceptId,
        conceptTitle: dec.conceptTitle,
        misconceptionId: dec.misconceptionId || null,
        strategy: instruction ? instruction.strategy : dec.strategy,
        explanationText: instruction ? instruction.text : (def ? def.summary : ""),
        experienceDirectives: Object.assign(defaultDirectives, def && def.directives ? def.directives : {}),
        followUpItemId: item ? item.id : null,
        reason: dec.reason,
        createdAt: nowMs,
        status: "active",
        verificationOutcome: null
      };

      state.interventions.push(intervention);
      if (state.interventions.length > 120) state.interventions = state.interventions.slice(-120);
      observe({
        conceptId: dec.conceptId,
        activityId: intervention.id,
        type: "strategy.switched",
        timestamp: nowMs,
        outcome: { strategy: intervention.strategy, interventionId: intervention.id }
      });
      observe({
        conceptId: dec.conceptId,
        activityId: intervention.id,
        type: "intervention.delivered",
        timestamp: nowMs,
        outcome: { strategy: intervention.strategy, interventionId: intervention.id, misconceptionId: intervention.misconceptionId }
      });
      return intervention;
    }

    /* ---------------- 6. VERIFY & UPDATE ---------------- */
    function verify(interventionId, followUpResult) {
      const iv = state.interventions.find((x) => x.id === interventionId);
      if (!iv) return { ok: false, error: "Intervention not found" };
      const nowMs = clockFn();
      const improved = !!(followUpResult && followUpResult.correct);
      iv.status = improved ? "verified-improved" : "needs-retry";
      iv.verificationOutcome = {
        improved,
        score: followUpResult ? followUpResult.score : (improved ? 1 : 0),
        evidenceId: followUpResult ? (followUpResult.evidenceId || null) : null,
        verifiedAt: nowMs
      };

      // Resolve misconception ONLY when follow-up verification succeeds!
      const comp = LearnerModel.ensureCompetency(state, iv.conceptId);
      if (improved && iv.misconceptionId) {
        const misc = comp.misconceptions.find((m) => m.id === iv.misconceptionId);
        if (misc) {
          misc.resolved = true;
          misc.resolvedAt = nowMs;
        }
      }

      LearnerModel.evaluateStageAndMastery(comp, knowledge.getConcept(iv.conceptId), nowMs);
      LearnerModel.updatePrerequisites(state, knowledge);
      observe({
        conceptId: iv.conceptId,
        activityId: iv.id,
        type: "intervention.verified",
        timestamp: nowMs,
        outcome: { correct: improved, interventionId: iv.id, misconceptionId: iv.misconceptionId }
      });
      return { ok: true, improved, intervention: iv, competencyStage: comp.stage };
    }

    /* ---------------- Reporting, Experience Helpers & Governance ---------------- */
    function getMasterySummary() {
      const nowMs = clockFn();
      LearnerModel.refreshAll(state, knowledge, nowMs);
      const seq = knowledge.curriculum.sequence;
      let masteredCount = 0;
      let developingCount = 0;
      let unassessedCount = 0;
      let activeMisconceptions = 0;
      let dueRevisions = 0;

      const items = seq.map((cid) => {
        const def = knowledge.getConcept(cid);
        const comp = LearnerModel.ensureCompetency(state, cid);
        const miscs = comp.misconceptions.filter((m) => !m.resolved);
        activeMisconceptions += miscs.length;
        if (comp.retention.status === "due" || comp.retention.status === "overdue") dueRevisions += 1;
        if (comp.demonstratedMastery) masteredCount += 1;
        else if (comp.evidenceCount > 0) developingCount += 1;
        else unassessedCount += 1;

        return {
          conceptId: cid,
          title: def.title,
          lessonIndex: def.lessonIndex,
          stage: comp.stage,
          demonstratedMastery: comp.demonstratedMastery,
          inferredEstimate: comp.inferredEstimate,
          uncertainty: comp.uncertainty,
          evidenceCount: comp.evidenceCount,
          independentCount: comp.independentCount,
          explorations: comp.explorations,
          selfConfidenceAvg: comp.selfConfidenceAvg,
          retentionStatus: comp.retention.status,
          prerequisiteStatus: comp.prerequisiteStatus,
          activeMisconceptions: miscs.map((m) => ({ id: m.id, label: m.label, count: m.count }))
        };
      });

      return {
        curriculumId: knowledge.curriculum.id,
        curriculumTitle: knowledge.curriculum.title,
        totalConcepts: seq.length,
        masteredCount,
        developingCount,
        unassessedCount,
        activeMisconceptions,
        dueRevisions,
        totalEvents: state.events.length,
        integrityVerified: state.events.every(Governance.verifyEventIntegrity),
        concepts: items
      };
    }

    function contestEvidence(targetEventId, note) {
      if (!Governance.hasPermission(activeRole, "write:own-correction")) {
        return { ok: false, error: "Role lacks write:own-correction permission" };
      }
      const ev = state.events.find((e) => e.id === targetEventId);
      return observe({
        conceptId: ev ? ev.conceptId : null,
        activityId: "correction",
        type: "evidence.contested",
        outcome: { targetEventId, note: String(note || "Learner correction note").slice(0, 240) }
      });
    }

    function exportData() {
      if (!Governance.hasPermission(activeRole, "export:own-data")) {
        return { ok: false, error: "Role lacks export:own-data permission" };
      }
      return {
        ok: true,
        exportedAt: clockFn(),
        privacyPolicy: Governance.getPrivacyPolicy(),
        state: JSON.parse(JSON.stringify(state)),
        summary: getMasterySummary()
      };
    }

    function resetLearnerData() {
      if (!Governance.hasPermission(activeRole, "delete:own-data")) {
        return { ok: false, error: "Role lacks delete:own-data permission" };
      }
      state = LearnerModel.createInitialState(learnerId, knowledge);
      storage.remove(storageKey);
      emit({ kind: "reset" });
      return { ok: true };
    }

    function getState() { return state; }
    function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

    return {
      knowledge,
      observe,
      evaluateAssessment,
      diagnose,
      decide,
      buildIntervention,
      verify,
      getMasterySummary,
      contestEvidence,
      exportData,
      resetLearnerData,
      getState,
      subscribe,
      governance: Governance
    };
  }

  return { createEngine, STORAGE_KEY };
});
