/* ==========================================================================
   VEXEDUS Scientific Simulation & Calculation Manager (v1.5)
   Cleanly separates mathematical / kinetic science calculations from 3D visuals.
   Includes:
     1. Cardiology Heart Rate Model (simplified educational cycle)
     2. Schwarzschild Black Hole & Orbital Integrator (validated SI equations
        paired with normalized visual scaling)
     3. Chemical Kinetics (Boltzmann collision energy fraction & Catalysis)
        + VSEPR Molecular Geometry constants
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusSimulationManager = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const G = 6.6743e-11;
  const C = 299792458;
  const M_SUN = 1.98847e30;
  const R_GAS = 8.31446; // J / (mol * K)

  /* ---------------------- 1. Schwarzschild Physics ---------------------- */
  function schwarzschildRadiusMeters(solarMasses) {
    if (!Number.isFinite(solarMasses) || solarMasses <= 0) return NaN;
    return (2 * G * solarMasses * M_SUN) / (C * C);
  }

  function escapeVelocityMs(solarMasses, radiusMeters) {
    if (!Number.isFinite(solarMasses) || solarMasses <= 0 || !Number.isFinite(radiusMeters) || radiusMeters <= 0) return NaN;
    return Math.sqrt((2 * G * solarMasses * M_SUN) / radiusMeters);
  }

  function gravitationalTimeRate(solarMasses, radiusMeters) {
    const rs = schwarzschildRadiusMeters(solarMasses);
    if (!Number.isFinite(rs) || !Number.isFinite(radiusMeters) || radiusMeters <= rs) return 0;
    return Math.sqrt(1 - rs / radiusMeters);
  }

  function computeBlackHoleTelemetry(params) {
    const mass = Math.max(1, Number(params.massSolar) || 10);
    const probeRatio = Math.max(1.05, Number(params.probeRadiusRs) || 4.0);
    const speedRatio = Math.max(0, Math.min(0.95, Number(params.tangentialSpeedC) || 0.35));

    const rsM = schwarzschildRadiusMeters(mass);
    const rsKm = rsM / 1000;
    const photonKm = rsKm * 1.5;
    const iscoKm = rsKm * 3.0;
    const probeM = rsM * probeRatio;
    const vEsc = escapeVelocityMs(mass, probeM);
    const vEscC = vEsc / C;
    // Circular Newtonian/Paczynski-Wiita reference speed v/c = sqrt(0.5 / (r/rs - 1)) approx
    const vCircC = probeRatio > 1.5 ? Math.sqrt(0.5 / (probeRatio - 1.0)) : 1.0;
    const dilation = gravitationalTimeRate(mass, probeM);

    let predictionOutcome = "orbit";
    if (probeRatio <= 3.0 && speedRatio < vEscC * 0.92) predictionOutcome = "capture";
    else if (speedRatio >= vEscC * 0.98) predictionOutcome = "escape";
    else if (speedRatio < vCircC * 0.58) predictionOutcome = "capture";

    return {
      massSolar: mass,
      rsKm,
      photonSphereKm: photonKm,
      iscoKm,
      probeRadiusRs: probeRatio,
      escapeVelocityFractionC: vEscC,
      circularSpeedFractionC: Math.min(0.99, vCircC),
      timeRateRatio: dilation,
      predictedOutcome: predictionOutcome
    };
  }

  // Dimensionless Paczynski-Wiita pseudo-Newtonian orbital integrator (in units of r_s)
  // Accurately reproduces ISCO at 3 r_s and horizon plunge at 1 r_s for visual teaching!
  function createBlackHoleProbeState(params) {
    const r0 = Math.max(1.2, Number(params.probeRadiusRs) || 4.0);
    const speedC = Math.max(0, Math.min(0.95, Number(params.tangentialSpeedC) || 0.35));
    // Convert tangential speed fraction c into dimensionless velocity scale matching v_circ(r) = sqrt(0.5)/(r-1)
    const vScale = speedC * Math.SQRT2 * 1.35;
    return {
      active: true,
      outcome: "in-flight", // "in-flight" | "captured" | "escaped" | "orbiting"
      x: r0,
      z: 0,
      vx: 0,
      vz: vScale,
      trail: [[r0, 0]],
      elapsed: 0
    };
  }

  function stepBlackHoleProbe(probe, dt) {
    if (!probe || !probe.active || probe.outcome === "captured" || probe.outcome === "escaped") return probe;
    const subSteps = 6;
    const h = Math.min(dt, 0.05) * 1.8 / subSteps;
    for (let s = 0; s < subSteps; s++) {
      const r2 = probe.x * probe.x + probe.z * probe.z;
      const r = Math.sqrt(r2);
      if (r <= 1.04) {
        probe.outcome = "captured";
        probe.active = false;
        return probe;
      }
      if (r >= 13.5) {
        probe.outcome = "escaped";
        probe.active = false;
        return probe;
      }
      // Paczynski-Wiita potential: Phi = -0.5 / (r - 1), |a| = 0.5 / (r - 1)^2
      const denom = Math.max(0.06, r - 1.0);
      const accelMag = 0.5 / (denom * denom);
      const ax = -accelMag * (probe.x / r);
      const az = -accelMag * (probe.z / r);
      probe.vx += ax * h;
      probe.vz += az * h;
      probe.x += probe.vx * h;
      probe.z += probe.vz * h;
    }
    probe.elapsed += dt;
    const last = probe.trail[probe.trail.length - 1];
    if (!last || Math.hypot(probe.x - last[0], probe.z - last[1]) > 0.14) {
      probe.trail.push([probe.x, probe.z]);
      if (probe.trail.length > 90) probe.trail.shift();
    }
    if (probe.elapsed > 4.5 && probe.outcome === "in-flight") {
      probe.outcome = "orbiting";
    }
    return probe;
  }

  /* ---------------------- 2. Chemistry Kinetics & VSEPR ---------------------- */
  const MOLECULES = {
    H2O: {
      id: "H2O",
      formula: "H₂O",
      name: "Water",
      geometry: "Bent (V-shaped)",
      bondAngle: "104.5°",
      polarity: "Polar (net dipole)",
      central: { el: "O", name: "Oxygen", num: 8, radius: 0.44, color: 0xe64956, pos: [0, 0.12, 0] },
      outers: [
        { id: "H1", el: "H", name: "Hydrogen", num: 1, radius: 0.28, color: 0xd2dde8, pos: [-0.88, -0.54, 0], bondOrder: 1 },
        { id: "H2", el: "H", name: "Hydrogen", num: 1, radius: 0.28, color: 0xd2dde8, pos: [0.88, -0.54, 0], bondOrder: 1 }
      ],
      lonePairs: [
        [0, 0.72, 0.56],
        [0, 0.72, -0.56]
      ],
      summary: "Two unshared lone pairs on oxygen push the O–H bonds down to 104.5°, creating an asymmetric polar molecule."
    },
    CO2: {
      id: "CO2",
      formula: "CO₂",
      name: "Carbon Dioxide",
      geometry: "Linear",
      bondAngle: "180°",
      polarity: "Nonpolar (dipoles cancel)",
      central: { el: "C", name: "Carbon", num: 6, radius: 0.46, color: 0x3b4856, pos: [0, 0, 0] },
      outers: [
        { id: "O1", el: "O", name: "Oxygen", num: 8, radius: 0.42, color: 0xe64956, pos: [-1.32, 0, 0], bondOrder: 2 },
        { id: "O2", el: "O", name: "Oxygen", num: 8, radius: 0.42, color: 0xe64956, pos: [1.32, 0, 0], bondOrder: 2 }
      ],
      lonePairs: [],
      summary: "Two double-bond domains repel 180° apart. Each C=O bond is polar, yet linear symmetry cancels the net dipole."
    },
    CH4: {
      id: "CH4",
      formula: "CH₄",
      name: "Methane",
      geometry: "Tetrahedral",
      bondAngle: "109.5°",
      polarity: "Nonpolar (symmetric)",
      central: { el: "C", name: "Carbon", num: 6, radius: 0.46, color: 0x3b4856, pos: [0, 0, 0] },
      outers: [
        { id: "H1", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [0, 1.12, 0], bondOrder: 1 },
        { id: "H2", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [1.05, -0.37, 0], bondOrder: 1 },
        { id: "H3", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [-0.53, -0.37, 0.91], bondOrder: 1 },
        { id: "H4", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [-0.53, -0.37, -0.91], bondOrder: 1 }
      ],
      lonePairs: [],
      summary: "Four equal C–H single bonds point to the vertices of a tetrahedron at 109.5° with zero net dipole."
    },
    NH3: {
      id: "NH3",
      formula: "NH₃",
      name: "Ammonia",
      geometry: "Trigonal Pyramidal",
      bondAngle: "107°",
      polarity: "Polar (net dipole)",
      central: { el: "N", name: "Nitrogen", num: 7, radius: 0.45, color: 0x4589f5, pos: [0, 0.14, 0] },
      outers: [
        { id: "H1", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [1.02, -0.40, 0], bondOrder: 1 },
        { id: "H2", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [-0.51, -0.40, 0.88], bondOrder: 1 },
        { id: "H3", el: "H", name: "Hydrogen", num: 1, radius: 0.27, color: 0xd2dde8, pos: [-0.51, -0.40, -0.88], bondOrder: 1 }
      ],
      lonePairs: [
        [0, 0.82, 0]
      ],
      summary: "One lone pair at the apex pushes three N–H bonds downward into a 107° pyramid, making ammonia polar."
    }
  };

  function computeChemistryTelemetry(params) {
    const tempK = Math.max(250, Math.min(1200, Number(params.temperatureK) || 350));
    const catalyst = !!params.catalyst;
    // Scaled educational activation barrier (uncatalyzed ~ 42 kJ/mol, catalyzed ~ 19 kJ/mol)
    const eaKj = catalyst ? 19.0 : 42.0;
    const rtKj = (R_GAS * tempK) / 1000.0;
    // Arrhenius-inspired fraction scaled for observable educational rate readout
    const effectiveFraction = Math.min(0.98, Math.exp(-eaKj / (rtKj * 3.8)));
    const rateLabel = effectiveFraction > 0.42 ? "Rapid reaction" : effectiveFraction > 0.14 ? "Moderate reaction" : "Negligible (below E_a)";

    return {
      temperatureK: tempK,
      catalyst,
      activationEnergyKj: eaKj,
      successFractionPct: Number((effectiveFraction * 100).toFixed(1)),
      effectiveFraction,
      rateLabel
    };
  }

  /* ---------------------- 3. Cardiology Telemetry ---------------------- */
  function computeHeartTelemetry(params) {
    const bpm = Math.max(40, Math.min(180, Number(params.bpm) || 60));
    const cycleSec = 60 / bpm;
    // Approximate illustrative stroke volume (~70 mL healthy adult rest) labeled clearly as educational estimate
    const estOutputLMin = Number(((bpm * 70) / 1000).toFixed(2));
    return {
      bpm,
      cycleDurationSec: Number(cycleSec.toFixed(2)),
      systoleMs: Math.round(cycleSec * 360),
      diastoleMs: Math.round(cycleSec * 640),
      illustrativeOutputLMin: estOutputLMin
    };
  }

  /* ---------------------- 4. Battle of Hydaspes Tactical State ---------------------- */
  const HYDASPES_PHASES = [
    { key: "context", phaseEn: "Campaign Context", phaseHi: "अभियान पृष्ठभूमि" },
    { key: "geography", phaseEn: "Swollen Jhelum River", phaseHi: "उफनती झेलम नदी" },
    { key: "forces", phaseEn: "Two Great Armies", phaseHi: "दो विशाल सेनाएँ" },
    { key: "crossing", phaseEn: "Night River Crossing", phaseHi: "रात्रि में नदी पार करना" },
    { key: "flanking", phaseEn: "Cavalry Flanking Move", phaseHi: "घुड़सवारों का पार्श्व आक्रमण" },
    { key: "elephants", phaseEn: "War Elephant Advance", phaseHi: "हाथियों का अग्रिम आक्रमण" },
    { key: "clash", phaseEn: "Phalanx Meets Elephants", phaseHi: "फ़ैलेन्क्स और गज-सेना की टक्कर" },
    { key: "turning", phaseEn: "Encirclement Turns Tide", phaseHi: "घेराबंदी से निर्णायक मोड़" },
    { key: "meeting", phaseEn: "Alexander Meets Porus", phaseHi: "सिकंदर और पोरस का संवाद" },
    { key: "legacy", phaseEn: "Shared Historical Legacy", phaseHi: "ऐतिहासिक विरासत" }
  ];

  function computeHydaspesTelemetry(params) {
    const t = Math.max(0, Math.min(1, Number(params.timelineProgress) || 0));
    const idx = Math.min(9, Math.floor(t * 10));
    const ph = HYDASPES_PHASES[idx] || HYDASPES_PHASES[0];
    const strategicMap = !!params.strategicMap;
    return {
      timelineProgress: t,
      phaseIndex: idx,
      phaseEn: ph.phaseEn,
      phaseHi: ph.phaseHi,
      strategicMap,
      yearLabel: "326 BCE (Monsoon)",
      riverWidthNote: "~1 km+ swollen floodwater (reconstructed)"
    };
  }

  /* ---------------------- Registry & Manager ---------------------- */
  function createManager() {
    const sims = {};

    function register(id, config) {
      sims[id] = {
        id,
        params: Object.assign({}, config.defaults || {}),
        defaults: Object.assign({}, config.defaults || {}),
        compute: config.compute || (() => ({}))
      };
    }

    function setParam(id, key, val) {
      if (!sims[id]) return null;
      sims[id].params[key] = val;
      return getReadouts(id);
    }

    function getParams(id) {
      return sims[id] ? Object.assign({}, sims[id].params) : {};
    }

    function getReadouts(id) {
      return sims[id] ? sims[id].compute(sims[id].params) : {};
    }

    function reset(id) {
      if (!sims[id]) return null;
      sims[id].params = Object.assign({}, sims[id].defaults);
      return getReadouts(id);
    }

    register("heart", {
      defaults: { bpm: 60 },
      compute: computeHeartTelemetry
    });
    register("blackhole", {
      defaults: { massSolar: 10, probeRadiusRs: 4.0, tangentialSpeedC: 0.36 },
      compute: computeBlackHoleTelemetry
    });
    register("chemistry", {
      defaults: { molecule: "H2O", temperatureK: 350, catalyst: false, exploded: 0 },
      compute: computeChemistryTelemetry
    });
    register("hydaspes", {
      defaults: { timelineProgress: 0, strategicMap: false },
      compute: computeHydaspesTelemetry
    });

    return {
      register,
      setParam,
      getParams,
      getReadouts,
      reset
    };
  }

  return {
    G,
    C,
    M_SUN,
    MOLECULES,
    HYDASPES_PHASES,
    schwarzschildRadiusMeters,
    escapeVelocityMs,
    gravitationalTimeRate,
    computeBlackHoleTelemetry,
    createBlackHoleProbeState,
    stepBlackHoleProbe,
    computeChemistryTelemetry,
    computeHeartTelemetry,
    computeHydaspesTelemetry,
    createManager
  };
});
