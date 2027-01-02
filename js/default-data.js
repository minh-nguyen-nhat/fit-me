// Default 5 training sessions, focus-specific warm-ups & stretches, difficulty blueprints, and sample history generator
(function () {
  const WARMUP_BY_FOCUS = {
    Chest: [
      { name: "Arm Circles (Forward & Back)", durationSec: 40, tip: "Loosen shoulder joints smoothly" },
      { name: "Dynamic Chest Openers", durationSec: 40, tip: "Swing arms gently across chest" },
      { name: "Band or Scapular Wall Slides", durationSec: 45, tip: "Wake up upper-back stability" },
      { name: "Light Scapular Push-Ups", durationSec: 35, tip: "Activate serratus & shoulder blades" },
      { name: "Light Incline Push-Ups", durationSec: 30, tip: "Prime pecs, triceps & elbows" },
    ],
    Back: [
      { name: "Cat-Cow Spine Flow", durationSec: 45, tip: "Mobilize thoracic & lumbar spine" },
      { name: "Cat-Cow & T-Spine Openers", durationSec: 45, tip: "Add upper-back rotation each side" },
      { name: "Band Pull-Aparts", durationSec: 40, tip: "Warm up rear delts & rhomboids" },
      { name: "Scapular Pull-Up / Dead Hang", durationSec: 35, tip: "Activate lats & grip" },
      { name: "Torso Rotations", durationSec: 30, tip: "Open mid-back before heavy rows" },
    ],
    Shoulders: [
      { name: "Arm Circles & Cross Swings", durationSec: 40, tip: "Lubricate rotator cuff smoothly" },
      { name: "Wall Angels / Slides", durationSec: 45, tip: "Open chest & upward rotation" },
      { name: "Scapular Shrugs & Depressions", durationSec: 35, tip: "Stabilize shoulder blades" },
      { name: "Light Band External Rotations", durationSec: 35, tip: "Protect cuff under pressing" },
      { name: "Band Pull-Aparts", durationSec: 35, tip: "Fire up posterior delts" },
    ],
    Biceps: [
      { name: "Arm Circles (Forward & Back)", durationSec: 35, tip: "Warm shoulders & elbow capsules" },
      { name: "Wrist Mobility Rocks", durationSec: 30, tip: "Prep wrists for curls & grips" },
      { name: "Light Band Hammer Curls", durationSec: 35, tip: "Pump blood into biceps & brachialis" },
      { name: "Scapular Pull-Up / Dead Hang", durationSec: 30, tip: "Wake up pulling chain & grip" },
    ],
    Triceps: [
      { name: "Arm Circles & Cross Swings", durationSec: 35, tip: "Warm shoulders & triceps tendons" },
      { name: "Wrist Mobility Rocks", durationSec: 30, tip: "Prep wrists for lockout & pressing" },
      { name: "Light Incline Push-Ups", durationSec: 35, tip: "Drive blood into triceps & elbows" },
      { name: "Overhead Tricep Reach Flow", durationSec: 30, tip: "Open long head before extensions" },
    ],
    Forearms: [
      { name: "Wrist Mobility Rocks", durationSec: 40, tip: "Load palms & wrists gently all angles" },
      { name: "Wrist Circles & Finger Splays", durationSec: 35, tip: "Loosen flexors, extensors & fingers" },
      { name: "Scapular Pull-Up / Dead Hang", durationSec: 30, tip: "Prime grip & forearm tension" },
    ],
    Core: [
      { name: "Cat-Cow Mobility", durationSec: 40, tip: "Warm up spine gently" },
      { name: "Dead Bug Activation", durationSec: 40, tip: "Practice lower-back floor contact" },
      { name: "Bird Dog Holds", durationSec: 35, tip: "Engage anti-rotation stability" },
      { name: "Torso Rotations", durationSec: 30, tip: "Mobilize obliques & thoracic spine" },
    ],
    Quads: [
      { name: "Leg Swings (Front-Back & Side)", durationSec: 45, tip: "Dynamic hip flexor & adductor flow" },
      { name: "World's Greatest Stretch", durationSec: 50, tip: "Hips, ankles & thoracic rotation" },
      { name: "Bodyweight Tempo Squats", durationSec: 40, tip: "Grease knee & ankle depth" },
      { name: "High Knees March", durationSec: 35, tip: "Elevate heart rate & hip drive" },
    ],
    Hamstrings: [
      { name: "Leg Swings (Front-Back & Side)", durationSec: 45, tip: "Smooth dynamic hamstring stretch" },
      { name: "Bodyweight Good Mornings", durationSec: 40, tip: "Groove flat-back hip hinge" },
      { name: "Glute Bridge Activations", durationSec: 35, tip: "Pair glutes with posterior chain" },
      { name: "Butt Kicks", durationSec: 35, tip: "Dynamic hamstring & knee warm-up" },
    ],
    Glutes: [
      { name: "Glute Bridge Activations", durationSec: 40, tip: "Fire up glutes before lifting" },
      { name: "World's Greatest Stretch", durationSec: 50, tip: "Unlock hip mobility & extension" },
      { name: "Bodyweight Tempo Squats", durationSec: 40, tip: "Activate hip abductors & glutes" },
      { name: "Bird Dog Holds", durationSec: 35, tip: "Stabilize pelvis & lower back" },
    ],
    Calves: [
      { name: "Ankle Circles & Rocks", durationSec: 40, tip: "Lubricate ankle dorsiflexion" },
      { name: "Ankling Warm-Up Drill", durationSec: 35, tip: "Wake up foot strike & Achilles" },
      { name: "Light Double-Leg Pogo Hops", durationSec: 30, tip: "Prime elastic tendon rebound" },
      { name: "Leg Swings (Front-Back & Side)", durationSec: 35, tip: "Dynamic lower-limb blood flow" },
    ],
    "Full Body": [
      { name: "Arm Circles & Chest Openers", durationSec: 40, tip: "Warm up shoulders & pecs" },
      { name: "Cat-Cow & T-Spine Openers", durationSec: 45, tip: "Mobilize upper back & spine" },
      { name: "World's Greatest Stretch", durationSec: 50, tip: "Open hips, ankles & thoracic spine" },
      { name: "Bodyweight Tempo Squats", durationSec: 40, tip: "Wake up knees, hips & core" },
      { name: "High Knees March", durationSec: 35, tip: "Elevate heart rate smoothly" },
    ],
    Lower: [
      { name: "Leg Swings (Front-Back & Side)", durationSec: 45, tip: "Dynamic hip flexor & adductor flow" },
      { name: "World's Greatest Stretch", durationSec: 50, tip: "Hips, ankles & thoracic rotation" },
      { name: "Glute Bridge Activations", durationSec: 35, tip: "Fire up glutes before squatting" },
      { name: "Bodyweight Tempo Squats", durationSec: 40, tip: "Grease knee & ankle depth" },
      { name: "Light Double-Leg Pogo Hops", durationSec: 30, tip: "Prime calves & ankle spring" },
    ],
    Upper: [
      { name: "Arm Circles & Chest Openers", durationSec: 40, tip: "Warm up shoulders & pecs" },
      { name: "Cat-Cow & T-Spine Openers", durationSec: 45, tip: "Mobilize upper back" },
      { name: "Band Pull-Aparts", durationSec: 40, tip: "Activate rear delts & posture" },
      { name: "Wrist Mobility Rocks", durationSec: 30, tip: "Prep wrists for pressing & curls" },
      { name: "Light Scapular Push-Ups", durationSec: 35, tip: "Activate serratus & core" },
    ],
  };

  const STRETCH_BY_FOCUS = {
    Chest: [
      { name: "Doorway / Wall Chest Stretch", durationSec: 45, tip: "Hold gently per side, breathe deep" },
      { name: "Behind-Back Chest Clasp", durationSec: 40, tip: "Open front delts & sternum" },
      { name: "Child's Pose Reach", durationSec: 45, tip: "Decompress shoulders & spine" },
      { name: "Reverse Tabletop Chest Open", durationSec: 35, tip: "Stretch anterior chest & delts" },
    ],
    Back: [
      { name: "Lat Hang / Bar Decompression", durationSec: 40, tip: "Relax shoulders & lengthen lats" },
      { name: "Child's Pose Lateral Reach", durationSec: 45, tip: "Walk hands left then right" },
      { name: "Seated Spinal Twist", durationSec: 45, tip: "Hold gently per side" },
      { name: "Cat-Cow Spine Flow", durationSec: 40, tip: "Gentle cool-down decompression" },
    ],
    Shoulders: [
      { name: "Cross-Body Shoulder Stretch", durationSec: 40, tip: "Per arm, keep shoulder down" },
      { name: "Overhead Tricep & Lat Stretch", durationSec: 40, tip: "Per side, ribs tucked" },
      { name: "Reverse Tabletop Chest Open", durationSec: 35, tip: "Open anterior deltoids" },
      { name: "Child's Pose Reach", durationSec: 40, tip: "Release shoulder blades" },
    ],
    Biceps: [
      { name: "Doorway Bicep & Chest Stretch", durationSec: 40, tip: "Arm low, palm flat, turn gently" },
      { name: "Forearm & Wrist Flexor Stretch", durationSec: 35, tip: "Release elbow & forearm tension" },
      { name: "Behind-Back Chest Clasp", durationSec: 35, tip: "Lengthen biceps & front delts" },
    ],
    Triceps: [
      { name: "Overhead Tricep & Lat Stretch", durationSec: 45, tip: "Per arm, keep ribs tucked" },
      { name: "Cross-Body Shoulder Stretch", durationSec: 35, tip: "Release back of arm & shoulder" },
      { name: "Child's Pose Reach", durationSec: 40, tip: "Lengthen triceps & lats overhead" },
    ],
    Forearms: [
      { name: "Forearm & Wrist Flexor Stretch", durationSec: 45, tip: "Hold palm-up & palm-down gently" },
      { name: "Wrist Mobility Rocks", durationSec: 35, tip: "Slow gentle cool-down pressure" },
      { name: "Lat Hang / Bar Decompression", durationSec: 35, tip: "Unwind grip tension lightly" },
    ],
    Core: [
      { name: "Cobra / Seal Ab Stretch", durationSec: 40, tip: "Relax glutes & breathe into ribs" },
      { name: "Child's Pose", durationSec: 45, tip: "Release lower back" },
      { name: "Supine Knee-to-Chest Twist", durationSec: 40, tip: "Gentle oblique release" },
      { name: "Seated Spinal Twist", durationSec: 40, tip: "Lengthen spine & waist" },
    ],
    Quads: [
      { name: "Kneeling Hip Flexor Stretch", durationSec: 45, tip: "Per side, gently tuck pelvis" },
      { name: "Standing Quad Stretch", durationSec: 40, tip: "Per leg, knees close together" },
      { name: "Child's Pose", durationSec: 40, tip: "Release hips & knees" },
      { name: "Wall Calf Stretch", durationSec: 35, tip: "Restore ankle range post-squats" },
    ],
    Hamstrings: [
      { name: "Standing Hamstring Hinge", durationSec: 45, tip: "Flat back, soft breath" },
      { name: "Figure-4 Glute Stretch", durationSec: 45, tip: "Release posterior hip chain" },
      { name: "Kneeling Hip Flexor Stretch", durationSec: 40, tip: "Balance anterior hip tension" },
      { name: "Wall Calf Stretch", durationSec: 35, tip: "Ease knee-to-heel tightness" },
    ],
    Glutes: [
      { name: "Figure-4 Glute Stretch", durationSec: 45, tip: "Per side lying or seated" },
      { name: "Kneeling Hip Flexor Stretch", durationSec: 45, tip: "Open front of hips evenly" },
      { name: "Supine Knee-to-Chest Twist", durationSec: 40, tip: "Decompress glute medius & low back" },
      { name: "Child's Pose", durationSec: 40, tip: "Calm pelvic floor & spine" },
    ],
    Calves: [
      { name: "Wall Calf Stretch", durationSec: 45, tip: "Straight knee (gastroc) per side" },
      { name: "Bent-Knee Soleus Wall Stretch", durationSec: 45, tip: "Soft back knee for deep soleus" },
      { name: "Standing Hamstring Hinge", durationSec: 40, tip: "Pull toes up to release fascia" },
      { name: "Ankle Circles & Rocks", durationSec: 30, tip: "Relax ankles smoothly" },
    ],
    "Full Body": [
      { name: "Doorway Pec & Delt Stretch", durationSec: 40, tip: "Open chest & shoulders" },
      { name: "Kneeling Hip Flexor Stretch", durationSec: 45, tip: "Per side, tall posture" },
      { name: "Standing Hamstring Hinge", durationSec: 40, tip: "Lengthen posterior chain" },
      { name: "Figure-4 Glute Stretch", durationSec: 40, tip: "Release hips smoothly" },
      { name: "Child's Pose Overhead Stretch", durationSec: 45, tip: "Full-body decompression" },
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
      { name: "Overhead Tricep & Lat Stretch", durationSec: 40, tip: "Per side, ribs tucked" },
      { name: "Forearm & Wrist Flexor Stretch", durationSec: 35, tip: "Release grip tension" },
      { name: "Child's Pose Overhead Stretch", durationSec: 45, tip: "Full upper-body decompression" },
    ],
  };

  function focusKey(focus = "") {
    const raw = String(focus).trim();
    if (WARMUP_BY_FOCUS[raw]) return raw;
    const f = raw.toLowerCase();
    if (f.includes("chest")) return "Chest";
    if (f.includes("back")) return "Back";
    if (f.includes("shoulder")) return "Shoulders";
    if (f.includes("bicep")) return "Biceps";
    if (f.includes("tricep")) return "Triceps";
    if (f.includes("forearm") || f.includes("wrist")) return "Forearms";
    if (f.includes("quad")) return "Quads";
    if (f.includes("ham")) return "Hamstrings";
    if (f.includes("glute")) return "Glutes";
    if (f.includes("calf") || f.includes("calves") || f.includes("ankle")) return "Calves";
    if (f.includes("lower")) return "Lower";
    if (f.includes("core") || f.includes("ab")) return "Core";
    if (f.includes("full")) return "Full Body";
    return "Upper";
  }

  const DRILL_GUIDES = {
    "Arm Circles (Forward & Back)": {
      focusArea: "Shoulders", pattern: "arm_circles", equipment: "Bodyweight",
      preparation: "Stand tall with feet hip-width apart, arms extended straight out to the sides at shoulder height, and shoulders relaxed down.",
      execution: ["Draw small smooth circles forward for half the timer, gradually widening the radius.", "Reverse direction smoothly and keep your core lightly braced so ribs stay down."],
      keyTips: ["Keep your neck long—avoid shrugging up toward your ears.", "Move slowly through any tight spots without forcing range."]
    },
    "Band or Scapular Wall Slides": {
      focusArea: "Back", pattern: "wall_slides", equipment: "Resistance Band",
      preparation: "Stand with upper back, head, and wrists gently touching a wall (or hold a light band overhead).",
      execution: ["Slide elbows smoothly down toward your ribs into a W shape while squeezing shoulder blades together.", "Press back up into a tall Y position without arching your lower back off the wall."],
      keyTips: ["Keep ribs tucked down—don't flare your chest forward.", "Move slowly for 2–3 seconds each way."]
    },
    "Dynamic Chest Openers": {
      focusArea: "Chest", pattern: "chest_openers", equipment: "Bodyweight",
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
      focusArea: "Back", pattern: "cat_cow", equipment: "Bodyweight",
      preparation: "Start on hands and knees with wrists directly under shoulders and knees under hips.",
      execution: ["Inhale as you gently drop your belly, lift your chest, and tilt tailbone upward (Cow).", "Exhale as you round your spine toward the ceiling and tuck your chin (Cat)."],
      keyTips: ["Move segment by segment through your upper and lower back.", "Keep elbows straight and fingers spread."]
    },
    "Scapular Pull-Up / Dead Hang": {
      focusArea: "Back", pattern: "scapular_hang", equipment: "Pull-up Bar",
      preparation: "Grip a pull-up bar evenly with arms fully extended and core lightly engaged.",
      execution: ["Hold a calm dead hang for a few breaths to decompress shoulders and spine.", "Pull shoulder blades down away from your ears with straight elbows, pause 1s, and release."],
      keyTips: ["Never bend your elbows during scapular reps.", "Shake out hands briefly if grip tires early."]
    },
    "Band Pull-Aparts": {
      focusArea: "Back", pattern: "band_pull_apart", equipment: "Resistance Band",
      preparation: "Hold a light band at chest height with arms straight and hands shoulder-width apart.",
      execution: ["Sweep both hands wide outward until the band lightly touches your sternum.", "Squeeze rear delts and upper back for 1s, then return smoothly."],
      keyTips: ["Keep shoulders packed down away from ears.", "Keep wrists straight throughout."]
    },
    "Torso Rotations": {
      focusArea: "Core", pattern: "torso_rotation", equipment: "Bodyweight",
      preparation: "Stand shoulder-width apart with knees soft and arms relaxed across chest or bent at sides.",
      execution: ["Gently rotate your upper torso left and right while letting the opposite heel pivot lightly.", "Breathe steadily and gradually increase range as your back loosens."],
      keyTips: ["Rotate through your mid-back rather than wrenching your lower back.", "Keep your gaze following your chest."]
    },
    "Arm Circles & Cross Swings": {
      focusArea: "Shoulders", pattern: "arm_circles", equipment: "Bodyweight",
      preparation: "Stand athletic with chest proud and shoulders relaxed.",
      execution: ["Alternate 15–20s of forward/backward arm circles.", "Follow with gentle cross-body arm swings to warm front and rear deltoids."],
      keyTips: ["Stay smooth and pain-free—never whip arms harshly.", "Keep your core braced."]
    },
    "Wall Angels / Slides": {
      focusArea: "Shoulders", pattern: "wall_slides", equipment: "Bodyweight",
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
      focusArea: "Shoulders", pattern: "band_ext_rotation", equipment: "Resistance Band",
      preparation: "Anchor a light band at elbow height, pin one elbow firmly to your ribs at 90 degrees.",
      execution: ["Rotate your forearm smoothly outward away from your belly.", "Pause briefly, then return slowly under light tension."],
      keyTips: ["Switch arms halfway through the timer.", "Keep elbow glued to your side—zero flaring."]
    },
    "Light Band Hammer Curls": {
      focusArea: "Biceps", pattern: "curl", equipment: "Resistance Band",
      preparation: "Stand on the center of a light resistance band holding handles with neutral palms facing inward.",
      execution: ["Curl hands smoothly toward shoulders keeping elbows tucked beside ribs.", "Lower calmly under light control to pump warm blood into biceps and brachialis."],
      keyTips: ["Keep reps crisp and easy—stop well short of fatigue.", "Avoid swinging your hips."]
    },
    "Overhead Tricep Reach Flow": {
      focusArea: "Triceps", pattern: "overhead_tricep_stretch", equipment: "Bodyweight",
      preparation: "Stand tall with core lightly braced and arms relaxed.",
      execution: ["Raise one arm overhead, bend elbow gently behind your head, then extend straight up again.", "Alternate smooth controlled reaches left and right."],
      keyTips: ["Keep ribs tucked down—don't arch lower back.", "Move smoothly without bouncing."]
    },
    "Wrist Circles & Finger Splays": {
      focusArea: "Forearms", pattern: "wrist_stretch", equipment: "Bodyweight",
      preparation: "Extend forearms gently in front of you with elbows soft.",
      execution: ["Draw smooth circles with both wrists in each direction.", "Alternate opening fingers wide and making soft fists to warm forearm tendons."],
      keyTips: ["Keep movement fluid and tension light.", "Great before heavy pulling or barbell gripping."]
    },
    "Leg Swings (Front-Back & Side)": {
      focusArea: "Quads", pattern: "leg_swing", equipment: "Bodyweight",
      preparation: "Hold a wall or rack lightly with one hand for balance, standing tall on the inside leg.",
      execution: ["Swing the free leg smoothly forward and backward like a pendulum.", "Switch to side-to-side swings across your body, then repeat on the opposite leg."],
      keyTips: ["Keep torso upright instead of folding at the waist.", "Start small and expand range gradually."]
    },
    "World's Greatest Stretch": {
      focusArea: "Quads", pattern: "worlds_greatest", equipment: "Bodyweight",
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
    "Bodyweight Good Mornings": {
      focusArea: "Hamstrings", pattern: "deadlift", equipment: "Bodyweight",
      preparation: "Stand hip-width apart with fingertips lightly behind your head and knees softly unlocked.",
      execution: ["Push hips straight back with a flat spine until torso reaches ~45 degrees and hamstrings feel taut.", "Drive hips smoothly forward squeezing glutes to stand tall."],
      keyTips: ["Keep chin neutral and back completely flat.", "Bend knees slightly—never lock hard."]
    },
    "High Knees March": {
      focusArea: "Quads", pattern: "high_knees", equipment: "Bodyweight",
      preparation: "Stand tall with elbows bent at 90 degrees like running stance.",
      execution: ["Drive one knee cleanly up to hip height with toes pulled up while pumping the opposite arm.", "Lower midfoot directly beneath your hip and smoothly switch legs."],
      keyTips: ["Keep torso upright and hips level.", "Speed up slightly into a light jog if warmed up."]
    },
    "Butt Kicks": {
      focusArea: "Hamstrings", pattern: "butt_kicks", equipment: "Bodyweight",
      preparation: "Stand tall with slight athletic forward lean.",
      execution: ["Quickly pull alternating heels cleanly up toward your glutes.", "Keep knees pointing mostly downward while swinging arms smoothly."],
      keyTips: ["Stay bouncy on the balls of your feet.", "Relax your shoulders and jaw."]
    },
    "Ankle Circles & Rocks": {
      focusArea: "Calves", pattern: "ankling", equipment: "Bodyweight",
      preparation: "Stand tall lightly touching a wall, lifting one foot slightly off the ground.",
      execution: ["Draw 10 smooth ankle circles clockwise and counter-clockwise per foot.", "Then gently rock your knee forward over your toes keeping the heel grounded."],
      keyTips: ["Move smoothly through full pain-free ankle range.", "Great before squats, jumps, or running."]
    },
    "Ankling Warm-Up Drill": {
      focusArea: "Calves", pattern: "ankling", equipment: "Bodyweight",
      preparation: "Stand tall with feet hip-width apart and relaxed running arms.",
      execution: ["Take quick short steps lifting feet just above the floor.", "Roll actively midfoot-to-toe with crisp springy cadence."],
      keyTips: ["Keep steps light and rhythmic.", "Focus motion cleanly at the ankle joint."]
    },
    "Light Double-Leg Pogo Hops": {
      focusArea: "Calves", pattern: "pogo_hop", equipment: "Bodyweight",
      preparation: "Stand tall with soft knees, feet hip-width apart.",
      execution: ["Bounce lightly on the balls of both feet with short quiet contacts.", "Keep ankles springy and height modest—this is neural prep."],
      keyTips: ["Stay tall and avoid deep knee bends.", "Stop if you feel sharp Achilles tightness."]
    },
    "Arm Circles & Chest Openers": {
      focusArea: "Chest", pattern: "chest_openers", equipment: "Bodyweight",
      preparation: "Stand tall with relaxed jaw and shoulders.",
      execution: ["Perform 20s of smooth arm circles forward and back.", "Finish with 20s of alternating dynamic chest openers."],
      keyTips: ["Keep elbows soft and breathing easy.", "Don't lean back as arms sweep wide."]
    },
    "Cat-Cow & T-Spine Openers": {
      focusArea: "Back", pattern: "cat_cow_tspine", equipment: "Bodyweight",
      preparation: "Set up on hands and knees with wrists under shoulders, knees under hips, and neutral spine.",
      execution: ["Flow smoothly through 3–4 rounds of Cat-Cow (inhale arch belly down, exhale round spine high).", "Then place one hand behind your head and rotate elbow smoothly up toward the ceiling, alternating sides."],
      keyTips: ["Keep hips centered and square while rotating your upper back.", "Exhale softly into each thoracic opening."]
    },
    "Wrist Mobility Rocks": {
      focusArea: "Forearms", pattern: "wrist_rocks", equipment: "Bodyweight",
      preparation: "Kneel on all fours with palms planted flat directly under shoulders.",
      execution: ["Gently rock forward, backward, and side-to-side to load wrists smoothly.", "Flip fingers slightly outward and back toward knees for extra flexion mobility."],
      keyTips: ["Keep intensity mild and comfortable—never sharp pain.", "Spread fingers wide into the floor."]
    },
    "Light Scapular Push-Ups": {
      focusArea: "Chest", pattern: "scapular_pushup", equipment: "Bodyweight",
      preparation: "Hold a high plank (or kneeling plank) with elbows completely locked out.",
      execution: ["Let your chest sink gently between your arms by pinching shoulder blades together.", "Push the floor away firmly to spread shoulder blades apart into a slight upper-back dome."],
      keyTips: ["Elbows stay bone straight the entire time.", "Keep hips level and core tight."]
    },
    "Cat-Cow Mobility": {
      focusArea: "Core", pattern: "cat_cow", equipment: "Bodyweight",
      preparation: "Kneel on all fours with hands under shoulders and knees under hips.",
      execution: ["Slowly alternate arching (Cow) and rounding (Cat) your entire spine.", "Pair inhales with arching and exhales with rounding."],
      keyTips: ["Smooth rhythmic breathing is key.", "Keep neck following the curve gently."]
    },
    "Dead Bug Activation": {
      focusArea: "Core", pattern: "dead_bug", equipment: "Bodyweight",
      preparation: "Lie face up with knees bent 90° above hips, arms reaching straight up, lower back pressed flat.",
      execution: ["Slowly extend opposite arm and leg away while keeping zero gap under your lower back.", "Return smoothly and alternate sides."],
      keyTips: ["If lower back lifts off the mat, shorten how far your leg extends.", "Exhale slowly as you reach out."]
    },
    "Bird Dog Holds": {
      focusArea: "Core", pattern: "bird_dog", equipment: "Bodyweight",
      preparation: "Set up on hands and knees with a flat neutral back.",
      execution: ["Extend one arm straight forward and opposite leg straight back without rotating your hips.", "Hold 3s, return calmly, and switch sides."],
      keyTips: ["Imagine balancing a glass of water across your lower back.", "Keep neck aligned looking down at the mat."]
    },
    // Stretching / Cool-Down Drills
    "Doorway / Wall Chest Stretch": {
      focusArea: "Chest", pattern: "doorway_stretch", equipment: "Bodyweight",
      preparation: "Place your forearm or palm against a doorway or wall slightly above shoulder height.",
      execution: ["Gently step forward and rotate your chest slightly away until you feel a soft pec stretch.", "Hold calmly breathing deep into the ribcage, then switch sides halfway."],
      keyTips: ["Aim for mild tension (5/10), never sharp shoulder pain.", "Keep shoulders relaxed down."]
    },
    "Doorway Bicep & Chest Stretch": {
      focusArea: "Biceps", pattern: "doorway_stretch", equipment: "Bodyweight",
      preparation: "Stand sideways beside a doorway with palm flat behind you slightly below shoulder height and thumb pointing up.",
      execution: ["Slowly turn your chest away until a smooth stretch runs down your bicep and front shoulder.", "Hold calm slow breaths, then switch arms."],
      keyTips: ["Keep shoulder blade gently down away from ear.", "Ease off if you feel wrist/elbow pinch."]
    },
    "Child's Pose Reach": {
      focusArea: "Back", pattern: "childs_pose", equipment: "Bodyweight",
      preparation: "Kneel on the mat, sit hips back toward your heels, and reach arms far forward.",
      execution: ["Let your chest melt softly toward the floor as you exhale slowly.", "Walk fingertips slightly farther ahead to lengthen lats and shoulders."],
      keyTips: ["Inhale deeply into the back of your ribs.", "Widen knees if hips feel tight."]
    },
    "Behind-Back Chest Clasp": {
      focusArea: "Chest", pattern: "behind_chest_clasp", equipment: "Bodyweight",
      preparation: "Stand tall and interlace fingers lightly behind your lower back.",
      execution: ["Draw shoulder blades gently back and lift hands slightly away from your hips.", "Open your sternum forward and breathe slowly for the full hold."],
      keyTips: ["Keep your chin neutral—don't crane your head back.", "Relax your jaw and shoulders."]
    },
    "Lat Hang / Bar Decompression": {
      focusArea: "Back", pattern: "scapular_hang", equipment: "Pull-up Bar",
      preparation: "Hold a pull-up bar with relaxed hands (toes can stay lightly grounded for support).",
      execution: ["Allow shoulders to gently drift up toward ears while letting your spine decompress.", "Take slow nasal breaths as your lats release tension."],
      keyTips: ["Use partial foot support if grip feels spent after back day.", "Release softly when done."]
    },
    "Child's Pose Lateral Reach": {
      focusArea: "Back", pattern: "childs_pose", equipment: "Bodyweight",
      preparation: "Start in a comfortable Child's Pose with hips resting back on heels.",
      execution: ["Walk both hands far to the left and sink your right shoulder to stretch the right lat.", "Hold half the time, then walk smoothly to the right side."],
      keyTips: ["Breathe deeply into the stretched side ribcage.", "Keep hips anchored back."]
    },
    "Seated Spinal Twist": {
      focusArea: "Back", pattern: "seated_twist", equipment: "Bodyweight",
      preparation: "Sit tall with legs extended or crossed and spine lengthened upward.",
      execution: ["Place one hand behind you and gently rotate your chest toward that shoulder using the opposite hand on your thigh.", "Hold calmly breathing deep, then switch sides."],
      keyTips: ["Lengthen up on each inhale; deepen slightly on each exhale.", "Twist gently—never crank your neck."]
    },
    "Cross-Body Shoulder Stretch": {
      focusArea: "Shoulders", pattern: "cross_shoulder_stretch", equipment: "Bodyweight",
      preparation: "Stand or sit tall with relaxed posture.",
      execution: ["Draw one straight arm smoothly across your chest, hooking the opposite forearm lightly around your elbow/upper arm.", "Hold softly while keeping the stretched shoulder down, then switch sides."],
      keyTips: ["Never pull directly on the elbow joint.", "Keep your torso facing forward."]
    },
    "Overhead Tricep & Lat Stretch": {
      focusArea: "Triceps", pattern: "overhead_tricep_stretch", equipment: "Bodyweight",
      preparation: "Stand tall and reach one arm straight up, bending elbow so your hand rests lightly behind your upper back.",
      execution: ["Use the opposite hand to gently nudge your elbow backward and lightly tilt torso to the side.", "Hold calmly breathing deep, then switch arms."],
      keyTips: ["Keep ribs tucked down—don't arch lower back.", "Stretch to mild comfort only."]
    },
    "Reverse Tabletop Chest Open": {
      focusArea: "Shoulders", pattern: "reverse_tabletop", equipment: "Bodyweight",
      preparation: "Sit on the mat with knees bent and hands planted behind hips, fingers pointing comfortably outward or forward.",
      execution: ["Press through heels and palms to lift hips lightly while opening your chest and front deltoids.", "Hold calmly breathing smoothly, then lower slowly."],
      keyTips: ["Keep neck neutral—avoid dropping head far backward.", "Bend only within wrist comfort."]
    },
    "Kneeling Hip Flexor Stretch": {
      focusArea: "Quads", pattern: "hip_flexor_stretch", equipment: "Bodyweight",
      preparation: "Kneel on a padded surface in a half-kneeling stance with front foot flat and knee stacked over ankle.",
      execution: ["Gently tuck your tailbone under (squeeze back glute) until you feel a clean stretch down the front of your hip.", "Hold calmly without leaning far forward, then switch sides."],
      keyTips: ["Posterior pelvic tilt makes the stretch far more effective.", "Keep torso tall and relaxed."]
    },
    "Standing Quad Stretch": {
      focusArea: "Quads", pattern: "quad_stretch", equipment: "Bodyweight",
      preparation: "Stand tall holding a wall or rack lightly with one hand for steady balance.",
      execution: ["Bend your opposite knee and hold your ankle, gently drawing heel toward your glute.", "Keep knees aligned side-by-side and tuck pelvis slightly, then switch legs."],
      keyTips: ["Don't flare the bent knee outward or arch lower back.", "Take slow relaxed breaths."]
    },
    "Standing Hamstring Hinge": {
      focusArea: "Hamstrings", pattern: "hamstring_hinge", equipment: "Bodyweight",
      preparation: "Stand tall, extend one heel slightly ahead with toes lifted and knee softly unlocked.",
      execution: ["Hinge hips straight backward with a flat back until you feel a smooth hamstring stretch.", "Hold calmly breathing slow, then switch legs."],
      keyTips: ["Keep your spine flat—avoid rounding aggressively.", "Softly bend the supporting leg."]
    },
    "Figure-4 Glute Stretch": {
      focusArea: "Glutes", pattern: "figure4_stretch", equipment: "Bodyweight",
      preparation: "Lie on your back with knees bent; cross one ankle over the opposite thigh just above the knee.",
      execution: ["Gently draw the supporting thigh closer toward your chest with hands interlaced behind it.", "Hold smoothly while keeping shoulders and head relaxed on the mat, then switch sides."],
      keyTips: ["Flex the crossed foot lightly to protect the knee.", "Relax deeply on each exhale."]
    },
    "Wall Calf Stretch": {
      focusArea: "Calves", pattern: "wall_calf_stretch", equipment: "Bodyweight",
      preparation: "Stand facing a wall with palms braced and one leg stepped straight back.",
      execution: ["Press your back heel firmly down with a straight knee to stretch the upper calf.", "Switch legs halfway through the timer."],
      keyTips: ["Keep both feet pointing straight ahead.", "Breathe smoothly for the full hold."]
    },
    "Bent-Knee Soleus Wall Stretch": {
      focusArea: "Calves", pattern: "wall_calf_stretch", equipment: "Bodyweight",
      preparation: "Stand closer to a wall with palms braced and one foot stepped slightly behind the other.",
      execution: ["Keep the back heel glued flat while softly bending the back knee forward toward the wall.", "Feel a deep lower-calf/Achilles stretch, then switch legs."],
      keyTips: ["Avoid lifting the back heel.", "Essential stretch after running or pogo hops."]
    },
    "Doorway Pec & Delt Stretch": {
      focusArea: "Chest", pattern: "doorway_stretch", equipment: "Bodyweight",
      preparation: "Place arm lightly against a wall or doorframe at shoulder height.",
      execution: ["Turn torso gently away to open both pectorals and front delts.", "Hold calm slow breaths, then switch sides."],
      keyTips: ["Keep shoulders dropped away from ears.", "Ease off slightly if you feel tingling."]
    },
    "Cross-Body Rear Delt Stretch": {
      focusArea: "Shoulders", pattern: "cross_shoulder_stretch", equipment: "Bodyweight",
      preparation: "Sit or stand tall with core relaxed.",
      execution: ["Bring one arm gently across your chest and cradle it with the opposite forearm.", "Hold breathing slowly, then swap arms."],
      keyTips: ["Avoid twisting your torso.", "Keep stretched shoulder blade gently depressed."]
    },
    "Forearm & Wrist Flexor Stretch": {
      focusArea: "Forearms", pattern: "wrist_stretch", equipment: "Bodyweight",
      preparation: "Extend one arm straight forward at chest height with palm facing up.",
      execution: ["Use the opposite hand to gently draw fingers back toward your body until forearms stretch smoothly.", "Hold calmly, then flip palm down for extensors and switch hands."],
      keyTips: ["Apply gentle steady pressure only.", "Great after heavy pulling and grip work."]
    },
    "Child's Pose Overhead Stretch": {
      focusArea: "Back", pattern: "childs_pose", equipment: "Bodyweight",
      preparation: "Kneel comfortably on the mat and sit hips toward heels.",
      execution: ["Stretch arms far forward onto fingertips and let chest sink lightly down.", "Take slow diaphragmatic breaths to cool down the whole upper body."],
      keyTips: ["Hold calmly without straining shoulders.", "Let your heart rate drop smoothly."]
    },
    "Cobra / Seal Ab Stretch": {
      focusArea: "Core", pattern: "cobra_stretch", equipment: "Bodyweight",
      preparation: "Lie face down with palms planted beside your lower ribs and legs relaxed.",
      execution: ["Gently press chest upward while keeping hips resting on the floor.", "Breathe calmly into your stomach and ribs as your abs lengthen."],
      keyTips: ["Stop before any lower-back pinching.", "Drop to forearms for a gentler sphinx variation."]
    },
    "Child's Pose": {
      focusArea: "Back", pattern: "childs_pose", equipment: "Bodyweight",
      preparation: "Sit hips gently back onto heels from hands and knees.",
      execution: ["Rest forehead comfortably on the mat with arms long ahead or beside thighs.", "Breathe slowly and let your lower back completely relax."],
      keyTips: ["Inhale through nose, exhale longer through mouth.", "Feel tension melt with every breath."]
    },
    "Supine Knee-to-Chest Twist": {
      focusArea: "Core", pattern: "supine_twist", equipment: "Bodyweight",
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
      pattern: drill.pattern || g.pattern || (type === "warmup" ? "arm_circles" : "childs_pose"),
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

  // Round-robin combine warm-up or stretch drills across multiple focus areas
  // so every targeted muscle group is genuinely represented without bloating the session.
  function getCombinedDrillsForFocus(areas, phaseKey) {
    const rawList = Array.isArray(areas) && areas.length ? areas : ["Full Body"];
    const maxItems = phaseKey === "warmup" ? (rawList.length > 1 ? 6 : 5) : (rawList.length > 1 ? 5 : 4);
    const lists = rawList.map((a) =>
      phaseKey === "warmup" ? getWarmupForFocus(a) : getStretchesForFocus(a)
    );
    const seen = new Set();
    const out = [];
    let round = 0;
    while (out.length < maxItems) {
      let addedAny = false;
      for (const src of lists) {
        if (out.length >= maxItems) break;
        if (round < src.length) {
          const d = src[round];
          addedAny = true;
          if (!seen.has(d.name)) {
            seen.add(d.name);
            out.push(JSON.parse(JSON.stringify(d)));
          }
        }
      }
      if (!addedAny) break;
      round += 1;
    }
    return out;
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
      focusAreas: ["Chest", "Shoulders", "Triceps"],
      color: "#f97316",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      isFavorite: false,
      warmup: getCombinedDrillsForFocus(["Chest", "Shoulders", "Triceps"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Chest", "Shoulders", "Triceps"], "cooldown"),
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
      focusAreas: ["Back", "Shoulders", "Biceps"],
      color: "#38bdf8",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      isFavorite: false,
      warmup: getCombinedDrillsForFocus(["Back", "Shoulders", "Biceps"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Back", "Shoulders", "Biceps"], "cooldown"),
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
      focusAreas: ["Shoulders", "Triceps", "Back"],
      color: "#a855f7",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      isFavorite: false,
      warmup: getCombinedDrillsForFocus(["Shoulders", "Triceps", "Back"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Shoulders", "Triceps", "Back"], "cooldown"),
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
      focusAreas: ["Quads", "Hamstrings", "Glutes", "Calves"],
      color: "#22c55e",
      difficulty: "medium",
      restBetweenExSec: 120,
      isDefault: true,
      isFavorite: false,
      warmup: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Glutes", "Calves"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Glutes", "Calves"], "cooldown"),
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
      focus: "Chest",
      focusAreas: ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Core"],
      color: "#a3e635",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: true,
      isFavorite: false,
      warmup: getCombinedDrillsForFocus(["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Core"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Core"], "cooldown"),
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
      if (!pool.length) {
        pool = allExercises.filter(
          (e) => e.focusArea === slot.focusArea && profile.allowed.includes(e.difficulty)
        );
      }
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

  function suggestDifficulty({ deadliftKg = 0, pushups = 0, pullups = null, run5kMin = 0 } = {}) {
    const dl = Number(deadliftKg) || 0;
    const pu = Number(pushups) || 0;
    const hasPull = pullups !== "" && pullups !== null && pullups !== undefined && !isNaN(Number(pullups));
    const pl = hasPull ? Number(pullups) : null;
    const r5 = Number(run5kMin) || 0;

    // 1. Gym level (Deadlift benchmark)
    let gymLevel = null;
    let gymDetail = "";
    if (dl > 0) {
      gymLevel = dl >= 120 ? "hard" : dl >= 70 ? "medium" : "easy";
      gymDetail = `${dl} kg DL`;
    }

    // 2. Calisthenics level (Push-Ups & Pull-Ups benchmarks)
    const calisScores = [];
    const calisParts = [];
    if (pu > 0) {
      calisScores.push(pu >= 30 ? 3 : pu >= 15 ? 2 : 1);
      calisParts.push(`${pu} push`);
    }
    if (hasPull) {
      calisScores.push(pl >= 12 ? 3 : pl >= 5 ? 2 : 1);
      calisParts.push(`${pl} pull`);
    }
    let calisLevel = null;
    let calisDetail = "";
    if (calisScores.length) {
      const avgC = calisScores.reduce((a, b) => a + b, 0) / calisScores.length;
      calisLevel = avgC >= 2.5 ? "hard" : avgC >= 1.5 ? "medium" : "easy";
      calisDetail = calisParts.join(" · ");
    }

    // 3. Running level (5K time benchmark)
    let runLevel = null;
    let runDetail = "";
    if (r5 > 0) {
      runLevel = r5 <= 22 ? "hard" : r5 <= 29 ? "medium" : "easy";
      const kph = Math.round((300 / r5) * 10) / 10;
      runDetail = `5K ${r5}m (${kph} kph)`;
    }

    const activeScores = [gymLevel, calisLevel, runLevel]
      .filter(Boolean)
      .map((lv) => (lv === "hard" ? 3 : lv === "medium" ? 2 : 1));
    const overallLevel = !activeScores.length
      ? "medium"
      : activeScores.reduce((a, b) => a + b, 0) / activeScores.length >= 2.4
        ? "hard"
        : activeScores.reduce((a, b) => a + b, 0) / activeScores.length >= 1.55
          ? "medium"
          : "easy";

    const levels = {
      gym: gymLevel || overallLevel,
      calisthenics: calisLevel || overallLevel,
      running: runLevel || overallLevel,
    };
    const explicit = {
      gym: gymLevel,
      calisthenics: calisLevel,
      running: runLevel,
    };
    const details = {
      gym: gymDetail,
      calisthenics: calisDetail,
      running: runDetail,
    };
    const reasons = [gymDetail && `Gym: ${levels.gym}`, calisDetail && `Calis: ${levels.calisthenics}`, runDetail && `Run: ${levels.running}`].filter(Boolean);
    return {
      level: overallLevel,
      levels,
      explicit,
      details,
      reason: reasons.length ? reasons.join(" • ") : "Using balanced Intermediate defaults.",
    };
  }

  function autoPrescribeSessionExercises(exercises, allExercisesList, opts = {}) {
    const prof = opts.fitnessProfile || {};
    const goal = opts.goal || "recomp"; // cutting | recomp | maintenance | lean_bulk
    const adv = suggestDifficulty({
      deadliftKg: prof.deadliftKg,
      pushups: prof.pushups,
      pullups: prof.pullups === "" ? null : prof.pullups,
      run5kMin: prof.run5kMin,
    });
    const ov = opts.overrideLevel || null; // optional explicit "easy" | "medium" | "hard"
    const lvGym = ov || adv.levels.gym || "medium";
    const lvCalis = ov || adv.levels.calisthenics || "medium";
    const lvRun = ov || adv.levels.running || "medium";

    const exMap = new Map((allExercisesList || []).map((e) => [e.id, e]));
    const r5 = Number(prof.run5kMin) || 0;
    const base5kKph = r5 > 0 ? Math.max(6.5, Math.min(20, 300 / r5)) : lvRun === "hard" ? 13.5 : lvRun === "easy" ? 9.5 : 11.5;
    const puMax = Number(prof.pushups) || 0;
    const hasPull = prof.pullups !== "" && prof.pullups !== null && prof.pullups !== undefined && !isNaN(Number(prof.pullups));
    const pullMax = hasPull ? Number(prof.pullups) : null;

    const roundHalf = (v) => Math.round(v * 2) / 2;
    const round15 = (s) => Math.max(30, Math.round(s / 15) * 15);

    const tuned = (exercises || []).map((raw) => {
      const cfg = JSON.parse(JSON.stringify(raw));
      const ex = exMap.get(cfg.exerciseId);
      const id = String(cfg.exerciseId || "").toLowerCase();
      const name = String((ex && ex.name) || id).toLowerCase();
      const isRun = Boolean(
        (ex && (ex.category === "cardio" || /treadmill|run|sprint|walk|jog|strides|hill/.test(id + " " + name))) ||
          /treadmill|run|sprint|strides|hill/.test(id)
      );
      const isCalis = Boolean(ex && ex.category === "calisthenics" && !isRun);
      const isTimer = Boolean(ex && ex.countType === "timer");

      if (isRun) {
        const isInterval = /interval|sprint|strides|hill/.test(id + " " + name);
        const isTempo = /tempo|threshold/.test(id + " " + name);
        const isWalk = /walk/.test(id + " " + name);
        if (isWalk) {
          cfg.sets = 1;
          cfg.targetSec = lvRun === "hard" ? 1200 : lvRun === "easy" ? 600 : 900;
          cfg.targetSpeedKph = lvRun === "hard" ? 5.5 : 5.0;
          if (/incline/.test(id)) cfg.targetInclinePct = lvRun === "hard" ? 12 : lvRun === "easy" ? 6 : 9;
          cfg.restSec = 60;
        } else if (isInterval) {
          cfg.sets = lvRun === "hard" ? 8 : lvRun === "easy" ? 4 : 6;
          cfg.targetSec = /strides/.test(id) ? 20 : lvRun === "hard" ? 45 : 30;
          cfg.targetSpeedKph = roundHalf(Math.min(20, base5kKph * (/strides/.test(id) ? 1.15 : 1.08)));
          cfg.restSec = lvRun === "hard" ? 60 : 75;
        } else if (isTempo) {
          cfg.sets = 1;
          cfg.targetSec = lvRun === "hard" ? 1500 : lvRun === "easy" ? 900 : 1200;
          cfg.targetSpeedKph = roundHalf(Math.max(7.0, base5kKph * 0.92));
          cfg.restSec = 90;
        } else {
          // Easy / Zone 2 / Long run
          cfg.sets = 1;
          const baseMin = goal === "cutting" ? 30 : 25;
          const durMin = lvRun === "hard" ? baseMin + 15 : lvRun === "easy" ? Math.max(15, baseMin - 10) : baseMin;
          cfg.targetSec = durMin * 60;
          cfg.targetSpeedKph = roundHalf(Math.max(6.5, base5kKph * 0.78));
          cfg.restSec = 60;
        }
        return cfg;
      }

      if (isTimer) {
        const lv = isCalis ? lvCalis : lvGym;
        cfg.sets = lv === "hard" ? 4 : lv === "easy" ? 2 : 3;
        cfg.targetSec = lv === "hard" ? 60 : lv === "easy" ? 30 : 45;
        cfg.restSec = 45;
        return cfg;
      }

      if (isCalis) {
        const isPullMove = /pull-up|chin-up|muscle-up|row/.test(id + " " + name);
        const isPushMove = /push-up|dip|handstand/.test(id + " " + name);
        let sets = lvCalis === "hard" ? 4 : lvCalis === "easy" ? 3 : 3;
        if (goal === "lean_bulk" && lvCalis !== "easy") sets = Math.min(5, sets + 1);
        let reps = lvCalis === "hard" ? 12 : lvCalis === "easy" ? 8 : 10;
        if (isPullMove && hasPull) {
          reps = pullMax <= 2 ? 4 : Math.max(4, Math.min(15, Math.round(pullMax * 0.65)));
        } else if (isPushMove && puMax > 0) {
          reps = Math.max(6, Math.min(25, Math.round(puMax * 0.65)));
        }
        if (goal === "cutting") reps = Math.max(5, reps - 1);
        cfg.sets = sets;
        cfg.targetReps = reps;
        cfg.restSec = lvCalis === "hard" ? 105 : lvCalis === "easy" ? 60 : 90;
        if (Array.isArray(cfg.setReps)) {
          cfg.setReps = Array.from({ length: sets }, () => reps);
        }
        if (Array.isArray(cfg.setWeights)) {
          const base = Number(cfg.targetWeight) || 0;
          cfg.setWeights = Array.from({ length: sets }, (_, i) => cfg.setWeights[i] ?? base);
        }
        return cfg;
      }

      // Gym Strength / Hypertrophy
      const isCompound = /barbell|squat|deadlift|press|row|lunge|thrust|dip|pull/.test(id + " " + name) && !/curl|extension|fly|raise|calf|shrug|kickback/.test(id + " " + name);
      let sets = isCompound ? 4 : 3;
      if (lvGym === "easy") sets = Math.max(2, sets - 1);
      else if (lvGym === "hard" && isCompound) sets = 5;
      if (goal === "cutting") sets = Math.max(2, Math.min(3, sets));
      else if (goal === "lean_bulk" && lvGym !== "easy") sets = Math.min(5, isCompound ? Math.max(4, sets) : sets);

      let reps = isCompound ? 8 : 12;
      if (goal === "lean_bulk") reps = isCompound ? 8 : 12;
      else if (goal === "cutting") reps = isCompound ? 6 : 10;
      else if (goal === "maintenance") reps = isCompound ? 8 : 10;
      if (lvGym === "easy") reps += 2;
      else if (lvGym === "hard" && isCompound) reps = Math.max(5, reps - 2);

      const restSec = round15(
        isCompound
          ? lvGym === "hard" || goal === "cutting"
            ? 120
            : lvGym === "easy"
              ? 75
              : 90
          : lvGym === "easy"
            ? 45
            : 60
      );

      cfg.sets = sets;
      cfg.targetReps = reps;
      cfg.restSec = restSec;
      if (Array.isArray(cfg.setReps)) {
        cfg.setReps = Array.from({ length: sets }, () => reps);
      }
      if (Array.isArray(cfg.setWeights)) {
        const base = Number(cfg.targetWeight) || 0;
        cfg.setWeights = Array.from({ length: sets }, (_, i) => cfg.setWeights[i] ?? base);
      }
      return cfg;
    });

    const restBetweenExSec = lvGym === "hard" ? 120 : lvGym === "easy" ? 75 : 90;
    return {
      exercises: tuned,
      restBetweenExSec,
      levels: { gym: lvGym, calisthenics: lvCalis, running: lvRun },
      goal,
    };
  }

  // Hybrid, Running & Calisthenics Session Templates (selectable in Templates & Onboarding)
  const HYBRID_TEMPLATES = [
    {
      id: "tpl-calis-upper",
      name: "Calisthenics Upper & Skill",
      description: "Bodyweight pulling, dips, vertical push & core isometric control (supports +kg / assisted).",
      focus: "Upper Body",
      focusAreas: ["Back", "Chest", "Shoulders", "Core"],
      discipline: "calisthenics",
      color: "#06b6d4",
      difficulty: "medium",
      restBetweenExSec: 90,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Back", "Chest", "Shoulders", "Core"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Back", "Chest", "Shoulders", "Core"], "cooldown"),
      exercises: [
        { exerciseId: "pull-up", sets: 4, targetReps: 8, targetWeight: 0, restSec: 90 },
        { exerciseId: "chest-dip", sets: 4, targetReps: 10, targetWeight: 0, restSec: 90 },
        { exerciseId: "pike-push-up", sets: 3, targetReps: 10, targetWeight: 0, restSec: 75 },
        { exerciseId: "chin-up", sets: 3, targetReps: 8, targetWeight: 0, restSec: 75 },
        { exerciseId: "diamond-push-up", sets: 3, targetReps: 12, targetWeight: 0, restSec: 60 },
        { exerciseId: "parallel-bar-l-sit-hold", sets: 3, targetSec: 25, targetWeight: 0, restSec: 60 },
      ],
    },
    {
      id: "tpl-zone2-run",
      name: "Zone 2 Easy Run & Strides",
      description: "Aerobic base building plus 4 short neuromuscular strides and bar decompression.",
      focus: "Full Body",
      focusAreas: ["Quads", "Hamstrings", "Calves"],
      discipline: "running",
      color: "#22c55e",
      difficulty: "medium",
      restBetweenExSec: 60,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "cooldown"),
      exercises: [
        { exerciseId: "easy-recovery-run", sets: 1, targetSec: 1800, targetSpeedKph: 9.0, restSec: 60 },
        { exerciseId: "running-strides", sets: 4, targetSec: 20, targetSpeedKph: 15.0, restSec: 60 },
        { exerciseId: "dead-hang", sets: 2, targetSec: 45, targetWeight: 0, restSec: 45 },
      ],
    },
    {
      id: "tpl-tempo-run",
      name: "Threshold Tempo & Core",
      description: "Lactate-threshold tempo run paired with incline recovery walk and hanging core.",
      focus: "Full Body",
      focusAreas: ["Quads", "Calves", "Core"],
      discipline: "running",
      color: "#eab308",
      difficulty: "hard",
      restBetweenExSec: 90,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Quads", "Calves", "Core"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Quads", "Calves", "Core"], "cooldown"),
      exercises: [
        { exerciseId: "tempo-run", sets: 1, targetSec: 1200, targetSpeedKph: 11.5, restSec: 90 },
        { exerciseId: "treadmill-incline-walk", sets: 1, targetSec: 600, targetSpeedKph: 5.0, targetInclinePct: 8, restSec: 60 },
        { exerciseId: "hanging-knee-raise", sets: 3, targetReps: 12, targetWeight: 0, restSec: 60 },
      ],
    },
    {
      id: "tpl-5k-intervals",
      name: "5K Speed Intervals (VO₂max)",
      description: "Warm-up jog, 6 fast sprint intervals for 5K speed, and cool-down stride mechanics.",
      focus: "Full Body",
      focusAreas: ["Quads", "Hamstrings", "Calves"],
      discipline: "running",
      color: "#38bdf8",
      difficulty: "hard",
      restBetweenExSec: 60,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "cooldown"),
      exercises: [
        { exerciseId: "easy-recovery-run", sets: 1, targetSec: 600, targetSpeedKph: 9.0, restSec: 60 },
        { exerciseId: "treadmill-sprint-intervals", sets: 6, targetSec: 45, targetSpeedKph: 14.0, targetInclinePct: 1, restSec: 60 },
        { exerciseId: "treadmill-easy-walk", sets: 1, targetSec: 300, targetSpeedKph: 5.0, targetInclinePct: 1, restSec: 45 },
      ],
    },
    {
      id: "tpl-long-run",
      name: "Long Endurance Run & Ankle Prep",
      description: "Steady aerobic endurance run with single-leg knee drive and shin resilience.",
      focus: "Full Body",
      focusAreas: ["Quads", "Hamstrings", "Calves"],
      discipline: "running",
      color: "#10b981",
      difficulty: "medium",
      restBetweenExSec: 60,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Quads", "Hamstrings", "Calves"], "cooldown"),
      exercises: [
        { exerciseId: "outdoor-easy-run", sets: 1, targetSec: 2700, targetSpeedKph: 9.2, restSec: 60 },
        { exerciseId: "tibialis-anterior-wall-raise", sets: 2, targetReps: 20, targetWeight: 0, restSec: 45 },
        { exerciseId: "single-leg-balance-knee-drive", sets: 2, targetReps: 12, targetWeight: 0, restSec: 45 },
      ],
    },
    {
      id: "tpl-hill-sprints",
      name: "Hill Sprints & Running Power",
      description: "Explosive uphill strides paired with elastic pogo hops for strong running economy.",
      focus: "Full Body",
      focusAreas: ["Glutes", "Quads", "Calves"],
      discipline: "running",
      color: "#f97316",
      difficulty: "hard",
      restBetweenExSec: 75,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Glutes", "Quads", "Calves"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Glutes", "Quads", "Calves"], "cooldown"),
      exercises: [
        { exerciseId: "hill-sprints", sets: 6, targetSec: 20, targetSpeedKph: 13.5, restSec: 75 },
        { exerciseId: "single-leg-pogo-hops", sets: 3, targetReps: 15, targetWeight: 0, restSec: 60 },
        { exerciseId: "forearm-plank", sets: 3, targetSec: 45, targetWeight: 0, restSec: 45 },
      ],
    },
    {
      id: "tpl-hybrid-cond",
      name: "Hybrid Conditioning & Core",
      description: "Athletic engine builder mixing kettlebell hinge power, HIIT sprints, burpees & heavy core.",
      focus: "Full Body",
      focusAreas: ["Full Body", "Core", "Glutes"],
      discipline: "hybrid",
      color: "#f43f5e",
      difficulty: "hard",
      restBetweenExSec: 75,
      isDefault: false,
      isFavorite: false,
      templateGroup: "hybrid",
      warmup: getCombinedDrillsForFocus(["Full Body", "Core"], "warmup"),
      cooldown: getCombinedDrillsForFocus(["Full Body", "Core"], "cooldown"),
      exercises: [
        { exerciseId: "kettlebell-swing", sets: 4, targetReps: 15, targetWeight: 16, restSec: 60 },
        { exerciseId: "treadmill-sprint-intervals", sets: 6, targetSec: 30, targetSpeedKph: 14.0, targetInclinePct: 1, restSec: 60 },
        { exerciseId: "burpee", sets: 3, targetReps: 12, targetWeight: 0, restSec: 60 },
        { exerciseId: "hanging-leg-raise", sets: 3, targetReps: 10, targetWeight: 0, restSec: 60 },
        { exerciseId: "forearm-plank", sets: 3, targetSec: 60, targetWeight: 0, restSec: 45 },
      ],
    },
  ];

  const PLAN_PRESETS = {
    gym: {
      name: "Balanced 5-Day Gym Split",
      name_vi: "Lịch Gym 5 buổi cân bằng",
      goal: "Build strength & muscle across all major groups",
      requiredTemplates: [],
      schedule: { 0: [], 1: ["sess-chest"], 2: ["sess-back"], 3: ["sess-lower"], 4: ["sess-shoulders"], 5: ["sess-upper"], 6: [] },
    },
    hybrid: {
      name: "Hybrid Athlete (Gym + Run + Calis)",
      name_vi: "Lịch Hybrid (Gym + Chạy bộ + Calis)",
      goal: "Combine heavy strength, calisthenics skill & aerobic/threshold running",
      requiredTemplates: ["tpl-zone2-run", "tpl-calis-upper", "tpl-tempo-run"],
      schedule: { 0: [], 1: ["sess-upper"], 2: ["tpl-zone2-run"], 3: ["sess-lower"], 4: ["tpl-calis-upper"], 5: ["tpl-tempo-run"], 6: [] },
    },
    calisthenics: {
      name: "Calisthenics & Lower Strength",
      name_vi: "Calisthenics & Thân dưới",
      goal: "Master bodyweight strength, dips, pull-ups & explosive legs",
      requiredTemplates: ["tpl-calis-upper", "tpl-hybrid-cond"],
      schedule: { 0: [], 1: ["tpl-calis-upper"], 2: ["sess-lower"], 3: [], 4: ["tpl-calis-upper"], 5: ["tpl-hybrid-cond"], 6: [] },
    },
    running: {
      name: "Runner Strength & Mileage",
      name_vi: "Chạy bộ & Bổ trợ sức mạnh",
      goal: "Build running pace, Zone 2 endurance & injury-proof legs/core",
      requiredTemplates: ["tpl-zone2-run", "tpl-tempo-run", "tpl-hybrid-cond"],
      schedule: { 0: [], 1: ["tpl-zone2-run"], 2: ["sess-lower"], 3: ["tpl-tempo-run"], 4: ["sess-upper"], 5: [], 6: ["tpl-zone2-run"] },
    },
  };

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

  // Calisthenics Skill Progression Ladders
  const CALIS_SKILL_TREES = [
    {
      id: "tree-pull",
      title: "Pull-Up → Bar Muscle-Up",
      title_vi: "Kéo xà → Bar Muscle-Up",
      icon: "🏋️",
      color: "#38bdf8",
      steps: [
        { exerciseId: "negative-pull-up", goal: "3×5 slow eccentrics" },
        { exerciseId: "pull-up", goal: "3×8 strict" },
        { exerciseId: "chin-up", goal: "3×10 strict" },
        { exerciseId: "neutral-grip-pull-up", goal: "3×10 chest-to-bar" },
        { exerciseId: "bar-muscle-up", goal: "Clean transition" },
      ],
    },
    {
      id: "tree-push",
      title: "Push-Up → Handstand Push-Up",
      title_vi: "Chống đẩy → Handstand Push-Up",
      icon: "🤸",
      color: "#f97316",
      steps: [
        { exerciseId: "incline-push-up", goal: "3×15 clean" },
        { exerciseId: "standard-push-up", goal: "3×20 full ROM" },
        { exerciseId: "diamond-push-up", goal: "3×12 strict" },
        { exerciseId: "pike-push-up", goal: "3×10 deep" },
        { exerciseId: "wall-assisted-handstand-push-up", goal: "3×5 controlled" },
      ],
    },
    {
      id: "tree-dip",
      title: "Dip Strength Mastery",
      title_vi: "Lộ trình Xà kép (Dip)",
      icon: "💪",
      color: "#a855f7",
      steps: [
        { exerciseId: "bench-dip", goal: "3×15 clean" },
        { exerciseId: "parallel-bar-tricep-dip", goal: "3×10 full depth" },
        { exerciseId: "chest-dip", goal: "3×12 or +10 kg" },
      ],
    },
    {
      id: "tree-core",
      title: "Core → Parallel Bar L-Sit",
      title_vi: "Core → Giữ L-Sit trên xà",
      icon: "🔥",
      color: "#22c55e",
      steps: [
        { exerciseId: "forearm-plank", goal: "60s hollow" },
        { exerciseId: "hanging-knee-raise", goal: "3×15 controlled" },
        { exerciseId: "hanging-leg-raise", goal: "3×10 toes-to-bar" },
        { exerciseId: "parallel-bar-l-sit-hold", goal: "20s straight legs" },
      ],
    },
    {
      id: "tree-leg",
      title: "Single-Leg → Pistol Squat",
      title_vi: "Chân đơn → Pistol Squat",
      icon: "🦵",
      color: "#eab308",
      steps: [
        { exerciseId: "bodyweight-walking-lunge", goal: "3×16/leg" },
        { exerciseId: "bulgarian-split-squat-dumbbell", goal: "3×10/leg" },
        { exerciseId: "pistol-squat", goal: "3×5/leg unassisted" },
      ],
    },
  ];

  window.FitDefaults = {
    DEFAULT_SESSIONS,
    HYBRID_TEMPLATES,
    PLAN_PRESETS,
    CALIS_SKILL_TREES,
    DIFF_PROFILES,
    DEFAULT_PLANS,
    ALL_WARMUPS,
    ALL_STRETCHES,
    enrichDrill,
    getWarmupForFocus,
    getStretchesForFocus,
    getCombinedDrillsForFocus,
    regenerateSessionExercises,
    suggestDifficulty,
    autoPrescribeSessionExercises,
    createDemoHistory,
  };
})();
