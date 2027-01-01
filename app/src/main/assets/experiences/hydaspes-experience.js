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
      voice: "326 BCE, Punjab. Battlefield ko dekho: ek taraf Alexander ki Macedonian army, doosri taraf Raja Porus — aur beech mein Hydaspes, aaj ki Jhelum. Kai bade kingdoms giraane ke baad bhi yahan pehla dushman sena nahi, balki yeh nadi hai.",
      voiceHi: "326 BCE, Punjab. Battlefield ko dekho: ek taraf Alexander ki Macedonian army, doosri taraf Raja Porus — aur beech mein Hydaspes, aaj ki Jhelum. Kai bade kingdoms giraane ke baad bhi yahan pehla dushman sena nahi, balki yeh nadi hai.",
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
      voice: "Camera ko paani par le jao. Monsoon ka ubaal, tez currents, aur kinaaron par daldal. Sainik, ghode, gear — sab kuch paar utaarna aasan nahi, jabki Porus pehle se defensive line mein jama hai. Is ladai mein nadi khud ek shield ban chuki thi.",
      voiceHi: "Camera ko paani par le jao. Monsoon ka ubaal, tez currents, aur kinaaron par daldal. Sainik, ghode, gear — sab kuch paar utaarna aasan nahi, jabki Porus pehle se defensive line mein jama hai. Is ladai mein nadi khud ek shield ban chuki thi.",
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
      voice: "Dono taakaton ko tulna karo. Macedonians ke paas lambe sarissa spears aur tight formations hain, saath mein Companion cavalry. Porus ke paas infantry, chariots aur massive war elephants. Ek taraf speed aur coordination, doosri taraf mass aur morcha — advantage kiska?",
      voiceHi: "Dono taakaton ko tulna karo. Macedonians ke paas lambe sarissa spears aur tight formations hain, saath mein Companion cavalry. Porus ke paas infantry, chariots aur massive war elephants. Ek taraf speed aur coordination, doosri taraf mass aur morcha — advantage kiska?",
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
      voice: "Arrows ko follow karo. Seedha cross karna khatra tha, toh Alexander ne diversion banaya: main camp mein movement chalti rahi, jabki asli strike force upstream nikal gayi. Dushman ko ek jagah uljha kar doosri jagah se nikalna — kabhi-kabhi deception hi sabse bada weapon hota hai.",
      voiceHi: "Arrows ko follow karo. Seedha cross karna khatra tha, toh Alexander ne diversion banaya: main camp mein movement chalti rahi, jabki asli strike force upstream nikal gayi. Dushman ko ek jagah uljha kar doosri jagah se nikalna — kabhi-kabhi deception hi sabse bada weapon hota hai.",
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
      voice: "Focus ab chariots aur horsemen par. Porus ne advance rokne ke liye rath bheje, par baarish ke baad zameen ne bhaari pahiyon ko phansa liya. Unki speed aur turn giri, aur Companion cavalry ko space mil gaya. Hathiyaar kitne hi khatarnak hon, terrain unka saath de tabhi kaam aate hain.",
      voiceHi: "Focus ab chariots aur horsemen par. Porus ne advance rokne ke liye rath bheje, par baarish ke baad zameen ne bhaari pahiyon ko phansa liya. Unki speed aur turn giri, aur Companion cavalry ko space mil gaya. Hathiyaar kitne hi khatarnak hon, terrain unka saath de tabhi kaam aate hain.",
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
      voice: "Front line mein yeh giants dekho. Ek ghode ki aankh se socho — size, garaj, aur anjaani gandh. Ghode naturally hichkichate hain, matlab Alexander ki sabse badi taakat (cavalry) seedhe bhidne se katraati hai. Porus ne sirf weight nahi, darr bhi deploy kiya.",
      voiceHi: "Front line mein yeh giants dekho. Ek ghode ki aankh se socho — size, garaj, aur anjaani gandh. Ghode naturally hichkichate hain, matlab Alexander ki sabse badi taakat (cavalry) seedhe bhidne se katraati hai. Porus ne sirf weight nahi, darr bhi deploy kiya.",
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
      voice: "Highlight ki gayi ranks dekho. Macedonian phalanx ke 5–6 metre ke sarissa spears tabhi chalte hain jab line na toote. Lekin elephants ka impact aur ghabrahat poori geometry bigaad dete hain. Yeh sirf spears vs. tusks nahi, discipline vs. disruption ka test tha.",
      voiceHi: "Highlight ki gayi ranks dekho. Macedonian phalanx ke 5–6 metre ke sarissa spears tabhi chalte hain jab line na toote. Lekin elephants ka impact aur ghabrahat poori geometry bigaad dete hain. Yeh sirf spears vs. tusks nahi, discipline vs. disruption ka test tha.",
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
      voice: "Camera ko wide karo. Infantry front pe pressure rakhti hai, aur cavalry sides se wrap karti hai — arrows flanking dikhate hain. Jab har disha se threat ho, toh soldiers ko kis taraf bhejoge? Positioning kabhi-kabhi raw strength ko bhi maat de deti hai.",
      voiceHi: "Camera ko wide karo. Infantry front pe pressure rakhti hai, aur cavalry sides se wrap karti hai — arrows flanking dikhate hain. Jab har disha se threat ho, toh soldiers ko kis taraf bhejoge? Positioning kabhi-kabhi raw strength ko bhi maat de deti hai.",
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
      voice: "Dono leaders par aao. Haar ke baad bhi Porus ka resistance yaad rakha gaya; Greek-Roman accounts mein mashhoor sawaal par uska jawab tha — \"Ek raja ki tarah.\" Shabd bhale hi legend hon, Alexander ne use rajya rakhne diya. Kabhi-kabhi mitaane se behtar ally banana hota hai.",
      voiceHi: "Dono leaders par aao. Haar ke baad bhi Porus ka resistance yaad rakha gaya; Greek-Roman accounts mein mashhoor sawaal par uska jawab tha — \"Ek raja ki tarah.\" Shabd bhale hi legend hon, Alexander ne use rajya rakhne diya. Kabhi-kabhi mitaane se behtar ally banana hota hai.",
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
      voice: "Wahi nadi, wahi zameen, par ab khamoshi. Hydaspes ne Indian campaign ka rukh moda — Bucephala bana, aur Greek-Indian contact gehra hua. Par ek aadat rakho: kahani zyada tar Greek-Roman pen se aayi hai, isliye ghatnaon ke saath source aur bias bhi parakho.",
      voiceHi: "Wahi nadi, wahi zameen, par ab khamoshi. Hydaspes ne Indian campaign ka rukh moda — Bucephala bana, aur Greek-Indian contact gehra hua. Par ek aadat rakho: kahani zyada tar Greek-Roman pen se aayi hai, isliye ghatnaon ke saath source aur bias bhi parakho.",
      conceptId: "hist.porus-reconciliation",
      cameraPose: { pos: [0, 10.2, 11.8], target: [0.4, 0, 0] },
      highlight: [],
      labels: ["hyd-river", "hyd-alexander", "hyd-porus"],
      progressT: 1.0, storm: 0.0, showArrows: false
    }
  ];

  const SKY_DOME_VERTEX = `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const SKY_DOME_FRAGMENT = `
    precision mediump float;
    varying vec3 vWorldPos;
    uniform float uStorm;
    void main() {
      float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
      vec3 clearHorizon = vec3(0.46, 0.56, 0.68);
      vec3 clearZenith = vec3(0.11, 0.22, 0.40);
      vec3 stormHorizon = vec3(0.17, 0.23, 0.31);
      vec3 stormZenith = vec3(0.05, 0.08, 0.13);
      vec3 hor = mix(clearHorizon, stormHorizon, uStorm);
      vec3 zen = mix(clearZenith, stormZenith, uStorm);
      float duskBand = exp(-abs(h - 0.05) * 14.0) * (1.0 - uStorm) * 0.42;
      vec3 col = mix(hor, zen, pow(h, 0.52));
      col += vec3(0.55, 0.30, 0.12) * duskBand;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const tourKeyframes = [
    { pose: { pos: [0.8, 2.2, 6.4], target: [2.8, 0.7, 0.4] }, durationSec: 3.8 },
    { pose: { pos: [5.4, 2.0, 3.8], target: [2.9, 0.75, 0.4] }, durationSec: 4.0 },
    { pose: { pos: [-1.2, 1.8, -2.6], target: [1.1, 0.65, -0.5] }, durationSec: 4.0 },
    { pose: { pos: [0.2, 6.4, 10.6], target: [0.4, 0.2, 0.0] }, durationSec: 4.0 }
  ];

  // Autonomous ground-level cinematic sequence (alternates embedded POV, flanks, close-ups, tactical beats)
  const cinematicSequence = [
    {
      id: "hyd-cue-1-valley-establish",
      stageIndex: 0,
      trigger: "immediate",
      camera: { action: "establishing", target: [0.2, 0.4, 0.0], radius: 12.6, height: 4.8, startAngle: -0.45, endAngle: 0.18, durationSec: 4.8, easing: "easeInOutSine" },
      actions: [
        { name: "setStrategicMap", params: { enabled: false } },
        { name: "setProgress", params: { t: 0.0 } },
        { name: "setStorm", params: { storm: 0.35 } },
        { name: "setElephantClip", params: { clip: "Idle" } },
        { name: "setSoldierClip", params: { macedonian: "Idle", indian: "Idle" } },
        { name: "setHorseClip", params: { clip: "Idle" } }
      ],
      narration: { mode: "stage", pauseAfterSec: 0.4 },
      waitFor: ["camera", "narration"],
      timeoutSec: 44
    },
    {
      id: "hyd-cue-2-river-pov",
      stageIndex: 1,
      trigger: "after-previous",
      camera: { action: "flyThrough", waypoints: [[-3.6, 2.2, 4.8], [-2.0, 1.15, 2.2], [-1.3, 1.35, -2.2]], target: [-1.1, 0.0, -1.6], durationSec: 5.0, easing: "easeInOutSine" },
      actions: [{ name: "setProgress", params: { t: 0.08 } }, { name: "setStorm", params: { storm: 0.85 } }],
      narration: { mode: "stage", pauseAfterSec: 0.35 },
      waitFor: ["camera", "narration"],
      timeoutSec: 44
    },
    {
      id: "hyd-cue-3-armies-flank",
      stageIndex: 2,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [1.6, 2.35, 5.9], toTarget: [2.4, 0.72, 0.4], fov: 44, durationSec: 4.2, easing: "easeInOutCubic" },
      actions: [{ name: "setProgress", params: { t: 0.16 } }, { name: "setStorm", params: { storm: 0.45 } }],
      narration: { mode: "stage", pauseAfterSec: 0.35 },
      waitFor: ["camera", "narration"],
      timeoutSec: 44
    },
    {
      id: "hyd-cue-4-night-crossing",
      stageIndex: 3,
      trigger: "after-previous",
      camera: { action: "orbit", target: [-1.4, 0.35, -3.6], radius: 5.2, height: 2.8, startAngle: -2.2, endAngle: -0.7, durationSec: 4.8, easing: "easeInOutSine" },
      actions: [
        { name: "setProgress", params: { t: 0.34 } },
        { name: "setStorm", params: { storm: 1.0 } },
        { name: "setArrows", params: { visible: true } },
        { name: "setSoldierClip", params: { macedonian: "March", indian: "Idle" } },
        { name: "setHorseClip", params: { clip: "Walk" } }
      ],
      audio: { sfx: "warDrum", panX: -0.35 },
      narration: { mode: "stage", pauseAfterSec: 0.4 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-5-mudflats-cavalry",
      stageIndex: 4,
      trigger: "after-previous",
      camera: { action: "closeUp", target: [2.0, 0.5, -0.4], toPos: [3.2, 1.85, -3.2], durationSec: 4.2, easing: "easeOutCubic" },
      actions: [
        { name: "setProgress", params: { t: 0.50 } },
        { name: "setStorm", params: { storm: 0.60 } },
        { name: "setHorseClip", params: { clip: "Gallop" } },
        { name: "setElephantClip", params: { clip: "Walk" } },
        { name: "setSoldierClip", params: { macedonian: "March", indian: "March" } }
      ],
      audio: { sfx: "warHorn", panX: 0.2 },
      narration: { mode: "stage", pauseAfterSec: 0.35 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-6-elephant-trumpet",
      stageIndex: 5,
      trigger: "after-previous",
      camera: { action: "closeUp", target: [3.1, 0.95, 0.4], toPos: [0.65, 1.48, 2.35], durationSec: 3.8, easing: "easeInOutCubic" },
      actions: [
        { name: "setProgress", params: { t: 0.64 } },
        { name: "setStorm", params: { storm: 0.25 } },
        { name: "setElephantClip", params: { clip: "Trumpet" } },
        { name: "setSoldierClip", params: { macedonian: "SpearBrace", indian: "Guard" } }
      ],
      audio: { sfx: "elephantTrumpet", panX: 0.35 },
      narration: { mode: "stage", pauseAfterSec: 0.45 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-7-phalanx-clash",
      stageIndex: 6,
      trigger: "after-previous",
      camera: { action: "dolly", offset: [0.35, -0.15, 0.65], target: [2.25, 0.72, 0.3], durationSec: 4.0, easing: "easeInOutCubic" },
      actions: [
        { name: "setProgress", params: { t: 0.74 } },
        { name: "setStorm", params: { storm: 0.14 } },
        { name: "setArrows", params: { visible: false } },
        { name: "setElephantClip", params: { clip: "Charge" } },
        { name: "setSoldierClip", params: { macedonian: "SpearBrace", indian: "Guard" } },
        { name: "setHorseClip", params: { clip: "Gallop" } }
      ],
      audio: { sfx: "marchStep", panX: 0 },
      narration: { mode: "stage", pauseAfterSec: 0.4 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-8-envelopment-tactical",
      stageIndex: 7,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [1.4, 7.6, 6.2], toTarget: [2.4, 0.2, 0.2], fov: 46, durationSec: 4.2, easing: "easeInOutCubic" },
      actions: [
        { name: "setProgress", params: { t: 0.85 } },
        { name: "setStorm", params: { storm: 0.05 } },
        { name: "setArrows", params: { visible: true } }
      ],
      audio: { sfx: "warDrum", panX: 0 },
      narration: { mode: "stage", pauseAfterSec: 0.35 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-9-king-encounter",
      stageIndex: 8,
      trigger: "after-previous",
      camera: { action: "interpolate", toPos: [1.5, 1.85, 3.1], toTarget: [3.2, 0.82, 0.35], fov: 42, durationSec: 4.0, easing: "easeInOutCubic" },
      actions: [
        { name: "setProgress", params: { t: 0.94 } },
        { name: "setStorm", params: { storm: 0.0 } },
        { name: "setArrows", params: { visible: false } },
        { name: "setElephantClip", params: { clip: "Idle" } },
        { name: "setSoldierClip", params: { macedonian: "Idle", indian: "Idle" } },
        { name: "setHorseClip", params: { clip: "Idle" } }
      ],
      narration: { mode: "stage", pauseAfterSec: 0.45 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
    },
    {
      id: "hyd-cue-10-dusk-legacy",
      stageIndex: 9,
      trigger: "after-previous",
      camera: { action: "establishing", target: [0.4, 0.2, 0.0], radius: 13.8, height: 6.2, startAngle: 0.1, endAngle: 0.65, durationSec: 4.8, easing: "easeInOutSine" },
      actions: [{ name: "setProgress", params: { t: 1.0 } }],
      narration: { mode: "stage", pauseAfterSec: 0.5 },
      waitFor: ["camera", "narration"],
      timeoutSec: 46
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
    minDist: 1.8,
    maxDist: 22.0,
    environment: { type: "historical-battlefield", supportsBackdropSwitch: false },
    scientificDisclosure: {
      classification: "historical-reconstruction-cc0-assets",
      summary: "Educational historical reconstruction using rigged CC0 1.0 GLB characters/animals (see docs/assets-manifest.json) plus instanced formation ranks. Eastern infantry attire & commander faces are period approximations, not portraits; unit counts reflect scaled classical accounts (Arrian, Plutarch, Diodorus)."
    },
    assets: [
      { kind: "glb", id: "war_elephant_rig", url: "./models/war_elephant_rig.glb" },
      { kind: "glb", id: "macedonian_hoplite_rig", url: "./models/macedonian_hoplite_rig.glb" },
      { kind: "glb", id: "indian_warrior_rig", url: "./models/indian_warrior_rig.glb" },
      { kind: "glb", id: "warhorse_anim", url: "./models/warhorse_anim.glb" },
      { kind: "glb", id: "camp_tent", url: "./models/camp_tent.glb" }
    ],
    cutawayEntityIds: ["hyd-river"],
    accentResolver() { return 0x5c4218; },
    structures,
    stages,
    tourKeyframes,
    cinematicSequence,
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
    loadingNote: "Loading rigged war elephants, ancient warriors, animated warhorses & Jhelum river valley…",

    mount(api) {
      const { THREE, envRoot, root, assetMgr, interactMgr, simManager, getQualityConfig, setLabels, camera, createAnimationController } = api;

      api.setSceneBackground(0x1f2f40, 20, 56);

      // Balanced monsoon lighting so directional sunlight carves real shadow depth
      const hemi = new THREE.HemisphereLight(0x9fb8d4, 0x222618, 0.56);
      envRoot.add(hemi);
      const sun = new THREE.DirectionalLight(0xffe0ad, 1.28);
      sun.position.set(10, 14, 8);
      sun.castShadow = true;
      const shSz = getQualityConfig().shadowSize || 512;
      sun.shadow.mapSize.set(shSz, shSz);
      sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
      sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
      envRoot.add(sun);
      const rimFill = new THREE.DirectionalLight(0x6494be, 0.42);
      rimFill.position.set(-8, 6, -9);
      envRoot.add(rimFill);

      // Dynamic Monsoon-to-Dusk Sky Dome Shader
      const skyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_DOME_VERTEX,
        fragmentShader: SKY_DOME_FRAGMENT,
        uniforms: { uStorm: { value: 0.35 } },
        side: THREE.BackSide,
        depthWrite: false
      });
      envRoot.add(new THREE.Mesh(new THREE.SphereGeometry(58, 24, 16), skyMat));

      // Distant Himalayan foothills horizon silhouette ring (ground-level storytelling depth)
      const ridgePts = 64;
      const ridgeGeo = new THREE.CylinderGeometry(28, 30, 8.5, ridgePts, 1, true);
      const rPos = ridgeGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        if (rPos.getY(i) > 0) {
          const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
          const peak = 2.6 + Math.abs(Math.sin(ang * 5.0 + 0.6)) * 4.4 + Math.abs(Math.cos(ang * 11.0)) * 2.2 + Math.sin(ang * 17.0) * 0.65;
          rPos.setY(i, peak);
        } else {
          rPos.setY(i, -3.5);
        }
      }
      ridgeGeo.computeVertexNormals();
      envRoot.add(new THREE.Mesh(
        ridgeGeo,
        new THREE.MeshBasicMaterial({ color: 0x1d2b3b, side: THREE.BackSide, transparent: true, opacity: 0.94, fog: true })
      ));

      // Seamless outer plains skirt (eliminates floating diorama slab edge)
      const outerSkirt = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 34, 48),
        new THREE.MeshStandardMaterial({ color: 0x222c1b, roughness: 0.98, metalness: 0.0 })
      );
      outerSkirt.rotation.x = -Math.PI / 2;
      outerSkirt.position.y = -0.05;
      outerSkirt.receiveShadow = true;
      envRoot.add(outerSkirt);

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
      const terGeo = new THREE.PlaneGeometry(28, 20, 60, 42);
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
        // Deep linear-calibrated tones (prevent sRGB washout under ACESFilmic)
        let r = 0.085, g = 0.135, b = 0.052; // rich olive grass
        if (Math.abs(dx) < 1.5 && y < 0.02) {
          r = 0.065; g = 0.052; b = 0.036; // dark riverbed silt
        } else if (dx > 1.2 && dx < 3.4) {
          r = 0.115; g = 0.082; b = 0.048; // monsoon soaked mudflats
        } else if (x < -4.5) {
          r = 0.072; g = 0.105; b = 0.046; // west camp ridge
        } else if (x > 2.8) {
          r = 0.135; g = 0.125; b = 0.058; // warm eastern Karri plain
        }
        colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
      }
      terGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      terGeo.computeVertexNormals();

      const terMesh = new THREE.Mesh(
        terGeo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.96,
          metalness: 0.0,
          bumpMap: terPBR.bumpMap || null,
          bumpScale: 0.04,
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

      // Instanced Ancient Riverside Trees (organic 2-tier broadleaf clusters, zero cones)
      const maxTrees = 54;
      const trunkGeo = new THREE.CylinderGeometry(0.055, 0.095, 0.46, 7);
      const canopyGeo = new THREE.DodecahedronGeometry(0.32, 0);
      const canopyTopGeo = new THREE.DodecahedronGeometry(0.22, 0);
      const trunkInst = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x543822, roughness: 0.92 }), maxTrees);
      const canopyInst = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ color: 0x2f5328, roughness: 0.86 }), maxTrees);
      const canopyTopInst = new THREE.InstancedMesh(canopyTopGeo, new THREE.MeshStandardMaterial({ color: 0x456b34, roughness: 0.82 }), maxTrees);
      canopyInst.castShadow = true;
      canopyTopInst.castShadow = true;
      const tMat4 = new THREE.Matrix4();
      const tPosV = new THREE.Vector3();
      const tQ = new THREE.Quaternion();
      const tSc = new THREE.Vector3();
      for (let i = 0; i < maxTrees; i++) {
        // Cluster around northern wooded island & western/eastern hill edges
        const isIsland = i < 16;
        const x = isIsland
          ? (riverCenterX(-4.6) + Math.cos(i * 1.4) * 0.65)
          : (i % 2 === 0 ? -7.2 - (i % 5) * 0.7 : 7.6 + (i % 4) * 0.65);
        const z = isIsland ? (-4.6 + Math.sin(i * 1.4) * 0.65) : (-6.4 + (i * 0.34) % 12.8);
        const y = terrainHeight(x, z);
        const sc = 0.78 + (i % 4) * 0.2;
        tQ.setFromEuler(new THREE.Euler(0, i * 1.1, 0));
        tPosV.set(x, y + 0.22 * sc, z); tSc.set(sc, sc, sc);
        tMat4.compose(tPosV, tQ, tSc);
        trunkInst.setMatrixAt(i, tMat4);
        tPosV.set(x, y + 0.56 * sc, z); tSc.set(sc * 1.15, sc * 0.72, sc * 1.12);
        tMat4.compose(tPosV, tQ, tSc);
        canopyInst.setMatrixAt(i, tMat4);
        tPosV.set(x + 0.1 * sc, y + 0.78 * sc, z - 0.08 * sc); tSc.set(sc * 0.92, sc * 0.75, sc * 0.92);
        tMat4.compose(tPosV, tQ, tSc);
        canopyTopInst.setMatrixAt(i, tMat4);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      canopyTopInst.instanceMatrix.needsUpdate = true;
      const qCfg = getQualityConfig();
      const treeCount = Math.min(maxTrees, qCfg.tier === "low" ? 24 : maxTrees);
      trunkInst.count = treeCount;
      canopyInst.count = treeCount;
      canopyTopInst.count = treeCount;
      root.add(trunkInst, canopyInst, canopyTopInst);

      // Camp Tents (upgraded to CC0 camp_tent.glb) + Wind-Swaying Standards + Decoy Campfires
      const banners = [];
      const campFires = [];
      const tentAnchors = [];
      const addCampMeta = (baseX, baseZ, bannerHex, count, hasFire) => {
        const bMat = new THREE.MeshStandardMaterial({ color: bannerHex, side: THREE.DoubleSide, roughness: 0.55 });
        const pMat = new THREE.MeshStandardMaterial({ color: 0xb99d6b, metalness: 0.35, roughness: 0.45 });
        for (let i = 0; i < count; i++) {
          const x = baseX + ((i % 2) - 0.5) * 1.45;
          const z = baseZ + (Math.floor(i / 2) - 1.0) * 1.45;
          tentAnchors.push({ x, y: terrainHeight(x, z), z, rotY: baseX < 0 ? 1.3 : -1.8, isWest: baseX < 0 });
        }
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 1.45, 8), pMat);
        const by = terrainHeight(baseX, baseZ);
        pole.position.set(baseX, by + 0.72, baseZ);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.30, 4, 2), bMat);
        cloth.position.set(baseX + 0.27, by + 1.24, baseZ);
        root.add(pole, cloth);
        banners.push({ cloth, baseX, baseZ, by });
        if (hasFire) {
          const fy = terrainHeight(baseX + 1.1, baseZ - 0.2);
          const fireLight = new THREE.PointLight(0xff8c38, 1.4, 5.5);
          fireLight.position.set(baseX + 1.1, fy + 0.42, baseZ - 0.2);
          const ember = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.28, 7),
            new THREE.MeshBasicMaterial({ color: 0xffa842, transparent: true, opacity: 0.9 })
          );
          ember.position.set(baseX + 1.1, fy + 0.14, baseZ - 0.2);
          root.add(fireLight, ember);
          campFires.push({ light: fireLight, ember, baseY: fy + 0.14 });
        }
      };
      addCampMeta(-8.8, 2.2, 0x2f74c0, 4, true);   // Macedonian decoy west camp (clear of phalanx!)
      addCampMeta(9.0, 1.0, 0xd97706, 4, true);    // Paurava royal east camp (clear of infantry!)

      // ---- Hero Rigged GLB Groups (animated via Three.js AnimationMixer — zero primitive stand-ins!) ----
      const elephantCtrls = [];
      const macSoldierCtrls = [];
      const indSoldierCtrls = [];
      const horseCtrls = [];
      const heroElephants = [];
      const heroMacSoldiers = [];
      const heroIndSoldiers = [];
      const heroHorses = [];
      const heroGroupsRoot = new THREE.Group();
      const macPhalanxGroup = new THREE.Group();
      const cavWingGroup = new THREE.Group();
      const indInfantryGroup = new THREE.Group();
      root.add(heroGroupsRoot, macPhalanxGroup, cavWingGroup, indInfantryGroup);

      function enableShadowsOn(obj) {
        obj.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
      }

      // Slender bronze-tipped sarissa pikes rising over the real Macedonian hoplite phalanx
      const phCount = 10;
      const phPikeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.011, 0.015, 1.55, 6),
        new THREE.MeshStandardMaterial({ color: 0x9c8252, metalness: 0.32, roughness: 0.48 }),
        phCount
      );
      phPikeInst.castShadow = true;
      root.add(phPikeInst);
      interactMgr.registerEntity("hyd-macedonian-phalanx", macPhalanxGroup, ENTITY_META["hyd-macedonian-phalanx"]);
      interactMgr.registerEntity("hyd-companion-cavalry", cavWingGroup, ENTITY_META["hyd-companion-cavalry"]);

      // Multi-part ancient timber War Chariots on southern eastern mudflat (clear of elephant/phalanx clash)
      const chariotsGroup = new THREE.Group();
      const charWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.78, metalness: 0.08 });
      const charBronzeMat = new THREE.MeshStandardMaterial({ color: 0x6b4e2b, roughness: 0.52, metalness: 0.45 });
      const charWheelMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.80, metalness: 0.22 });
      const chariotUnits = [];
      const charCount = 4;
      for (let i = 0; i < charCount; i++) {
        const ch = new THREE.Group();
        const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.34), charWoodMat);
        deck.position.y = 0.17;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.34), charBronzeMat);
        rail.position.set(-0.21, 0.30, 0);
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.03), charWoodMat);
        sideL.position.set(-0.06, 0.26, -0.16);
        const sideR = sideL.clone(); sideR.position.z = 0.16;
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), charBronzeMat);
        axle.rotation.x = Math.PI / 2; axle.position.set(0, 0.15, 0);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.56, 6), charWoodMat);
        pole.rotation.z = Math.PI / 2; pole.position.set(-0.46, 0.19, 0);
        const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6), charBronzeMat);
        yoke.rotation.x = Math.PI / 2; yoke.position.set(-0.72, 0.20, 0);
        [-0.22, 0.22].forEach((wz) => {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 14), charWheelMat);
          rim.position.set(0, 0.15, wz);
          const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.016), charWoodMat);
          spokeA.position.set(0, 0.15, wz);
          const spokeB = spokeA.clone(); spokeB.rotation.z = Math.PI / 2;
          ch.add(rim, spokeA, spokeB);
        });
        ch.add(deck, rail, sideL, sideR, axle, pole, yoke);
        enableShadowsOn(ch);
        chariotsGroup.add(ch);
        chariotUnits.push(ch);
      }
      root.add(chariotsGroup);
      interactMgr.registerEntity("hyd-indian-chariots", chariotsGroup, ENTITY_META["hyd-indian-chariots"]);

      // Anchor groups for Alexander & King Porus (populated with real GLB warhorse & royal war elephant)
      const alexGroup = new THREE.Group();
      const alexCrest = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.48, 24),
        new THREE.MeshBasicMaterial({ color: 0x38cfc4, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
      );
      alexCrest.rotation.x = -Math.PI / 2;
      alexCrest.position.y = 0.04;
      alexGroup.add(alexCrest);
      root.add(alexGroup);
      interactMgr.registerEntity("hyd-alexander", alexGroup, ENTITY_META["hyd-alexander"]);

      const porusGroup = new THREE.Group();
      const porusBeacon = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.76, 28),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
      );
      porusBeacon.rotation.x = -Math.PI / 2;
      porusBeacon.position.y = 0.04;
      porusGroup.add(porusBeacon);
      root.add(porusGroup);
      interactMgr.registerEntity("hyd-porus", porusGroup, ENTITY_META["hyd-porus"]);
      interactMgr.registerEntity("hyd-indian-elephants", heroGroupsRoot, ENTITY_META["hyd-indian-elephants"]);

      // Tactical Strategic Arrow Paths (illuminated during Night Crossing & Strategic Map)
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

      // Instanced Rain Streaks for Monsoon Stages (subtle atmospheric streaks)
      const maxRain = 360;
      const rainInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.55, 4),
        new THREE.MeshBasicMaterial({ color: 0xb8d4f0, transparent: true, opacity: 0.26, depthWrite: false }),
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

      const mPos = new THREE.Vector3();
      const mQ = new THREE.Quaternion();
      const mSc = new THREE.Vector3();
      const mMat = new THREE.Matrix4();
      const pikeRotQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0, -0.46));
      const rainQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.22));

      let currentProgressT = 0;
      let currentStorm = 0.35;
      let strategicMapMode = false;
      let activeElClip = "Idle";
      let activeMacClip = "Idle";
      let activeIndClip = "Idle";
      let activeHorseClip = "Idle";

      function setClipOnAll(ctrls, clipName) {
        for (let i = 0; i < ctrls.length; i++) {
          ctrls[i].crossFadeTo(clipName, 0.32, { loop: true });
        }
      }

      function applyStageClips(t) {
        if (t < 0.25) {
          activeElClip = "Idle"; activeMacClip = "Idle"; activeIndClip = "Idle"; activeHorseClip = "Idle";
        } else if (t < 0.48) {
          activeElClip = "Idle"; activeMacClip = "March"; activeIndClip = "Idle"; activeHorseClip = "Walk";
        } else if (t < 0.60) {
          activeElClip = "Walk"; activeMacClip = "March"; activeIndClip = "March"; activeHorseClip = "Gallop";
        } else if (t < 0.70) {
          activeElClip = "Trumpet"; activeMacClip = "SpearBrace"; activeIndClip = "Guard"; activeHorseClip = "Gallop";
        } else if (t < 0.88) {
          activeElClip = "Charge"; activeMacClip = "SpearBrace"; activeIndClip = "Guard"; activeHorseClip = "Gallop";
        } else {
          activeElClip = "Idle"; activeMacClip = "Idle"; activeIndClip = "Idle"; activeHorseClip = "Idle";
        }
        setClipOnAll(elephantCtrls, activeElClip);
        setClipOnAll(macSoldierCtrls, activeMacClip);
        setClipOnAll(indSoldierCtrls, activeIndClip);
        setClipOnAll(horseCtrls, activeHorseClip);
      }

      function updateFormations(t) {
        const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
        let phX = -4.6, phZ = 0.6;
        if (t < 0.35) {
          const k = t / 0.35;
          phX = lerp(-4.8, -1.6, k); phZ = lerp(0.8, -4.4, k);
        } else if (t < 0.65) {
          const k = (t - 0.35) / 0.30;
          phX = lerp(-1.6, 0.85, k); phZ = lerp(-4.4, -0.45, k);
        } else {
          const k = (t - 0.65) / 0.35;
          phX = lerp(0.85, 1.55, k); phZ = lerp(-0.45, 0.25, k);
        }

        // 2 staggered ranks of real rigged Macedonian Hoplites + slender bronze-tipped sarissa pikes
        for (let i = 0; i < heroMacSoldiers.length; i++) {
          const row = Math.floor(i / 5);
          const col = i % 5;
          const x = phX + 0.50 - row * 0.62;
          const z = phZ + (col - 2) * 0.58 + row * 0.24;
          const y = terrainHeight(x, z);
          const h = heroMacSoldiers[i];
          h.position.set(x, y, z);
          h.rotation.y = Math.PI / 2;

          if (i < phCount) {
            mPos.set(x + 0.28, y + 0.72, z + 0.08);
            mSc.setScalar(1);
            mMat.compose(mPos, pikeRotQ, mSc);
            phPikeInst.setMatrixAt(i, mMat);
          }
        }
        phPikeInst.instanceMatrix.needsUpdate = true;

        // Companion Cavalry flank sweep (real animated Quaternius warhorses)
        let cavX = -5.4, cavZ = -1.8;
        if (t < 0.35) {
          const k = t / 0.35;
          cavX = lerp(-5.4, -0.8, k); cavZ = lerp(-1.8, -4.7, k);
        } else if (t < 0.65) {
          const k = (t - 0.35) / 0.30;
          cavX = lerp(-0.8, 3.8, k); cavZ = lerp(-4.7, -2.5, k);
        } else {
          const k = (t - 0.65) / 0.35;
          cavX = lerp(3.8, 5.2, k * 0.6); cavZ = lerp(-2.5, -1.6, k);
        }
        for (let i = 0; i < heroHorses.length; i++) {
          const h = heroHorses[i];
          const x = cavX - 0.45 - (i % 2) * 0.72;
          const z = cavZ + (i - 1) * 0.78;
          h.position.set(x, terrainHeight(x, z), z);
          h.rotation.y = Math.PI / 2;
        }

        // Alexander hero marker leads Companion wing (approaches Porus at dusk t >= 0.9)
        const ax = cavX + 0.38;
        const az = cavZ + 0.15;
        if (t >= 0.9) {
          const mk = (t - 0.9) / 0.1;
          const mx = lerp(ax, 2.35, mk);
          const mz = lerp(az, 0.35, mk);
          alexGroup.position.set(mx, terrainHeight(mx, mz), mz);
          alexGroup.rotation.y = Math.PI / 2;
        } else {
          alexGroup.position.set(ax, terrainHeight(ax, az), az);
          alexGroup.rotation.y = Math.PI / 2;
        }

        // Paurava War Elephants advancing across eastern Karri plain facing West (-X)
        const elX = t < 0.5 ? lerp(4.4, 3.65, t / 0.5) : lerp(3.65, 3.15, Math.min(1, (t - 0.5) / 0.3));
        const elZ = lerp(0.8, 0.35, Math.min(1, t / 0.65));
        for (let i = 0; i < heroElephants.length; i++) {
          const e = heroElephants[i];
          const x = elX + (i === 1 ? -0.18 : 0.28);
          const z = elZ + (i - 1) * 1.65;
          e.position.set(x, terrainHeight(x, z), z);
          e.rotation.y = -Math.PI / 2;
        }

        // King Porus royal elephant directly commanding behind central beasts
        const px = elX + 1.45;
        const pz = elZ;
        porusGroup.position.set(px, terrainHeight(px, pz), pz);
        porusGroup.rotation.y = -Math.PI / 2;

        // 2 staggered ranks of real rigged Paurava/Indian Warriors cleanly behind Porus & flanks
        for (let i = 0; i < heroIndSoldiers.length; i++) {
          const row = Math.floor(i / 5);
          const col = i % 5;
          const x = px + 1.15 + row * 0.65;
          const z = elZ + (col - 2) * 0.72 + row * 0.25;
          const w = heroIndSoldiers[i];
          w.position.set(x, terrainHeight(x, z), z);
          w.rotation.y = -Math.PI / 2;
        }

        // Multi-part dark timber war chariots on southern mudflat (clear of infantry clash!)
        const chX = t < 0.4 ? lerp(3.1, 2.55, t / 0.4) : 2.55;
        for (let i = 0; i < chariotUnits.length; i++) {
          const x = chX + (i % 2) * 1.15;
          const z = 3.05 + Math.floor(i / 2) * 1.05;
          chariotUnits[i].position.set(x, terrainHeight(x, z), z);
          chariotUnits[i].rotation.y = 0.08 * (i % 2 ? -1 : 1);
        }
      }

      setLabels([
        { id: "hyd-river", title: "HYDASPES (JHELUM)", titleHi: "झेलम नदी", sub: "Monsoon flood barrier", subHi: "मानसून बाढ़ अवरोध", labelPos: [-2.4, 2.3, 0.5], anchorPos: [-1.4, -0.05, 0.5], color: "#56a0f5", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-macedonian-phalanx", title: "MACEDONIAN PHALANX", titleHi: "मकदूनियाई फ़ैलेन्क्स", sub: "Sarissa infantry", subHi: "लंबे भालेदार सैनिक", labelPos: [-0.8, 2.2, -1.8], anchorPos: [0.6, 0.55, -0.8], color: "#3b82f6", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-companion-cavalry", title: "COMPANION CAVALRY", titleHi: "कंपैनियन घुड़सवार", sub: "Flanking wing", subHi: "पार्श्व हमलावर दल", labelPos: [4.2, 2.2, -2.6], anchorPos: [3.2, 0.55, -2.0], color: "#60a5fa", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-indian-elephants", title: "WAR ELEPHANTS", titleHi: "पौरव गज-सेना", sub: "Armored center line", subHi: "केंद्रीय रक्षा दीवार", labelPos: [3.1, 2.75, 1.8], anchorPos: [3.1, 1.15, 0.35], color: "#f59e0b", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-indian-chariots", title: "WAR CHARIOTS", titleHi: "युद्ध रथ", sub: "Slowed by wet mud", subHi: "गीली मिट्टी में धीमे", labelPos: [2.8, 1.85, 3.6], anchorPos: [2.8, 0.25, 3.2], color: "#fb923c", scale: [1.55, 0.36, 1], dotSize: 0.08 },
        { id: "hyd-alexander", title: "ALEXANDER (SIKANDAR)", titleHi: "सिकंदर (प्रतीकात्मक)", sub: "Strike wing commander", subHi: "पार्श्व सेनापति", labelPos: [1.2, 2.6, -0.6], anchorPos: [1.2, 0.95, -1.6], color: "#38cfc4", scale: [1.65, 0.38, 1], dotSize: 0.09 },
        { id: "hyd-porus", title: "KING PORUS (PURU)", titleHi: "राजा पोरस (प्रतीकात्मक)", sub: "Paurava sovereign", subHi: "पौरव नरेश", labelPos: [4.8, 3.05, 0.2], anchorPos: [4.4, 1.55, 0.35], color: "#facc15", scale: [1.65, 0.38, 1], dotSize: 0.09 }
      ]);

      // Load all 5 CC0 GLBs cleanly via Promise.all (graceful per-asset fallback)
      const loadJobs = [
        assetMgr.loadGlb("./models/war_elephant_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/macedonian_hoplite_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/indian_warrior_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/warhorse_anim.glb").catch(() => null),
        assetMgr.loadGlb("./models/camp_tent.glb").catch(() => null)
      ];

      return Promise.all(loadJobs).then(([elGlb, macGlb, indGlb, horseGlb, tentGlb]) => {
        // 1. War Elephants (3 hero front-line + 1 royal mount for King Porus)
        if (elGlb && elGlb.scene) {
          for (let i = 0; i < 3; i++) {
            const inst = assetMgr.cloneWithSkeleton(elGlb.scene);
            inst.scale.setScalar(0.46);
            enableShadowsOn(inst);
            heroGroupsRoot.add(inst);
            heroElephants.push(inst);
            if (createAnimationController && elGlb.animations.length) {
              const ctrl = createAnimationController(inst, elGlb.animations);
              ctrl.play("Idle", { loop: true });
              elephantCtrls.push(ctrl);
            }
          }
          const royalInst = assetMgr.cloneWithSkeleton(elGlb.scene);
          royalInst.scale.setScalar(0.56);
          enableShadowsOn(royalInst);
          porusGroup.add(royalInst);
          if (createAnimationController && elGlb.animations.length) {
            const ctrl = createAnimationController(royalInst, elGlb.animations);
            ctrl.play("Idle", { loop: true });
            elephantCtrls.push(ctrl);
          }
        }

        // 2. Two staggered ranks of Rigged Macedonian Hoplites (10 real soldiers!)
        if (macGlb && macGlb.scene) {
          for (let i = 0; i < 10; i++) {
            const inst = assetMgr.cloneWithSkeleton(macGlb.scene);
            inst.scale.setScalar(0.48);
            enableShadowsOn(inst);
            macPhalanxGroup.add(inst);
            heroMacSoldiers.push(inst);
            if (createAnimationController && macGlb.animations.length) {
              const ctrl = createAnimationController(inst, macGlb.animations);
              ctrl.play("Idle", { loop: true });
              macSoldierCtrls.push(ctrl);
            }
          }
        }

        // 3. Two staggered ranks of Rigged Paurava/Indian Infantry (10 real soldiers!)
        if (indGlb && indGlb.scene) {
          for (let i = 0; i < 10; i++) {
            const inst = assetMgr.cloneWithSkeleton(indGlb.scene);
            inst.scale.setScalar(0.48);
            enableShadowsOn(inst);
            indInfantryGroup.add(inst);
            heroIndSoldiers.push(inst);
            if (createAnimationController && indGlb.animations.length) {
              const ctrl = createAnimationController(inst, indGlb.animations);
              ctrl.play("Idle", { loop: true });
              indSoldierCtrls.push(ctrl);
            }
          }
        }

        // 4. Quaternius CC0 Animated Warhorses (Alexander lead mount + 3 flanking)
        if (horseGlb && horseGlb.scene) {
          const leadMount = assetMgr.cloneWithSkeleton(horseGlb.scene);
          leadMount.scale.setScalar(0.54);
          enableShadowsOn(leadMount);
          alexGroup.add(leadMount);
          if (createAnimationController && horseGlb.animations.length) {
            const ctrl = createAnimationController(leadMount, horseGlb.animations);
            ctrl.play("Idle", { loop: true });
            horseCtrls.push(ctrl);
          }
          for (let i = 0; i < 3; i++) {
            const inst = assetMgr.cloneWithSkeleton(horseGlb.scene);
            inst.scale.setScalar(0.48);
            enableShadowsOn(inst);
            cavWingGroup.add(inst);
            heroHorses.push(inst);
            if (createAnimationController && horseGlb.animations.length) {
              const ctrl = createAnimationController(inst, horseGlb.animations);
              ctrl.play("Idle", { loop: true });
              horseCtrls.push(ctrl);
            }
          }
        }

        // 5. Camp Tents (real canvas GLB)
        if (tentGlb && tentGlb.scene) {
          tentAnchors.forEach((ta) => {
            const inst = tentGlb.scene.clone(true);
            inst.scale.setScalar(0.40);
            inst.position.set(ta.x, ta.y - 0.02, ta.z);
            inst.rotation.y = ta.rotY;
            enableShadowsOn(inst);
            root.add(inst);
          });
        }

        updateFormations(0);
        applyStageClips(0);

        return {
          cinematicActions: {
            setProgress(params) {
              currentProgressT = Math.max(0, Math.min(1, Number(params && params.t) || 0));
              simManager.setParam("hydaspes", "timelineProgress", currentProgressT);
              updateFormations(currentProgressT);
            },
            setStorm(params) {
              currentStorm = Math.max(0, Math.min(1, Number(params && params.storm) || 0));
            },
            setArrows(params) {
              arrowGroup.visible = !!(params && params.visible);
            },
            setElephantClip(params) {
              if (params && params.clip) { activeElClip = params.clip; setClipOnAll(elephantCtrls, activeElClip); }
            },
            setSoldierClip(params) {
              if (params && params.macedonian) { activeMacClip = params.macedonian; setClipOnAll(macSoldierCtrls, activeMacClip); }
              if (params && params.indian) { activeIndClip = params.indian; setClipOnAll(indSoldierCtrls, activeIndClip); }
            },
            setHorseClip(params) {
              if (params && params.clip) { activeHorseClip = params.clip; setClipOnAll(horseCtrls, activeHorseClip); }
            },
            setStrategicMap(params) {
              strategicMapMode = !!(params && params.enabled);
              arrowGroup.visible = strategicMapMode;
            }
          },
          getTargetPosition(targetId) {
            if (targetId === "hyd-porus") return [porusGroup.position.x, porusGroup.position.y + 1.0, porusGroup.position.z];
            if (targetId === "hyd-alexander") return [alexGroup.position.x, alexGroup.position.y + 0.8, alexGroup.position.z];
            if (targetId === "hyd-indian-elephants" && heroElephants[1]) {
              return [heroElephants[1].position.x, heroElephants[1].position.y + 0.9, heroElephants[1].position.z];
            }
            return null;
          },
          resetCinematicState() {
            strategicMapMode = false;
            currentProgressT = 0;
            currentStorm = 0.35;
            arrowGroup.visible = false;
            updateFormations(0);
            applyStageClips(0);
          },
          onQualityChange(cfg) {
            rainInst.count = Math.min(maxRain, cfg.tier === "low" ? 100 : cfg.tier === "ultra" ? 360 : 240);
            const tc = Math.min(maxTrees, cfg.tier === "low" ? 24 : maxTrees);
            trunkInst.count = tc;
            canopyInst.count = tc;
            canopyTopInst.count = tc;
          },
          onStage(stage) {
            if (typeof stage.progressT === "number") {
              currentProgressT = stage.progressT;
              simManager.setParam("hydaspes", "timelineProgress", currentProgressT);
              updateFormations(currentProgressT);
              applyStageClips(currentProgressT);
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
              applyStageClips(currentProgressT);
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
              camera.flyTo({ pos: [p.x + 1.8, p.y + 1.6, p.z + 2.8], target: [p.x, p.y + 0.55, p.z] });
            } else if (s.parts && (s.parts.includes("hyd-porus") || s.parts.includes("hyd-indian-elephants"))) {
              const p = porusGroup.position;
              camera.flyTo({ pos: [p.x - 2.2, p.y + 1.8, p.z + 3.2], target: [p.x - 0.5, p.y + 0.85, p.z] });
            } else if (s.camPos && s.target) {
              camera.flyTo({ pos: s.camPos, target: s.target });
            }
          },
          getTelemetryReadout() {
            const t = simManager.getReadouts("hydaspes");
            const isHi = api.getLanguage() === "hi";
            return [
              { label: isHi ? "चरण" : "Phase", value: isHi ? t.phaseHi : t.phaseEn },
              { label: isHi ? "गज क्रिया" : "Elephants", value: activeElClip },
              { label: isHi ? "दृश्य" : "View Mode", value: strategicMapMode ? (isHi ? "रणनीतिक मानचित्र" : "Strategic Map") : (isHi ? "3D युद्धक्षेत्र" : "3D Terrain") },
              { label: isHi ? "प्रगति" : "Timeline", value: Math.round(t.timelineProgress * 100) + "%" }
            ];
          },
          update(dt, simTime) {
            waterMat.uniforms.uTime.value = simTime;
            waterMat.uniforms.uStorm.value = currentStorm;
            skyMat.uniforms.uStorm.value = currentStorm;

            for (let i = 0; i < banners.length; i++) {
              banners[i].cloth.rotation.y = Math.sin(simTime * 2.6 + i) * 0.22;
            }
            for (let i = 0; i < campFires.length; i++) {
              const f = campFires[i];
              const flick = 0.82 + Math.sin(simTime * 9.5 + i * 2.1) * 0.22;
              f.light.intensity = (0.7 + currentStorm * 0.9) * flick;
              f.ember.scale.set(1, flick, 1);
            }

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
                mSc.set(1, 0.6 + currentStorm * 0.7, 1);
                mMat.compose(mPos, rainQ, mSc);
                rainInst.setMatrixAt(i, mMat);
              }
              rainInst.instanceMatrix.needsUpdate = true;
            }

            sun.intensity = 0.72 + (1.0 - currentStorm) * 0.68;
            hemi.intensity = 0.52 + (1.0 - currentStorm) * 0.42;
          },
          dispose() {}
        };
      });
    }
  };

  return experienceDef;
});
