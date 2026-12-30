/* ==========================================================================
   VEXEDUS Experience 1 — Biology: The Human Heart (v2.0)
   - Loads verified 11-part BodyParts3D (© DBCLS, CC BY 4.0) heart.glb, with
     automatic clearly proportioned 11-part procedural anatomical fallback
     when GLB assets are unavailable in web/preview environments.
   - Hydrated wet-tissue PBR material (procedural albedo/bump/roughness +
     clearcoat sheen), realistic systole/diastole pulsing (40-180 BPM),
     InstancedMesh O2-poor / O2-rich blood cell streams, 4 animated valve
     gates, camera presets (Exterior / Cutaway / Valve View), Raycaster
     component inspection, synced lub-dub audio, and English/Hindi lessons.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusHeartExperience = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const MESH_META = {
    "right-atrium": {
      title: "Right Atrium", titleHi: "दायाँ अलिंद (Right Atrium)",
      summary: "Upper right receiving chamber accepting oxygen-poor blood from the superior and inferior venae cavae.",
      summaryHi: "ऊपरी दायाँ कक्ष जो शरीर से ऑक्सीजन-रहित रक्त को महाशिरा (Vena Cava) द्वारा प्राप्त करता है।",
      conceptId: "heart.chambers", explodeVec: [-0.32, 0.14, 0.10]
    },
    "left-atrium": {
      title: "Left Atrium", titleHi: "बायाँ अलिंद (Left Atrium)",
      summary: "Posterior upper chamber receiving oxygen-rich blood from the pulmonary veins before passing through the mitral valve.",
      summaryHi: "ऊपरी बायाँ कक्ष जो फेफड़ों से फुफ्फुसीय शिरा द्वारा शुद्ध ऑक्सीजन-युक्त रक्त प्राप्त करता है।",
      conceptId: "heart.chambers", explodeVec: [0.30, 0.14, -0.22]
    },
    "right-ventricle": {
      title: "Right Ventricle", titleHi: "दायाँ निलय (Right Ventricle)",
      summary: "Anterior pumping chamber driving oxygen-poor blood through the pulmonary valve into the pulmonary trunk.",
      summaryHi: "निचला दायाँ पम्पिंग कक्ष जो अशुद्ध रक्त को फेफड़ों तक शुद्ध होने के लिए भेजता है।",
      conceptId: "heart.pulmonary-circuit", explodeVec: [-0.18, -0.18, 0.24]
    },
    "left-ventricle": {
      title: "Left Ventricle", titleHi: "बायाँ निलय (Left Ventricle)",
      summary: "Thick-walled systemic pump generating high pressure to push oxygenated blood into the ascending aorta.",
      summaryHi: "मजबूत मोटी दीवार वाला बायाँ कक्ष जो पूरे शरीर में ऑक्सीजन-युक्त रक्त पंप करता है।",
      conceptId: "heart.systemic-circuit", explodeVec: [0.24, -0.22, 0.14]
    },
    "ventricular-wall": {
      title: "Myocardium (Ventricular Wall)", titleHi: "हृदय पेशी भित्ति (Myocardium)",
      summary: "Muscular heart wall—markedly thicker around the left ventricle to power whole-body circulation.",
      summaryHi: "हृदय की मजबूत मांसपेशीय दीवार—बाएँ निलय के चारों ओर सर्वाधिक मोटी होती है।",
      conceptId: "heart.chambers", explodeVec: [0.0, -0.26, 0.28]
    },
    "ascending-aorta": {
      title: "Ascending Aorta", titleHi: "ऊर्ध्व महाधमनी (Ascending Aorta)",
      summary: "Main arterial trunk exiting the left ventricle past the aortic valve; branches into coronary arteries.",
      summaryHi: "बाएँ निलय से निकलने वाली मुख्य धमनी जो पूरे शरीर तक शुद्ध रक्त पहुँचाती है।",
      conceptId: "heart.systemic-circuit", explodeVec: [-0.06, 0.24, 0.08]
    },
    "aortic-arch": {
      title: "Aortic Arch", titleHi: "महाधमनी चाप (Aortic Arch)",
      summary: "Curved upper segment distributing oxygen-rich blood to head, arms, and descending systemic arteries.",
      summaryHi: "महाधमनी का घुमावदार ऊपरी भाग जो सिर, हाथों और निचले शरीर तक रक्त बाँटता है।",
      conceptId: "heart.systemic-circuit", explodeVec: [0.08, 0.34, -0.14]
    },
    "pulmonary-trunk": {
      title: "Pulmonary Trunk", titleHi: "फुफ्फुसीय धमनी (Pulmonary Trunk)",
      summary: "Great artery carrying oxygen-poor blood from the right ventricle toward the left and right lungs.",
      summaryHi: "दाएँ निलय से फेफड़ों तक अशुद्ध (ऑक्सीजन-रहित) रक्त ले जाने वाली प्रमुख धमनी।",
      conceptId: "heart.pulmonary-circuit", explodeVec: [0.06, 0.24, 0.22]
    },
    "superior-vena-cava": {
      title: "Superior Vena Cava", titleHi: "ऊर्ध्व महाशिरा (Superior Vena Cava)",
      summary: "Large systemic vein returning oxygen-poor blood from the head and upper body into the right atrium.",
      summaryHi: "ऊपरी शरीर और मस्तिष्क से अशुद्ध रक्त वापस दाएँ अलिंद में लाने वाली बड़ी शिरा।",
      conceptId: "heart.pulmonary-circuit", explodeVec: [-0.28, 0.30, 0.04]
    },
    "left-coronary": {
      title: "Left Coronary Artery", titleHi: "बायाँ कोरोनरी धमनी",
      summary: "Supplies oxygen-rich blood directly to the left ventricular myocardium.",
      summaryHi: "हृदय की बायीं मांसपेशियों को स्वयं काम करने के लिए ऑक्सीजन-युक्त रक्त देती है।",
      conceptId: "heart.coronary-supply", explodeVec: [0.22, -0.05, 0.24]
    },
    "right-coronary": {
      title: "Right Coronary Artery", titleHi: "दायाँ कोरोनरी धमनी",
      summary: "Supplies oxygen-rich blood directly to the right atrium and right ventricle muscle.",
      summaryHi: "हृदय के दाएँ भाग की पेशियों को ऊर्जा और ऑक्सीजन पहुँचाने वाली धमनी।",
      conceptId: "heart.coronary-supply", explodeVec: [-0.22, -0.05, 0.24]
    }
  };

  const structures = [
    { name: "All structures", nameHi: "सभी संरचनाएँ", desc: "Full 11-part anatomical view of chambers, great vessels, and coronary arteries.", descHi: "हृदय के चारों कक्षों, महाधमनी और कोरोनरी धमनियों का संपूर्ण 3D दृश्य।", parts: Object.keys(MESH_META), cut: false, rot: [0, 0], dist: 4.55 },
    { name: "Right atrium", nameHi: "दायाँ अलिंद", desc: MESH_META["right-atrium"].summary, descHi: MESH_META["right-atrium"].summaryHi, parts: ["right-atrium", "superior-vena-cava"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { name: "Right ventricle", nameHi: "दायाँ निलय", desc: MESH_META["right-ventricle"].summary, descHi: MESH_META["right-ventricle"].summaryHi, parts: ["right-ventricle", "pulmonary-trunk"], cut: true, rot: [0.12, 0.06], dist: 3.25 },
    { name: "Left atrium", nameHi: "बायाँ अलिंद", desc: MESH_META["left-atrium"].summary, descHi: MESH_META["left-atrium"].summaryHi, parts: ["left-atrium"], cut: true, rot: [2.6, -0.12], dist: 3.45 },
    { name: "Left ventricle", nameHi: "बायाँ निलय", desc: MESH_META["left-ventricle"].summary, descHi: MESH_META["left-ventricle"].summaryHi, parts: ["left-ventricle", "ventricular-wall", "ascending-aorta"], cut: true, rot: [-0.62, 0.08], dist: 3.35 },
    { name: "Great vessels", nameHi: "प्रमुख वाहिकाएँ", desc: "Vena cava returns venous blood; pulmonary trunk reaches lungs; aorta supplies the body.", descHi: "महाशिरा रक्त वापस लाती है, फुफ्फुसीय धमनी फेफड़ों तक और महाधमनी पूरे शरीर तक ले जाती है।", parts: ["ascending-aorta", "aortic-arch", "pulmonary-trunk", "superior-vena-cava"], cut: false, rot: [0.22, 0.22], dist: 3.9 },
    { name: "Coronary arteries", nameHi: "कोरोनरी धमनियाँ", desc: MESH_META["left-coronary"].summary + " " + MESH_META["right-coronary"].summary, descHi: MESH_META["left-coronary"].summaryHi, parts: ["left-coronary", "right-coronary"], cut: false, rot: [-0.25, 0.12], dist: 3.45 }
  ];

  const bloodRoute = [
    { title: "Superior Vena Cava", titleHi: "ऊर्ध्व महाशिरा", desc: "Deoxygenated blood returns from the upper body into the right heart.", descHi: "ऊपरी शरीर से ऑक्सीजन-रहित रक्त दाएँ हृदय में लौटता है।", color: "#56a0f5", parts: ["superior-vena-cava"], cut: false, rot: [0.35, 0.1], dist: 3.7 },
    { title: "Right Atrium", titleHi: "दायाँ अलिंद", desc: "Receives venous blood and contracts during atrial systole.", descHi: "अशुद्ध रक्त को ग्रहण करता है और निलय में भेजता है।", color: "#56a0f5", parts: ["right-atrium"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { title: "Tricuspid Valve → Right Ventricle", titleHi: "त्रिवलनी कपाट → दायाँ निलय", desc: "One-way right AV valve opens as the right ventricle fills with O₂-poor blood.", descHi: "एक-तरफ़ा कपाट दाएँ निलय को भरने देता है और वापस लौटने से रोकता है।", color: "#e5b567", parts: ["right-ventricle"], cut: true, rot: [0.16, 0.05], dist: 3.25 },
    { title: "Pulmonary Valve → Pulmonary Trunk", titleHi: "फुफ्फुसीय कपाट → फेफड़े", desc: "Right ventricle pumps oxygen-poor blood toward the lungs for gas exchange.", descHi: "दायाँ निलय गैस-विनिमय के लिए रक्त को फेफड़ों तक पंप करता है।", color: "#56a0f5", parts: ["pulmonary-trunk"], cut: true, rot: [-0.1, 0.12], dist: 3.4 },
    { title: "Left Atrium", titleHi: "बायाँ अलिंद", desc: "Oxygen-rich blood returns from the lungs via pulmonary veins.", descHi: "फेफड़ों से शुद्ध ऑक्सीजन-युक्त रक्त फुफ्फुसीय शिरा से यहाँ आता है।", color: "#e86874", parts: ["left-atrium"], cut: true, rot: [2.5, -0.1], dist: 3.45 },
    { title: "Mitral Valve → Left Ventricle", titleHi: "द्विवलनी कपाट → बायाँ निलय", desc: "Thick muscular chamber receives oxygenated blood for systemic pumping.", descHi: "मजबूत मोटी पेशियों वाला कक्ष शरीर के लिए रक्त दबाव बनाता है।", color: "#e5b567", parts: ["left-ventricle", "ventricular-wall"], cut: true, rot: [-0.6, 0.08], dist: 3.35 },
    { title: "Aortic Valve → Aorta & Arch", titleHi: "महाधमनी कपाट → महाधमनी", desc: "Drives oxygenated blood into systemic circulation across the body.", descHi: "महाधमनी द्वारा पूरे शरीर में शुद्ध रक्त प्रवाहित होता है।", color: "#e86874", parts: ["ascending-aorta", "aortic-arch"], cut: false, rot: [-0.2, 0.18], dist: 3.85 }
  ];

  const stages = [
    {
      id: "heart-1",
      title: "Meet the human heart",
      titleHi: "मानव हृदय का परिचय",
      text: "Imagine your heart as two tireless hand-pumps working side by side between your lungs, roughly the size of your fist. One side pushes used blood to the lungs for fresh oxygen; the other powers oxygen-rich blood everywhere else.",
      textHi: "अपने हृदय की कल्पना अपनी मुट्ठी के आकार के दो मजबूत पंपों के रूप में करें जो फेफड़ों के बीच बिना थके काम करते हैं। एक हिस्सा अशुद्ध रक्त को फेफड़ों तक भेजता है, और दूसरा शुद्ध रक्त पूरे शरीर में पहुँचाता है।",
      key: "TAKEAWAY · Dual muscular pump sitting in the chest between both lungs.",
      keyHi: "मुख्य बात · छाती में दोनों फेफड़ों के बीच स्थित दोहरा पेशीय पंप।",
      voice: "Think of your heart like two friendly twin pumps working side by side, about the size of your fist inside your chest. Look at the ribs framing it here: its job is not to make blood, only to keep it flowing non-stop—one half sends tired blood to the lungs, and the other sends fresh oxygen to every cell.",
      voiceHi: "अपने हृदय को अपनी मुट्ठी के आकार के दो जुड़वां पंपों की तरह समझें जो छाती में फेफड़ों के बीच लगातार काम करते हैं। इसका काम रक्त बनाना नहीं, बल्कि उसे हर सेकंड प्रवाहित रखना है—दायाँ भाग रक्त को फेफड़ों में भेजता है और बायाँ भाग पूरे शरीर में ऑक्सीजन पहुँचाता है।",
      conceptId: "heart.overview",
      cameraPose: { pos: [0.0, 0.08, 4.95], target: [0.0, -0.02, 0.0], rotY: 0.0, rotX: 0.0 },
      cutaway: false, thorax: true, flow: false, valves: false,
      highlight: [],
      labels: ["superior-vena-cava", "aortic-arch", "right-atrium", "left-ventricle"]
    },
    {
      id: "heart-2",
      title: "The four rooms inside",
      titleHi: "हृदय के चार कक्ष",
      text: "Cut away the outer wall and you see four rooms split by a solid muscular wall (septum). Two upper waiting rooms—the atria—collect incoming blood, while two lower heavy-lifting ventricles push it back out.",
      textHi: "बाहरी दीवार हटाकर देखने पर अंदर चार कक्ष और बीच में विभाजक पट (Septum) दिखते हैं। ऊपर के दो अलिंद रक्त प्राप्त करते हैं, जबकि नीचे के दो मजबूत निलय उसे बाहर पंप करते हैं।",
      key: "RULE · Atria receive incoming blood; Ventricles pump it out.",
      keyHi: "नियम · अलिंद (Atria) रक्त प्राप्त करते हैं; निलय (Ventricles) पंप करते हैं।",
      voice: "Picture a two-story house with four rooms and a thick brick wall down the middle. On the cutaway model, the top rooms—the right and left atria—greet incoming blood. Downstairs, the right and left ventricles have thick muscle walls to pump blood out: atria receive, ventricles push.",
      voiceHi: "हृदय को दो मंज़िला चार कमरों वाले घर की तरह देखें जिसके बीच में सेप्टम की दीवार है। ऊपर के दो कमरे—दायाँ और बायाँ अलिंद—रक्त प्राप्त करते हैं। नीचे के दो कमरे—निलय—मजबूत मांसपेशियों से रक्त को बाहर धकेलते हैं। बस याद रखें: अलिंद लेते हैं, निलय भेजते हैं।",
      conceptId: "heart.chambers",
      cameraPose: { pos: [0.0, 0.02, 3.55], target: [0.0, -0.16, 0.05], rotY: 0.12, rotX: 0.04 },
      cutaway: true, thorax: false, flow: false, valves: false,
      highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"],
      labels: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall"]
    },
    {
      id: "heart-3",
      title: "One-way valves prevent backflow",
      titleHi: "एक-तरफ़ा कपाट (Valves)",
      text: "Like swinging saloon doors that open in only one direction, four pressure-driven valves keep blood from flowing backward between beats—generating the crisp 'lub-dub' sound as flaps snap shut.",
      textHi: "एक दिशा में खुलने वाले दरवाज़ों की तरह चार कपाट रक्त को उल्टा बहने से रोकते हैं। इनके बंद होने पर ही 'लव-डब' की धड़कन ध्वनि सुनाई देती है।",
      key: "TAKEAWAY · Valves open and close passively by blood pressure alone.",
      keyHi: "मुख्य बात · कपाट रक्त-दाब से अपने आप खुलते और बंद होते हैं।",
      voice: "Imagine one-way push doors that open forward and snap shut if traffic tries reversing. Look at the golden valve rings inside: pressure pushes the tricuspid and mitral valves open, then snaps them shut cleanly without needing tiny muscles, creating the familiar lub-dub beat.",
      voiceHi: "कल्पना करें ऐसे एक-तरफ़ा दरवाज़ों की जो केवल आगे खुलते हैं और पीछे से दबाव पड़ने पर बंद हो जाते हैं। मॉडल में सुनहरे कपाट देखें: रक्त-दाब से ही ये खुलते और बंद होते हैं, और इनके बंद होने से 'लव-डब' की जानी-पहचानी ध्वनि बनती है।",
      conceptId: "heart.valves",
      cameraPose: { pos: [0.05, -0.02, 3.15], target: [0.0, -0.05, 0.18], rotY: 0.08, rotX: 0.08 },
      cutaway: true, thorax: false, flow: true, valves: true,
      highlight: ["right-ventricle", "left-ventricle"],
      labels: ["tricuspid-valve", "mitral-valve", "pulmonary-valve", "aortic-valve"]
    },
    {
      id: "heart-4",
      title: "Follow one drop of blood",
      titleHi: "रक्त की एक बूँद की यात्रा",
      text: "Blue streams show oxygen-poor blood arriving from the body into the right heart and out to the lungs. Red streams show freshly oxygenated blood returning to the left heart and surging through the aorta.",
      textHi: "नीली धारा अशुद्ध रक्त को दाएँ हृदय से फेफड़ों तक ले जाती है। लाल धारा फेफड़ों से ताज़ा ऑक्सीजन लेकर बाएँ हृदय से महाधमनी द्वारा शरीर में जाती है।",
      key: "ROUTE · Body → Right Heart → Lungs → Left Heart → Aorta.",
      keyHi: "मार्ग · शरीर → दायाँ हृदय → फेफड़े → बायाँ हृदय → महाधमनी।",
      voice: "Trace one tiny blue cell entering from the upper vena cava. It drops from the right atrium to the right ventricle and rushes upward to the lungs for fresh oxygen. Turning bright red, it returns into the left atrium, drops into the muscular left ventricle, and launches through the aorta.",
      voiceHi: "एक नीली रक्त कणिका की यात्रा देखें जो ऊपरी महाशिरा से दाएँ अलिंद में आती है। दाएँ निलय से यह फेफड़ों में ऑक्सीजन लेने जाती है। ताज़ी ऑक्सीजन पाकर लाल होने के बाद यह बाएँ अलिंद व शक्तिशाली बाएँ निलय से होते हुए महाधमनी के रास्ते पूरे शरीर में दौड़ पड़ती है।",
      conceptId: "heart.pulmonary-circuit",
      cameraPose: { pos: [0.18, 0.12, 3.65], target: [-0.04, 0.02, 0.05], rotY: 0.24, rotX: 0.02 },
      cutaway: true, thorax: false, flow: true, valves: true,
      highlight: ["superior-vena-cava", "right-atrium", "right-ventricle", "pulmonary-trunk", "left-atrium", "left-ventricle", "ascending-aorta", "aortic-arch"],
      labels: ["superior-vena-cava", "pulmonary-trunk", "aortic-arch", "right-atrium", "left-ventricle"]
    },
    {
      id: "heart-5",
      title: "Double circulation & efficiency",
      titleHi: "दोहरा परिसंचरण (Double Circulation)",
      text: "Humans route blood through the heart twice in every complete loop: once on a short low-pressure trip to the lungs (pulmonary) and once on a high-pressure tour to the body (systemic), keeping oxygen levels high.",
      textHi: "एक पूरे चक्र में रक्त हृदय से दो बार गुज़रता है: एक छोटा फेफड़ों का चक्कर और दूसरा पूरे शरीर का तेज़ चक्कर। इससे शुद्ध और अशुद्ध रक्त कभी मिलते नहीं।",
      key: "HSC RULE · Pulmonary loop + Systemic loop = Double circulation.",
      keyHi: "नियम · फुफ्फुसीय चक्र + दैहिक चक्र = दोहरा परिसंचरण।",
      voice: "Think of two linked figure-eight loops sharing a central station. The short loop visits the lungs at gentle pressure so delicate lung vessels stay safe; the strong systemic loop blasts blood to your toes and brain. Passing twice through the heart keeps fresh oxygen strictly separated.",
      voiceHi: "अंग्रेज़ी के अंक 8 की तरह जुड़े दो मार्ग समझें। छोटा मार्ग कम दबाव पर फेफड़ों तक जाता है ताकि कोमल ऊतक सुरक्षित रहें, जबकि बायाँ मार्ग तेज़ दबाव से सिर और पैरों तक रक्त भेजता है। दो बार गुज़रने से ऊर्जा और ऑक्सीजन भरपूर मिलती है।",
      conceptId: "heart.double-circulation",
      cameraPose: { pos: [0.0, 0.22, 4.15], target: [0.0, 0.05, 0.0], rotY: 0.0, rotX: 0.06 },
      cutaway: true, thorax: false, flow: true, valves: false,
      highlight: ["pulmonary-trunk", "aortic-arch", "ascending-aorta", "superior-vena-cava"],
      labels: ["pulmonary-trunk", "aortic-arch", "superior-vena-cava", "right-ventricle", "left-ventricle"]
    },
    {
      id: "heart-6",
      title: "The beating cardiac cycle",
      titleHi: "हृदय चक्र (Cardiac Cycle)",
      text: "Every beat is a timed dance: first the upper atria squeeze (systole), then the lower ventricles squeeze forcefully while AV valves shut ('lub'), then everything relaxes together (diastole, 'dub'). Try the 40–180 BPM slider!",
      textHi: "हर धड़कन एक लयबद्ध प्रक्रिया है: पहले अलिंद सिकुड़ते हैं, फिर निलय ज़ोर से पंप करते हैं ('लव'), और अंत में सब विश्राम करते हैं ('डब')। नीचे BPM स्लाइडर से गति बदलें!",
      key: "TRY IT · Open Experiment tab and sweep Heart Rate from 40 to 180 BPM.",
      keyHi: "प्रयोग करें · Experiment टैब में 40 से 180 BPM बदलकर धड़कन देखें और सुनें।",
      voice: "Watch the squeeze-squeeze-rest rhythm unfold live. First both upper atria squeeze down, then both strong ventricles pump hard and snap the inner doors shut—lub. As they relax, the exit doors shut—dub—and everything refills. Try sweeping the heart rate slider from resting forty to sprinting one-eighty beats per minute.",
      voiceHi: "अब संकुचन और विश्राम की यह लय लाइव देखें। पहले अलिंद सिकुड़ते हैं, फिर निलय ज़ोर से धकेलते हैं जिससे 'लव' की आवाज़ आती है, और फिर विश्राम के समय बाहरी कपाट 'डब' के साथ बंद होते हैं। Experiment टैब में 40 से 180 BPM चलाकर बदलाव महसूस करें।",
      conceptId: "heart.cardiac-cycle",
      cameraPose: { pos: [0.0, 0.06, 3.7], target: [0.0, -0.08, 0.05], rotY: -0.18, rotX: 0.05 },
      cutaway: true, thorax: false, flow: true, valves: true,
      highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"],
      labels: ["right-atrium", "right-ventricle", "left-ventricle", "aortic-arch"]
    }
  ];

  // Clean, clearly proportioned procedural multi-part anatomical fallback builder
  function buildProceduralHeart(THREE, organicSet) {
    const grp = new THREE.Group();
    const makeMuscMat = (hex, rough, clear) => {
      const m = THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({
            color: hex, roughness: rough || 0.34, metalness: 0.04,
            clearcoat: clear || 0.58, clearcoatRoughness: 0.22,
            map: organicSet.map || null, bumpMap: organicSet.bumpMap || null, bumpScale: 0.018,
            roughnessMap: organicSet.roughnessMap || null, side: THREE.DoubleSide
          })
        : new THREE.MeshStandardMaterial({
            color: hex, roughness: rough || 0.36, metalness: 0.05,
            bumpMap: organicSet.bumpMap || null, bumpScale: 0.018, side: THREE.DoubleSide
          });
      return m;
    };

    const addPart = (name, mesh) => {
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);
      return mesh;
    };

    // Left Ventricle (thick muscular apex angled slightly left-forward)
    const lv = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 22), makeMuscMat(0xb63b42, 0.32, 0.6));
    lv.scale.set(0.86, 1.38, 0.84);
    lv.position.set(0.24, -0.32, -0.02);
    lv.rotation.z = -0.22;
    addPart("left-ventricle", lv);

    // Right Ventricle (anterior crescent wrapped right/front)
    const rv = new THREE.Mesh(new THREE.SphereGeometry(0.43, 28, 22), makeMuscMat(0x9d343e, 0.36, 0.52));
    rv.scale.set(0.84, 1.24, 0.78);
    rv.position.set(-0.22, -0.28, 0.14);
    rv.rotation.z = 0.18;
    addPart("right-ventricle", rv);

    // Outer Myocardium / Septum shell cutaway
    const wall = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 22, 0, Math.PI * 2, 0.25, Math.PI - 0.55), makeMuscMat(0x8c2a33, 0.38, 0.48));
    wall.scale.set(1.06, 1.18, 0.88);
    wall.position.set(0.02, -0.28, 0.05);
    addPart("ventricular-wall", wall);

    // Right Atrium (right upper receiver)
    const ra = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), makeMuscMat(0x7c3952, 0.38, 0.5));
    ra.scale.set(0.95, 1.05, 0.88);
    ra.position.set(-0.46, 0.36, 0.08);
    addPart("right-atrium", ra);

    // Left Atrium (left posterior upper receiver)
    const la = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 18), makeMuscMat(0xb2444d, 0.35, 0.54));
    la.scale.set(1.05, 0.94, 0.86);
    la.position.set(0.42, 0.38, -0.18);
    addPart("left-atrium", la);

    // Superior Vena Cava (venous blue-violet tint)
    const svcMat = makeMuscMat(0x476a99, 0.42, 0.4);
    const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.72, 18), svcMat);
    svc.position.set(-0.48, 0.86, 0.02);
    svc.rotation.z = -0.06;
    addPart("superior-vena-cava", svc);

    // Pulmonary Trunk & Bifurcation
    const pulCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.18, 0.24),
      new THREE.Vector3(0.02, 0.62, 0.18),
      new THREE.Vector3(0.42, 0.76, -0.04)
    ]);
    const pulMat = makeMuscMat(0x5276a8, 0.4, 0.44);
    const pul = new THREE.Mesh(new THREE.TubeGeometry(pulCurve, 26, 0.125, 14, false), pulMat);
    addPart("pulmonary-trunk", pul);

    // Ascending Aorta
    const ascCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.16, 0.04),
      new THREE.Vector3(0.06, 0.58, 0.04),
      new THREE.Vector3(-0.06, 0.86, -0.02)
    ]);
    const aortaMat = makeMuscMat(0xd4494e, 0.32, 0.62);
    const asc = new THREE.Mesh(new THREE.TubeGeometry(ascCurve, 20, 0.145, 16, false), aortaMat);
    addPart("ascending-aorta", asc);

    // Aortic Arch
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.06, 0.86, -0.02),
      new THREE.Vector3(0.12, 1.06, -0.14),
      new THREE.Vector3(0.32, 0.86, -0.36),
      new THREE.Vector3(0.26, 0.22, -0.52)
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.14, 16, false), aortaMat);
    addPart("aortic-arch", arch);

    // Left & Right Coronary Arteries hugging the epicardial sulcus
    const corMat = makeMuscMat(0xe25852, 0.3, 0.65);
    const lcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.26, 0.26),
      new THREE.Vector3(0.28, -0.04, 0.34),
      new THREE.Vector3(0.34, -0.44, 0.28)
    ]);
    addPart("left-coronary", new THREE.Mesh(new THREE.TubeGeometry(lcCurve, 18, 0.036, 8, false), corMat));

    const rcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.22, 0.28),
      new THREE.Vector3(-0.34, -0.02, 0.32),
      new THREE.Vector3(-0.28, -0.46, 0.26)
    ]);
    addPart("right-coronary", new THREE.Mesh(new THREE.TubeGeometry(rcCurve, 18, 0.036, 8, false), corMat));

    return grp;
  }

  const experienceDef = {
    id: "heart",
    title: "The Human Heart",
    subtitle: "Cardiac Anatomy, Valves & Double Circulation",
    subject: "Biology",
    category: "anatomy",
    ambience: "heart",
    orbitMode: "object",
    neurosyncKey: "vxNeuroSyncState_v1",
    minDist: 2.0,
    maxDist: 8.0,
    environment: { type: "anatomy-studio", supportsBackdropSwitch: true },
    scientificDisclosure: {
      classification: "anatomical-mesh-simplified-dynamics",
      summary: "Uses BodyParts3D (© DBCLS, CC BY 4.0) 11-part mesh when available, or a clearly proportioned 11-part procedural fallback in restricted web sandboxes. Cardiac contractions, valves, and instanced blood cells are educational models—not clinical hemodynamics."
    },
    assets: [{ kind: "glb", url: "heart.glb", expectedNodes: Object.keys(MESH_META) }],
    cutawayEntityIds: ["ventricular-wall"],
    accentResolver(eid) {
      return (eid === "pulmonary-trunk" || eid === "superior-vena-cava") ? 0x1c4b6e : 0x522119;
    },
    structures,
    bloodRoute,
    stages,
    simulation: {
      id: "heart",
      title: "Cardiac Rate & Chamber Presets",
      params: {
        cameraPreset: {
          label: "Camera Preset",
          type: "select",
          options: [
            { value: "exterior", label: "Exterior Anatomical View" },
            { value: "cutaway", label: "Cutaway Four Chambers" },
            { value: "valve", label: "Valve Plane Close-Up" }
          ],
          default: "exterior"
        },
        bpm: { label: "Heart Rate (BPM)", type: "range", min: 40, max: 180, step: 5, unit: "BPM", default: 60 }
      }
    },
    legend: [
      { color: "#3b82f6", label: "O₂-poor flow" },
      { color: "#ef4444", label: "O₂-rich flow" },
      { color: "#e5b567", label: "Valves" }
    ],
    loadingNote: "Preparing 11-part anatomical heart, wet-tissue PBR shaders, and instanced blood flow.",

    async mount(api) {
      const { THREE, envRoot, root, secondaryRoot, assetMgr, interactMgr, simManager, getQualityConfig, setLabels, camera } = api;

      const modelUrl = (typeof window !== "undefined" && window.location && window.location.hostname === "appassets.androidplatform.net")
        ? "https://appassets.androidplatform.net/assets/heart.glb"
        : "heart.glb";

      // Studio lighting & dome
      let backdropLight = true;
      function makeDomeTex(isLight) {
        const cv = document.createElement("canvas");
        cv.width = 256; cv.height = 256;
        const ctx = cv.getContext("2d");
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        if (isLight) {
          grad.addColorStop(0, "#c8d6e3"); grad.addColorStop(0.45, "#eef3f7"); grad.addColorStop(0.72, "#e2e9ef"); grad.addColorStop(1, "#b7c8d6");
        } else {
          grad.addColorStop(0, "#121d29"); grad.addColorStop(0.45, "#233344"); grad.addColorStop(0.78, "#1b2836"); grad.addColorStop(1, "#0d161f");
        }
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(cv);
      }

      envRoot.add(new THREE.HemisphereLight(0xf8fbff, 0x7b93aa, 1.18));
      const key = new THREE.DirectionalLight(0xfff5ec, 1.65);
      key.position.set(3.5, 5.0, 5.2);
      key.castShadow = true;
      key.shadow.mapSize.set(getQualityConfig().shadowSize || 512, getQualityConfig().shadowSize || 512);
      envRoot.add(key);
      const fill = new THREE.DirectionalLight(0xd2e6fb, 0.92); fill.position.set(-4.5, 1.2, 3.4); envRoot.add(fill);
      const rim = new THREE.DirectionalLight(0xffdfd4, 0.95); rim.position.set(0.2, 3.0, -4.8); envRoot.add(rim);

      const domeMat = new THREE.MeshBasicMaterial({ map: makeDomeTex(true), side: THREE.BackSide, depthWrite: false });
      envRoot.add(new THREE.Mesh(new THREE.SphereGeometry(28, 24, 16), domeMat));
      api.setSceneBackground(0xe5edf3, 14, 32);

      // Subtle clinical calibration floor rings
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x6d8aa3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.21, 64), ringMat); r1.rotation.x = -Math.PI / 2; r1.position.y = -1.45;
      const r2 = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.64, 64), ringMat); r2.rotation.x = -Math.PI / 2; r2.position.y = -1.45;
      envRoot.add(r1, r2);

      // Orientational thorax silhouette in secondaryRoot
      const boneMat = new THREE.MeshStandardMaterial({ color: 0x8fa3b4, transparent: true, opacity: 0.25, roughness: 0.75, metalness: 0.05 });
      for (let i = 0; i < 7; i++) {
        const y = 0.98 - i * 0.30;
        const w = 1.18 + Math.sin(i * 0.42) * 0.22;
        for (const s of [-1, 1]) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.09, y, 0.82),
            new THREE.Vector3(s * w * 0.52, y + 0.08, 0.74),
            new THREE.Vector3(s * w, y - 0.02, 0.18),
            new THREE.Vector3(s * w * 0.92, y - 0.14, -0.58),
            new THREE.Vector3(s * 0.18, y - 0.18, -0.92)
          ]);
          secondaryRoot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 8, false), boneMat));
        }
      }
      const sternum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 1.95, 12), boneMat);
      sternum.position.set(0.04, 0.08, 0.85);
      secondaryRoot.add(sternum);

      const organicSet = assetMgr.getProceduralPBRSet ? assetMgr.getProceduralPBRSet("organic-heart") : { bumpMap: assetMgr.getProceduralBumpMap("organic") };
      let raw = null;
      let usingProceduralFallback = false;

      try {
        const loaded = await assetMgr.loadGlb(modelUrl);
        raw = loaded.scene;
      } catch (_glbErr) {
        usingProceduralFallback = true;
        raw = buildProceduralHeart(THREE, organicSet);
      }

      const box = new THREE.Box3().setFromObject(raw);
      const sz = box.getSize(new THREE.Vector3());
      const ctr = box.getCenter(new THREE.Vector3());
      const normScale = 2.15 / Math.max(sz.x, sz.y, sz.z, 0.5);

      raw.position.sub(ctr).multiplyScalar(normScale);
      raw.scale.setScalar(normScale);
      root.add(raw);
      root.updateMatrixWorld(true);

      const heartParts = {};
      const partBounds = {};

      raw.traverse((o) => {
        if (!o.isMesh || !o.name) return;
        if (!usingProceduralFallback && o.material) {
          const oldCol = o.material.color ? o.material.color.clone() : new THREE.Color(0xb03a42);
          const wetMat = THREE.MeshPhysicalMaterial
            ? new THREE.MeshPhysicalMaterial({
                color: oldCol,
                map: o.material.map || null,
                bumpMap: organicSet.bumpMap || null,
                bumpScale: 0.015,
                roughnessMap: organicSet.roughnessMap || null,
                roughness: 0.36,
                metalness: 0.04,
                clearcoat: 0.56,
                clearcoatRoughness: 0.24,
                side: THREE.DoubleSide
              })
            : o.material.clone();
          if (wetMat !== o.material) {
            o.material.dispose();
            o.material = wetMat;
          }
        }
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.baseScale = o.scale.clone();
        heartParts[o.name] = o;
        const mb = new THREE.Box3().setFromObject(o);
        partBounds[o.name] = { center: mb.getCenter(new THREE.Vector3()), size: mb.getSize(new THREE.Vector3()) };
        interactMgr.registerEntity(o.name, o, MESH_META[o.name] || { title: o.name });
      });

      const getAnchor = (name, off) => {
        const b = partBounds[name];
        if (!b) return new THREE.Vector3(off[0], off[1], off[2]);
        return new THREE.Vector3(b.center.x + off[0], b.center.y + off[1], b.center.z + off[2]);
      };

      const tricuspidPos = getAnchor("right-atrium", [0.14, -0.16, 0.12]).lerp(getAnchor("right-ventricle", [0, 0.18, 0]), 0.5);
      const mitralPos = getAnchor("left-atrium", [0.12, -0.12, 0.1]).lerp(getAnchor("left-ventricle", [0, 0.18, 0]), 0.5);
      const pulmonaryPos = getAnchor("right-ventricle", [0.06, 0.34, -0.02]).lerp(getAnchor("pulmonary-trunk", [0, -0.12, 0]), 0.5);
      const aorticPos = getAnchor("left-ventricle", [-0.12, 0.28, 0.02]).lerp(getAnchor("ascending-aorta", [0, -0.16, 0]), 0.5);

      // Animated valve gates
      const valveGroup = new THREE.Group();
      root.add(valveGroup);
      const valveIndicators = {};
      const makeValve = (name, pos, rot) => {
        const vg = new THREE.Group(); vg.position.copy(pos); vg.rotation.set(rot[0], rot[1], rot[2]);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 10, 24), new THREE.MeshStandardMaterial({ color: 0xe5b567, emissive: 0x664912, emissiveIntensity: 0.35, roughness: 0.36 }));
        const leafMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, transparent: true, opacity: 0.88, side: THREE.DoubleSide, roughness: 0.4 });
        const leafGeo = new THREE.PlaneGeometry(0.105, 0.09);
        const l1 = new THREE.Mesh(leafGeo, leafMat); l1.position.set(-0.052, 0, 0);
        const l2 = new THREE.Mesh(leafGeo, leafMat); l2.position.set(0.052, 0, 0);
        vg.add(ring, l1, l2); valveGroup.add(vg);
        valveIndicators[name] = { l1, l2 };
      };
      makeValve("tricuspid", tricuspidPos, [Math.PI / 2, 0, 0]);
      makeValve("mitral", mitralPos, [Math.PI / 2, 0, 0]);
      makeValve("pulmonary", pulmonaryPos, [Math.PI / 2, 0.25, 0]);
      makeValve("aortic", aorticPos, [Math.PI / 2, -0.25, 0]);
      valveGroup.visible = false;

      // Instanced Blood Flow Streams (oxygen-poor vs oxygen-rich biconcave disk/corpuscle clusters)
      const flowGroup = new THREE.Group();
      root.add(flowGroup);
      const deoxPts = [getAnchor("superior-vena-cava", [0, 0.28, 0.02]), getAnchor("superior-vena-cava", [0, -0.16, 0.02]), getAnchor("right-atrium", [0.04, 0.08, 0.12]), tricuspidPos.clone(), getAnchor("right-ventricle", [0, -0.08, 0.12]), pulmonaryPos.clone(), getAnchor("pulmonary-trunk", [0.06, 0.12, 0.04]), getAnchor("pulmonary-trunk", [0.24, 0.28, -0.10])];
      const oxPts = [getAnchor("left-atrium", [0.38, 0.18, -0.18]), getAnchor("left-atrium", [0.02, 0.02, 0.05]), mitralPos.clone(), getAnchor("left-ventricle", [0.05, -0.10, 0.08]), aorticPos.clone(), getAnchor("ascending-aorta", [0, 0.14, 0.04]), getAnchor("aortic-arch", [0.02, 0.18, -0.05]), getAnchor("aortic-arch", [0.10, -0.05, -0.46])];

      const deoxCurve = new THREE.CatmullRomCurve3(deoxPts);
      const oxCurve = new THREE.CatmullRomCurve3(oxPts);
      flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(deoxCurve, 44, 0.018, 8, false), new THREE.MeshBasicMaterial({ color: 0x1f6fd1, transparent: true, opacity: 0.36, depthWrite: false })));
      flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(oxCurve, 44, 0.018, 8, false), new THREE.MeshBasicMaterial({ color: 0xd93848, transparent: true, opacity: 0.36, depthWrite: false })));

      const qCfg = getQualityConfig();
      const maxCellsPerStream = 120;
      const cellGeo = new THREE.SphereGeometry(0.036, 10, 8);
      cellGeo.scale(1.0, 0.55, 1.0); // slight flattened blood-cell disc shape
      const deoxInst = new THREE.InstancedMesh(cellGeo, new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x173c7a, emissiveIntensity: 0.45, roughness: 0.35 }), maxCellsPerStream);
      const oxInst = new THREE.InstancedMesh(cellGeo.clone(), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.48, roughness: 0.32 }), maxCellsPerStream);
      deoxInst.count = Math.min(maxCellsPerStream, Math.round(52 * (qCfg.particleScale || 1)));
      oxInst.count = deoxInst.count;
      flowGroup.add(deoxInst, oxInst);
      flowGroup.visible = false;

      // Bilingual 3D Leader-Line Labels
      const labelSpecs = [
        { id: "superior-vena-cava", title: "SUPERIOR VENA CAVA", titleHi: "ऊर्ध्व महाशिरा", sub: "Venous return", subHi: "अशुद्ध रक्त वापसी", labelPos: [-1.38, 0.88, 0.22], anchorPos: getAnchor("superior-vena-cava", [-0.08, 0.08, 0.12]).toArray(), color: "#56a0f5" },
        { id: "aortic-arch", title: "AORTIC ARCH", titleHi: "महाधमनी चाप", sub: "Systemic artery", subHi: "शरीर की मुख्य धमनी", labelPos: [1.28, 0.92, 0.18], anchorPos: getAnchor("aortic-arch", [0.06, 0.12, 0.14]).toArray(), color: "#e86874" },
        { id: "pulmonary-trunk", title: "PULMONARY TRUNK", titleHi: "फुफ्फुसीय धमनी", sub: "To lungs (O₂-poor)", subHi: "फेफड़ों की ओर", labelPos: [1.38, 0.44, 0.34], anchorPos: getAnchor("pulmonary-trunk", [0.04, 0.08, 0.22]).toArray(), color: "#56a0f5" },
        { id: "right-atrium", title: "RIGHT ATRIUM", titleHi: "दायाँ अलिंद", sub: "Receives venous blood", subHi: "अशुद्ध रक्त ग्रहण", labelPos: [-1.42, 0.06, 0.38], anchorPos: getAnchor("right-atrium", [-0.12, 0.18, 0.26]).toArray(), color: "#38cfc4" },
        { id: "left-atrium", title: "LEFT ATRIUM", titleHi: "बायाँ अलिंद", sub: "From lungs (O₂-rich)", subHi: "फेफड़ों से शुद्ध रक्त", labelPos: [1.42, 0.04, -0.08], anchorPos: getAnchor("left-atrium", [0.24, 0.12, 0.06]).toArray(), color: "#e86874" },
        { id: "right-ventricle", title: "RIGHT VENTRICLE", titleHi: "दायाँ निलय", sub: "Pumps to lungs", subHi: "फेफड़ों में पंप", labelPos: [-1.36, -0.56, 0.52], anchorPos: getAnchor("right-ventricle", [-0.08, -0.02, 0.26]).toArray(), color: "#56a0f5" },
        { id: "left-ventricle", title: "LEFT VENTRICLE", titleHi: "बायाँ निलय", sub: "Pumps to body", subHi: "शरीर में पंप", labelPos: [1.38, -0.54, 0.32], anchorPos: getAnchor("left-ventricle", [0.18, -0.05, 0.22]).toArray(), color: "#e86874" },
        { id: "ventricular-wall", title: "MYOCARDIUM", titleHi: "हृदय पेशी भित्ति", sub: "Thick left wall", subHi: "बाएँ निलय की दीवार", labelPos: [1.28, -0.98, 0.38], anchorPos: getAnchor("ventricular-wall", [0.32, -0.32, 0.28]).toArray(), color: "#e5b567" },
        { id: "ascending-aorta", title: "ASCENDING AORTA", titleHi: "ऊर्ध्व महाधमनी", sub: "Exits left ventricle", subHi: "निलय से निकास", labelPos: [-1.28, 0.46, 0.28], anchorPos: getAnchor("ascending-aorta", [-0.06, 0.06, 0.18]).toArray(), color: "#e86874" },
        { id: "left-coronary", title: "LEFT CORONARY", titleHi: "बायाँ कोरोनरी", sub: "Feeds heart muscle", subHi: "पेशियों को पोषण", labelPos: [1.34, -0.22, 0.52], anchorPos: getAnchor("left-coronary", [0.18, 0.08, 0.28]).toArray(), color: "#e5b567" },
        { id: "right-coronary", title: "RIGHT CORONARY", titleHi: "दायाँ कोरोनरी", sub: "Feeds heart muscle", subHi: "पेशियों को पोषण", labelPos: [-1.38, -0.24, 0.50], anchorPos: getAnchor("right-coronary", [-0.22, 0.08, 0.28]).toArray(), color: "#e5b567" },
        { id: "tricuspid-valve", title: "TRICUSPID VALVE", titleHi: "त्रिवलनी कपाट", sub: "Right AV gate", subHi: "दायाँ एक-तरफ़ा कपाट", labelPos: [-1.38, -0.16, 0.42], anchorPos: tricuspidPos.toArray(), color: "#e5b567" },
        { id: "mitral-valve", title: "MITRAL VALVE", titleHi: "द्विवलनी कपाट", sub: "Left AV gate", subHi: "बायाँ एक-तरफ़ा कपाट", labelPos: [1.38, -0.24, 0.34], anchorPos: mitralPos.toArray(), color: "#e5b567" },
        { id: "pulmonary-valve", title: "PULMONARY VALVE", titleHi: "फुफ्फुसीय कपाट", sub: "RV exit gate", subHi: "दायाँ निकास कपाट", labelPos: [-1.34, 0.36, 0.44], anchorPos: pulmonaryPos.toArray(), color: "#e5b567" },
        { id: "aortic-valve", title: "AORTIC VALVE", titleHi: "महाधमनी कपाट", sub: "LV exit gate", subHi: "बायाँ निकास कपाट", labelPos: [1.34, 0.42, 0.36], anchorPos: aorticPos.toArray(), color: "#e5b567" }
      ];
      setLabels(labelSpecs);

      let beatEnabled = true;
      let cycleAcc = 0;
      let lastPhase = "";
      let lubFired = false;
      let dubFired = false;
      const tmpPt = new THREE.Vector3();
      const tmpTang = new THREE.Vector3();
      const tmpMat4 = new THREE.Matrix4();
      const tmpQuat = new THREE.Quaternion();
      const tmpScaleV = new THREE.Vector3(1, 1, 1);
      const upVec = new THREE.Vector3(0, 1, 0);

      function applyCameraPreset(presetName) {
        if (presetName === "cutaway") {
          camera.flyTo({ pos: [0.0, 0.02, 3.45], target: [0.0, -0.14, 0.05], rotY: 0.14, rotX: 0.04 });
          api.timeline.getCurrentStage() && (valveGroup.visible = false);
        } else if (presetName === "valve") {
          camera.flyTo({ pos: [0.05, 0.02, 3.05], target: [0.0, -0.02, 0.15], rotY: 0.12, rotX: 0.16 });
          valveGroup.visible = true;
        } else {
          camera.flyTo({ pos: [0.0, 0.08, 4.75], target: [0.0, -0.02, 0.0], rotY: 0.0, rotX: 0.0 });
        }
      }

      return {
        isUsingProceduralFallback() { return usingProceduralFallback; },
        setBackdrop(kind) {
          backdropLight = kind === "light";
          api.setSceneBackground(backdropLight ? 0xe5edf3 : 0x1a2735, 14, 32);
          if (domeMat.map) domeMat.map.dispose();
          domeMat.map = makeDomeTex(backdropLight);
          domeMat.needsUpdate = true;
        },
        onQualityChange(cfg) {
          const cnt = Math.max(20, Math.min(maxCellsPerStream, Math.round(52 * (cfg.particleScale || 1))));
          deoxInst.count = cnt;
          oxInst.count = cnt;
        },
        onSimParamChange(keyChanged, val) {
          if (keyChanged === "cameraPreset") {
            applyCameraPreset(String(val));
          }
        },
        setBeatEnabled(on) {
          beatEnabled = !!on;
          if (!beatEnabled) {
            Object.keys(heartParts).forEach((n) => {
              if (heartParts[n].userData.baseScale) heartParts[n].scale.copy(heartParts[n].userData.baseScale);
            });
          }
        },
        setFlowVisible(on) { flowGroup.visible = !!on; },
        isFlowVisible() { return flowGroup.visible; },
        setThoraxVisible(on) { secondaryRoot.visible = !!on; },
        setValvesVisible(on) { valveGroup.visible = !!on; },
        onStage(stage) {
          secondaryRoot.visible = !!stage.thorax;
          flowGroup.visible = !!stage.flow;
          valveGroup.visible = !!stage.valves;
        },
        onCutaway(cutOn) {
          const st = api.timeline.getCurrentStage();
          valveGroup.visible = !!(st && st.valves) || (cutOn && api.timeline.getStageIndex() === 2);
        },
        getTelemetryReadout() {
          const t = simManager.getReadouts("heart");
          return [
            { label: "Rate", value: t.bpm + " BPM" },
            { label: "Cycle", value: t.cycleDurationSec + " s" },
            { label: "Est. Output*", value: t.illustrativeOutputLMin + " L/min" },
            { label: "Model", value: usingProceduralFallback ? "Procedural 11-part" : "BodyParts3D GLB" }
          ];
        },
        update(dt) {
          const params = simManager.getParams("heart");
          const hz = Math.max(0.5, (Number(params.bpm) || 60) / 60);
          if (beatEnabled && dt > 0) {
            const prevPhase = cycleAcc % 1.0;
            cycleAcc += dt * hz;
            const phase = cycleAcc % 1.0;
            if (phase < prevPhase) { lubFired = false; dubFired = false; }

            let phaseName = api.getLanguage() === "hi" ? "संयुक्त अनुशिथिलन (Diastole)" : "Joint diastole";
            let dotColor = "#38cfc4";
            let atrialSqueeze = 0, ventSqueeze = 0, vesselPulse = 0, avOpen = 0.68, slOpen = 0.0;

            if (phase < 0.16) {
              phaseName = api.getLanguage() === "hi" ? "अलिंद प्रकुंचन (Atrial Systole)" : "Atrial systole";
              dotColor = "#e5b567";
              const t = Math.sin((phase / 0.16) * Math.PI);
              atrialSqueeze = t * 0.08; ventSqueeze = -t * 0.022; avOpen = 0.95;
            } else if (phase < 0.46) {
              phaseName = api.getLanguage() === "hi" ? "निलय प्रकुंचन (Lub)" : "Ventricular systole (Lub)";
              dotColor = "#e86874";
              if (!lubFired) { lubFired = true; api.emitAudioCue("heartbeatLub", -0.1); }
              const t = Math.sin(((phase - 0.16) / 0.30) * Math.PI);
              ventSqueeze = t * 0.092; atrialSqueeze = -t * 0.018; vesselPulse = t * 0.036; avOpen = 0.04; slOpen = 0.94;
            } else {
              if (!dubFired && phase >= 0.46) { dubFired = true; api.emitAudioCue("heartbeatDub", 0.1); }
              const t = Math.sin(((phase - 0.46) / 0.54) * Math.PI);
              avOpen = 0.45 + 0.25 * t; slOpen = 0.02;
            }

            if (phaseName !== lastPhase) {
              lastPhase = phaseName;
              api.emitPhase(phaseName, dotColor);
            }

            const scaleMesh = (name, s) => {
              const m = heartParts[name];
              if (m && m.userData.baseScale) {
                m.scale.set(m.userData.baseScale.x * (1 - s), m.userData.baseScale.y * (1 - s * 0.55), m.userData.baseScale.z * (1 - s));
              }
            };
            scaleMesh("right-atrium", atrialSqueeze);
            scaleMesh("left-atrium", atrialSqueeze);
            scaleMesh("right-ventricle", ventSqueeze);
            scaleMesh("left-ventricle", ventSqueeze);
            scaleMesh("ventricular-wall", ventSqueeze * 0.85);
            scaleMesh("ascending-aorta", -vesselPulse);
            scaleMesh("pulmonary-trunk", -vesselPulse);

            if (valveGroup.visible) {
              const avAng = avOpen * 0.95, slAng = slOpen * 0.95;
              valveIndicators.tricuspid.l1.rotation.y = avAng; valveIndicators.tricuspid.l2.rotation.y = -avAng;
              valveIndicators.mitral.l1.rotation.y = avAng; valveIndicators.mitral.l2.rotation.y = -avAng;
              valveIndicators.pulmonary.l1.rotation.y = slAng; valveIndicators.pulmonary.l2.rotation.y = -slAng;
              valveIndicators.aortic.l1.rotation.y = slAng; valveIndicators.aortic.l2.rotation.y = -slAng;
            }
          }

          if (flowGroup.visible && dt > 0) {
            const updateStream = (inst, curve, speedMul) => {
              const n = inst.count;
              for (let i = 0; i < n; i++) {
                const t = (cycleAcc * speedMul + i / n) % 1;
                curve.getPointAt(t, tmpPt);
                curve.getTangentAt(t, tmpTang);
                // Slight transverse stream scatter so particles form a living stream ribbon
                const swirl = i * 2.1;
                tmpPt.x += Math.cos(swirl + cycleAcc * 3) * 0.022;
                tmpPt.z += Math.sin(swirl + cycleAcc * 3) * 0.022;
                tmpQuat.setFromUnitVectors(upVec, tmpTang);
                tmpMat4.compose(tmpPt, tmpQuat, tmpScaleV);
                inst.setMatrixAt(i, tmpMat4);
              }
              inst.instanceMatrix.needsUpdate = true;
            };
            updateStream(deoxInst, deoxCurve, 0.22);
            updateStream(oxInst, oxCurve, 0.24);
          }
        },
        dispose() {}
      };
    }
  };

  return experienceDef;
});
