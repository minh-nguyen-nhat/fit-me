// Default 5 training sessions, warm-ups, stretches, difficulty blueprints, and sample history generator
(function () {
  const WARMUP_BY_FOCUS = {
    Chest: [
      { name: "Arm Circles (Forward & Back)", durationSec: 40, tip: "Loosen shoulder joints smoothly" },
      { name: "Band or Scapular Wall Slides", durationSec: 45, tip: "Wake up upper-back stability" },
      { name: "Dynamic Chest Openers", durationSec: 40, tip: "Swing arms gently across chest" },
      { name: "Light Incline Push-Ups", durationSec: 30, tip: "Prime pecs, triceps & elbows" },
    ],
    Back: [
      { name: "Cat-Cow Spine Flow", durationSec: 45, tip: "Mobilize thoracic & lumbar spine" },
      { name: "Scapular Pull-Up / Dead Hang", durationSec: 35, tip: "Activate lats & grip" },
      { name: "Band Pull-Aparts", durationSec: 40, tip: "Warm up rear delts & rhomboids" },
      { name: "Torso Rotations", durationSec: 30, tip: "Open mid-back before heavy rows" },
    ],
    Shoulders: [
      { name: "Arm Circles & Cross Swings", durationSec: 40, tip: " lubricate rotator cuff smoothly" },
      { name: "Wall Angels / Slides", durationSec: 45, tip: "Open chest & upward rotation" },
      { name: "Scapular Shrugs & Depressions", durationSec: 35, tip: "Stabilize shoulder blades" },
      { name: "Light Band External Rotations", durationSec: 35, tip: "Protect cuff under pressing" },
    ],
    Lower: [
      { name: "Leg Swings (Front-Back & Side)", durationSec: 45, tip: "Dynamic hip flexor & adductor flow" },
      { name: "World's Greatest Stretch", durationSec: 50, tip: "Hips, ankles & thoracic rotation" },
      { name: "Glute Bridge Activations", durationSec: 35, tip: "Fire up glutes before squatting" },
      { name: "Bodyweight Tempo Squats", durationSec: 40, tip: "Grease knee & ankle depth" },
    ],
    Upper: [
      { name: "Arm Circles & Chest Openers", durationSec: 40, tip: "Warm up shoulders & pecs" },
      { name: "Cat-Cow & T-Spine Openers", durationSec: 45, tip: "Mobilize upper back" },
      { name: "Wrist Mobility Rocks", durationSec: 30, tip: "Prep wrists for pressing & curls" },
      { name: "Light Scapular Push-Ups", durationSec: 35, tip: "Activate serratus & core" },
    ],
    Core: [
      { name: "Cat-Cow Mobility", durationSec: 40, tip: "Warm up spine gently" },
      { name: "Dead Bug Activation", durationSec: 40, tip: "Practice lower-back floor contact" },
      { name: "Bird Dog Holds", durationSec: 35, tip: "Engage anti-rotation stability" },
    ],
  };

  const STRETCH_BY_FOCUS = {
    Chest: [
      { name: "Doorway / Wall Chest Stretch", durationSec: 45, tip: "Hold gently per side, breathe deep" },
      { name: "Child's Pose Reach", durationSec: 45, tip: "Decompress shoulders & spine" },
      { name: "Behind-Back Chest Clasp", durationSec: 40, tip: "Open front delts & sternum" },
    ],
    Back: [
      { name: "Lat Hang / Bar Decompression", durationSec: 40, tip: "Relax shoulders & lengthen lats" },
      { name: "Child's Pose Lateral Reach", durationSec: 45, tip: "Walk hands left then right" },
      { name: "Seated Spinal Twist", durationSec: 45, tip: "Hold gently per side" },
    ],
    Shoulders: [
      { name: "Cross-Body Shoulder Stretch", durationSec: 40, tip: "Per arm, keep shoulder down" },
      { name: "Overhead Tricep & Lat Stretch", durationSec: 40, tip: "Per side, ribs tucked" },
      { name: "Reverse Tabletop Chest Open", durationSec: 35, tip: "Open anterior deltoids" },
    ],
    Lower: [
      { name: "Kneeling Hip Flexor Stretch", durationSec: 45, tip: "Per side, gently tuck pelvis" },
      { name: "Standing Hamstring Hinge", durationSec: 45, tip: "Flat back, soft breath" },
      { name: "Figure-4 Glute Stretch", durationSec: 45, tip: "Per side lying or seated" },
      { name: "Wall Calf Stretch", durationSec: 40, tip: "Straight & bent knee per side" },
    ],
    Upper: [
      { name: "Doorway Pec & Delt Stretch", durationSec: 40, tip: "Per side, relaxed jaw" },
      { name: "Cross-Body Rear Delt Stretch", durationSec: 40, tip: "Per arm" },
      { name: "Forearm & Wrist Flexor Stretch", durationSec: 35, tip: "Release grip tension" },
      { name: "Child's Pose Overhead Stretch", durationSec: 45, tip: "Full upper-body decompression" },
    ],
    Core: [
      { name: "Cobra / Seal Ab Stretch", durationSec: 40, tip: "Relax glutes & breathe into ribs" },
      { name: "Child's Pose", durationSec: 45, tip: "Release lower back" },
      { name: "Supine Knee-to-Chest Twist", durationSec: 40, tip: "Gentle oblique release" },
    ],
  };

  function focusKey(focus = "") {
    const f = String(focus).toLowerCase();
    if (f.includes("chest")) return "Chest";
    if (f.includes("back")) return "Back";
    if (f.includes("shoulder")) return "Shoulders";
    if (f.includes("quad") || f.includes("ham") || f.includes("glute") || f.includes("calf") || f.includes("calves") || f.includes("lower")) return "Lower";
    if (f.includes("core") || f.includes("ab")) return "Core";
    return "Upper";
  }

  const DRILL_GUIDES = {
    "Arm Circles (Forward & Back)": {
      focusArea: "Shoulders", pattern: "lateral_raise", equipment: "Bodyweight",
      preparation: "Stand tall with feet hip-width apart, arms extended straight out to the sides at shoulder height, and shoulders relaxed down.",
      execution: ["Draw small smooth circles forward for half the timer, gradually widening the radius.", "Reverse direction smoothly and keep your core lightly braced so ribs stay down."],
      keyTips: ["Keep your neck long—avoid shrugging up toward your ears.", "Move slowly through any tight spots without forcing range."]
    },
    "Band or Scapular Wall Slides": {
      focusArea: "Back", pattern: "overhead_press", equipment: "Resistance Band",
      preparation: "Stand with upper back, head, and wrists gently touching a wall (or hold a light band overhead).",
      execution: ["Slide elbows smoothly down toward your ribs into a W shape while squeezing shoulder blades together.", "Press back up into a tall Y position without arching your lower back off the wall."],
      keyTips: ["Keep ribs tucked down—don't flare your chest forward.", "Move slowly for 2–3 seconds each way."]
    },
    "Dynamic Chest Openers": {
      focusArea: "Chest", pattern: "cable_fly", equipment: "Bodyweight",
      preparation: "Stand tall with arms lifted horizontally in front of your chest, soft bend in the elbows.",
      execution: ["Open arms wide behind your torso plane to gently stretch the pecs.", "Sweep arms smoothly across in front, alternating which arm crosses on top."],
      keyTips: ["Stay tall and avoid leaning backward when opening arms.", "Keep rhythm bouncy yet controlled."]
    },
    "Light Incline Push-Ups": {
      focusArea: "Chest", pattern: "pushup", equipment: "Bench",
      preparation: "Place hands on a sturdy bench or elevated bar, body aligned straight from head to heels.",
      execution: ["Lower chest calmly toward the edge with elbows angled 45 degrees.", "Push up crisply and pause briefly at the top with shoulders engaged."],
      keyTips: ["This is a warm-up—keep reps smooth and well short of fatigue.", "Brace glutes and abs to keep hips flat."]
    },
    "Cat-Cow Spine Flow": {
      focusArea: "Back", pattern: "plank", equipment: "Bodyweight",
      preparation: "Start on hands and knees with wrists directly under shoulders and knees under hips.",
      execution: ["Inhale as you gently drop your belly, lift your chest, and tilt tailbone upward (Cow).", "Exhale as you round your spine toward the ceiling and tuck your chin (Cat)."],
      keyTips: ["Move segment by segment through your upper and lower back.", "Keep elbows straight and fingers spread."]
    },
    "Scapular Pull-Up / Dead Hang": {
      focusArea: "Back", pattern: "pullup", equipment: "Pull-up Bar",
      preparation: "Grip a pull-up bar evenly with arms fully extended and core lightly engaged.",
      execution: ["Hold a calm dead hang for a few breaths to decompress shoulders and spine.", "Pull shoulder blades down away from your ears with straight elbows, pause 1s, and release."],
      keyTips: ["Never bend your elbows during scapular reps.", "Shake out hands briefly if grip tires early."]
    },
    "Band Pull-Aparts": {
      focusArea: "Back", pattern: "rear_delt_fly", equipment: "Resistance Band",
      preparation: "Hold a light band at chest height with arms straight and hands shoulder-width apart.",
      execution: ["Sweep both hands wide outward until the band lightly touches your sternum.", "Squeeze rear delts and upper back for 1s, then return smoothly."],
      keyTips: ["Keep shoulders packed down away from ears.", "Keep wrists straight throughout."]
    },
    "Torso Rotations": {
      focusArea: "Core", pattern: "carry", equipment: "Bodyweight",
      preparation: "Stand shoulder-width apart with knees soft and arms relaxed across chest or bent at sides.",
      execution: ["Gently rotate your upper torso left and right while letting the opposite heel pivot lightly.", "Breathe steadily and gradually increase range as your back loosens."],
      keyTips: ["Rotate through your mid-back rather than wrenching your lower back.", "Keep your gaze following your chest."]
    },
    "Arm Circles & Cross Swings": {
      focusArea: "Shoulders", pattern: "lateral_raise", equipment: "Bodyweight",
      preparation: "Stand athletic with chest proud and shoulders relaxed.",
      execution: ["Alternate 15–20s of forward/backward arm circles.", "Follow with gentle cross-body arm swings to warm front and rear deltoids."],
      keyTips: ["Stay smooth and pain-free—never whip arms harshly.", "Keep your core braced."]
    },
    "Wall Angels / Slides": {
      focusArea: "Shoulders", pattern: "overhead_press", equipment: "Bodyweight",
      preparation: "Stand with back and tailbone against a wall, feet slightly forward, elbows at 90 degrees.",
      execution: ["Glide forearms slowly upward along the wall while keeping ribs tucked.", "Pull elbows down and squeeze mid-back gently."],
      keyTips: ["Only slide as high as you can without losing lower-back contact.", "Exhale softly on the way up."]
    },
    "Scapular Shrugs & Depressions": {
      focusArea: "Shoulders", pattern: "shrug", equipment: "Bodyweight",
      preparation: "Stand tall with arms hanging relaxed at your sides.",
      execution: ["Smoothly elevate shoulders up, draw them back, depress them down, and gently protract.", "Repeat slow controlled loops to wake up scapular stabilizers."],
      keyTips: ["Keep neck relaxed and chin tucked.", "Focus on smooth full circles."]
    },
    "Light Band External Rotations": {
      focusArea: "Shoulders", pattern: "rear_delt_fly", equipment: "Resistance Band",
      preparation: "Anchor a light band at elbow height, pin one elbow firmly to your ribs at 90 degrees.",
      execution: ["Rotate your forearm smoothly outward away from your belly.", "Pause briefly, then return slowly under light tension."],
      keyTips: ["Switch arms halfway through the timer.", "Keep elbow glued to your side—zero flaring."]
    },
    "Leg Swings (Front-Back & Side)": {
      focusArea: "Quads", pattern: "lunge", equipment: "Bodyweight",
      preparation: "Hold a wall or rack lightly with one hand for balance, standing tall on the inside leg.",
      execution: ["Swing the free leg smoothly forward and backward like a pendulum.", "Switch to side-to-side swings across your body, then repeat on the opposite leg."],
      keyTips: ["Keep torso upright instead of folding at the waist.", "Start small and expand range gradually."]
    },
    "World's Greatest Stretch": {
      focusArea: "Quads", pattern: "lunge", equipment: "Bodyweight",
      preparation: "Step into a deep lunge with your back leg extended straight and both hands planted inside the front foot.",
      execution: ["Lower your inside elbow gently toward the floor next to your ankle.", "Rotate your chest open and reach that same hand straight toward the ceiling, then switch sides."],
      keyTips: ["Breathe deeply at the top of each rotation.", "Keep your front heel planted flat."]
    },
    "Glute Bridge Activations": {
      focusArea: "Glutes", pattern: "hip_thrust", equipment: "Bodyweight",
      preparation: "Lie on your back with knees bent and feet hip-width flat on the floor.",
      execution: ["Drive through your heels to lift hips into a straight line from shoulders to knees.", "Squeeze glutes firmly for 2 seconds at the top and lower calmly."],
      keyTips: ["Keep ribs tucked down—don't overarch lower back.", "Focus on feeling glutes fire, not hamstrings cramping."]
    },
    "Bodyweight Tempo Squats": {
      focusArea: "Quads", pattern: "squat", equipment: "Bodyweight",
      preparation: "Stand shoulder-width with toes angled slightly out and chest tall.",
      execution: ["Descend slowly over 3 seconds to comfortable depth with knees tracking over toes.", "Pause briefly at the bottom, then stand up smoothly."],
      keyTips: ["Keep heels glued flat to the floor.", "Aim for smooth hip & ankle mobility."]
    },
    "Arm Circles & Chest Openers": {
      focusArea: "Chest", pattern: "cable_fly", equipment: "Bodyweight",
      preparation: "Stand tall with relaxed jaw and shoulders.",
      execution: ["Perform 20s of smooth arm circles forward and back.", "Finish with 20s of alternating dynamic chest openers."],
      keyTips: ["Keep elbows soft and breathing easy.", "Don't lean back as arms sweep wide."]
    },
    "Cat-Cow & T-Spine Openers": {
      focusArea: "Back", pattern: "plank", equipment: "Bodyweight",
      preparation: "Set up on hands and knees with neutral spine.",
      execution: ["Flow smoothly through 3–4 rounds of Cat-Cow.", "Then place one hand behind your head and gently rotate elbow up toward the ceiling, alternating sides."],
      keyTips: ["Keep hips centered while rotating the upper back.", "Exhale softly into each twist."]
    },
    "Wrist Mobility Rocks": {
      focusArea: "Forearms", pattern: "wrist_curl", equipment: "Bodyweight",
      preparation: "Kneel on all fours with palms planted flat directly under shoulders.",
      execution: ["Gently rock forward, backward, and side-to-side to load wrists smoothly.", "Flip fingers slightly outward and back toward knees for extra flexion mobility."],
      keyTips: ["Keep intensity mild and comfortable—never sharp pain.", "Spread fingers wide into the floor."]
    },
    "Light Scapular Push-Ups": {
      focusArea: "Chest", pattern: "pushup", equipment: "Bodyweight",
      preparation: "Hold a high plank (or kneeling plank) with elbows completely locked out.",
      execution: ["Let your chest sink gently between your arms by pinching shoulder blades together.", "Push the floor away firmly to spread shoulder blades apart into a slight upper-back dome."],
      keyTips: ["Elbows stay bone straight the entire time.", "Keep hips level and core tight."]
    },
    "Cat-Cow Mobility": {
      focusArea: "Core", pattern: "plank", equipment: "Bodyweight",
      preparation: "Kneel on all fours with hands under shoulders.",
      execution: ["Slowly alternate arching (Cow) and rounding (Cat) your entire spine.", "Pair inhales with arching and exhales with rounding."],
      keyTips: ["Smooth rhythmic breathing is key.", "Keep neck following the curve gently."]
    },
    "Dead Bug Activation": {
      focusArea: "Core", pattern: "hollow", equipment: "Bodyweight",
      preparation: "Lie face up with knees bent 90° above hips, arms reaching straight up, lower back pressed flat.",
      execution: ["Slowly extend opposite arm and leg away while keeping zero gap under your lower back.", "Return smoothly and alternate sides."],
      keyTips: ["If lower back lifts off the mat, shorten how far your leg extends.", "Exhale slowly as you reach out."]
    },
    "Bird Dog Holds": {
      focusArea: "Core", pattern: "plank", equipment: "Bodyweight",
      preparation: "Set up on hands and knees with a flat neutral back.",
      execution: ["Extend one arm straight forward and opposite leg straight back without rotating your hips.", "Hold 3s, return calmly, and switch sides."],
      keyTips: ["Imagine balancing a glass of water across your lower back.", "Keep neck aligned looking down at the mat."]
    },
    // Stretching / Cool-Down Drills
    "Doorway / Wall Chest Stretch": {
      focusArea: "Chest", pattern: "cable_fly", equipment: "Bodyweight",
      preparation: "Place your forearm or palm against a doorway or wall slightly above shoulder height.",
      execution: ["Gently step forward and rotate your chest slightly away until you feel a soft pec stretch.", "Hold calmly breathing deep into the ribcage, then switch sides halfway."],
      keyTips: ["Aim for mild tension (5/10), never sharp shoulder pain.", "Keep shoulders relaxed down."]
    },
    "Child's Pose Reach": {
      focusArea: "Back", pattern: "hyperextension", equipment: "Bodyweight",
      preparation: "Kneel on the mat, sit hips back toward your heels, and reach arms far forward.",
      execution: ["Let your chest melt softly toward the floor as you exhale slowly.", "Walk fingertips slightly farther ahead to lengthen lats and shoulders."],
      keyTips: ["Inhale deeply into the back of your ribs.", "Widen knees if hips feel tight."]
    },
    "Behind-Back Chest Clasp": {
      focusArea: "Chest", pattern: "shrug", equipment: "Bodyweight",
      preparation: "Stand tall and interlace fingers lightly behind your lower back.",
      execution: ["Draw shoulder blades gently back and lift hands slightly away from your hips.", "Open your sternum forward and breathe slowly for the full hold."],
      keyTips: ["Keep your chin neutral—don't crane your head back.", "Relax your jaw and shoulders."]
    },
    "Lat Hang / Bar Decompression": {
      focusArea: "Back", pattern: "pullup", equipment: "Pull-up Bar",
      preparation: "Hold a pull-up bar with relaxed hands (toes can stay lightly grounded for support).",
      execution: ["Allow shoulders to gently drift up toward ears while letting your spine decompress.", "Take slow nasal breaths as your lats release tension."],
      keyTips: ["Use partial foot support if grip feels spent after back day.", "Release softly when done."]
    },
    "Child's Pose Lateral Reach": {
      focusArea: "Back", pattern: "hyperextension", equipment: "Bodyweight",
      preparation: "Start in a comfortable Child's Pose with hips resting back on heels.",
      execution: ["Walk both hands far to the left and sink your right shoulder to stretch the right lat.", "Hold half the time, then walk smoothly to the right side."],
      keyTips: ["Breathe deeply into the stretched side ribcage.", "Keep hips anchored back."]
    },
    "Seated Spinal Twist": {
      focusArea: "Back", pattern: "crunch", equipment: "Bodyweight",
      preparation: "Sit tall with legs extended or crossed and spine lengthened upward.",
      execution: ["Place one hand behind you and gently rotate your chest toward that shoulder using the opposite hand on your thigh.", "Hold calmly breathing deep, then switch sides."],
      keyTips: ["Lengthen up on each inhale; deepen slightly on each exhale.", "Twist gently—never crank your neck."]
    },
    "Cross-Body Shoulder Stretch": {
      focusArea: "Shoulders", pattern: "lateral_raise", equipment: "Bodyweight",
      preparation: "Stand or sit tall with relaxed posture.",
      execution: ["Draw one straight arm smoothly across your chest, hooking the opposite forearm lightly around your elbow/upper arm.", "Hold softly while keeping the stretched shoulder down, then switch sides."],
      keyTips: ["Never pull directly on the elbow joint.", "Keep your torso facing forward."]
    },
    "Overhead Tricep & Lat Stretch": {
      focusArea: "Triceps", pattern: "tricep_ext", equipment: "Bodyweight",
      preparation: "Stand tall and reach one arm straight up, bending elbow so your hand rests lightly behind your upper back.",
      execution: ["Use the opposite hand to gently nudge your elbow backward and lightly tilt torso to the side.", "Hold calmly breathing deep, then switch arms."],
      keyTips: ["Keep ribs tucked down—don't arch lower back.", "Stretch to mild comfort only."]
    },
    "Reverse Tabletop Chest Open": {
      focusArea: "Shoulders", pattern: "dip", equipment: "Bodyweight",
      preparation: "Sit on the mat with knees bent and hands planted behind hips, fingers pointing comfortably outward or forward.",
      execution: ["Press through heels and palms to lift hips lightly while opening your chest and front deltoids.", "Hold calmly breathing smoothly, then lower slowly."],
      keyTips: ["Keep neck neutral—avoid dropping head far backward.", "Bend only within wrist comfort."]
    },
    "Kneeling Hip Flexor Stretch": {
      focusArea: "Quads", pattern: "lunge", equipment: "Bodyweight",
      preparation: "Kneel on a padded surface in a half-kneeling stance with front foot flat and knee stacked over ankle.",
      execution: ["Gently tuck your tailbone under (squeeze back glute) until you feel a clean stretch down the front of your hip.", "Hold calmly without leaning far forward, then switch sides."],
      keyTips: ["Posterior pelvic tilt makes the stretch far more effective.", "Keep torso tall and relaxed."]
    },
    "Standing Hamstring Hinge": {
      focusArea: "Hamstrings", pattern: "deadlift", equipment: "Bodyweight",
      preparation: "Stand tall, extend one heel slightly ahead with toes lifted and knee softly unlocked.",
      execution: ["Hinge hips straight backward with a flat back until you feel a smooth hamstring stretch.", "Hold calmly breathing slow, then switch legs."],
      keyTips: ["Keep your spine flat—avoid rounding aggressively.", "Softly bend the supporting leg."]
    },
    "Figure-4 Glute Stretch": {
      focusArea: "Glutes", pattern: "hip_thrust", equipment: "Bodyweight",
      preparation: "Lie on your back with knees bent; cross one ankle over the opposite thigh just above the knee.",
      execution: ["Gently draw the supporting thigh closer toward your chest with hands interlaced behind it.", "Hold smoothly while keeping shoulders and head relaxed on the mat, then switch sides."],
      keyTips: ["Flex the crossed foot lightly to protect the knee.", "Relax deeply on each exhale."]
    },
    "Wall Calf Stretch": {
      focusArea: "Calves", pattern: "calf_raise", equipment: "Bodyweight",
      preparation: "Stand facing a wall with palms braced and one leg stepped straight back.",
      execution: ["Press your back heel firmly down with a straight knee to stretch the upper calf.", "Softly bend that back knee slightly to target the lower soleus, then switch legs."],
      keyTips: ["Keep both feet pointing straight ahead.", "Breathe smoothly for the full hold."]
    },
    "Doorway Pec & Delt Stretch": {
      focusArea: "Chest", pattern: "cable_fly", equipment: "Bodyweight",
      preparation: "Place arm lightly against a wall or doorframe at shoulder height.",
      execution: ["Turn torso gently away to open both pectorals and front delts.", "Hold calm slow breaths, then switch sides."],
      keyTips: ["Keep shoulders dropped away from ears.", "Ease off slightly if you feel tingling."]
    },
    "Cross-Body Rear Delt Stretch": {
      focusArea: "Shoulders", pattern: "lateral_raise", equipment: "Bodyweight",
      preparation: "Sit or stand tall with core relaxed.",
      execution: ["Bring one arm gently across your chest and cradle it with the opposite forearm.", "Hold breathing slowly, then swap arms."],
      keyTips: ["Avoid twisting your torso.", "Keep stretched shoulder blade gently depressed."]
    },
    "Forearm & Wrist Flexor Stretch": {
      focusArea: "Forearms", pattern: "wrist_curl", equipment: "Bodyweight",
      preparation: "Extend one arm straight forward at chest height with palm facing up.",
      execution: ["Use the opposite hand to gently draw fingers back toward your body until forearms stretch smoothly.", "Hold calmly, then flip palm down for extensors and switch hands."],
      keyTips: ["Apply gentle steady pressure only.", "Great after heavy pulling and grip work."]
    },
    "Child's Pose Overhead Stretch": {
      focusArea: "Back", pattern: "hyperextension", equipment: "Bodyweight",
      preparation: "Kneel comfortably on the mat and sit hips toward heels.",
      execution: ["Stretch arms far forward onto fingertips and let chest sink lightly down.", "Take slow diaphragmatic breaths to cool down the whole upper body."],
      keyTips: ["Hold calmly without straining shoulders.", "Let your heart rate drop smoothly."]
    },
    "Cobra / Seal Ab Stretch": {
      focusArea: "Core", pattern: "pushup", equipment: "Bodyweight",
      preparation: "Lie face down with palms planted beside your lower ribs and legs relaxed.",
      execution: ["Gently press chest upward while keeping hips resting on the floor.", "Breathe calmly into your stomach and ribs as your abs lengthen."],
      keyTips: ["Stop before any lower-back pinching.", "Drop to forearms for a gentler sphinx variation."]
    },
    "Child's Pose": {
      focusArea: "Back", pattern: "hyperextension", equipment: "Bodyweight",
      preparation: "Sit hips gently back onto heels from hands and knees.",
      execution: ["Rest forehead comfortably on the mat with arms long ahead or beside thighs.", "Breathe slowly and let your lower back completely relax."],
      keyTips: ["Inhale through nose, exhale longer through mouth.", "Feel tension melt with every breath."]
    },
    "Supine Knee-to-Chest Twist": {
      focusArea: "Core", pattern: "crunch", equipment: "Bodyweight",
      preparation: "Lie flat on your back with arms opened wide in a T shape.",
      execution: ["Hug one knee gently up toward your chest, then guide it lightly across your body.", "Keep both shoulders resting on the mat, breathe deeply, and switch sides."],
      keyTips: ["Don't force the knee to touch the floor.", "Look gently toward the opposite hand."]
    },
  };

  function enrichDrill(drill, type) {
    const g = DRILL_GUIDES[drill.name] || {};
    return {
      ...drill,
      type, // "warmup" | "cooldown"
      focusArea: drill.focusArea || g.focusArea || "Full Body",
      pattern: drill.pattern || g.pattern || (type === "warmup" ? "lateral_raise" : "hyperextension"),
      equipment: drill.equipment || g.equipment || "Bodyweight",
      preparation: drill.preparation || g.preparation || "Stand or kneel comfortably with relaxed shoulders and clear floor space.",
      execution: drill.execution || g.execution || [
        drill.tip || "Perform the movement smoothly and deliberately.",
        "Breathe steadily for the entire countdown duration.",
      ],
      keyTips: drill.keyTips || g.keyTips || [
        "Keep movement comfortable and pain-free.",
        "Focus on controlled breathing throughout.",
      ],
    };
  }

  function getWarmupForFocus(focus) {
    const list = WARMUP_BY_FOCUS[focusKey(focus)] || WARMUP_BY_FOCUS.Upper;
    return JSON.parse(JSON.stringify(list.map((d) => enrichDrill(d, "warmup"))));
  }

  function getStretchesForFocus(focus) {
    const list = STRETCH_BY_FOCUS[focusKey(focus)] || STRETCH_BY_FOCUS.Upper;
    return JSON.parse(JSON.stringify(list.map((d) => enrichDrill(d, "cooldown"))));
  }

  // Unique catalogs so custom session builders can add any warm-up or stretch drill
  function uniqueCatalog(mapObj, type) {
    const seen = new Set();
    const out = [];
    Object.values(mapObj).forEach((arr) => {
      arr.forEach((d) => {
        if (!seen.has(d.name)) {
          seen.add(d.name);
          out.push(enrichDrill(d, type));
        }
      });
    });
    return out;
  }

  const ALL_WARMUPS = uniqueCatalog(WARMUP_BY_FOCUS, "warmup");
  const ALL_STRETCHES = uniqueCatalog(STRETCH_BY_FOCUS, "cooldown");

  const DEFAULT_SESSIONS = [
    {
      id: "sess-chest",
      name: "Chest Workout",
      description: "Complete pec builder combining compound presses, incline tension, and bodyweight finishers.",
      focus: "Chest",
      color: "#f97316",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      warmup: getWarmupForFocus("Chest"),
      cooldown: getStretchesForFocus("Chest"),
      exercises: [
        { exerciseId: "barbell-bench-press", sets: 4, targetReps: 8, targetWeight: 60, restSec: 90 },
        { exerciseId: "incline-dumbbell-bench-press", sets: 3, targetReps: 10, targetWeight: 22, restSec: 75 },
        { exerciseId: "standing-cable-chest-fly", sets: 3, targetReps: 12, targetWeight: 12, restSec: 60 },
        { exerciseId: "chest-dip", sets: 3, targetReps: 10, targetWeight: 0, restSec: 75 },
        { exerciseId: "standard-push-up", sets: 2, targetReps: 15, targetWeight: 0, restSec: 60 },
      ],
    },
    {
      id: "sess-back",
      name: "Back Workout",
      description: "Width and thickness session mixing vertical pulls, heavy rows, and rear-chain stability.",
      focus: "Back",
      color: "#38bdf8",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      warmup: getWarmupForFocus("Back"),
      cooldown: getStretchesForFocus("Back"),
      exercises: [
        { exerciseId: "pull-up", sets: 4, targetReps: 8, targetWeight: 0, restSec: 90 },
        { exerciseId: "barbell-bent-over-row", sets: 4, targetReps: 8, targetWeight: 60, restSec: 90 },
        { exerciseId: "lat-pulldown-wide-grip", sets: 3, targetReps: 10, targetWeight: 50, restSec: 75 },
        { exerciseId: "seated-cable-row", sets: 3, targetReps: 12, targetWeight: 45, restSec: 60 },
        { exerciseId: "cable-face-pull", sets: 3, targetReps: 15, targetWeight: 15, restSec: 45 },
      ],
    },
    {
      id: "sess-shoulders",
      name: "Shoulders Workout",
      description: "Balanced 3D deltoid training hitting front, side, and rear delts plus scapular health.",
      focus: "Shoulders",
      color: "#a855f7",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      warmup: getWarmupForFocus("Shoulders"),
      cooldown: getStretchesForFocus("Shoulders"),
      exercises: [
        { exerciseId: "standing-barbell-overhead-press", sets: 4, targetReps: 8, targetWeight: 40, restSec: 90 },
        { exerciseId: "arnold-press", sets: 3, targetReps: 10, targetWeight: 16, restSec: 75 },
        { exerciseId: "dumbbell-lateral-raise", sets: 4, targetReps: 15, targetWeight: 8, restSec: 45 },
        { exerciseId: "reverse-pec-deck-fly", sets: 3, targetReps: 15, targetWeight: 30, restSec: 45 },
        { exerciseId: "pike-push-up", sets: 2, targetReps: 10, targetWeight: 0, restSec: 60 },
      ],
    },
    {
      id: "sess-lower",
      name: "Lower Body Workout",
      description: "Strength and athletic drive across quads, hamstrings, glutes, and calves.",
      focus: "Quads",
      color: "#22c55e",
      difficulty: "medium",
      restBetweenExSec: 120,
      isDefault: true,
      warmup: getWarmupForFocus("Lower"),
      cooldown: getStretchesForFocus("Lower"),
      exercises: [
        { exerciseId: "barbell-back-squat", sets: 4, targetReps: 8, targetWeight: 80, restSec: 120 },
        { exerciseId: "barbell-romanian-deadlift", sets: 3, targetReps: 10, targetWeight: 70, restSec: 90 },
        { exerciseId: "bulgarian-split-squat-dumbbell", sets: 3, targetReps: 10, targetWeight: 16, restSec: 75 },
        { exerciseId: "barbell-hip-thrust", sets: 3, targetReps: 12, targetWeight: 70, restSec: 75 },
        { exerciseId: "standing-calf-raise-machine", sets: 4, targetReps: 15, targetWeight: 45, restSec: 45 },
      ],
    },
    {
      id: "sess-upper",
      name: "Upper Body Workout",
      description: "High-efficiency push/pull combo targeting chest, back, shoulders, arms, and core.",
      focus: "Full Body",
      color: "#a3e635",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      warmup: getWarmupForFocus("Upper"),
      cooldown: getStretchesForFocus("Upper"),
      exercises: [
        { exerciseId: "flat-dumbbell-bench-press", sets: 3, targetReps: 10, targetWeight: 24, restSec: 75 },
        { exerciseId: "single-arm-dumbbell-row", sets: 3, targetReps: 10, targetWeight: 24, restSec: 75 },
        { exerciseId: "seated-dumbbell-shoulder-press", sets: 3, targetReps: 10, targetWeight: 18, restSec: 75 },
        { exerciseId: "dumbbell-hammer-curl", sets: 3, targetReps: 12, targetWeight: 12, restSec: 45 },
        { exerciseId: "cable-rope-pushdown", sets: 3, targetReps: 12, targetWeight: 20, restSec: 45 },
        { exerciseId: "forearm-plank", sets: 3, targetSec: 60, targetWeight: 0, restSec: 45 },
      ],
    },
  ];

  // Smart synergistic slot blueprints for regenerating the 5 default sessions
  const DIFF_PROFILES = {
    easy: {
      allowed: ["Beginner"],
      setsBonus: -1,
      repsDelta: 2,
      restMult: 0.9,
      restBetween: 75,
      timerBase: 30,
      label: "Easy",
    },
    medium: {
      allowed: ["Beginner", "Intermediate"],
      setsBonus: 0,
      repsDelta: 0,
      restMult: 1.0,
      restBetween: 90,
      timerBase: 45,
      label: "Medium",
    },
    hard: {
      allowed: ["Intermediate", "Advanced"],
      setsBonus: 1,
      repsDelta: -2,
      restMult: 1.15,
      restBetween: 120,
      timerBase: 60,
      label: "Hard",
    },
  };

  const SESSION_BLUEPRINTS = {
    "sess-chest": [
      { focusArea: "Chest", patterns: ["bench_press", "chest_press_seated", "floor_press"], sets: 4, reps: 8, rest: 90 },
      { focusArea: "Chest", patterns: ["incline_press", "decline_press"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Chest", patterns: ["chest_fly", "cable_fly", "pec_deck"], sets: 3, reps: 12, rest: 60 },
      { focusArea: "Chest", patterns: ["dip", "pushup"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Triceps", patterns: ["pushdown", "dip", "pushup", "tricep_ext"], sets: 2, reps: 12, rest: 60 },
    ],
    "sess-back": [
      { focusArea: "Back", patterns: ["pullup", "pulldown", "inverted_row"], sets: 4, reps: 8, rest: 90 },
      { focusArea: "Back", patterns: ["row", "deadlift"], sets: 4, reps: 8, rest: 90 },
      { focusArea: "Back", patterns: ["seated_row", "pulldown", "pullover"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Back", patterns: ["face_pull", "row", "inverted_row"], sets: 3, reps: 12, rest: 60 },
      { focusArea: "Back", patterns: ["shrug", "hyperextension", "front_lever"], sets: 3, reps: 12, rest: 60 },
    ],
    "sess-shoulders": [
      { focusArea: "Shoulders", patterns: ["overhead_press", "pike_pushup", "handstand"], sets: 4, reps: 8, rest: 90 },
      { focusArea: "Shoulders", patterns: ["overhead_press", "raise"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Shoulders", patterns: ["lateral_raise"], sets: 4, reps: 15, rest: 45 },
      { focusArea: "Shoulders", patterns: ["rear_delt_fly", "face_pull"], sets: 3, reps: 15, rest: 45 },
      { focusArea: "Shoulders", patterns: ["pike_pushup", "handstand", "lateral_raise", "raise"], sets: 3, reps: 12, rest: 60 },
    ],
    "sess-lower": [
      { focusArea: "Quads", patterns: ["squat", "leg_press"], sets: 4, reps: 8, rest: 120 },
      { focusArea: "Hamstrings", patterns: ["deadlift", "kettlebell_swing", "nordic", "leg_curl"], sets: 3, reps: 10, rest: 90 },
      { focusArea: "Quads", patterns: ["lunge", "leg_ext", "wall_sit"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Glutes", patterns: ["hip_thrust", "kickback", "lunge", "squat"], sets: 3, reps: 12, rest: 75 },
      { focusArea: "Calves", patterns: ["calf_raise"], sets: 4, reps: 15, rest: 45 },
    ],
    "sess-upper": [
      { focusArea: "Chest", patterns: ["bench_press", "incline_press", "pushup", "chest_press_seated"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Back", patterns: ["row", "seated_row", "pullup", "inverted_row"], sets: 3, reps: 10, rest: 75 },
      { focusArea: "Shoulders", patterns: ["overhead_press", "lateral_raise", "pike_pushup"], sets: 3, reps: 10, rest: 60 },
      { focusArea: "Biceps", patterns: ["curl"], sets: 3, reps: 12, rest: 45 },
      { focusArea: "Triceps", patterns: ["pushdown", "tricep_ext", "dip"], sets: 3, reps: 12, rest: 45 },
      { focusArea: "Core", patterns: ["plank", "hollow", "leg_raise", "l_sit", "crunch"], sets: 3, reps: 12, rest: 45 },
    ],
  };

  function pickOne(pool, used, avoidPrev) {
    // Prioritize fresh exercises not in the previous session combo
    const fresh = pool.filter((e) => !used.has(e.id) && !avoidPrev.has(e.id));
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    const avail = pool.filter((e) => !used.has(e.id));
    if (avail.length) return avail[Math.floor(Math.random() * avail.length)];
    return null;
  }

  function regenerateSessionExercises(sessionId, difficulty, allExercises, currentIds = []) {
    const profile = DIFF_PROFILES[difficulty] || DIFF_PROFILES.medium;
    const blueprint = SESSION_BLUEPRINTS[sessionId] || SESSION_BLUEPRINTS["sess-upper"];
    const used = new Set();
    const avoidPrev = new Set(currentIds);
    const result = [];

    for (const slot of blueprint) {
      let pool = allExercises.filter(
        (e) =>
          e.focusArea === slot.focusArea &&
          slot.patterns.includes(e.pattern) &&
          profile.allowed.includes(e.difficulty)
      );
      // Fallback: relax pattern filter while staying in muscle & difficulty
      if (!pool.length) {
        pool = allExercises.filter(
          (e) => e.focusArea === slot.focusArea && profile.allowed.includes(e.difficulty)
        );
      }
      // Fallback: relax difficulty while staying in muscle
      if (!pool.length) {
        pool = allExercises.filter((e) => e.focusArea === slot.focusArea);
      }
      const chosen = pickOne(pool, used, avoidPrev);
      if (!chosen) continue;
      used.add(chosen.id);

      const sets = Math.max(2, Math.min(5, slot.sets + profile.setsBonus));
      const restSec = Math.max(30, Math.round((slot.rest * profile.restMult) / 15) * 15);
      const entry = {
        exerciseId: chosen.id,
        sets,
        targetWeight: 0,
        restSec,
      };
      if (chosen.countType === "timer") {
        entry.targetSec = profile.timerBase;
      } else {
        entry.targetReps = Math.max(5, slot.reps + profile.repsDelta);
      }
      result.push(entry);
    }

    return {
      exercises: result,
      restBetweenExSec: profile.restBetween,
      difficulty,
    };
  }

  // Suggest Easy / Medium / Hard based on user's strength & calisthenics benchmarks
  function suggestDifficulty({ deadliftKg = 0, pushups = 0, pullups = 0 }) {
    const scores = [];
    const reasons = [];

    if (deadliftKg > 0) {
      if (deadliftKg >= 120) { scores.push(3); reasons.push(`Deadlift ${deadliftKg} kg → Hard`); }
      else if (deadliftKg >= 70) { scores.push(2); reasons.push(`Deadlift ${deadliftKg} kg → Medium`); }
      else { scores.push(1); reasons.push(`Deadlift ${deadliftKg} kg → Easy`); }
    }
    if (pushups > 0) {
      if (pushups >= 30) { scores.push(3); reasons.push(`${pushups} push-ups → Hard`); }
      else if (pushups >= 15) { scores.push(2); reasons.push(`${pushups} push-ups → Medium`); }
      else { scores.push(1); reasons.push(`${pushups} push-ups → Easy`); }
    }
    if (pullups >= 0 && pullups !== "" && pullups !== null) {
      const p = Number(pullups);
      if (p >= 12) { scores.push(3); reasons.push(`${p} pull-ups → Hard`); }
      else if (p >= 5) { scores.push(2); reasons.push(`${p} pull-ups → Medium`); }
      else { scores.push(1); reasons.push(`${p} pull-ups → Easy`); }
    }

    if (!scores.length) {
      return { level: "medium", reason: "Enter at least one benchmark to get a personalized suggestion." };
    }
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const level = avg >= 2.4 ? "hard" : avg >= 1.55 ? "medium" : "easy";
    return { level, reason: reasons.join(" • ") };
  }

  // Day keys: 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
  const DEFAULT_PLANS = [
    {
      id: "plan-5day",
      name: "Balanced 5-Day Split",
      goal: "Build strength & muscle across all major groups",
      schedule: {
        0: [],
        1: ["sess-chest"],
        2: ["sess-back"],
        3: ["sess-lower"],
        4: ["sess-shoulders"],
        5: ["sess-upper"],
        6: [],
      },
      createdAt: new Date().toISOString(),
    },
  ];

  function createDemoHistory(sessions) {
    const now = new Date();
    const daysAgo = (d, hour = 18) => {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - d);
      dt.setHours(hour, 15, 0, 0);
      return dt.toISOString();
    };

    const pick = [
      { sessId: "sess-chest", d: 1, min: 48, mult: 1.0 },
      { sessId: "sess-back", d: 3, min: 52, mult: 1.0 },
      { sessId: "sess-lower", d: 5, min: 58, mult: 1.0 },
      { sessId: "sess-shoulders", d: 7, min: 44, mult: 0.95 },
      { sessId: "sess-upper", d: 9, min: 50, mult: 0.95 },
      { sessId: "sess-chest", d: 12, min: 46, mult: 0.92 },
      { sessId: "sess-back", d: 15, min: 54, mult: 0.92 },
      { sessId: "sess-lower", d: 18, min: 60, mult: 0.9 },
      { sessId: "sess-upper", d: 24, min: 47, mult: 0.88 },
      { sessId: "sess-shoulders", d: 35, min: 42, mult: 0.85 },
      { sessId: "sess-chest", d: 48, min: 45, mult: 0.85 },
    ];

    const byId = Object.fromEntries(sessions.map((s) => [s.id, s]));
    const workouts = pick
      .map((item, i) => {
        const s = byId[item.sessId];
        if (!s) return null;
        let totalSets = 0;
        const entries = s.exercises.map((exCfg) => {
          const isTimer = typeof exCfg.targetSec === "number";
          const sets = Array.from({ length: exCfg.sets }, (_, idx) => {
            totalSets += 1;
            const w = Math.round((exCfg.targetWeight || 0) * item.mult);
            if (isTimer) {
              return { completed: true, durationSec: exCfg.targetSec, weight: w };
            }
            const r = Math.max(5, (exCfg.targetReps || 10) - (idx === exCfg.sets - 1 ? 1 : 0));
            return { completed: true, reps: r, weight: w };
          });
          return { exerciseId: exCfg.exerciseId, sets };
        });
        const totalVolume = entries.reduce(
          (sum, en) => sum + en.sets.reduce((ss, st) => ss + (st.reps ? (Number(st.weight) || 0) * st.reps : 0), 0),
          0
        );
        return {
          id: `demo-wo-${i}`,
          sessionId: s.id,
          sessionName: s.name,
          date: daysAgo(item.d),
          durationSec: item.min * 60,
          totalVolume,
          totalSets,
          entries,
          isDemo: true,
        };
      })
      .filter(Boolean);

    const weights = [
      { id: "demo-w-1", date: daysAgo(45, 7).slice(0, 10), weight: 74.8, note: "Starting check-in", isDemo: true },
      { id: "demo-w-2", date: daysAgo(36, 7).slice(0, 10), weight: 74.3, note: "Morning fasted", isDemo: true },
      { id: "demo-w-3", date: daysAgo(27, 7).slice(0, 10), weight: 73.9, note: "", isDemo: true },
      { id: "demo-w-4", date: daysAgo(18, 7).slice(0, 10), weight: 73.5, note: "Consistent sleep", isDemo: true },
      { id: "demo-w-5", date: daysAgo(10, 7).slice(0, 10), weight: 73.1, note: "", isDemo: true },
      { id: "demo-w-6", date: daysAgo(4, 7).slice(0, 10), weight: 72.8, note: "Feeling leaner", isDemo: true },
      { id: "demo-w-7", date: daysAgo(0, 7).slice(0, 10), weight: 72.5, note: "Today", isDemo: true },
    ];

    return { workouts, weights };
  }

  window.FitDefaults = {
    DEFAULT_SESSIONS,
    DEFAULT_PLANS,
    ALL_WARMUPS,
    ALL_STRETCHES,
    enrichDrill,
    getWarmupForFocus,
    getStretchesForFocus,
    regenerateSessionExercises,
    suggestDifficulty,
    createDemoHistory,
  };
})();
