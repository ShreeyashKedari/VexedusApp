/* ==========================================================================
   VEXEDUS Hydaspes — Quality Profiles & Budgets
   Three explicit hardware profiles mapped cleanly from runtime quality tiers:
     - DESKTOP_HIGH     (from "high" | "ultra" | "desktop_high")
     - ANDROID_STANDARD (from "medium" | "balanced" | "android_standard")
     - ANDROID_VR       (from "low" | "mobile" | "android_vr")
   Strictly disables motion blur and heavy post-FX in ANDROID_VR.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHydaspesProfiles = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PROFILES = Object.freeze({
    DESKTOP_HIGH: Object.freeze({
      id: "DESKTOP_HIGH",
      label: "Desktop High",
      maxDpr: 2.0,
      terrainSegsX: 112,
      terrainSegsZ: 96,
      waterSegsX: 36,
      waterSegsZ: 96,
      waterLod: 2,          // Full Gerstner + 3-layer normal + depth + foam + Fresnel
      shadowEnabled: true,
      shadowSize: 2048,
      shadowBias: -0.00045,
      shadowNormalBias: 0.03,
      useIbl: true,
      cloudLayers: 2,
      treeCount: 92,
      reedCount: 160,
      rockCount: 72,
      rainCount: 460,
      splashCount: 64,
      mistCount: 38,
      dustCount: 96,
      enableLightning: true,
      enableContactAo: true,
      postFx: Object.freeze({
        enabled: true,
        bloom: true,
        bloomStrength: 0.24,
        grading: true,
        vignette: 0.26,
        motionBlur: false   // Disabled by default even on desktop for sharp educational clarity
      }),
      animUpdateHz: 60,
      anisotropy: 8
    }),

    ANDROID_STANDARD: Object.freeze({
      id: "ANDROID_STANDARD",
      label: "Android Standard",
      maxDpr: 1.5,
      terrainSegsX: 84,
      terrainSegsZ: 72,
      waterSegsX: 24,
      waterSegsZ: 68,
      waterLod: 1,          // 2-layer flow normal + depth + foam + Fresnel
      shadowEnabled: true,
      shadowSize: 1024,
      shadowBias: -0.0006,
      shadowNormalBias: 0.04,
      useIbl: true,
      cloudLayers: 1,
      treeCount: 66,
      reedCount: 110,
      rockCount: 48,
      rainCount: 300,
      splashCount: 38,
      mistCount: 24,
      dustCount: 56,
      enableLightning: true,
      enableContactAo: true,
      postFx: Object.freeze({
        enabled: true,
        bloom: false,       // Skip extra bloom blur pass on mobile fill-rate budget
        bloomStrength: 0.0,
        grading: true,
        vignette: 0.20,
        motionBlur: false
      }),
      animUpdateHz: 30,
      anisotropy: 4
    }),

    ANDROID_VR: Object.freeze({
      id: "ANDROID_VR",
      label: "Android VR",
      maxDpr: 1.0,
      terrainSegsX: 56,
      terrainSegsZ: 48,
      waterSegsX: 16,
      waterSegsZ: 44,
      waterLod: 0,          // Fast flow + Fresnel + shore foam (no multi-octave Gerstner)
      shadowEnabled: false, // Locked stereo frame pacing; contact AO anchors all units
      shadowSize: 512,
      shadowBias: -0.0008,
      shadowNormalBias: 0.05,
      useIbl: true,
      cloudLayers: 1,
      treeCount: 38,
      reedCount: 52,
      rockCount: 24,
      rainCount: 150,
      splashCount: 0,
      mistCount: 12,
      dustCount: 26,
      enableLightning: false,
      enableContactAo: true,
      postFx: Object.freeze({
        enabled: false,     // Direct stereo render pass — zero RT overhead
        bloom: false,
        bloomStrength: 0.0,
        grading: false,
        vignette: 0.0,
        motionBlur: false   // Strictly prohibited in VR
      }),
      animUpdateHz: 24,
      anisotropy: 2
    })
  });

  function resolveProfile(qualityCfgOrTier, isVr) {
    if (isVr) return PROFILES.ANDROID_VR;
    const raw = typeof qualityCfgOrTier === "string"
      ? qualityCfgOrTier
      : (qualityCfgOrTier && (qualityCfgOrTier.profileId || qualityCfgOrTier.tier)) || "medium";
    const key = String(raw).toLowerCase();
    if (key === "android_vr" || key === "low" || key === "mobile") return PROFILES.ANDROID_VR;
    if (key === "desktop_high" || key === "high" || key === "ultra") return PROFILES.DESKTOP_HIGH;
    return PROFILES.ANDROID_STANDARD;
  }

  return {
    PROFILES,
    resolveProfile
  };
});
