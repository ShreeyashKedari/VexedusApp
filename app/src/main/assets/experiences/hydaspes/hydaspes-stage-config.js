/* ==========================================================================
   VEXEDUS Hydaspes — Decoupled Stage, Entity, Atmosphere & Sequence Config
   Preserves all 10 historical stages, English/Hindi narration text, cueSfx
   mapping, camera choreography, and tactical telemetry parameters intact.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHydaspesStageConfig = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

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

  // Per-stage atmosphere/weather state table driving sky, sun, fog, water, dust, mist, and grading
  const STAGE_MOODS = [
    { storm: 0.34, night: 0.00, mist: 0.52, dust: 0.14, mudWet: 0.68, sunElev: 0.42, sunWarmth: 0.55, exposure: 1.04, fogDensity: 0.022, lightning: 0.00, gradeTint: [1.00, 0.99, 0.98] }, // 1: Valley scale
    { storm: 0.80, night: 0.08, mist: 0.88, dust: 0.04, mudWet: 0.92, sunElev: 0.30, sunWarmth: 0.22, exposure: 0.98, fogDensity: 0.030, lightning: 0.45, gradeTint: [0.92, 0.97, 1.04] }, // 2: Swollen monsoon river
    { storm: 0.44, night: 0.00, mist: 0.50, dust: 0.18, mudWet: 0.65, sunElev: 0.48, sunWarmth: 0.58, exposure: 1.06, fogDensity: 0.020, lightning: 0.00, gradeTint: [1.01, 1.00, 0.96] }, // 3: Armies face to face
    { storm: 1.00, night: 0.72, mist: 0.95, dust: 0.00, mudWet: 1.00, sunElev: 0.10, sunWarmth: 0.08, exposure: 0.88, fogDensity: 0.036, lightning: 1.00, gradeTint: [0.80, 0.89, 1.08] }, // 4: Monsoon night crossing
    { storm: 0.62, night: 0.04, mist: 0.70, dust: 0.34, mudWet: 0.98, sunElev: 0.26, sunWarmth: 0.46, exposure: 1.02, fogDensity: 0.025, lightning: 0.20, gradeTint: [0.97, 0.97, 0.99] }, // 5: Mudflats bog chariots
    { storm: 0.28, night: 0.00, mist: 0.36, dust: 0.62, mudWet: 0.56, sunElev: 0.52, sunWarmth: 0.72, exposure: 1.08, fogDensity: 0.019, lightning: 0.00, gradeTint: [1.04, 1.00, 0.93] }, // 6: Advance of war elephants
    { storm: 0.18, night: 0.00, mist: 0.28, dust: 0.92, mudWet: 0.46, sunElev: 0.54, sunWarmth: 0.78, exposure: 1.08, fogDensity: 0.021, lightning: 0.00, gradeTint: [1.06, 0.99, 0.90] }, // 7: Sarissa meets elephants
    { storm: 0.10, night: 0.00, mist: 0.26, dust: 0.74, mudWet: 0.40, sunElev: 0.44, sunWarmth: 0.82, exposure: 1.05, fogDensity: 0.018, lightning: 0.00, gradeTint: [1.05, 0.99, 0.92] }, // 8: Double envelopment
    { storm: 0.04, night: 0.00, mist: 0.28, dust: 0.16, mudWet: 0.36, sunElev: 0.22, sunWarmth: 0.96, exposure: 1.04, fogDensity: 0.020, lightning: 0.00, gradeTint: [1.08, 0.97, 0.88] }, // 9: Leader encounter golden hour
    { storm: 0.00, night: 0.00, mist: 0.34, dust: 0.08, mudWet: 0.30, sunElev: 0.18, sunWarmth: 1.00, exposure: 1.03, fogDensity: 0.018, lightning: 0.00, gradeTint: [1.09, 0.98, 0.89] }  // 10: Dusk legacy aftermath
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
      progressT: 0.0, storm: 0.35, showArrows: false, mood: STAGE_MOODS[0]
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
      progressT: 0.08, storm: 0.78, showArrows: false, mood: STAGE_MOODS[1]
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
      progressT: 0.16, storm: 0.45, showArrows: false, mood: STAGE_MOODS[2]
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
      progressT: 0.34, storm: 1.0, showArrows: true, cueSfx: "warDrum", mood: STAGE_MOODS[3]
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
      progressT: 0.50, storm: 0.65, showArrows: true, cueSfx: "warHorn", mood: STAGE_MOODS[4]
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
      progressT: 0.64, storm: 0.25, showArrows: true, cueSfx: "elephantTrumpet", mood: STAGE_MOODS[5]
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
      progressT: 0.74, storm: 0.15, showArrows: false, cueSfx: "marchStep", mood: STAGE_MOODS[6]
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
      progressT: 0.85, storm: 0.05, showArrows: true, cueSfx: "warDrum", mood: STAGE_MOODS[7]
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
      progressT: 0.94, storm: 0.0, showArrows: false, mood: STAGE_MOODS[8]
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
      progressT: 1.0, storm: 0.0, showArrows: false, mood: STAGE_MOODS[9]
    }
  ];

  const tourKeyframes = [
    { pose: { pos: [0.8, 2.2, 6.4], target: [2.8, 0.7, 0.4] }, durationSec: 3.8 },
    { pose: { pos: [5.4, 2.0, 3.8], target: [2.9, 0.75, 0.4] }, durationSec: 4.0 },
    { pose: { pos: [-1.2, 1.8, -2.6], target: [1.1, 0.65, -0.5] }, durationSec: 4.0 },
    { pose: { pos: [0.2, 6.4, 10.6], target: [0.4, 0.2, 0.0] }, durationSec: 4.0 }
  ];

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

  const labels = [
    { id: "hyd-river", title: "HYDASPES (JHELUM)", titleHi: "झेलम नदी", sub: "Monsoon flood barrier", subHi: "मानसून बाढ़ अवरोध", labelPos: [-2.4, 2.3, 0.5], anchorPos: [-1.4, -0.05, 0.5], color: "#56a0f5", scale: [1.55, 0.36, 1], dotSize: 0.08 },
    { id: "hyd-macedonian-phalanx", title: "MACEDONIAN PHALANX", titleHi: "मकदूनियाई फ़ैलेन्क्स", sub: "Sarissa infantry", subHi: "लंबे भालेदार सैनिक", labelPos: [-0.8, 2.2, -1.8], anchorPos: [0.6, 0.55, -0.8], color: "#3b82f6", scale: [1.55, 0.36, 1], dotSize: 0.08 },
    { id: "hyd-companion-cavalry", title: "COMPANION CAVALRY", titleHi: "कंपैनियन घुड़सवार", sub: "Flanking wing", subHi: "पार्श्व हमलावर दल", labelPos: [4.2, 2.2, -2.6], anchorPos: [3.2, 0.55, -2.0], color: "#60a5fa", scale: [1.55, 0.36, 1], dotSize: 0.08 },
    { id: "hyd-indian-elephants", title: "WAR ELEPHANTS", titleHi: "पौरव गज-सेना", sub: "Armored center line", subHi: "केंद्रीय रक्षा दीवार", labelPos: [3.1, 2.75, 1.8], anchorPos: [3.1, 1.15, 0.35], color: "#f59e0b", scale: [1.55, 0.36, 1], dotSize: 0.08 },
    { id: "hyd-indian-chariots", title: "WAR CHARIOTS", titleHi: "युद्ध रथ", sub: "Slowed by wet mud", subHi: "गीली मिट्टी में धीमे", labelPos: [2.8, 1.85, 3.6], anchorPos: [2.8, 0.25, 3.2], color: "#fb923c", scale: [1.55, 0.36, 1], dotSize: 0.08 },
    { id: "hyd-alexander", title: "ALEXANDER (SIKANDAR)", titleHi: "सिकंदर (प्रतीकात्मक)", sub: "Strike wing commander", subHi: "पार्श्व सेनापति", labelPos: [1.2, 2.6, -0.6], anchorPos: [1.2, 0.95, -1.6], color: "#38cfc4", scale: [1.65, 0.38, 1], dotSize: 0.09 },
    { id: "hyd-porus", title: "KING PORUS (PURU)", titleHi: "राजा पोरस (प्रतीकात्मक)", sub: "Paurava sovereign", subHi: "पौरव नरेश", labelPos: [4.8, 3.05, 0.2], anchorPos: [4.4, 1.55, 0.35], color: "#facc15", scale: [1.65, 0.38, 1], dotSize: 0.09 }
  ];

  return {
    ENTITY_META,
    STAGE_MOODS,
    structures,
    stages,
    tourKeyframes,
    cinematicSequence,
    labels
  };
});
