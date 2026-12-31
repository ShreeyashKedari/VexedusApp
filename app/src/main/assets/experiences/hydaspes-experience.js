/* ==========================================================================
   VEXEDUS Experience 4 — History: Battle of the Hydaspes (326 BCE)
   Alexander the Great (Sikandar) vs. King Porus (Puru) at the Jhelum River
   - Historically grounded multi-part procedural terrain & river GLSL shader
   - InstancedMesh Macedonian Phalanx (sarissas), Companion Cavalry, Indian
     Infantry, Chariots in mudflats, multi-part War Elephants, camps, trees,
     and wind-swaying banners
   - Symbolic Leader Focal Reconstructions: Alexander & King Porus
   - 10-stage English/Hindi timeline + Play/Pause/Scrub simulation +
     3D Ground View vs. Strategic Map Overview toggle
   - Layered river/wind/rain ambience + respectful war drums, horns, cadence,
     and elephant trumpet cues
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHydaspesExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const RIVER_VERTEX = `
    precision mediump float;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    uniform float uTime;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float wave = sin(pos.y * 2.2 - uTime * 3.1) * 0.035 + cos(pos.x * 3.8 + uTime * 2.0) * 0.02;
      pos.z += wave;
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const RIVER_FRAGMENT = `
    precision mediump float;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    uniform float uTime;
    uniform float uStorm;

    void main() {
      float flow1 = sin(vUv.y * 26.0 - uTime * 2.8 + sin(vUv.x * 12.0) * 1.4);
      float flow2 = cos(vUv.x * 18.0 + vUv.y * 14.0 - uTime * 1.9);
      float foam = smoothstep(0.62, 0.98, 0.5 + 0.35 * flow1 + 0.25 * flow2);
      vec3 deep = mix(vec3(0.08, 0.26, 0.40), vec3(0.05, 0.14, 0.24), uStorm);
      vec3 shallow = mix(vec3(0.18, 0.46, 0.62), vec3(0.14, 0.30, 0.42), uStorm);
      vec3 col = mix(deep, shallow, 0.4 + 0.3 * flow1);
      col += foam * vec3(0.32, 0.48, 0.58) * (0.45 + 0.3 * uStorm);
      gl_FragColor = vec4(col, 0.88);
    }
  `;

  const ENTITY_META = {
    "hyd-river": {
      title: "Hydaspes (Jhelum) River",
      titleHi: "वितस्ता / झेलम नदी (Hydaspes)",
      summary: "Swollen by Himalayan snowmelt and monsoon storms in May–July 326 BCE, forcing an upstream night crossing.",
      summaryHi: "मानसून व हिमालयी बर्फ पिघलने से उफनती नदी, जिसने सीधी चढ़ाई रोकी और रात के ऊपरी पारगमन को प्रेरित किया।",
      conceptId: "hist.geography-monsoon"
    },
    "hyd-macedonian-phalanx": {
      title: "Macedonian Phalanx (Sarissa Block)",
      titleHi: "मकदूनियाई फ़ैलेन्क्स (सरिसा भाले)",
      summary: "Dense infantry carrying ~5–6 m sarissa pikes; held formation under immense elephant pressure.",
      summaryHi: "लगभग 5–6 मीटर लंबे भालों (Sarissa) से सजी पैदल पंक्ति जिसने अनुशासन बनाए रखा।",
      conceptId: "hist.phalanx-flanking"
    },
    "hyd-companion-cavalry": {
      title: "Companion Cavalry Wing",
      titleHi: "कंपैनियन घुड़सवार दल",
      summary: "Fast heavy cavalry led across the swollen river bend to outflank Porus's chariot and cavalry wings.",
      summaryHi: "नदी के ऊपरी मोड़ से पार आकर पोरस की पार्श्व पंक्ति को घेरने वाली तेज़ घुड़सवार सेना।",
      conceptId: "hist.phalanx-flanking"
    },
    "hyd-indian-elephants": {
      title: "Paurava War Elephant Line",
      titleHi: "पौरव गज-सेना (हाथियों की पंक्ति)",
      summary: "Center anchor of King Porus's army—deterred horse charges directly ahead through sheer height, scent, and shock.",
      summaryHi: "महाराजा पोरस की केंद्रीय रक्षा दीवार, जिसके सामने विपक्षी घोड़े सीधे आगे बढ़ने से कतराते थे।",
      conceptId: "hist.elephant-tactics"
    },
    "hyd-indian-chariots": {
      title: "Paurava War Chariots",
      titleHi: "पौरव युद्ध रथ",
      summary: "Mobile platforms on firm plains, but monsoon mudflats clogged narrow wooden wheels during deployment.",
      summaryHi: "सूखी भूमि पर तेज़, किंतु मानसून की गीली कीचड़ में पहिए धँस जाने से गति बाधित हुई।",
      conceptId: "hist.geography-monsoon"
    },
    "hyd-alexander": {
      title: "Alexander / Sikandar (Reconstruction)",
      titleHi: "सिकंदर (अलेक्ज़ेंडर · प्रतीकात्मक रूप)",
      summary: "Stylized bronze-and-azure commander silhouette atop Bucephalus. Facial features are historical reconstructions, not contemporary portraits.",
      summaryHi: "ब्यूसेफेलस घोड़े पर प्रतीकात्मक आकृति। चेहरा और कवच ऐतिहासिक पुनर्निर्माण हैं, वास्तविक चित्र नहीं।",
      conceptId: "hist.night-crossing"
    },
    "hyd-porus": {
      title: "King Porus / Raja Puru (Reconstruction)",
      titleHi: "महाराजा पोरस / राजा पुरु (प्रतीकात्मक रूप)",
      summary: "Tall sovereign silhouette commanding from a royal elephant tower; praised even by rival accounts for courage until battle's end.",
      summaryHi: "शाही हाथी पर सवार पौरव नरेश का प्रतीकात्मक रूप; प्रतिद्वंद्वी लेखकों ने भी उनके अदम्य साहस की प्रशंसा की।",
      conceptId: "hist.porus-reconciliation"
    }
  };

  const structures = [
    { name: "Overview", nameHi: "संपूर्ण युद्धक्षेत्र", desc: "Full 326 BCE Jhelum valley, camps, river crossing bend, and both armies.", descHi: "326 ईसा पूर्व का झेलम तट, दोनों शिविर, नदी का मोड़ और सैन्य व्यूह।", parts: Object.keys(ENTITY_META), camPos: [0, 7.8, 12.2], target: [0, 0, 0] },
    { name: "Jhelum River", nameHi: "झेलम नदी", desc: ENTITY_META["hyd-river"].summary, descHi: ENTITY_META["hyd-river"].summaryHi, parts: ["hyd-river"], camPos: [-2.4, 5.2, 5.8], target: [-1.4, 0, -1.5] },
    { name: "King Porus & Elephants", nameHi: "राजा पोरस व गज-सेना", desc: ENTITY_META["hyd-porus"].summary, descHi: ENTITY_META["hyd-porus"].summaryHi, parts: ["hyd-porus", "hyd-indian-elephants"], camPos: [5.4, 3.4, 4.2], target: [3.2, 0.4, 0.6] },
    { name: "Alexander & Cavalry", nameHi: "सिकंदर व घुड़सवार", desc: ENTITY_META["hyd-alexander"].summary, descHi: ENTITY_META["hyd-alexander"].summaryHi, parts: ["hyd-alexander", "hyd-companion-cavalry"], camPos: [1.5, 3.6, -4.4], target: [1.2, 0.4, -2.5] },
    { name: "Macedonian Phalanx", nameHi: "मकदूनियाई फ़ैलेन्क्स", desc: ENTITY_META["hyd-macedonian-phalanx"].summary, descHi: ENTITY_META["hyd-macedonian-phalanx"].summaryHi, parts: ["hyd-macedonian-phalanx"], camPos: [-0.8, 3.2, 4.2], target: [0.4, 0.3, -0.4] },
    { name: "Chariots & Mudflats", nameHi: "रथ व कीचड़", desc: ENTITY_META["hyd-indian-chariots"].summary, descHi: ENTITY_META["hyd-indian-chariots"].summaryHi, parts: ["hyd-indian-chariots"], camPos: [4.2, 2.8, 5.2], target: [2.6, 0.2, 2.5] }
  ];

  const stages = [
    {
      id: "hyd-1",
      title: "1. Campaign Context (326 BCE)",
      titleHi: "1. ऐतिहासिक पृष्ठभूमि (326 ईसा पूर्व)",
      text: "Imagine reaching the western rivers of Punjab after marching across continents. In 326 BCE, Alexander (Sikandar) stood on the western bank of the Hydaspes (modern Jhelum), facing King Porus (Puru), proud sovereign of the Paurava realm.",
      textHi: "326 ईसा पूर्व में महाद्वीपों को पार कर सिकंदर पंजाब की झेलम (वितस्ता) नदी के पश्चिमी तट पर पहुँचा। सामने पूर्वी तट पर पौरव राज्य के पराक्रमी शासक राजा पोरस अपनी सेना के साथ डटे थे।",
      key: "TAKEAWAY · Two formidable commanders meet at Punjab's Jhelum frontier.",
      keyHi: "मुख्य बात · पंजाब की झेलम सीमा पर दो सशक्त सेनापति आमने-सामने।",
      voice: "Picture two strong kings guarding opposite sides of a mighty river. In three hundred twenty-six BCE, Alexander arrived at the Hydaspes—known today as the Jhelum—expecting passage east. Across the water waited King Porus, determined to defend the Paurava heartland.",
      voiceHi: "एक विशाल नदी के दोनों किनारों पर खड़े दो प्रबल शासकों की कल्पना करें। 326 ईसा पूर्व में सिकंदर झेलम नदी के किनारे पहुँचा। दूसरी ओर पौरव नरेश राजा पोरस अपनी मातृभूमि की रक्षा के लिए पूरी तैयारी के साथ खड़े थे।",
      conceptId: "hist.geography-monsoon",
      cameraPose: { pos: [0, 8.2, 12.6], target: [0, 0, 0] },
      highlight: [],
      labels: ["hyd-river", "hyd-alexander", "hyd-porus"],
      progressT: 0.0, storm: 0.35, showArrows: false
    },
    {
      id: "hyd-2",
      title: "2. The Swollen Monsoon Hydaspes",
      titleHi: "2. मानसून से उफनती झेलम नदी",
      text: "Melting Himalayan snows and summer monsoon rains turned the river into a rushing, mud-laden barrier. Horses would panic trying to swim directly into Porus's waiting elephants across such fierce currents.",
      textHi: "हिमालय से पिघलती बर्फ और मानसूनी बारिश ने नदी को गहरा व तेज़ बना दिया। उफनती धारा के पार खड़े हाथियों के ठीक सामने घोड़े उतारना असंभव था।",
      key: "GEOGRAPHY · Deep monsoon river currents ruled out a direct frontal landing.",
      keyHi: "भूगोल · मानसून की तेज़ धारा ने सीधा आक्रमण रोक दिया।",
      voice: "Look closely at the fast blue channel cutting down the valley. Summer storms and mountain snowmelt had swollen the Hydaspes far wider and swifter than usual. No cavalry horse could wade straight across while war elephants guarded the far mudbanks.",
      voiceHi: "घाटी के बीच तेज़ बहती नीली नदी देखें। पर्वतीय बर्फ पिघलने और मानसून वर्षा से झेलम बहुत चौड़ी व प्रबल हो चुकी थी। सामने तट पर हाथियों के रहते घुड़सवारों का सीधा पार उतरना नामुमकिन था।",
      conceptId: "hist.geography-monsoon",
      cameraPose: { pos: [-2.8, 5.4, 7.6], target: [-1.4, 0, 0] },
      highlight: ["hyd-river"],
      labels: ["hyd-river"],
      progressT: 0.08, storm: 0.78, showArrows: false
    },
    {
      id: "hyd-3",
      title: "3. Two Armies Face to Face",
      titleHi: "3. दोनों सेनाओं की व्यूह रचना",
      text: "Like a chess match before opening moves: west stood battle-tested Macedonian sarissa phalanxes and fast Companion horsemen; east stood King Porus with towering war elephants, sturdy infantry, and wheeled chariots.",
      textHi: "पश्चिम में लंबे भालों (Sarissa) वाली मकदूनियाई पैदल टुकड़ी और तेज़ घुड़सवार थे। पूर्व में राजा पोरस की विशाल गज-सेना, पैदल धनुर्धर-योद्धा और युद्ध रथ मोर्चे पर थे।",
      key: "NOTE · Secondary ancient sources vary on exact numbers (roughly comparable scale modeled here).",
      keyHi: "नोट · प्राचीन विवरणों में सैनिकों की संख्या भिन्न मिलती है; यहाँ संतुलित अनुपात दिखाया है।",
      voice: "Compare both banks before battle begins. On the west ridge wait Alexander's dense pike blocks and fast Companion horsemen. On the eastern plain stands King Porus's balanced host—massive war elephants spacing the center, flanked by infantry and chariots.",
      voiceHi: "युद्ध से पहले दोनों छोर की तुलना करें। पश्चिम में सिकंदर की लंबी भालेदार पैदल पंक्ति और घुड़सवार हैं। पूर्व के मैदान में राजा पोरस के विशाल युद्ध-हाथी केंद्र में हैं, जिनके साथ पैदल सैनिक और रथ तैनात हैं।",
      conceptId: "hist.elephant-tactics",
      cameraPose: { pos: [0.4, 7.2, 11.4], target: [0.6, 0.2, 0.2] },
      highlight: ["hyd-macedonian-phalanx", "hyd-indian-elephants"],
      labels: ["hyd-macedonian-phalanx", "hyd-indian-elephants", "hyd-indian-chariots"],
      progressT: 0.16, storm: 0.45, showArrows: false
    },
    {
      id: "hyd-4",
      title: "4. Monsoon Night Upstream Crossing",
      titleHi: "4. तूफ़ानी रात में नदी के ऊपर पारगमन",
      text: "Think of leaving the porch light on while slipping out a side gate. Alexander left Craterus lighting noisy decoy campfires opposite Porus, while marching silently upstream during a thunderstorm to cross near a wooded island.",
      textHi: "शिविर में नकली आग और शोर छोड़कर सिकंदर ने पोरस का ध्यान बँटाया, और तूफ़ानी रात का लाभ उठाकर उत्तर दिशा में एक द्वीप के पास नदी पार कर ली।",
      key: "TACTIC · Decoy campfires held Porus on guard while a strike force crossed north.",
      keyHi: "रणनीति · नकली शिविर ने पोरस को रोके रखा और मुख्य दल उत्तर से पार उतरा।",
      voice: "Night rains roared down, masking splashing hooves and wooden rafts. Watch the glowing northern arrows: while Craterus ran noisy decoy drills at the main camp, Alexander slipped miles upstream past a wooded island and ferried his strike wing across before dawn.",
      voiceHi: "घनघोर मानसून और बिजली की गड़गड़ाहट ने पैरों और नावों की आवाज़ छिपा दी। उत्तर के तीर देखें: मुख्य शिविर में क्रेटरस को भ्रम बनाए रखने के लिए छोड़कर सिकंदर ने द्वीप के रास्ते रात में नदी पार की।",
      conceptId: "hist.night-crossing",
      cameraPose: { pos: [-3.5, 6.2, -3.5], target: [-0.8, 0, -3.4] },
      highlight: ["hyd-alexander", "hyd-river"],
      labels: ["hyd-alexander", "hyd-river"],
      progressT: 0.34, storm: 1.0, showArrows: true, cueSfx: "warDrum"
    },
    {
      id: "hyd-5",
      title: "5. Mudflats Bog Chariots & Cavalry Strikes",
      titleHi: "5. कीचड़ में फंसे रथ और घुड़सवार आक्रमण",
      text: "Dawn broke over soaked clay flats. Porus rushed forward an advance wing of chariots and horsemen, but heavy wooden chariot wheels sank in deep mud—letting agile Companion cavalry strike and push back the screening force.",
      textHi: "सुबह की गीली मिट्टी में पोरस के अग्रिम रथों के पहिए धँस गए। इससे तेज़ मकदूनियाई घुड़सवारों को अग्रिम दल पर दबाव बनाने का अवसर मिल गया।",
      key: "TERRAIN IMPACT · Narrow chariot wheels jammed in soaked river silt.",
      keyHi: "भू-प्रभाव · बारिश की कीचड़ में भारी रथों की गति थम गई।",
      voice: "Observe the dark mudflats along the northeast bank. Rainwater ruined ground traction for Porus's heavy chariots. With wheels churning helplessly in soft silt, Macedonia's Companion cavalry broke the advance screen—forcing Porus to march his full main host north onto firmer sandy ground.",
      voiceHi: "उत्तरी तट की गीली कीचड़ देखें। भारी वर्षा के कारण पोरस के रथों के पहिए मिट्टी में धँस गए, जिससे उनकी गति धीमी पड़ गई। इसके बाद पोरस ने सूखी सपाट भूमि चुनकर अपनी मुख्य सेना के साथ मोर्चा संभाला।",
      conceptId: "hist.geography-monsoon",
      cameraPose: { pos: [3.2, 5.2, -2.2], target: [1.5, 0.2, -0.5] },
      highlight: ["hyd-indian-chariots", "hyd-companion-cavalry"],
      labels: ["hyd-indian-chariots", "hyd-companion-cavalry"],
      progressT: 0.50, storm: 0.65, showArrows: true, cueSfx: "warHorn"
    },
    {
      id: "hyd-6",
      title: "6. Advance of the War Elephants",
      titleHi: "6. पौरव गज-सेना का गर्जन और प्रहार",
      text: "Porus anchored his army on firm soil with war elephants spaced like fortified towers across the front. Alexander refused to hurl horses straight at the beasts—sending Companion horsemen wide around both Indian wings instead.",
      textHi: "मज़बूत भूमि पर राजा पोरस ने सामने हाथियों की अभेद्य दीवार सजाई। सिकंदर ने घोड़ों को हाथियों से सीधा न भिड़ाकर अपनी घुड़सवार सेना को दोनों किनारों से घुमाया।",
      key: "PSYCHOLOGY · Horses instinctively shrank from unknown elephants—forcing wide flanking.",
      keyHi: "मनोविज्ञान · घोड़े हाथियों के पास जाने से हिचकते थे, इसलिए पार्श्व हमला हुआ।",
      voice: "Now King Porus advances his towering elephant line across the dry plain, each beast spaced steadily to shield archers and footmen behind. Horses froze at their trumpet and scent, so Alexander divided his horsemen to sweep wide around the Paurava flanks.",
      voiceHi: "अब पोरस की गज-सेना कड़े मैदान पर आगे बढ़ती है। इन विशाल हाथियों की गर्जना और गंध से विपक्षी घोड़े ठिठक गए। यही कारण था कि सिकंदर ने सीधा हमला टालकर दोनों किनारों से घेराबंदी शुरू की।",
      conceptId: "hist.elephant-tactics",
      cameraPose: { pos: [6.4, 4.0, 5.4], target: [2.2, 0.4, 0.4] },
      highlight: ["hyd-indian-elephants", "hyd-porus"],
      labels: ["hyd-indian-elephants", "hyd-porus"],
      progressT: 0.64, storm: 0.25, showArrows: true, cueSfx: "elephantTrumpet"
    },
    {
      id: "hyd-7",
      title: "7. Sarissa Phalanx Meets the Charge",
      titleHi: "7. फ़ैलेन्क्स के लंबे भाले और गज-संघर्ष",
      text: "A fierce collision tore open across the center. Long 5–6 meter Macedonian sarissas and disciplined loose spacing fought back elephant shocks, while archers and Macedonian footmen locked in brutal close quarters.",
      textHi: "केंद्र में भीषण संग्राम छिड़ गया। लंबे 5–6 मीटर मकदूनियाई भालों और अनुशासित पैदल पंक्तियों ने हाथियों के भारी दबाव का सामना किया और घमासान युद्ध चला।",
      key: "BATTLE MECHANIC · Long sarissas plus elastic spacing kept the center from breaking.",
      keyHi: "युद्ध कौशल · लंबे सरिसा भालों और लचीली कतारों ने केंद्र को बिखरने नहीं दिया।",
      voice: "Watch the center line collide: multi-ton war elephants surging against walls of six-meter sarissa pikes. Though Macedonian soldiers suffered heavy shocks and bruised ranks, opening lanes to let wounded beasts pass prevented total panic.",
      voiceHi: "केंद्र का भीषण टकराव देखें: शक्तिशाली गज-सेना के सामने छह मीटर लंबे सरिसा भालों की कतारें डटी हुई हैं। भारी दबाव और जनहानि के बावजूद, अनुशासित अंतराल रखकर पैदल सैनिकों ने पंक्ति को टूटने से बचाया।",
      conceptId: "hist.phalanx-flanking",
      cameraPose: { pos: [2.0, 3.8, 5.2], target: [1.6, 0.3, 0.2] },
      highlight: ["hyd-macedonian-phalanx", "hyd-indian-elephants"],
      labels: ["hyd-macedonian-phalanx", "hyd-indian-elephants"],
      progressT: 0.74, storm: 0.15, showArrows: false, cueSfx: "marchStep"
    },
    {
      id: "hyd-8",
      title: "8. Double Envelopment Turns the Tide",
      titleHi: "8. दोनों ओर से घेराबंदी और निर्णायक मोड़",
      text: "Once Macedonian horsemen defeated Porus's flanking cavalry and attacked the rear, the Paurava center pressed inward. Meanwhile Craterus finally crossed the main river with fresh troops—sealing a tough, hard-fought Macedonian victory.",
      textHi: "दोनों पार्श्वों के घुड़सवारों को पछाड़कर सिकंदर ने पीछे से घेराबंदी पूरी की, जबकि मुख्य शिविर से क्रेटरस की ताज़ा सेना भी नदी पार कर आ पहुँची। घंटों के कड़े संघर्ष के बाद युद्ध निर्णायक मोड़ पर पहुँचा।",
      key: "TURNING POINT · Flank collapse + Craterus's fresh crossing completed encirclement.",
      keyHi: "निर्णायक क्षण · पार्श्व घेराव और क्रेटरस की ताज़ा टुकड़ी ने परिणाम तय किया।",
      voice: "See how both cavalry arms close behind the eastern lines like pincers. Compressed inside a shrinking space, frightened elephants trampled crowded ground while Craterus crossed the river south with fresh reserves—ending eight hours of grueling combat.",
      voiceHi: "देखें कैसे दोनों तरफ़ के घुड़सवार पीछे आकर घेरा कसते हैं। संकरी जगह में सिमटने से अफरा-तफरी बढ़ी और दक्षिण से क्रेटरस की नई टुकड़ी के आने पर आठ घंटे चला यह भीषण युद्ध समाप्त हुआ।",
      conceptId: "hist.phalanx-flanking",
      cameraPose: { pos: [0.5, 9.6, 7.6], target: [1.8, 0, 0.2] },
      highlight: ["hyd-companion-cavalry", "hyd-macedonian-phalanx"],
      labels: ["hyd-companion-cavalry", "hyd-macedonian-phalanx"],
      progressT: 0.85, storm: 0.05, showArrows: true, cueSfx: "warDrum"
    },
    {
      id: "hyd-9",
      title: "9. 'Treat Me Like a King'",
      titleHi: "9. 'एक राजा जैसा व्यवहार' — सिकंदर और पोरस",
      text: "Wounded and exhausted, King Porus stood atop his elephant until his army fell back. Classical authors record Alexander asking how he wished to be treated—and Porus answering simply, 'Like a king.' Impressed by his honor, Alexander confirmed Porus as sovereign ally.",
      textHi: "घायल और थके होने पर भी राजा पोरस अंत तक अडिग रहे। जब सिकंदर ने पूछा कि उनके साथ कैसा व्यवहार किया जाए, तो पोरस ने गर्व से कहा—'जैसा एक राजा दूसरे राजा से करता है।' सम्मान से प्रभावित सिकंदर ने उन्हें राज्य लौटाकर मित्र बनाया।",
      key: "HONESTY NOTE · Dialogue originates from Greco-Roman historians writing centuries later.",
      keyHi: "ऐतिहासिक टिप्पणी · यह संवाद बाद के ग्रीक-रोमन इतिहासकारों के विवरण पर आधारित है।",
      voice: "Out of fierce battle came lasting mutual respect. Classical writers remember wounded King Porus refusing to flee until messengers brought honourable terms. Asked how he wanted to be treated, Porus replied: treat me like a king—earning restoration of his kingdom as a respected partner.",
      voiceHi: "भीषण संग्राम के बाद आपसी सम्मान का उदाहरण सामने आया। यूनानी विवरणों के अनुसार, घायल राजा पोरस अंत तक नहीं भागे। जब सिकंदर ने पूछा कि कैसा व्यवहार हो, तो उन्होंने कहा—'एक राजा जैसा'—और वे सम्मानपूर्वक अपने राज्य के शासक बने रहे।",
      conceptId: "hist.porus-reconciliation",
      cameraPose: { pos: [4.0, 2.8, 3.6], target: [2.2, 0.4, 0.3] },
      highlight: ["hyd-alexander", "hyd-porus"],
      labels: ["hyd-alexander", "hyd-porus"],
      progressT: 0.94, storm: 0.0, showArrows: false
    },
    {
      id: "hyd-10",
      title: "10. Cultural Crossroads & Legacy",
      titleHi: "10. इतिहास और सांस्कृतिक संगम की विरासत",
      text: "The Hydaspes proved the courage and discipline of Indian armies—shortly after near the Beas River, weary Macedonian veterans refused to march further east. For centuries afterward, Hellenistic and Indian ideas met across Punjab and Gandhara.",
      textHi: "झेलम के इस कठिन संग्राम ने भारतीय वीरता सिद्ध की और जल्द ही मकदूनियाई सैनिकों ने आगे बढ़ने से इनकार कर दिया। आगे चलकर पंजाब व गांधार में भारतीय और यूनानी कला-संस्कृति का ऐतिहासिक मेल हुआ।",
      key: "LEGACY · Hydaspes shaped both South Asian history and Gandharan cultural exchange.",
      keyHi: "विरासत · झेलम संग्राम के बाद पंजाब और गांधार में अद्वितीय सांस्कृतिक संवाद प्रारंभ हुआ।",
      voice: "The Battle of the Hydaspes left marks on both civilizations. Shocked by fierce resistance and endless monsoons, Alexander's troops halted soon after at the Beas river. Meanwhile the contact forged across Punjab helped spark centuries of cultural, artistic, and scientific exchange across Gandhara.",
      voiceHi: "झेलम का युद्ध दोनों सभ्यताओं के इतिहास में अमिट छाप छोड़ गया। पोरस के कड़े प्रतिरोध और लंबे मानसून को देख सिकंदर की सेना ब्यास नदी से आगे नहीं बढ़ सकी, किंतु इस संपर्क ने सदियों तक गांधार कला, ज्ञान और संस्कृति का सेतु बनाया।",
      conceptId: "hist.porus-reconciliation",
      cameraPose: { pos: [0, 10.2, 11.8], target: [0.4, 0, 0] },
      highlight: [],
      labels: ["hyd-river", "hyd-alexander", "hyd-porus"],
      progressT: 1.0, storm: 0.0, showArrows: false
    }
  ];

  const experienceDef = {
    id: "hydaspes",
    title: "Battle of the Hydaspes (326 BCE)",
    subtitle: "Alexander (Sikandar) vs. King Porus (Puru) at the Jhelum River",
    subject: "History",
    category: "history",
    ambience: "hydaspes",
    orbitMode: "camera",
    neurosyncKey: "vxNeuroSyncState_history_v1",
    minDist: 3.4,
    maxDist: 22.0,
    environment: { type: "historical-battlefield", supportsBackdropSwitch: false },
    scientificDisclosure: {
      classification: "historical-procedural-reconstruction",
      summary: "Symbolic 3D tactical reconstruction (procedural terrain, instanced units, stylized leaders). Not contemporary portraiture or exact archaeological scale; unit formations reflect classical secondary accounts (Arrian, Plutarch, Diodorus)."
    },
    assets: [{ kind: "procedural-pbr", id: "hydaspes-326bce" }],
    cutawayEntityIds: ["hyd-river"],
    accentResolver() { return 0x5c4218; },
    structures,
    stages,
    simulation: {
      id: "hydaspes",
      title: "Timeline & Strategic Overview",
      titleHi: "समयरेखा और रणनीतिक मानचित्र",
      params: {
        timelineProgress: { label: "Battle Timeline", labelHi: "युद्ध समयरेखा", type: "range", min: 0, max: 1, step: 0.02, unit: "", default: 0 },
        strategicMap: { label: "Strategic Top-Down Map View", labelHi: "रणनीतिक मानचित्र दृश्य", type: "toggle", default: false }
      }
    },
    legend: [
      { color: "#3b82f6", label: "Macedonian (Sikandar)" },
      { color: "#f59e0b", label: "Paurava (King Porus)" },
      { color: "#1d78a6", label: "Jhelum / Monsoon Mud" }
    ],
    loadingNote: "Building 326 BCE Hydaspes river valley, glsl water, camps & instanced formations.",

    mount(api) {
      const { THREE, envRoot, root, assetMgr, interactMgr, simManager, getQualityConfig, setLabels, camera } = api;

      api.setSceneBackground(0x1f2d3c, 16, 48);

      // Ambient storm light + sunlit directional shadows (balanced contrast so ground stays textured)
      const hemi = new THREE.HemisphereLight(0xc2d8ee, 0x262d1c, 0.72);
      envRoot.add(hemi);
      const sun = new THREE.DirectionalLight(0xffe8c2, 1.15);
      sun.position.set(10, 14, 7);
      sun.castShadow = true;
      const shSz = getQualityConfig().shadowSize || 512;
      sun.shadow.mapSize.set(shSz, shSz);
      sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
      sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
      envRoot.add(sun);
      const rimFill = new THREE.DirectionalLight(0x6c9cc4, 0.45);
      rimFill.position.set(-8, 6, -9);
      envRoot.add(rimFill);

      // Subtle atmospheric backdrop sky sphere
      const skyGeo = new THREE.SphereGeometry(52, 20, 14);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x26384a, side: THREE.BackSide, depthWrite: false });
      envRoot.add(new THREE.Mesh(skyGeo, skyMat));

      // Terrain helper: curved Jhelum/Hydaspes river channel along X(z)
      function riverCenterX(z) {
        return -1.45 + Math.sin(z * 0.34) * 1.15 - (z < -3.0 ? 0.45 : 0);
      }

      function terrainHeight(x, z) {
        const rx = riverCenterX(z);
        const dx = x - rx;
        const absD = Math.abs(dx);
        // Deep river trough
        if (absD < 1.35) {
          // Wooded crossing island upstream near z = -4.6
          const islandD = Math.hypot(x - (rx + 0.15), z + 4.6);
          if (islandD < 1.05) return 0.18 * (1 - islandD / 1.05);
          return -0.58 * (1 - (absD / 1.35) * (absD / 1.35));
        }
        // Western ridge (Macedonian camp slope)
        if (dx < 0) {
          return Math.min(1.65, (absD - 1.35) * 0.22 + Math.sin(x * 0.5 + z * 0.4) * 0.14);
        }
        // Eastern mudflats + Karri battle plains
        const bankRise = Math.min(0.45, (absD - 1.35) * 0.16);
        return bankRise + Math.cos(x * 0.35 - z * 0.3) * 0.08;
      }

      const terPBR = assetMgr.getProceduralPBRSet ? assetMgr.getProceduralPBRSet("terrain-hydaspes") : { bumpMap: assetMgr.getProceduralBumpMap("terrain") };
      const terGeo = new THREE.PlaneGeometry(24, 16, 56, 38);
      terGeo.rotateX(-Math.PI / 2);
      const posAttr = terGeo.attributes.position;
      const colors = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const y = terrainHeight(x, z);
        posAttr.setY(i, y);

        const rx = riverCenterX(z);
        const dx = x - rx;
        let r = 0.24, g = 0.32, b = 0.18; // rich olive steppe grass
        if (Math.abs(dx) < 1.5 && y < 0.02) {
          r = 0.19; g = 0.16; b = 0.12; // riverbed silt
        } else if (dx > 1.2 && dx < 3.4) {
          r = 0.24; g = 0.19; b = 0.13; // monsoon soaked mudflats
        } else if (x < -4.5) {
          r = 0.22; g = 0.27; b = 0.17; // west camp ridge
        } else if (x > 2.8) {
          r = 0.33; g = 0.32; b = 0.19; // sandy eastern plain
        }
        colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
      }
      terGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      terGeo.computeVertexNormals();

      const terMesh = new THREE.Mesh(
        terGeo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.02,
          bumpMap: terPBR.bumpMap || null,
          bumpScale: 0.03,
          roughnessMap: terPBR.roughnessMap || null
        })
      );
      terMesh.receiveShadow = true;
      root.add(terMesh);

      // Moving Flowing Jhelum Water Plane
      const waterMat = new THREE.ShaderMaterial({
        vertexShader: RIVER_VERTEX,
        fragmentShader: RIVER_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uStorm: { value: 0.35 } },
        transparent: true,
        side: THREE.DoubleSide
      });
      const waterGeo = new THREE.PlaneGeometry(4.4, 16.0, 20, 48);
      // Conform water ribbon along river curve X(z) before X rotation
      const wPos = waterGeo.attributes.position;
      for (let i = 0; i < wPos.count; i++) {
        const lx = wPos.getX(i);
        const ly = wPos.getY(i);
        const zWorld = -ly;
        wPos.setX(i, lx + riverCenterX(zWorld));
      }
      waterGeo.computeVertexNormals();
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.y = -0.14;
      root.add(waterMesh);
      interactMgr.registerEntity("hyd-river", waterMesh, ENTITY_META["hyd-river"]);

      // Instanced Ancient Riverside Trees & Shrubs
      const maxTrees = 54;
      const trunkGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.42, 7);
      const canopyGeo = new THREE.ConeGeometry(0.28, 0.72, 7);
      const trunkInst = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 }), maxTrees);
      const canopyInst = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ color: 0x35582f, roughness: 0.85 }), maxTrees);
      canopyInst.castShadow = true;
      const tMat4 = new THREE.Matrix4();
      const tPosV = new THREE.Vector3();
      const tQ = new THREE.Quaternion();
      const tSc = new THREE.Vector3();
      const treeCoords = [];
      for (let i = 0; i < maxTrees; i++) {
        // Cluster around northern wooded island & western/eastern hill edges
        const isIsland = i < 16;
        const x = isIsland
          ? (riverCenterX(-4.6) + Math.cos(i * 1.4) * 0.65)
          : (i % 2 === 0 ? -7.2 - (i % 5) * 0.7 : 7.6 + (i % 4) * 0.65);
        const z = isIsland ? (-4.6 + Math.sin(i * 1.4) * 0.65) : (-6.4 + (i * 0.34) % 12.8);
        const y = terrainHeight(x, z);
        const sc = 0.75 + (i % 4) * 0.18;
        treeCoords.push({ x, y, z, sc });
        tPosV.set(x, y + 0.2 * sc, z); tSc.setScalar(sc);
        tMat4.compose(tPosV, tQ, tSc);
        trunkInst.setMatrixAt(i, tMat4);
        tPosV.set(x, y + 0.62 * sc, z);
        tMat4.compose(tPosV, tQ, tSc);
        canopyInst.setMatrixAt(i, tMat4);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      const qCfg = getQualityConfig();
      const treeCount = Math.min(maxTrees, qCfg.tier === "low" ? 24 : maxTrees);
      trunkInst.count = treeCount;
      canopyInst.count = treeCount;
      root.add(trunkInst, canopyInst);

      // Camp Tents & Wind-Swaying Standards
      const banners = [];
      const addCamp = (baseX, baseZ, tentHex, bannerHex, count) => {
        const tGeo = new THREE.ConeGeometry(0.32, 0.36, 5);
        const tMat = new THREE.MeshStandardMaterial({ color: tentHex, roughness: 0.8 });
        const bMat = new THREE.MeshStandardMaterial({ color: bannerHex, side: THREE.DoubleSide, roughness: 0.55 });
        const pMat = new THREE.MeshStandardMaterial({ color: 0xb99d6b, metalness: 0.35, roughness: 0.45 });
        for (let i = 0; i < count; i++) {
          const x = baseX + ((i % 2) - 0.5) * 0.95;
          const z = baseZ + (Math.floor(i / 2) - 1.5) * 0.95;
          const y = terrainHeight(x, z);
          const tent = new THREE.Mesh(tGeo, tMat);
          tent.position.set(x, y + 0.17, z);
          tent.castShadow = true;
          root.add(tent);
        }
        // Tall camp command banner
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.1, 8), pMat);
        const by = terrainHeight(baseX, baseZ);
        pole.position.set(baseX, by + 0.55, baseZ);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24, 4, 2), bMat);
        cloth.position.set(baseX + 0.21, by + 0.95, baseZ);
        root.add(pole, cloth);
        banners.push({ cloth, baseX, baseZ, by });
      };
      addCamp(-5.8, 1.8, 0xc7d2de, 0x2f74c0, 6);  // Macedonian decoy west camp
      addCamp(6.6, 0.6, 0xd9b382, 0xd97706, 6);   // Paurava royal east camp

      // ---- Instanced Army Formations ----
      // 1. Macedonian Phalanx (48 soldiers + 48 tall sarissa pikes)
      const phCount = 48;
      const phBodyInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.09, 0.11, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.35, roughness: 0.45 }),
        phCount
      );
      const phPikeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.014, 0.018, 0.92, 6),
        new THREE.MeshStandardMaterial({ color: 0xd9c28a, metalness: 0.55, roughness: 0.3 }),
        phCount
      );
      phBodyInst.castShadow = true;
      root.add(phBodyInst, phPikeInst);
      interactMgr.registerEntity("hyd-macedonian-phalanx", phBodyInst, ENTITY_META["hyd-macedonian-phalanx"]);

      // 2. Companion Cavalry (24 riders flanking wide)
      const cavCount = 24;
      const cavInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.18, 0.26, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.4, roughness: 0.38 }),
        cavCount
      );
      cavInst.castShadow = true;
      root.add(cavInst);
      interactMgr.registerEntity("hyd-companion-cavalry", cavInst, ENTITY_META["hyd-companion-cavalry"]);

      // 3. Paurava Indian Infantry (48 grounded infantry + shields)
      const indCount = 48;
      const indInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.09, 0.11, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 }),
        indCount
      );
      indInst.castShadow = true;
      root.add(indInst);

      // 4. Paurava War Chariots on Eastern Mudflats (8 wheeled frames)
      const charCount = 8;
      const charInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.44),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55, metalness: 0.2 }),
        charCount
      );
      charInst.castShadow = true;
      root.add(charInst);
      interactMgr.registerEntity("hyd-indian-chariots", charInst, ENTITY_META["hyd-indian-chariots"]);

      // 5. Multi-Part Stylized War Elephants (8 beasts rendered as 4 synchronized InstancedMesh parts)
      const elCount = 8;
      const elGreyMat = new THREE.MeshStandardMaterial({ color: 0x5d646b, roughness: 0.82 });
      const elIvoryMat = new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.4 });
      const elClothMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 });
      const elBodyInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 10), elGreyMat, elCount);
      const elHeadInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 10, 8), elGreyMat, elCount);
      const elTuskInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.28, 6), elIvoryMat, elCount);
      const elHowdahInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.16, 0.26), elClothMat, elCount);
      elBodyInst.castShadow = true;
      root.add(elBodyInst, elHeadInst, elTuskInst, elHowdahInst);
      interactMgr.registerEntity("hyd-indian-elephants", elBodyInst, ENTITY_META["hyd-indian-elephants"]);

      // 6. Leader Focal Silhouettes: Alexander on Bucephalus & King Porus on Royal Elephant
      const alexGroup = new THREE.Group();
      const alexSteed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.52), new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.55 }));
      alexSteed.position.y = 0.22;
      const alexRider = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.35 }));
      alexRider.position.set(0, 0.50, 0);
      const alexCrest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 }));
      alexCrest.position.set(0, 0.72, 0);
      alexGroup.add(alexSteed, alexRider, alexCrest);
      root.add(alexGroup);
      interactMgr.registerEntity("hyd-alexander", alexGroup, ENTITY_META["hyd-alexander"]);

      const porusGroup = new THREE.Group();
      const rElBody = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), elGreyMat);
      rElBody.scale.set(1.0, 0.92, 1.32);
      rElBody.position.y = 0.36;
      const rElHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), elGreyMat);
      rElHead.position.set(-0.34, 0.42, 0);
      const rHowdah = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.4, roughness: 0.4 }));
      rHowdah.position.set(0, 0.70, 0);
      const porusFigure = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.35, roughness: 0.4 }));
      porusFigure.position.set(0, 0.94, 0);
      const porusBeacon = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 24), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
      porusBeacon.rotation.x = -Math.PI / 2;
      porusBeacon.position.y = 0.04;
      porusGroup.add(rElBody, rElHead, rHowdah, porusFigure, porusBeacon);
      root.add(porusGroup);
      interactMgr.registerEntity("hyd-porus", porusGroup, ENTITY_META["hyd-porus"]);

      // Tactical Strategic Arrow Paths (glowing splines illuminated in Night Crossing & Strategic Map)
      const arrowGroup = new THREE.Group();
      const crossingArc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.2, 0.45, 1.4),
        new THREE.Vector3(-4.6, 0.65, -2.5),
        new THREE.Vector3(-3.0, 0.55, -4.6),
        new THREE.Vector3(-0.2, 0.45, -4.4),
        new THREE.Vector3(1.1, 0.35, -1.6)
      ]);
      arrowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(crossingArc, 44, 0.06, 8, false), new THREE.MeshBasicMaterial({ color: 0x38cfc4, transparent: true, opacity: 0.85 })));

      const flankArc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.2, 0.35, -2.2),
        new THREE.Vector3(4.6, 0.45, -1.8),
        new THREE.Vector3(5.4, 0.45, 0.9),
        new THREE.Vector3(3.6, 0.35, 1.8)
      ]);
      arrowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(flankArc, 32, 0.055, 8, false), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.85 })));
      arrowGroup.visible = false;
      root.add(arrowGroup);

      // Instanced Rain Streaks for Monsoon Stages
      const maxRain = 360;
      const rainInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.65, 4),
        new THREE.MeshBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.42, depthWrite: false }),
        maxRain
      );
      const rainState = [];
      for (let i = 0; i < maxRain; i++) {
        rainState.push({
          x: ((i * 3.17) % 20) - 10,
          y: ((i * 1.93) % 7),
          z: ((i * 2.41) % 14) - 7
        });
      }
      rainInst.count = Math.min(maxRain, qCfg.tier === "low" ? 120 : 280);
      envRoot.add(rainInst);

      // Helper: interpolate army formation positions smoothly along battle timeline t in [0..1]
      const mPos = new THREE.Vector3();
      const mQ = new THREE.Quaternion();
      const mSc = new THREE.Vector3();
      const mMat = new THREE.Matrix4();
      const pikeRotQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0, 0));

      let currentProgressT = 0;
      let currentStorm = 0.35;
      let strategicMapMode = false;

      function updateFormations(t) {
        // Phalanx anchor: west camp (0..0.2) -> northern island (0.35) -> eastern north plain (0.55) -> clash (0.75..1.0)
        const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
        let phX = -4.6, phZ = 0.6;
        if (t < 0.35) {
          const k = t / 0.35;
          phX = lerp(-4.8, -1.6, k);
          phZ = lerp(0.8, -4.4, k);
        } else if (t < 0.65) {
          const k = (t - 0.35) / 0.30;
          phX = lerp(-1.6, 0.75, k);
          phZ = lerp(-4.4, -0.7, k);
        } else {
          const k = (t - 0.65) / 0.35;
          phX = lerp(0.75, 1.55, k);
          phZ = lerp(-0.7, 0.25, k);
        }

        for (let i = 0; i < phCount; i++) {
          const row = Math.floor(i / 12);
          const col = i % 12;
          const x = phX + (col - 5.5) * 0.24;
          const z = phZ + (row - 1.5) * 0.24;
          const y = terrainHeight(x, z);
          mPos.set(x, y + 0.17, z); mQ.identity(); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc);
          phBodyInst.setMatrixAt(i, mMat);

          mPos.set(x, y + 0.44, z + 0.16); mMat.compose(mPos, pikeRotQ, mSc);
          phPikeInst.setMatrixAt(i, mMat);
        }
        phBodyInst.instanceMatrix.needsUpdate = true;
        phPikeInst.instanceMatrix.needsUpdate = true;

        // Companion Cavalry flank sweep around Porus's left wing
        let cavX = -5.1, cavZ = -0.8;
        if (t < 0.35) {
          const k = t / 0.35;
          cavX = lerp(-5.1, -0.8, k); cavZ = lerp(-0.8, -4.8, k);
        } else if (t < 0.65) {
          const k = (t - 0.35) / 0.30;
          cavX = lerp(-0.8, 3.8, k); cavZ = lerp(-4.8, -1.9, k);
        } else {
          const k = (t - 0.65) / 0.35;
          cavX = lerp(3.8, 4.9, k * 0.6); cavZ = lerp(-1.9, 1.3, k);
        }
        for (let i = 0; i < cavCount; i++) {
          const x = cavX + ((i % 6) - 2.5) * 0.34;
          const z = cavZ + (Math.floor(i / 6) - 1.5) * 0.34;
          const y = terrainHeight(x, z);
          mPos.set(x, y + 0.14, z); mQ.identity(); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc);
          cavInst.setMatrixAt(i, mMat);
        }
        cavInst.instanceMatrix.needsUpdate = true;

        // Alexander hero silhouette tracks leading edge of Companion Cavalry
        const ax = cavX - 0.6;
        const az = cavZ + 0.5;
        alexGroup.position.set(ax, terrainHeight(ax, az), az);
        // If stage >= 9 (t >= 0.9), Alexander approaches center Porus for diplomatic greeting
        if (t >= 0.9) {
          const mk = (t - 0.9) / 0.1;
          const mx = lerp(ax, 2.3, mk);
          const mz = lerp(az, 0.2, mk);
          alexGroup.position.set(mx, terrainHeight(mx, mz), mz);
        }

        // Indian War Elephants: eastern bank camp (t < 0.45) -> firm Karri plain center (0.6..0.75) -> slight compress
        const elX = t < 0.5 ? lerp(4.2, 3.4, t / 0.5) : lerp(3.4, 2.75, Math.min(1, (t - 0.5) / 0.3));
        const elZ = lerp(1.1, 0.35, Math.min(1, t / 0.65));
        for (let i = 0; i < elCount; i++) {
          const row = i % 2;
          const col = Math.floor(i / 2);
          const x = elX + row * 0.68;
          const z = elZ + (col - 1.5) * 0.85;
          const y = terrainHeight(x, z);

          mPos.set(x, y + 0.28, z); mQ.identity(); mSc.set(1.0, 0.92, 1.3);
          mMat.compose(mPos, mQ, mSc); elBodyInst.setMatrixAt(i, mMat);

          mPos.set(x - 0.24, y + 0.34, z); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc); elHeadInst.setMatrixAt(i, mMat);

          mPos.set(x - 0.40, y + 0.26, z); mSc.setScalar(1);
          mMat.compose(mPos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.2)), mSc);
          elTuskInst.setMatrixAt(i, mMat);

          mPos.set(x + 0.02, y + 0.54, z); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc); elHowdahInst.setMatrixAt(i, mMat);
        }
        elBodyInst.instanceMatrix.needsUpdate = true;
        elHeadInst.instanceMatrix.needsUpdate = true;
        elTuskInst.instanceMatrix.needsUpdate = true;
        elHowdahInst.instanceMatrix.needsUpdate = true;

        // King Porus royal mount directly behind central elephants
        const px = elX + 1.05;
        const pz = elZ;
        porusGroup.position.set(px, terrainHeight(px, pz), pz);

        // Indian Infantry behind elephants
        for (let i = 0; i < indCount; i++) {
          const row = Math.floor(i / 12);
          const col = i % 12;
          const x = px + 0.8 + row * 0.28;
          const z = elZ + (col - 5.5) * 0.30;
          const y = terrainHeight(x, z);
          mPos.set(x, y + 0.17, z); mQ.identity(); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc); indInst.setMatrixAt(i, mMat);
        }
        indInst.instanceMatrix.needsUpdate = true;

        // Chariots on wet northern mudflats (stalled after stage 5)
        const chZ = t < 0.4 ? lerp(2.2, 0.2, t / 0.4) : 0.2;
        for (let i = 0; i < charCount; i++) {
          const x = 1.85 + (i % 2) * 0.65;
          const z = chZ + (Math.floor(i / 2) - 1.5) * 0.72;
          const y = terrainHeight(x, z);
          mPos.set(x, y + 0.12, z); mQ.identity(); mSc.setScalar(1);
          mMat.compose(mPos, mQ, mSc); charInst.setMatrixAt(i, mMat);
        }
        charInst.instanceMatrix.needsUpdate = true;
      }

      updateFormations(0);

      setLabels([
        { id: "hyd-river", title: "HYDASPES (JHELUM)", titleHi: "झेलम नदी", sub: "Monsoon flood barrier", subHi: "मानसून बाढ़ अवरोध", labelPos: [-2.4, 2.2, 0.5], anchorPos: [-1.4, -0.1, 0.5], color: "#56a0f5", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-macedonian-phalanx", title: "MACEDONIAN PHALANX", titleHi: "मकदूनियाई फ़ैलेन्क्स", sub: "Long sarissa infantry", subHi: "लंबे भालेदार सैनिक", labelPos: [-0.8, 2.3, -2.0], anchorPos: [0.6, 0.35, -1.2], color: "#3b82f6", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-companion-cavalry", title: "COMPANION CAVALRY", titleHi: "कंपैनियन घुड़सवार", sub: "Flanking wing", subHi: "पार्श्व हमलावर दल", labelPos: [4.2, 2.2, -2.6], anchorPos: [3.2, 0.35, -2.0], color: "#60a5fa", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-indian-elephants", title: "WAR ELEPHANTS", titleHi: "पौरव गज-सेना", sub: "Center anchor line", subHi: "केंद्रीय रक्षा दीवार", labelPos: [3.2, 2.5, 1.5], anchorPos: [3.2, 0.65, 0.4], color: "#f59e0b", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-indian-chariots", title: "WAR CHARIOTS", titleHi: "युद्ध रथ", sub: "Slowed by wet mud", subHi: "गीली मिट्टी में धीमे", labelPos: [2.4, 1.9, 2.6], anchorPos: [2.0, 0.25, 1.2], color: "#fb923c", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-alexander", title: "ALEXANDER (SIKANDAR)", titleHi: "सिकंदर (प्रतीकात्मक)", sub: "Strike wing commander", subHi: "पार्श्व सेनापति", labelPos: [1.2, 2.6, -0.6], anchorPos: [1.2, 0.65, -1.6], color: "#38cfc4", scale: [1.65, 0.38, 1], dotSize: 0.09 },
        { id: "hyd-porus", title: "KING PORUS (PURU)", titleHi: "राजा पोरस (प्रतीकात्मक)", sub: "Paurava sovereign", subHi: "पौरव नरेश", labelPos: [4.9, 2.9, 0.2], anchorPos: [4.4, 1.0, 0.4], color: "#facc15", scale: [1.65, 0.38, 1], dotSize: 0.09 }
      ]);

      return {
        onQualityChange(cfg) {
          rainInst.count = Math.min(maxRain, cfg.tier === "low" ? 100 : cfg.tier === "ultra" ? 360 : 240);
          const tc = Math.min(maxTrees, cfg.tier === "low" ? 24 : maxTrees);
          trunkInst.count = tc;
          canopyInst.count = tc;
        },
        onStage(stage) {
          if (typeof stage.progressT === "number") {
            currentProgressT = stage.progressT;
            simManager.setParam("hydaspes", "timelineProgress", currentProgressT);
            updateFormations(currentProgressT);
          }
          currentStorm = typeof stage.storm === "number" ? stage.storm : 0.25;
          arrowGroup.visible = !!stage.showArrows || strategicMapMode;
          if (stage.cueSfx) api.emitAudioCue(stage.cueSfx, 0);
          if (strategicMapMode) {
            camera.flyTo({ pos: [0.2, 14.5, 4.2], target: [0.4, 0, 0] });
          }
        },
        onSimParamChange(keyChanged, val) {
          if (keyChanged === "timelineProgress") {
            currentProgressT = Math.max(0, Math.min(1, Number(val) || 0));
            updateFormations(currentProgressT);
            const info = simManager.getReadouts("hydaspes");
            api.emitPhase(api.getLanguage() === "hi" ? info.phaseHi : info.phaseEn, "#f59e0b");
          } else if (keyChanged === "strategicMap") {
            strategicMapMode = !!val;
            arrowGroup.visible = strategicMapMode;
            if (strategicMapMode) {
              camera.flyTo({ pos: [0.2, 14.5, 4.2], target: [0.4, 0, 0] });
            } else {
              const st = api.timeline.getCurrentStage();
              if (st && st.cameraPose) camera.flyTo(st.cameraPose);
            }
          }
        },
        focusStructureSpec(s) {
          if (!s) return;
          if (s.parts && s.parts.includes("hyd-alexander")) {
            const p = alexGroup.position;
            camera.flyTo({ pos: [p.x + 1.8, p.y + 3.2, p.z + 3.6], target: [p.x, p.y + 0.35, p.z] });
          } else if (s.parts && (s.parts.includes("hyd-porus") || s.parts.includes("hyd-indian-elephants"))) {
            const p = porusGroup.position;
            camera.flyTo({ pos: [p.x + 2.2, p.y + 3.6, p.z + 4.2], target: [p.x - 0.5, p.y + 0.35, p.z] });
          } else if (s.camPos && s.target) {
            camera.flyTo({ pos: s.camPos, target: s.target });
          }
        },
        getTelemetryReadout() {
          const t = simManager.getReadouts("hydaspes");
          const isHi = api.getLanguage() === "hi";
          return [
            { label: isHi ? "चरण" : "Phase", value: isHi ? t.phaseHi : t.phaseEn },
            { label: isHi ? "समय" : "Period", value: t.yearLabel },
            { label: isHi ? "दृश्य" : "View Mode", value: strategicMapMode ? (isHi ? "रणनीतिक मानचित्र" : "Strategic Map") : (isHi ? "3D युद्धक्षेत्र" : "3D Terrain") },
            { label: isHi ? "प्रगति" : "Timeline", value: Math.round(t.timelineProgress * 100) + "%" }
          ];
        },
        update(dt, simTime) {
          waterMat.uniforms.uTime.value = simTime;
          waterMat.uniforms.uStorm.value = currentStorm;

          // Subtle monsoon wind sway on camp banners
          for (let i = 0; i < banners.length; i++) {
            const b = banners[i];
            b.cloth.rotation.y = Math.sin(simTime * 2.6 + i) * 0.18;
          }

          // Animate atmospheric monsoon rain when storm > 0.15
          rainInst.visible = currentStorm > 0.15;
          if (rainInst.visible && dt > 0) {
            const n = rainInst.count;
            for (let i = 0; i < n; i++) {
              const r = rainState[i];
              r.y -= dt * (7.5 + currentStorm * 5.0);
              r.x -= dt * 1.4;
              if (r.y < 0) {
                r.y = 6.5;
                r.x = ((i * 3.17) % 20) - 10;
              }
              mPos.set(r.x, r.y, r.z);
              mQ.setFromEuler(new THREE.Euler(0, 0, 0.22));
              mSc.set(1, 0.6 + currentStorm * 0.7, 1);
              mMat.compose(mPos, mQ, mSc);
              rainInst.setMatrixAt(i, mMat);
            }
            rainInst.instanceMatrix.needsUpdate = true;
          }

          // Balanced lighting contrast as storm clears toward later stages
          sun.intensity = 0.88 + (1.0 - currentStorm) * 0.36;
        },
        dispose() {}
      };
    }
  };

  return experienceDef;
});
