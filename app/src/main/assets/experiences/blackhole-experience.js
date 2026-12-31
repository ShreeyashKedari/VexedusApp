/* ==========================================================================
   VEXEDUS Experience 2 — Physics: Schwarzschild Black Holes & Spacetime (v2.0)
   - Pitch-black Event Horizon (1.0 r_s) + Fresnel Photon Ring Glow + 1.5 r_s
     Photon Sphere + 3.0 r_s ISCO ring
   - Custom GLSL Accretion Disk shader with radial temperature gradient,
     procedural turbulence, Keplerian differential spin & Doppler beaming
   - Custom GLSL Starfield + Gravitational Lensing Warping Backdrop +
     InstancedMesh crisp starfield scaled by quality tier
   - Interactive Mass-deforming Flamm Paraboloid Spacetime Embedding Grid
   - 360° camera orbit, Free-Fly toggle, Cinematic Tour path, and
     proximity-modulated lowpass deep-space drone audio
   - Full English & Hindi beginner-friendly explanations
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusBlackHoleExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SKY_VERTEX = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const SKY_FRAGMENT = `
    precision mediump float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uStrength;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float starLayer(vec2 p, float scale, float threshold) {
      vec2 cell = floor(p * scale);
      vec2 local = fract(p * scale);
      float seed = hash21(cell);
      vec2 pt = vec2(hash21(cell + seed * 3.17), hash21(cell + seed * 9.73));
      float d = length(local - pt);
      return (1.0 - smoothstep(0.002, 0.022, d)) * step(threshold, seed) * (0.45 + seed * 2.1);
    }

    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p);
      vec2 dir = p / max(r, 0.0001);
      float bend = min(0.32, uStrength * 0.019 / max(r, 0.036));
      vec2 warped = p + dir * bend;
      float stars = starLayer(warped, 68.0, 0.978) + starLayer(warped, 128.0, 0.990);
      float einsteinGlow = exp(-abs(r - 0.21) * 44.0) * uStrength * 0.28;
      float nebula = 0.5 + 0.5 * sin(warped.x * 7.0 + warped.y * 5.0 + uTime * 0.03);
      vec3 bg = mix(vec3(0.010, 0.020, 0.042), vec3(0.028, 0.048, 0.095), nebula * 0.45);
      vec3 col = bg + stars * vec3(0.72, 0.87, 1.0) + einsteinGlow * vec3(0.32, 0.72, 0.92);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const PHOTON_VERTEX = `
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const PHOTON_FRAGMENT = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    uniform float uTime;
    void main() {
      float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
      float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 3.6);
      float shimmer = 0.85 + 0.15 * sin(uTime * 2.1);
      vec3 col = mix(vec3(0.95, 0.62, 0.24), vec3(1.0, 0.94, 0.78), rim);
      gl_FragColor = vec4(col * rim * 1.65 * shimmer, rim * 0.88);
    }
  `;

  const DISK_VERTEX = `
    varying vec2 vUv;
    varying float vRadius;
    varying float vAngle;
    void main() {
      vUv = uv;
      vRadius = length(position.xy);
      vAngle = atan(position.y, position.x);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const DISK_FRAGMENT = `
    precision mediump float;
    varying vec2 vUv;
    varying float vRadius;
    varying float vAngle;
    uniform float uTime;
    uniform float uMass;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float inner = 1.45;
      float outer = 4.8;
      float radialT = clamp((vRadius - inner) / (outer - inner), 0.0, 1.0);
      float shearRate = (0.85 + 3.2 / max(uMass, 3.0)) * (1.35 - radialT * 0.78);
      float spin = vAngle - uTime * shearRate;
      vec2 q = vec2(spin * 2.6, radialT * 8.5);
      float turb = noise(q) + 0.55 * noise(q * 2.3 + uTime * 0.16);
      float bands = 0.62 + 0.38 * sin(spin * 16.0 + turb * 5.2);
      float heat = 1.0 - smoothstep(0.0, 1.0, radialT);
      // Doppler relativistic-style brightness boost on approaching left limb
      float approach = cos(vAngle - 0.55);
      float doppler = 0.74 + 0.42 * approach;

      vec3 edge = vec3(0.28, 0.06, 0.05);
      vec3 mid = vec3(0.95, 0.38, 0.11);
      vec3 hot = vec3(1.0, 0.94, 0.78);
      vec3 col = mix(edge, mid, smoothstep(0.0, 0.62, heat));
      col = mix(col, hot, smoothstep(0.68, 1.0, heat));
      col += vec3(0.14, 0.24, 0.38) * max(0.0, approach) * heat * 0.5;

      float alpha = smoothstep(0.0, 0.10, radialT) * (1.0 - smoothstep(0.76, 1.0, radialT));
      float bright = (0.32 + heat * 0.92) * bands * doppler * (0.55 + 0.45 * turb);
      gl_FragColor = vec4(col * bright, alpha * 0.88);
    }
  `;

  const ENTITY_META = {
    "bh-horizon": {
      title: "Event Horizon (r_s)", titleHi: "घटना क्षितिज (Event Horizon)",
      summary: "A one-way causal boundary in spacetime at r_s = 2GM/c²—not a physical crust or wall.",
      summaryHi: "यह अंतरिक्ष-समय की एकतरफ़ा सीमा है—कोई ठोस दीवार नहीं। इसके पार प्रकाश भी बाहर नहीं आ सकता।",
      conceptId: "bh.horizon"
    },
    "bh-photon-sphere": {
      title: "Photon Sphere (1.5 r_s)", titleHi: "फोटॉन गोलक (Photon Sphere)",
      summary: "Unstable shell where grazing light rays loop around the black hole before escaping or falling in.",
      summaryHi: "वह अस्थिर दायरा जहाँ से गुज़रती प्रकाश किरणें ब्लैक होल के चारों ओर मुड़ सकती हैं।",
      conceptId: "bh.lensing"
    },
    "bh-accretion-disk": {
      title: "Accretion Disk & ISCO (3 r_s)", titleHi: "अभिवृद्धि डिस्क व ISCO",
      summary: "Infalling plasma heated by friction spiraling down toward the Innermost Stable Circular Orbit.",
      summaryHi: "तेज़ी से घूमती अति-गर्म गैस की तश्तरी जो 3 r_s सीमा के अंदर स्थिर नहीं रह पाती।",
      conceptId: "bh.accretion"
    },
    "bh-spacetime-grid": {
      title: "Spacetime Curvature Embedding", titleHi: "अंतरिक्ष-समय वक्रता जाल",
      summary: "Flamm's paraboloid embedding visualizing radial spatial curvature around mass M.",
      summaryHi: "द्रव्यमान M के कारण अंतरिक्ष-समय के झुकाव का गणितीय दृश्य मॉडल।",
      conceptId: "bh.orbits"
    },
    "bh-probe": {
      title: "Test Probe & Clock", titleHi: "परीक्षण यान एवं घड़ी",
      summary: "Measures orbital trajectories and gravitational time dilation √(1 − r_s/r) vs distant clocks.",
      summaryHi: "गुरुत्वाकर्षण के कारण घड़ी की धीमी चाल और कक्षीय मार्ग का परीक्षण करता है।",
      conceptId: "bh.time-dilation"
    }
  };

  const structures = [
    { name: "All structures", nameHi: "सभी संरचनाएँ", desc: "Complete Schwarzschild black-hole environment (visual radii normalized; SI math calculated live below).", descHi: "ब्लैक होल का संपूर्ण दृश्य (आकार शैक्षिक अनुपात में; वास्तविक किमी गणना नीचे live है)।", parts: Object.keys(ENTITY_META), cut: false, rot: [0.35, 0.28], dist: 7.4 },
    { name: "Event horizon", nameHi: "घटना क्षितिज", desc: ENTITY_META["bh-horizon"].summary, descHi: ENTITY_META["bh-horizon"].summaryHi, parts: ["bh-horizon"], cut: false, rot: [0.1, 0.18], dist: 4.3 },
    { name: "Photon sphere", nameHi: "फोटॉन गोलक", desc: ENTITY_META["bh-photon-sphere"].summary, descHi: ENTITY_META["bh-photon-sphere"].summaryHi, parts: ["bh-photon-sphere"], cut: false, rot: [0.25, 0.22], dist: 4.8 },
    { name: "Accretion disk", nameHi: "अभिवृद्धि डिस्क", desc: ENTITY_META["bh-accretion-disk"].summary, descHi: ENTITY_META["bh-accretion-disk"].summaryHi, parts: ["bh-accretion-disk"], cut: false, rot: [0.45, 0.42], dist: 6.8 },
    { name: "Spacetime curvature", nameHi: "वक्रता जाल", desc: ENTITY_META["bh-spacetime-grid"].summary, descHi: ENTITY_META["bh-spacetime-grid"].summaryHi, parts: ["bh-spacetime-grid"], cut: false, rot: [0.3, 0.55], dist: 8.2 },
    { name: "Test probe", nameHi: "परीक्षण यान", desc: ENTITY_META["bh-probe"].summary, descHi: ENTITY_META["bh-probe"].summaryHi, parts: ["bh-probe"], cut: false, rot: [0.2, 0.35], dist: 6.2 }
  ];

  const stages = [
    {
      id: "bh-1",
      title: "The Event Horizon",
      titleHi: "घटना क्षितिज (Event Horizon)",
      text: "Imagine swimming upstream in a river that flows faster the closer you get to a waterfall. At the event horizon r_s = 2GM/c², the inward pull exceeds light speed—making it a one-way boundary in spacetime, not a hard crust.",
      textHi: "कल्पना करें ऐसी नदी की जो झरने के पास प्रकाश की गति से भी तेज़ बहती हो। घटना क्षितिज कोई ठोस सतह नहीं, बल्कि वह अंतिम सीमा है जिसके अंदर से रोशनी भी बाहर नहीं आ सकती।",
      key: "FORMULA · r_s = 2GM / c²  (artistic shaders visualize the boundary; SI values compute below)",
      keyHi: "सूत्र · r_s = 2GM / c²  (यह दृश्य शैक्षिक अनुमान है; अंतरिक्ष में ध्वनि नहीं होती)",
      voice: "Think of a river waterfall where the current flows faster as you get closer. Look at the pitch-black central sphere surrounded by a sharp photon ring: that is the event horizon. It is not a physical crust you could crash into—it is a point of no return in spacetime where not even light can swim back out. Double the black hole mass in the Experiment tab, and its real radius in kilometers doubles right alongside it.",
      voiceHi: "किसी झरने के तेज़ बहाव की कल्पना करें जहाँ एक सीमा के बाद वापस तैरना असंभव हो जाए। बीच का गहरा काला गोला घटना क्षितिज है। यह कोई ठोस दीवार नहीं, बल्कि अंतरिक्ष की वह एकतरफ़ा सीमा है जिसके भीतर से प्रकाश भी वापस नहीं आ सकता। द्रव्यमान बढ़ाने पर इसकी वास्तविक त्रिज्या किलोमीटर में तुरंत बढ़ती दिखती है।",
      conceptId: "bh.horizon",
      cameraPose: { pos: [0, 1.9, 11.2], target: [0, 0, 0] },
      highlight: ["bh-horizon"],
      labels: ["bh-horizon"],
      showGrid: false, showRays: false, showDisk: true
    },
    {
      id: "bh-2",
      title: "Gravitational Lensing & Photon Ring",
      titleHi: "गुरुत्वाकर्षण लेंसिंग व फोटॉन वलय",
      text: "Mass bends space like a bowling ball on a stretched trampoline, forcing passing starlight to curve around the shadow. Grazing photons at 1.5 r_s loop unstably in the golden photon sphere before escaping to your eyes.",
      textHi: "भारी द्रव्यमान तने हुए कपड़े पर भारी गेंद की तरह अंतरिक्ष को मोड़ देता है, जिससे तारों की रोशनी भी मुड़कर दिखती है। 1.5 r_s पर फोटॉन वलय में प्रकाश अस्थिर चक्कर लगाता है।",
      key: "CONCEPT · Photon sphere = 1.5 r_s (illustrative GLSL ray-bending approximation)",
      keyHi: "तथ्य · फोटॉन गोलक = 1.5 r_s (प्रकाश मुड़ने का शैक्षिक दृश्य मॉडल)",
      voice: "Gravity bends the path of passing light just like a glass lens bends a laser beam. Look at how the glowing golden ring and background stars warp around the dark shadow in our shader approximation. Light skimming at one point five times the Schwarzschild radius circles briefly before escaping toward your eyes or plunging inside.",
      voiceHi: "जैसे काँच का लेंस रोशनी को मोड़ता है, वैसे ही अत्यधिक गुरुत्वाकर्षण अंतरिक्ष को मोड़कर तारों के प्रकाश का रास्ता घुमा देता है। सुनहरा वलय देखें—यहाँ 1.5 r_s दूरी पर रोशनी की किरणें ब्लैक होल की परिक्रमा कर मुड़ती हुई बाहर निकलती हैं।",
      conceptId: "bh.lensing",
      cameraPose: { pos: [0, 0.75, 5.8], target: [0, 0, 0] },
      highlight: ["bh-photon-sphere"],
      labels: ["bh-photon-sphere", "bh-horizon"],
      showGrid: false, showRays: true, showDisk: false
    },
    {
      id: "bh-3",
      title: "Glowing Accretion Disk & Doppler Shift",
      titleHi: "तप्त अभिवृद्धि डिस्क व डॉप्लर प्रभाव",
      text: "Gas swirling inward forms a flattened hot disk glowing from intense friction. Notice one side shines brighter—gas racing toward you appears boosted by Doppler-style beaming, while inside 3 r_s (ISCO) stable circular orbits vanish.",
      textHi: "घूमती हुई गैस घर्षण से चमकती तश्तरी बनाती है। जो हिस्सा हमारी ओर तेज़ी से आ रहा है वह अधिक चमकता दिखता है, और 3 r_s (ISCO) के भीतर स्थिर कक्षा समाप्त हो जाती है।",
      key: "THRESHOLD · Schwarzschild ISCO = 3 r_s · Approaching limb glows brighter",
      keyHi: "सीमा · ISCO = 3 r_s (इसके अंदर पदार्थ सीधे भीतर गिरने लगता है)",
      voice: "Matter falling in with sideways spin cannot drop straight down; it whips into a glowing whirlpool called the accretion disk. Notice how the left side approaching you shines hotter and brighter—an artistic demonstration of Doppler beaming. Inside the teal ring at three Schwarzschild radii, stable circular paths fail and matter plunges inward.",
      voiceHi: "घूर्णन करती गैस सीधे नीचे नहीं गिर सकती, इसलिए वह घर्षण से चमकती एक तेज़ तश्तरी बना लेती है। ध्यान दें कि हमारी ओर आता बायाँ हिस्सा डॉप्लर प्रभाव के कारण अधिक उजला चमकता है। नीली ISCO रेखा (3 r_s) के भीतर कोई स्थिर गोल कक्षा टिक नहीं पाती।",
      conceptId: "bh.accretion",
      cameraPose: { pos: [0.8, 2.3, 7.6], target: [0, 0, 0] },
      highlight: ["bh-accretion-disk"],
      labels: ["bh-accretion-disk"],
      showGrid: false, showRays: false, showDisk: true
    },
    {
      id: "bh-4",
      title: "Spacetime Curvature & Probe Orbits",
      titleHi: "अंतरिक्ष वक्रता व परीक्षण यान कक्षा",
      text: "Far outside the horizon, gravity pulls identically to any star of equal mass. Turn on the Experiment tab, pick a starting radius and launch speed, predict Orbit vs Escape vs Capture, and test the live integrator!",
      textHi: "दूर से ब्लैक होल का खिंचाव किसी समान द्रव्यमान वाले तारे जैसा ही होता है। Experiment टैब में यान की दूरी और गति बदलकर कक्षा या पलायन का पूर्वानुमान जाँचें!",
      key: "EXPERIMENT · Test how speed and 3 r_s stability determine probe fate.",
      keyHi: "प्रयोग · यान की गति और दूरी से तय करें: कक्षा, पलायन या पतन?",
      voice: "Despite scary myths, a black hole does not vacuum up the distant universe. From far away, its pull matches any ordinary star of the same weight. Look at the sagging spacetime curvature net beneath it: launch the deep-space probe in the Experiment tab and see how sideways speed decides whether it orbits safely, escapes, or spirals in.",
      voiceHi: "आम धारणा के विपरीत, ब्लैक होल दूर स्थित ग्रहों को निगल नहीं जाता। दूर से इसका गुरुत्वाकर्षण उतने ही द्रव्यमान वाले तारे जैसा होता है। नीचे मुड़ती हुई वक्रता जाली देखें और Experiment टैब में परीक्षण यान छोड़कर कक्षा या पलायन आज़माएँ।",
      conceptId: "bh.orbits",
      cameraPose: { pos: [1.1, 3.1, 8.6], target: [0, -0.3, 0] },
      highlight: ["bh-spacetime-grid", "bh-probe"],
      labels: ["bh-spacetime-grid", "bh-probe"],
      showGrid: true, showRays: false, showDisk: true
    },
    {
      id: "bh-5",
      title: "Gravity Slows Time",
      titleHi: "गुरुत्वाकर्षण और समय का धीमा होना",
      text: "Compare the two live observatory clocks: the distant clock ticks normally while the near-horizon probe clock slows by √(1 − r_s / r). You still feel normal seconds on your wrist, while signals sent outward arrive noticeably stretched.",
      textHi: "दोनों जीवंत घड़ियों की तुलना करें: दूर की घड़ी सामान्य गति से चलती है जबकि क्षितिज के पास यान की घड़ी √(1 − r_s/r) दर से धीमी हो जाती है।",
      key: "FORMULA · Clock ratio = √(1 − r_s / r) · Audio drone is designed sonification.",
      keyHi: "सूत्र · घड़ी दर = √(1 − r_s / r) · अंतरिक्ष ध्वनि शैक्षिक संकेत है।",
      voice: "Einstein revealed that heavy gravity stretches time itself. Compare the two glowing observatory clocks in front of you: the distant clock runs at full speed, while the near-horizon probe clock slows down by the square root of one minus r s over r. Space is a vacuum, so our deep drone is a creative sonification—not real sound traveling outside the probe.",
      voiceHi: "आइंस्टीन ने बताया कि भारी गुरुत्वाकर्षण समय को भी धीमा कर देता है। सामने दोनों जीवंत घड़ियों की तुलना करें: दूर स्थित घड़ी पूरी गति से चलती है जबकि क्षितिज के पास वाली घड़ी सूत्र √(1 − r_s/r) के अनुसार धीमी हो जाती है। याद रहे अंतरिक्ष निर्वात है, अतः ध्वनि केवल एक शैक्षिक संकेत है।",
      conceptId: "bh.time-dilation",
      cameraPose: { pos: [0, 1.5, 8.0], target: [0, 0.35, 0] },
      highlight: ["bh-probe", "bh-horizon"],
      labels: ["bh-probe", "bh-horizon"],
      showGrid: true, showRays: false, showDisk: true, showClocks: true
    },
    {
      id: "bh-6",
      title: "Limits of Current Physics",
      titleHi: "वर्तमान भौतिकी की सीमाएँ",
      text: "General Relativity predicts infinite density at r = 0, but physicists treat that mathematical singularity as a sign our current equations are incomplete. Exterior geometry (r_s, 1.5 r_s, 3 r_s) is well tested; what lies deep inside needs quantum gravity.",
      textHi: "सामान्य सापेक्षता r = 0 पर अनंत घनत्व दिखाती है, लेकिन वैज्ञानिक इसे वर्तमान समीकरणों की सीमा मानते हैं। बाहरी नियम परीक्षित हैं; भीतर के रहस्य के लिए क्वांटम गुरुत्वाकर्षण आवश्यक है।",
      key: "SCIENCE HONESTY · Exterior Schwarzschild math validated · r → 0 interior unknown",
      keyHi: "वैज्ञानिक ईमानदारी · बाहरी गणित प्रमाणित · r → 0 आंतरिक भाग अज्ञात",
      voice: "Science is strongest when it is honest about what we do not yet know. Outside the event horizon, Einstein's equations match telescope observations with stunning precision. Yet right at the center, the math blows up to infinity—telling us General Relativity reaches its limit there. Unlocking the true nature of a singularity awaits a working theory of quantum gravity.",
      voiceHi: "विज्ञान की सबसे बड़ी शक्ति अपनी सीमाओं को ईमानदारी से स्वीकार करना है। घटना क्षितिज के बाहर आइंस्टीन के समीकरण दूरबीन के प्रेक्षणों से सटीक मेल खाते हैं। पर बिल्कुल केंद्र पर गणित अनंत हो जाता है—यानी वहाँ हमें भविष्य में क्वांटम गुरुत्वाकर्षण के नए सिद्धांत की आवश्यकता होगी।",
      conceptId: "bh.horizon",
      cameraPose: { pos: [0.4, 1.3, 6.2], target: [0, 0, 0] },
      highlight: ["bh-horizon"],
      labels: ["bh-horizon"],
      showGrid: false, showRays: false, showDisk: true, showSingularity: true
    }
  ];

  const tourKeyframes = [
    { pose: { pos: [0, 1.8, 9.6], target: [0, 0, 0] }, durationSec: 3.5 },
    { pose: { pos: [4.8, 1.0, 4.4], target: [0, 0, 0] }, durationSec: 4.0 },
    { pose: { pos: [0.0, 4.8, 5.2], target: [0, -0.2, 0] }, durationSec: 4.0 },
    { pose: { pos: [-5.0, 1.6, 3.8], target: [0, 0, 0] }, durationSec: 4.0 }
  ];

  // Autonomous v2.2 Cinematic Lesson Sequence (11 cues, hands-free start to completion)
  const cinematicSequence = [
    {
      id: "bh-cue-1-establish",
      stageIndex: 0,
      trigger: "immediate",
      camera: { action: "establishing", target: [0, 0, 0], radius: 11.8, height: 4.2, startAngle: -0.5, endAngle: 0.12, durationSec: 4.2, easing: "easeInOutSine" },
      actions: [
        { name: "resetProbe" },
        { name: "setMass", params: { massSolar: 10 } },
        { name: "setCollapse", params: { active: false, progress: 0 } },
        { name: "setClocksVisible", params: { visible: false } },
        { name: "setSingularityVisible", params: { visible: false } },
        { name: "setHorizonCutaway", params: { enabled: false } }
      ],
      narration: { mode: "stage", pauseAfterSec: 0.45 },
      waitFor: ["camera", "narration"],
      timeoutSec: 42
    },
    {
      id: "bh-cue-2-collapse",
      stageIndex: 0,
      trigger: "after-previous",
      camera: { action: "approach", target: [0, 0, 0], distance: 6.4, height: 1.85, durationSec: 4.6, easing: "easeInOutSine" },
      actions: [{ name: "setDiskVisible", params: { visible: false } }, { name: "setCollapse", params: { active: true, progress: 0 } }],
      audio: { sfx: "horizonCross", panX: 0 },
      narration: { mode: "none" },
      waitFor: ["camera"],
      timeoutSec: 12
    },
    {
      id: "bh-cue-3-horizon-approach",
      stageIndex: 0,
      trigger: "after-previous",
      camera: { action: "approach", target: [0, 0, 0], distance: 4.6, height: 1.15, durationSec: 3.4, easing: "easeInOutCubic" },
      actions: [{ name: "setCollapse", params: { active: false, progress: 1 } }, { name: "setDiskVisible", params: { visible: true } }],
      narration: { mode: "none" },
      waitFor: ["camera"],
      timeoutSec: 12
    },
    {
      id: "bh-cue-4-photon-orbit",
      stageIndex: 1,
      trigger: "after-previous",
      camera: { action: "orbit", target: [0, 0, 0], radius: 5.8, height: 0.95, startAngle: 0.15, endAngle: 1.85, durationSec: 5.0, easing: "easeInOutSine" },
      actions: [{ name: "setDiskVisible", params: { visible: false } }, { name: "setRaysVisible", params: { visible: true } }],
      narration: { mode: "stage", pauseAfterSec: 0.4 },
      waitFor: ["camera", "narration"],
      timeoutSec: 42
    },
    {
      id: "bh-cue-5-accretion-closeup",
      stageIndex: 2,
      trigger: "after-previous",
      camera: { action: "closeUp", target: [0, 0, 0], toPos: [-2.6, 2.3, 5.6], durationSec: 4.0, easing: "easeOutCubic" },
      actions: [{ name: "setRaysVisible", params: { visible: false } }, { name: "setDiskVisible", params: { visible: true } }],
      narration: { mode: "stage", pauseAfterSec: 0.4 },
      waitFor: ["camera", "narration"],
      timeoutSec: 42
    },
    {
      id: "bh-cue-6-spacetime-flythrough",
      stageIndex: 3,
      trigger: "after-previous",
      camera: {
        action: "flyThrough",
        waypoints: [
          [-2.6, 2.3, 5.6],
          [2.8, 3.6, 5.8],
          [5.6, 2.4, 1.8],
          [1.6, 3.3, 8.2]
        ],
        target: [0, -0.3, 0],
        durationSec: 5.4,
        easing: "easeInOutSine"
      },
      actions: [{ name: "setGridVisible", params: { visible: true } }, { name: "setMass", params: { massSolar: 30 } }],
      narration: { mode: "stage", pauseAfterSec: 0.35 },
      waitFor: ["camera", "narration"],
      timeoutSec: 44
    },
    {
      id: "bh-cue-7-probe-launch",
      stageIndex: 3,
      trigger: "after-previous",
      camera: { action: "dolly", offset: [0.0, 0.85, 0.9], target: [0, 0, 0], durationSec: 2.6, easing: "easeInOutCubic" },
      actions: [{ name: "launchProbe", params: { probeRadiusRs: 4.0, tangentialSpeedC: 0.36 } }],
      audio: { sfx: "orbitLaunch", panX: 0 },
      narration: { mode: "none" },
      waitFor: ["camera", "event:probe.settled"],
      timeoutSec: 16,
      onTimeout: "advance"
    },
    {
      id: "bh-cue-8-probe-track",
      stageIndex: 3,
      trigger: "event",
      triggerEvent: "probe.settled",
      camera: { action: "trackTarget", targetId: "bh-probe", offset: [1.3, 1.1, 2.4], durationSec: 3.4, easing: "easeInOutSine" },
      narration: { mode: "none" },
      waitFor: ["camera"],
      timeoutSec: 10
    },
    {
      id: "bh-cue-9-time-dilation-clocks",
      stageIndex: 4,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [0, 1.5, 8.0], toTarget: [0, 0.35, 0], fov: 44, durationSec: 3.8, easing: "easeInOutCubic" },
      actions: [{ name: "setClocksVisible", params: { visible: true } }],
      narration: { mode: "stage", pauseAfterSec: 0.45 },
      waitFor: ["camera", "narration"],
      timeoutSec: 42
    },
    {
      id: "bh-cue-10-limits-of-physics",
      stageIndex: 5,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [0.4, 1.3, 6.2], toTarget: [0, 0, 0], fov: 42, durationSec: 3.6, easing: "easeInOutCubic" },
      actions: [
        { name: "setClocksVisible", params: { visible: false } },
        { name: "setHorizonCutaway", params: { enabled: true } },
        { name: "setSingularityVisible", params: { visible: true } }
      ],
      narration: { mode: "stage", pauseAfterSec: 0.5 },
      waitFor: ["camera", "narration"],
      timeoutSec: 44
    },
    {
      id: "bh-cue-11-finale-interpolate",
      stageIndex: 5,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [0.2, 2.7, 10.8], toTarget: [0, -0.1, 0], fov: 46, durationSec: 3.6, easing: "easeInOutCubic" },
      actions: [
        { name: "setSingularityVisible", params: { visible: false } },
        { name: "setHorizonCutaway", params: { enabled: false } },
        { name: "setMass", params: { massSolar: 10 } }
      ],
      narration: { mode: "none" },
      waitFor: ["camera"],
      timeoutSec: 12
    }
  ];

  const experienceDef = {
    id: "blackhole",
    title: "Black Holes & Spacetime",
    subtitle: "Schwarzschild Geometry, Lensing & Orbital Capture",
    subject: "Physics",
    category: "physics",
    ambience: "space",
    orbitMode: "camera",
    neurosyncKey: "vxNeuroSyncState_physics_v1",
    minDist: 2.3,
    maxDist: 18.0,
    environment: { type: "space-observatory", supportsBackdropSwitch: false },
    scientificDisclosure: {
      classification: "validated-math-visual-approximation",
      summary: "Educational visualization: GLSL lensing, photon ring glow, accretion disk, and stellar collapse shell are artistic approximations (not full general-relativistic raytracing or hydrodynamic simulation). Space is a vacuum; ambient drone & cues are designed sonification. SI telemetry & dual-clock rates use exact Schwarzschild equations. The central r → 0 singularity reflects a limit of General Relativity."
    },
    assets: [
      { kind: "glb", id: "space_probe", url: "./models/space_probe.glb" },
      { kind: "procedural-glsl", id: "schwarzschild-scene" }
    ],
    cutawayEntityIds: ["bh-accretion-disk"],
    accentResolver() { return 0x1b4e66; },
    structures,
    stages,
    tourKeyframes,
    cinematicSequence,
    simulation: {
      id: "blackhole",
      title: "Schwarzschild & Probe Experiment",
      params: {
        massSolar: { label: "Black Hole Mass (M☉)", labelHi: "ब्लैक होल द्रव्यमान (M☉)", type: "range", min: 3, max: 65, step: 1, unit: "M☉", default: 10 },
        probeRadiusRs: { label: "Probe Start Radius (r/r_s)", labelHi: "यान प्रारंभिक दूरी (r/r_s)", type: "range", min: 1.4, max: 8.0, step: 0.2, unit: "r_s", default: 4.0 },
        tangentialSpeedC: { label: "Launch Speed (v/c)", labelHi: "प्रक्षेपण गति (v/c)", type: "range", min: 0.08, max: 0.72, step: 0.02, unit: "c", default: 0.36 }
      },
      experiment: {
        prompt: "Predict the test probe's trajectory for your chosen radius and launch speed:",
        promptHi: "चुनी गई दूरी और गति के आधार पर यान के पथ का अनुमान लगाएँ:",
        choices: [
          { id: "orbit", label: "Bound / Precessing Orbit", labelHi: "सुरक्षित कक्षा" },
          { id: "escape", label: "Escapes Gravity", labelHi: "गुरुत्व से पलायन" },
          { id: "capture", label: "Spirals past Horizon", labelHi: "क्षितिज में पतन" }
        ],
        actionLabel: "Launch Probe",
        actionLabelHi: "यान प्रक्षेपित करें",
        conceptId: "bh.orbits"
      }
    },
    legend: [
      { color: "#0c1118", label: "Event horizon (1 r_s)" },
      { color: "#e5b567", label: "Photon ring (1.5 r_s)" },
      { color: "#38cfc4", label: "ISCO (3 r_s) & Probe" }
    ],
    loadingNote: "Loading deep-space observatory probe & compiling GLSL lensing, collapse, and accretion shaders.",

    mount(api) {
      const { THREE, envRoot, root, assetMgr, interactMgr, simManager, getQualityConfig, setLabels, camera } = api;
      const SimMgr = (typeof window !== "undefined" && window.VexedusSimulationManager) || null;
      const AudioSys = (typeof window !== "undefined" && (window.VexedusAudio || window.VexedusSound)) || null;

      api.setSceneBackground(0x060b14, 18, 68);
      envRoot.add(new THREE.AmbientLight(0x7c9bc0, 0.72));
      const key = new THREE.PointLight(0xffb478, 2.5, 38); key.position.set(0, 1.5, 0); envRoot.add(key);
      const rim = new THREE.DirectionalLight(0x88d4ff, 1.25); rim.position.set(-5, 6, 5); envRoot.add(rim);
      const fill = new THREE.DirectionalLight(0xffe0b8, 0.55); fill.position.set(6, 2, 6); envRoot.add(fill);

      // Lensing Sky Sphere
      const skyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uStrength: { value: 0.9 } },
        side: THREE.BackSide,
        depthWrite: false
      });
      envRoot.add(new THREE.Mesh(new THREE.SphereGeometry(46, 24, 16), skyMat));

      // Instanced background starfield scaled dynamically by quality tier
      const qCfg = getQualityConfig();
      const maxStars = 2500;
      const starInst = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.055, 0),
        new THREE.MeshBasicMaterial({ color: 0xc5e1ff, transparent: true, opacity: 0.85, depthWrite: false }),
        maxStars
      );
      const dummyMat = new THREE.Matrix4();
      const dummyPos = new THREE.Vector3();
      const dummyQ = new THREE.Quaternion();
      const dummyScale = new THREE.Vector3();
      for (let i = 0; i < maxStars; i++) {
        const a = i * 2.399963;
        const r = 19 + (i % 41) * 0.55;
        const s = 0.55 + ((i * 17) % 10) * 0.12;
        dummyPos.set(Math.cos(a) * r, Math.sin(a * 1.37) * r * 0.62, Math.sin(a) * r);
        dummyScale.setScalar(s);
        dummyMat.compose(dummyPos, dummyQ, dummyScale);
        starInst.setMatrixAt(i, dummyMat);
      }
      starInst.instanceMatrix.needsUpdate = true;
      starInst.count = Math.min(maxStars, qCfg.starCount || 950);
      envRoot.add(starInst);

      // Event Horizon (pitch black core) + Fresnel Photon Ring glow shader
      const horizonGroup = new THREE.Group();
      const horizonMat = new THREE.MeshBasicMaterial({ color: 0x010204, transparent: false, opacity: 1.0 });
      const horizonMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 36, 28), horizonMat);
      const photonGlowMat = new THREE.ShaderMaterial({
        vertexShader: PHOTON_VERTEX,
        fragmentShader: PHOTON_FRAGMENT,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const horizonHalo = new THREE.Mesh(new THREE.SphereGeometry(1.16, 36, 28), photonGlowMat);
      horizonGroup.add(horizonMesh, horizonHalo);
      root.add(horizonGroup);
      interactMgr.registerEntity("bh-horizon", horizonGroup, ENTITY_META["bh-horizon"]);

      // "Limits of Current Physics" Singularity / Quantum-Gravity Unknown Core
      const singularityGroup = new THREE.Group();
      const singCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 1),
        new THREE.MeshBasicMaterial({ color: 0xffd27a, wireframe: true, transparent: true, opacity: 0.98, depthTest: false })
      );
      singCore.renderOrder = 11;
      const singPulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xe86874, wireframe: true, transparent: true, opacity: 0.65, depthTest: false })
      );
      singPulse.renderOrder = 10;
      const singInner = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false })
      );
      singInner.renderOrder = 12;
      const singCv = document.createElement("canvas");
      singCv.width = 512; singCv.height = 112;
      const singCtx = singCv.getContext("2d");
      const singTex = new THREE.CanvasTexture(singCv);
      singTex.minFilter = THREE.LinearFilter;
      const drawSingularityBadge = () => {
        const isHi = api.getLanguage() === "hi";
        singCtx.clearRect(0, 0, 512, 112);
        singCtx.fillStyle = "rgba(18, 12, 24, 0.90)";
        singCtx.strokeStyle = "#e86874";
        singCtx.lineWidth = 4;
        singCtx.beginPath();
        singCtx.roundRect ? singCtx.roundRect(6, 6, 500, 100, 18) : singCtx.rect(6, 6, 500, 100);
        singCtx.fill(); singCtx.stroke();
        singCtx.textAlign = "center"; singCtx.textBaseline = "middle";
        singCtx.font = "700 28px system-ui,-apple-system,sans-serif";
        singCtx.fillStyle = "#ffd27a";
        singCtx.fillText(isHi ? "r → 0 : अज्ञात सीमा (GR Limit)" : "r → 0 : UNKNOWN (GR LIMIT)", 256, 40);
        singCtx.font = "500 21px system-ui,-apple-system,sans-serif";
        singCtx.fillStyle = "#e2e8f0";
        singCtx.fillText(isHi ? "क्वांटम गुरुत्वाकर्षण आवश्यक" : "Quantum gravity theory needed", 256, 76);
        singTex.needsUpdate = true;
      };
      drawSingularityBadge();
      const singLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: singTex, transparent: true, depthTest: false }));
      singLabel.position.set(0, 0.85, 0);
      singLabel.scale.set(2.35, 0.52, 1);
      singLabel.renderOrder = 13;
      singularityGroup.add(singCore, singPulse, singInner, singLabel);
      singularityGroup.visible = false;
      root.add(singularityGroup);

      // Animated Gravitational Collapse Demo (fiery molten plasma shader -> event horizon)
      const collapseGroup = new THREE.Group();
      const collapseCoreMat = new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          precision mediump float;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          uniform float uProgress;
          void main() {
            float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
            float rim = pow(1.0 - ndv, 1.8);
            vec3 coreCol = vec3(0.92, 0.28, 0.04);
            vec3 hotCol = vec3(1.0, 0.72, 0.22);
            vec3 col = mix(coreCol, hotCol, rim * 0.85 + 0.15 * ndv);
            float alpha = mix(0.72, 0.22, uProgress) * (0.45 + 0.55 * (1.0 - ndv * 0.45));
            gl_FragColor = vec4(col * (0.95 + rim * 1.15), alpha);
          }
        `,
        uniforms: { uProgress: { value: 0.0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const collapseCore = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 24), collapseCoreMat);
      const collapseShellA = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xff9b38, wireframe: true, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      const collapseShellB = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, wireframe: true, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      const collapsePartCount = 160;
      const collapsePartPos = new Float32Array(collapsePartCount * 3);
      const collapsePartDirs = [];
      for (let i = 0; i < collapsePartCount; i++) {
        const theta = i * 2.399963;
        const y = 1 - (i / (collapsePartCount - 1)) * 2;
        const rr = Math.sqrt(Math.max(0, 1 - y * y));
        const dx = Math.cos(theta) * rr;
        const dz = Math.sin(theta) * rr;
        collapsePartDirs.push([dx, y, dz, 0.55 + ((i * 37) % 100) / 100 * 0.95]);
      }
      const collapsePartGeo = new THREE.BufferGeometry();
      collapsePartGeo.setAttribute("position", new THREE.BufferAttribute(collapsePartPos, 3));
      const collapsePoints = new THREE.Points(
        collapsePartGeo,
        new THREE.PointsMaterial({ color: 0xffb85c, size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      collapseGroup.add(collapseCore, collapseShellA, collapseShellB, collapsePoints);
      collapseGroup.visible = false;
      root.add(collapseGroup);

      let collapseActive = false;
      let collapseProgress = 0;
      function applyCollapseVisual(p) {
        const t = Math.max(0, Math.min(1, p));
        // Smooth accelerated infall from 2.9 r_s down to 0.92 r_s (inside horizon)
        const ease = t * t * (1.25 - 0.25 * t);
        const coreR = 2.85 - ease * 1.93;
        collapseCore.scale.setScalar(Math.max(0.88, coreR));
        collapseShellA.scale.setScalar(Math.max(1.04, 3.35 - ease * 2.30));
        collapseShellB.scale.setScalar(Math.max(1.08, 3.9 - ease * 2.75));
        collapseCoreMat.uniforms.uProgress.value = t;
        collapseShellA.material.opacity = 0.30 * (1 - t * 0.62);
        collapseShellB.material.opacity = 0.20 * (1 - t * 0.52);
        for (let i = 0; i < collapsePartCount; i++) {
          const d = collapsePartDirs[i];
          const rad = Math.max(0.95, coreR + d[3] * (1.0 - t * 0.9));
          collapsePartPos[i * 3] = d[0] * rad;
          collapsePartPos[i * 3 + 1] = d[1] * rad;
          collapsePartPos[i * 3 + 2] = d[2] * rad;
        }
        collapsePartGeo.attributes.position.needsUpdate = true;
      }
      applyCollapseVisual(0);

      // Sharp Photon Sphere indicator (1.5 r_s)
      const photonRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.025, 12, qCfg.segments || 96),
        new THREE.MeshBasicMaterial({ color: 0xf7c56e, transparent: true, opacity: 0.92 })
      );
      photonRing.rotation.x = Math.PI / 2;
      root.add(photonRing);
      interactMgr.registerEntity("bh-photon-sphere", photonRing, ENTITY_META["bh-photon-sphere"]);

      // ISCO threshold ring (3.0 r_s)
      const iscoRing = new THREE.Mesh(
        new THREE.RingGeometry(2.97, 3.04, qCfg.segments || 96),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, transparent: true, opacity: 0.54, side: THREE.DoubleSide })
      );
      iscoRing.rotation.x = -Math.PI / 2;
      root.add(iscoRing);

      // GLSL Accretion Disk with Doppler beaming (lean tessellation for mobile GPU fill-rate)
      const diskSegs = Math.min(72, qCfg.segments || 64);
      const diskMat = new THREE.ShaderMaterial({
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uMass: { value: 10.0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      const diskMesh = new THREE.Mesh(new THREE.RingGeometry(1.45, 4.8, diskSegs, 12), diskMat);
      diskMesh.rotation.x = Math.PI / 2;
      root.add(diskMesh);
      interactMgr.registerEntity("bh-accretion-disk", diskMesh, ENTITY_META["bh-accretion-disk"]);

      // Flamm's Paraboloid Spacetime Embedding Grid
      const gridGeo = new THREE.PlaneGeometry(14, 14, 26, 26);
      gridGeo.rotateX(-Math.PI / 2);
      const gridMat = new THREE.MeshBasicMaterial({ color: 0x3d88b5, wireframe: true, transparent: true, opacity: 0.34 });
      const spacetimeGrid = new THREE.Mesh(gridGeo, gridMat);
      spacetimeGrid.position.y = -0.35;
      root.add(spacetimeGrid);
      interactMgr.registerEntity("bh-spacetime-grid", spacetimeGrid, ENTITY_META["bh-spacetime-grid"]);

      function deformGrid(massSolar) {
        const posAttr = gridGeo.attributes.position;
        const depthScale = 0.55 + (massSolar / 65) * 1.15;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getZ(i);
          const r = Math.hypot(x, z);
          const well = -depthScale * 2.25 / Math.max(0.95, r);
          posAttr.setY(i, Math.max(-2.75, well));
        }
        posAttr.needsUpdate = true;
      }
      deformGrid(10);

      // Geodesic Light Ray Deflection Curves
      const raysGroup = new THREE.Group();
      [-2.2, -1.65, 1.65, 2.2].forEach((offset) => {
        const sign = offset < 0 ? -1 : 1;
        const bend = Math.abs(offset) < 1.8 ? 0.92 : 0.42;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-6.0, 0.05, offset),
          new THREE.Vector3(-2.0, 0.05, offset * 0.88),
          new THREE.Vector3(0.0, 0.05, offset - sign * bend),
          new THREE.Vector3(2.5, 0.05, offset - sign * bend * 1.6),
          new THREE.Vector3(5.8, 0.05, offset - sign * bend * 2.4)
        ]);
        raysGroup.add(new THREE.Mesh(
          new THREE.TubeGeometry(curve, 36, 0.024, 6, false),
          new THREE.MeshBasicMaterial({ color: 0xf4d284, transparent: true, opacity: 0.78 })
        ));
      });
      raysGroup.visible = false;
      root.add(raysGroup);

      // Live Dual-Clock Gravitational Time-Dilation Comparison (CanvasTexture dials)
      const clocksGroup = new THREE.Group();
      function makeClockDial() {
        const cv = document.createElement("canvas");
        cv.width = 320; cv.height = 360;
        const ctx = cv.getContext("2d");
        const tex = new THREE.CanvasTexture(cv);
        tex.minFilter = THREE.LinearFilter;
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        spr.scale.set(1.85, 2.08, 1);
        spr.renderOrder = 11;
        return { cv, ctx, tex, spr };
      }
      const farClock = makeClockDial();
      farClock.spr.position.set(-2.35, 1.75, 1.8);
      const nearClock = makeClockDial();
      nearClock.spr.position.set(2.35, 1.75, 1.8);
      clocksGroup.add(farClock.spr, nearClock.spr);
      clocksGroup.visible = false;
      root.add(clocksGroup);

      let farTimeSec = 0;
      let nearTimeSec = 0;
      let clockDrawTimer = 0;
      function drawDial(dial, title, secondsVal, rateRatio, accent) {
        const ctx = dial.ctx;
        ctx.clearRect(0, 0, 320, 360);
        // Dark rounded housing
        ctx.fillStyle = "rgba(8, 16, 28, 0.92)";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(10, 10, 300, 340, 24) : ctx.rect(10, 10, 300, 340);
        ctx.fill(); ctx.stroke();
        // Title
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "700 22px system-ui,-apple-system,sans-serif";
        ctx.fillStyle = accent;
        ctx.fillText(title, 160, 44);
        // Face ring
        const cx = 160, cy = 175, rad = 98;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(18, 28, 44, 0.95)"; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.stroke();
        // 12 tick marks
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          const innerR = i % 3 === 0 ? rad - 18 : rad - 11;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
          ctx.lineTo(cx + Math.cos(a) * (rad - 4), cy + Math.sin(a) * (rad - 4));
          ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : "rgba(255,255,255,0.5)";
          ctx.lineWidth = i % 3 === 0 ? 4 : 2;
          ctx.stroke();
        }
        // Hand (1 revolution = 12s for clear visual comparison!)
        const handAngle = ((secondsVal % 12) / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(handAngle) * (rad - 24), cy + Math.sin(handAngle) * (rad - 24));
        ctx.strokeStyle = accent;
        ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
        // Numeric telemetry
        ctx.font = "700 28px monospace";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(secondsVal.toFixed(1) + " s", 160, 300);
        ctx.font = "600 18px system-ui,-apple-system,sans-serif";
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText((rateRatio * 100).toFixed(1) + "% rate", 160, 330);
        dial.tex.needsUpdate = true;
      }

      // Orbiting Test Probe (real CC0 space_probe.glb + thruster plume + fallback sphere)
      const probeGroup = new THREE.Group();
      const probeHolder = new THREE.Group();
      const fallbackProbe = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0x38cfc4, emissive: 0x165c57, emissiveIntensity: 0.65, roughness: 0.3 })
      );
      probeHolder.add(fallbackProbe);

      const thrusterMat = new THREE.MeshBasicMaterial({ color: 0x56d8ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const thrusterCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 12), thrusterMat);
      thrusterCone.rotation.x = Math.PI / 2;
      thrusterCone.position.set(0, 0, -0.36);
      probeHolder.add(thrusterCone);

      const probeBeacon = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.385, 28),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
      );
      probeBeacon.rotation.x = -Math.PI / 2;
      probeBeacon.position.y = -0.32;
      probeHolder.add(probeBeacon);

      const probeFill = new THREE.PointLight(0xd8f0ff, 1.35, 3.2);
      probeFill.position.set(0.3, 0.6, 0.5);
      probeHolder.add(probeFill);

      probeGroup.add(probeHolder);
      root.add(probeGroup);
      interactMgr.registerEntity("bh-probe", probeGroup, ENTITY_META["bh-probe"]);

      const maxTrailPts = 90;
      const trailGeo = new THREE.BufferGeometry();
      const trailPos = new Float32Array(maxTrailPts * 3);
      trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
      trailGeo.setDrawRange(0, 0);
      const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0x6ce1d7, transparent: true, opacity: 0.82 }));
      root.add(trailLine);

      let probeState = SimMgr ? SimMgr.createBlackHoleProbeState(simManager.getParams("blackhole")) : { active: false, x: 4, z: 0, trail: [[4, 0]], outcome: "orbiting" };
      let lastOutcome = probeState.outcome;
      let trialPrediction = null;
      let trialCallback = null;
      let droneSyncTimer = 0;
      let loadedProbeModel = null;
      let horizonCutaway = false;

      function syncProbeVisual() {
        probeHolder.position.set(probeState.x, 0.08, probeState.z);
        if (probeState.active && (Math.abs(probeState.vx || 0) > 0.001 || Math.abs(probeState.vz || 0) > 0.001)) {
          probeHolder.rotation.y = Math.atan2(probeState.vx || 0, probeState.vz || 0);
          thrusterMat.opacity = 0.72;
        } else {
          // Point observatory dish gently toward the black hole origin
          probeHolder.rotation.y = Math.atan2(-probeState.x, -probeState.z);
          thrusterMat.opacity = 0.0;
        }
        const pts = probeState.trail || [];
        for (let i = 0; i < pts.length && i < maxTrailPts; i++) {
          trailPos[i * 3] = pts[i][0];
          trailPos[i * 3 + 1] = 0.08;
          trailPos[i * 3 + 2] = pts[i][1];
        }
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.setDrawRange(0, Math.min(pts.length, maxTrailPts));
      }
      syncProbeVisual();

      function resetProbeToParams() {
        const p = simManager.getParams("blackhole");
        probeState = { active: false, outcome: "ready", x: p.probeRadiusRs, z: 0, vx: 0, vz: 0, trail: [[p.probeRadiusRs, 0]], elapsed: 0 };
        lastOutcome = "ready";
        farTimeSec = 0;
        nearTimeSec = 0;
        syncProbeVisual();
      }

      function applyHorizonCutaway(enabled) {
        horizonCutaway = !!enabled;
        horizonMat.transparent = horizonCutaway;
        horizonMat.opacity = horizonCutaway ? 0.24 : 1.0;
        horizonMat.depthWrite = !horizonCutaway;
        horizonMat.wireframe = horizonCutaway;
        horizonMat.needsUpdate = true;
      }

      setLabels([
        { id: "bh-horizon", title: "EVENT HORIZON", titleHi: "घटना क्षितिज", sub: "1.0 r_s causal boundary", subHi: "एक-तरफ़ा सीमा", labelPos: [-1.8, 1.35, 0], anchorPos: [-0.85, 0.45, 0], color: "#38cfc4" },
        { id: "bh-photon-sphere", title: "PHOTON SPHERE", titleHi: "फोटॉन गोलक", sub: "1.5 r_s unstable light orbit", subHi: "प्रकाश का अस्थिर पथ", labelPos: [2.1, 1.15, 0], anchorPos: [1.5, 0, 0], color: "#e5b567" },
        { id: "bh-accretion-disk", title: "ACCRETION DISK", titleHi: "अभिवृद्धि डिस्क", sub: "ISCO at 3.0 r_s", subHi: "ISCO = 3.0 r_s", labelPos: [2.6, -1.1, 0.5], anchorPos: [2.9, 0, 0.4], color: "#e86874" },
        { id: "bh-spacetime-grid", title: "SPACETIME CURVATURE", titleHi: "वक्रता जाल", sub: "Embedding geometry", subHi: "अंतरिक्ष झुकाव", labelPos: [-2.6, -1.45, 1.2], anchorPos: [-2.2, -0.75, 1.0], color: "#56a0f5" },
        { id: "bh-probe", title: "OBSERVATORY PROBE", titleHi: "परीक्षण यान", sub: "Orbit & clock rate", subHi: "कक्षा व घड़ी दर", labelPos: [2.2, 1.65, 1.4], anchorPos: [3.2, 0.1, 0], color: "#38cfc4" }
      ]);

      const probeLoadPromise = (assetMgr && typeof assetMgr.loadGlb === "function")
        ? assetMgr.loadGlb("./models/space_probe.glb").catch(() => null)
        : Promise.resolve(null);

      return probeLoadPromise.then((probeGlb) => {
        if (probeGlb && probeGlb.scene) {
          loadedProbeModel = probeGlb.scene.clone(true);
          // Normalize space_probe.glb to crisp hero observatory scale (~0.85m wingspan)
          const box = new THREE.Box3().setFromObject(loadedProbeModel);
          const sz = new THREE.Vector3();
          const ctr = new THREE.Vector3();
          box.getSize(sz);
          box.getCenter(ctr);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
          const s = 0.88 / maxDim;
          loadedProbeModel.scale.setScalar(s);
          loadedProbeModel.position.set(-ctr.x * s, -ctr.y * s, -ctr.z * s);
          fallbackProbe.visible = false;
          probeHolder.add(loadedProbeModel);
        }

        drawDial(farClock, api.getLanguage() === "hi" ? "दूरस्थ घड़ी (t∞)" : "DISTANT CLOCK (t∞)", 0, 1.0, "#56a0f5");
        drawDial(nearClock, api.getLanguage() === "hi" ? "यान घड़ी (τ)" : "PROBE CLOCK (τ)", 0, 0.866, "#38cfc4");

        return {
          cinematicActions: {
            setMass(params) {
              const m = Math.max(3, Math.min(65, Number(params && params.massSolar) || 10));
              simManager.setParam("blackhole", "massSolar", m);
              deformGrid(m);
            },
            setGridVisible(params) {
              spacetimeGrid.visible = !(params && params.visible === false);
            },
            setRaysVisible(params) {
              raysGroup.visible = !!(params && params.visible);
            },
            setDiskVisible(params) {
              diskMesh.visible = !(params && params.visible === false);
            },
            setCollapse(params) {
              collapseActive = !!(params && params.active);
              if (params && typeof params.progress === "number") {
                collapseProgress = Math.max(0, Math.min(1, params.progress));
                applyCollapseVisual(collapseProgress);
              }
              collapseGroup.visible = collapseActive;
            },
            setClocksVisible(params) {
              clocksGroup.visible = !!(params && params.visible);
              if (clocksGroup.visible) {
                farTimeSec = 0;
                nearTimeSec = 0;
              }
            },
            setSingularityVisible(params) {
              singularityGroup.visible = !!(params && params.visible);
              if (singularityGroup.visible) drawSingularityBadge();
            },
            setHorizonCutaway(params) {
              applyHorizonCutaway(!!(params && params.enabled));
            },
            setProbeParams(params) {
              if (params && typeof params.probeRadiusRs === "number") simManager.setParam("blackhole", "probeRadiusRs", params.probeRadiusRs);
              if (params && typeof params.tangentialSpeedC === "number") simManager.setParam("blackhole", "tangentialSpeedC", params.tangentialSpeedC);
              resetProbeToParams();
            },
            resetProbe() {
              resetProbeToParams();
            },
            launchProbe(params) {
              if (params && typeof params.probeRadiusRs === "number") simManager.setParam("blackhole", "probeRadiusRs", params.probeRadiusRs);
              if (params && typeof params.tangentialSpeedC === "number") simManager.setParam("blackhole", "tangentialSpeedC", params.tangentialSpeedC);
              const p = simManager.getParams("blackhole");
              probeState = SimMgr
                ? SimMgr.createBlackHoleProbeState(p)
                : { active: true, x: p.probeRadiusRs, z: 0, vx: 0, vz: 0.7, trail: [[p.probeRadiusRs, 0]], outcome: "in-flight", elapsed: 0 };
              lastOutcome = "in-flight";
              trialPrediction = null;
              trialCallback = null;
              syncProbeVisual();
              api.emitPhase(api.getLanguage() === "hi" ? "यान प्रक्षेपित" : "Probe In Flight", "#38cfc4");
            }
          },
          getTargetPosition(targetId) {
            if (targetId === "bh-probe") {
              return [probeHolder.position.x, probeHolder.position.y, probeHolder.position.z];
            }
            if (targetId === "bh-horizon") return [0, 0, 0];
            return null;
          },
          resetCinematicState() {
            simManager.setParam("blackhole", "massSolar", 10);
            deformGrid(10);
            spacetimeGrid.visible = false;
            raysGroup.visible = false;
            diskMesh.visible = true;
            collapseActive = false;
            collapseProgress = 0;
            collapseGroup.visible = false;
            applyCollapseVisual(0);
            clocksGroup.visible = false;
            singularityGroup.visible = false;
            applyHorizonCutaway(false);
            resetProbeToParams();
          },
          onLanguageChange() {
            drawSingularityBadge();
          },
          onQualityChange(cfg) {
            starInst.count = Math.min(maxStars, cfg.starCount || 950);
          },
          onStage(stage) {
            spacetimeGrid.visible = stage.showGrid !== false;
            raysGroup.visible = !!stage.showRays;
            diskMesh.visible = stage.showDisk !== false;
            clocksGroup.visible = !!stage.showClocks;
            singularityGroup.visible = !!stage.showSingularity;
            applyHorizonCutaway(!!stage.showSingularity);
            if (stage.showSingularity) drawSingularityBadge();
          },
          setGridVisible(on) { spacetimeGrid.visible = !!on; },
          isGridVisible() { return spacetimeGrid.visible; },
          setRaysVisible(on) { raysGroup.visible = !!on; },
          onSimParamChange(keyChanged, val) {
            if (keyChanged === "massSolar") deformGrid(Number(val) || 10);
            if (keyChanged === "probeRadiusRs" || keyChanged === "tangentialSpeedC") {
              const p = simManager.getParams("blackhole");
              probeState.x = p.probeRadiusRs;
              probeState.z = 0;
              syncProbeVisual();
            }
          },
          runExperiment(predictionChoice, onComplete) {
            const p = simManager.getParams("blackhole");
            probeState = SimMgr.createBlackHoleProbeState(p);
            lastOutcome = "in-flight";
            trialPrediction = predictionChoice || null;
            trialCallback = onComplete || null;
            syncProbeVisual();
            api.emitAudioCue("orbitLaunch", 0);
            api.emitObserve({ conceptId: "bh.orbits", type: "simulation.explored", outcome: { note: "Probe launched" } });
          },
          getTelemetryReadout() {
            const t = simManager.getReadouts("blackhole");
            return [
              { label: "r_s (SI)", value: t.rsKm.toFixed(1) + " km" },
              { label: "ISCO (3 r_s)", value: t.iscoKm.toFixed(1) + " km" },
              { label: "Clock √(1−r_s/r)", value: (t.timeRateRatio * 100).toFixed(1) + "%" },
              { label: "Probe", value: probeState.outcome }
            ];
          },
          getClockState() {
            return { farTimeSec, nearTimeSec };
          },
          update(dt, simTime, rawDt) {
            const params = simManager.getParams("blackhole");
            const m = Number(params.massSolar) || 10;
            const visualScale = 0.85 + Math.log10(Math.max(3, m) / 3) * 0.25;
            horizonGroup.scale.setScalar(visualScale);

            skyMat.uniforms.uTime.value = simTime;
            skyMat.uniforms.uStrength.value = 0.72 + (m / 65) * 0.68;
            photonGlowMat.uniforms.uTime.value = simTime;
            diskMat.uniforms.uTime.value = simTime;
            diskMat.uniforms.uMass.value = m;

            if (collapseActive && dt > 0) {
              collapseProgress = Math.min(1, collapseProgress + dt * 0.22);
              applyCollapseVisual(collapseProgress);
              collapseShellA.rotation.y += dt * 0.35;
              collapseShellB.rotation.x -= dt * 0.28;
            }

            if (singularityGroup.visible) {
              singCore.rotation.y = simTime * 1.4;
              singCore.rotation.x = simTime * 0.9;
              singPulse.scale.setScalar(0.92 + Math.sin(simTime * 3.8) * 0.14);
            }

            // Live Dual-Clock gravitational time-dilation comparison (throttled ~10 Hz draw)
            if (clocksGroup.visible && dt > 0) {
              const rLive = Math.hypot(probeState.x, probeState.z);
              const rRatio = Math.max(1.02, rLive > 0.01 ? rLive : Number(params.probeRadiusRs) || 4.0);
              const rateRatio = Math.sqrt(Math.max(0, 1 - 1 / rRatio));
              farTimeSec += dt;
              nearTimeSec += dt * rateRatio;
              clockDrawTimer += (rawDt || dt);
              if (clockDrawTimer >= 0.1) {
                clockDrawTimer = 0;
                const isHi = api.getLanguage() === "hi";
                drawDial(farClock, isHi ? "दूरस्थ घड़ी (t∞)" : "DISTANT CLOCK (t∞)", farTimeSec, 1.0, "#56a0f5");
                drawDial(nearClock, isHi ? `यान घड़ी @ ${rRatio.toFixed(1)} r_s` : `PROBE @ ${rRatio.toFixed(1)} r_s`, nearTimeSec, rateRatio, rateRatio < 0.65 ? "#f59e0b" : "#38cfc4");
              }
            }

            // Subtle beacon pulse on observatory probe
            probeBeacon.scale.setScalar(0.95 + Math.sin(simTime * 2.8) * 0.08);

            // Throttle audio drone proximity smoothing (~12 Hz instead of every render tick)
            droneSyncTimer += (rawDt || dt || 0);
            if (droneSyncTimer >= 0.08 && AudioSys && typeof AudioSys.setDroneProximity === "function" && camera && typeof camera.getDistance === "function") {
              droneSyncTimer = 0;
              const dist = camera.getDistance();
              const prox = Math.max(0, Math.min(1, 1 - (dist - 2.3) / 10.5));
              AudioSys.setDroneProximity(prox);
            }

            if (dt > 0 && SimMgr && probeState.active) {
              SimMgr.stepBlackHoleProbe(probeState, dt);
              syncProbeVisual();

              if (probeState.outcome !== lastOutcome) {
                lastOutcome = probeState.outcome;
                if (probeState.outcome === "captured") {
                  api.emitAudioCue("horizonCross", 0);
                  api.emitPhase(api.getLanguage() === "hi" ? "क्षितिज पार" : "Horizon Crossed", "#e86874");
                } else if (probeState.outcome === "escaped") {
                  api.emitPhase(api.getLanguage() === "hi" ? "यान पलायन" : "Probe Escaped", "#56a0f5");
                } else if (probeState.outcome === "orbiting") {
                  api.emitPhase(api.getLanguage() === "hi" ? "स्थायी कक्षा" : "Stable / Precessing Orbit", "#38cfc4");
                }
                if (probeState.outcome === "captured" || probeState.outcome === "escaped" || probeState.outcome === "orbiting") {
                  if (typeof api.emitEvent === "function") {
                    api.emitEvent("probe.settled", { outcome: probeState.outcome, x: probeState.x, z: probeState.z });
                  }
                }
                if (trialCallback && (probeState.outcome === "captured" || probeState.outcome === "escaped" || probeState.outcome === "orbiting")) {
                  const actual = probeState.outcome === "captured" ? "capture" : probeState.outcome === "escaped" ? "escape" : "orbit";
                  const cb = trialCallback;
                  trialCallback = null;
                  cb({ actual, predicted: trialPrediction, correct: trialPrediction === actual });
                }
              }
            }
          },
          dispose() {}
        };
      });
    }
  };

  return experienceDef;
});
