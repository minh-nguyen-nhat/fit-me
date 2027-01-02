# Changelog

All notable changes to **Fit Me** are documented in this file.

## v161–v165 — 2027-01-02 (`fix/ios-iphone18-pro-polish`)
### Fixed & Added (iPhone & Samsung Cross-Device Mobile Polish)
- **Dynamic Island Safe-Area, 120Hz Scroll & Zero Horizontal Scroll (`styles.css`, `manifest.json`)**: added `env(safe-area-inset-top/left/right/bottom)` across `.app-header`, `.wo-header`, `.wo-body`, `.modal-root`, `.modal-sheet`, and `.guided-sheet`; removed `background-attachment: fixed` for smooth 120Hz ProMotion & Galaxy AMOLED scrolling; locked `overscroll-behavior: none` / `contain` to prevent accidental pull-to-refresh mid-workout; added `user-select: none` on UI buttons, `16px` focus-zoom-free inputs, compact `360px` Samsung Galaxy S-series layout guards, and dark `#0b0f17` PWA `theme_color` with separated `any`/`maskable` icons.
- **iOS Safari & Home Screen PWA Strava OAuth Handoff (`js/strava-sync.js`)**: resolved iOS standalone PWA `localStorage` partitioning between Safari/`SFSafariViewController` and the Home Screen app using `state=fitme_strava_v1_ios_pwa`, a 1-tap `📋 Copy Connection Code` (`fitme-strava-v1:...`) overlay after Safari authorization, a 1-tap `📋 Paste & Connect` importer inside the Home Screen PWA, and visible error diagnostics.
- **Background Timers, First-Touch Audio Unlock, Lock Screen Progress & SW Notifications (`js/audio.js`, `js/app.js`, `sw.js`)**: converted all 5 workout timers (Rest, Hands-Free Interval, Hands-Free Single Set, Guided Warm-Up/Stretch, and Single Drill) to wall-clock `endsAt` timestamps with carry-over catch-up on `visibilitychange` / `pageshow` / `focus`; unlocked `AudioContext` on first touch for iOS Safari; added silent looping PCM `<audio playsinline>` keepalive + `navigator.mediaSession` Lock Screen/Android shade progress + iOS 16.4+ / Android PWA Service Worker notifications (`Settings → Background Timer Alerts`).
- **Athletic Timer Audio & 5s Urgent Countdown (`js/audio.js`, `js/app.js`)**: redesigned timer cues with rhythmic stopwatch ticks while running (`playRunTick`), escalating 5-4-3-2-1 urgent countdowns (rising pitch + rapid double-pulse & vibration at 2s/1s) across all 5 timers, punchy HIIT/boxing bell start cue (`playGo`), and a 1-tap `🔊` preview button in `Settings → Timer Chimes`.
- **Hands-Free End-of-Exercise Transition Rest & Samsung Back Gesture (`js/app.js`)**: finishing a Hands-Free Running/Timed/Interval exercise or Guided Warm-Up now auto-collapses the finished exercise, expands the next exercise, and launches the transition rest timer (`computeUpNext` → `startRestTimer`); Android/Samsung Hardware Back gesture cleanly exits Hands-Free Interval and Single-Set timers before minimizing the workout.
- **Clear Rest Pills (`⏱ Nghỉ set` / `⏱ Nghỉ giữa bài`), Per-Exercise `KG ⇄ LB` + LB Plate Calculator (`js/storage.js`, `js/firebase-sync.js`, `js/app.js`, `styles.css`)**: aligned all rest/history/note pills with left SVG icons, dashed picker borders, and right chevrons (`⌄`); added 1-tap **"Also apply to all exercises' sets"** in the duration picker; added per-exercise `KG ⇄ LB` switches (synced via `state.exerciseUnits`) with automatic `45lb` bar & LB plate calculations; replaced confusing `± +Weight` numpad button with clear **`+ Đeo tạ | − Trợ lực`** (`+ Weighted | − Assisted`) segmented controls.
- **Full EN / VI Bilingual Coverage & Quieter Native UX (`js/i18n.js`, `js/guides-i18n-vi.js`, `js/app.js`, `js/health-hub.js`)**: expanded `MutationObserver` to all dynamic overlays, translated all 108/108 warm-up/stretch drill tips & 200+ UI/numpad strings, fixed `.guided-thumb` spacing during Stretch/Warm-Up, and removed 79 redundant UI-echo toast popups.

## v160 — 2027-01-02 (`feat/strava-resync-dedup`)
### Added
- **Zero-Duplicate Strava Verification & `↻ Re-sync` (`js/strava-sync.js`, `scripts/strava-worker.js`, `js/app.js`)**:
  - Added `GET /activities/:id` proxy route and `checkWorkoutStravaStatus()` — expanding a Strava-synced workout in `Report → History` automatically checks whether the activity still exists on Strava (cached 45s to protect rate limits). If you deleted it on Strava, Fit Me clears the stale link and switches straight back to **`Sync Strava`**.
  - Added **`↻ Re-sync`** for older text-log Gym/Calis/Cardio workouts (`stravaActivityId && !stravaStructured`) with 3-layer duplicate prevention: live Strava existence check, `±2 min` activity window dedup before every upload, and in-flight lock. If the old activity still exists on Strava, Re-sync blocks upload and guides you to delete it on Strava first.

## v157–v158 — 2027-01-02 (`feat/strava-structured-exercises`)
### Added
- **Structured Strava Exercise Sync (`js/strava-exercise-map.js`, `js/strava-sync.js`, `scripts/strava-worker.js`)**: Gym, Calisthenics, and strength-dominant Hybrid workouts now upload via Strava's official Strength Training JSON format (`POST /api/v3/uploads`, `data_type=json`, `version: "1.0"`) with automatic upload status polling (`GET /api/v3/uploads/:id`) so Strava natively creates structured exercises with per-set `exercise_type`, `repetitions`, `weight` (kg), `duration` (sec), `distance` (m), and `start_time` instead of text-only descriptions.
- **Verified 322-Exercise Strava Catalog Map (`js/strava-exercise-map.js`)**: maps **299 / 322** curated Fit Me exercises to verified official Strava `exercise_type` enums (out of Strava's 656 official enums, including Strava synonyms such as `SERRATUS_SHRUG` / `SCAPULAR_RETRACTION`, weight-aware variants for weighted/assisted chin-ups & dips, plus 51 common gym/calis aliases for user-created custom exercises), while cleanly recording the **23** truly absent exercises in the activity description and mapping standalone Elliptical / Stationary Bike workouts to native `Elliptical` / `VirtualRide` sport types.
- **Cloudflare Worker `/uploads` Proxy & Graceful Fallback (`scripts/strava-worker.js`, `js/strava-sync.js`)**: added `POST /uploads` (multipart forwarding) and `GET /uploads/:id` polling routes to the Cloudflare Worker proxy, with duplicate-upload recovery, resumable `stravaUploadId` polling, and automatic fallback to `POST /activities` if an older worker proxy hasn't been redeployed yet.

### Fixed & Changed
- **Protect Customized Sessions on Difficulty Change (`js/app.js`, `js/default-data.js`)**: saving edits in Session Builder marks the session as customized; switching `Easy / Medium / Hard` on a customized session now prompts to either **Keep My Sets, Reps & Weights** (label only) or **Auto-Adjust Sets & Reps** (preserving exercises & weights), `Apply to All Sessions` skips customized sessions, and `↻ Swap` asks confirmation before replacing custom exercises.
- **Simplified Google Cloud Sync & Clearer Strava Copy (`js/app.js`, `js/firebase-sync.js`, `js/strava-sync.js`, `js/i18n.js`)**: replaced separate `↑ Push Now` / `↓ Pull Cloud` buttons with a single smart 2-way `↻ Sync` button (`syncNow()`), removed device-specific "Samsung Health / Watch" wording from Strava modal in favor of clear Fit Me ↔ Strava 2-way sync copy, clarified Google Cloud Sync vs Strava Sync roles, and made JSON Import sync to cloud + Reset All Data warn when signed in to Google.

## v156 — 2027-01-01 (`feat/strava-2way-sync-bodymap`)
### Added
- **2-Way Strava Sync for Samsung Health / Watch Runners (`js/strava-sync.js`, `scripts/strava-worker.js`)**: upgraded OAuth scope to `read,activity:read_all,activity:write` and added `GET /activities` proxy support so Fit Me automatically pulls recent Strava `Run` / `TrailRun` / `VirtualRun` / `Walk` sessions (recorded via Samsung Health → Health Sync, Garmin, or Apple Watch), auto-checks off matching scheduled running sessions (`✓ Finished`) on `Plan`, updates `Running Mileage` & shoe wear, and tags entries with `from Strava` (never re-uploading them back).
- **Strava-Style Post-Workout Muscle Heat Body Map & 1-Tap PNG Card (`js/body-map.js`, `js/app.js`, `styles.css`)**: renders a compact Front + Back anatomical Muscle Heat Body Map (`🔥 Muscles Worked Today`, Strava coral-orange `#fc4c02` / amber palette, with Upper Traps synced to `Back`) right inside `Workout Complete!`, plus 1-tap `📸 Save Card` / `📸 Card` (in `Workout Complete!` and `Report → History`) exporting a crisp 1080×1350 dark PNG card ready to share or attach on Strava.

### Changed
- **Zero-Conflict Strava Activity Mapping & Watch Mode (`js/strava-sync.js`, `js/health-hub.js`)**: uses exact `distanceKm * 1000` (eliminating speed rounding drift), classifies pure incline walks as `Walk` (`trainer: 1`), classifies run-dominant Hybrid workouts (≥ 50% time or ≥ 2 km running, e.g. `Threshold Tempo & Core`) as `Run` so Strava counts running mileage while keeping full exercise sets & `🎯 Muscles` in `description`, skips re-uploading `.gpx` imports, and adds `Auto-pull Strava runs` + `Skip pushing Outdoor Runs (Watch mode)` toggles in `Strava 2-Way Sync` Settings.

## v155 — 2027-01-01 (`feat/strava-samsung-health-sync`)
### Added
- **Strava 1-Time OAuth & Automatic Post-Workout Sync (`js/strava-sync.js`)**: connect Strava once (`read,activity:write`) to store a device-local `refresh_token` (`localStorage` only — never synced to Firestore) and silently renew expired 6-hour `access_token`s in the background without ever re-prompting for permission.
- **Smart Activity Mapping & Offline Retry Queue**: automatically maps completed workouts and Outdoor Runs to Strava `Run` (with distance in meters and `trainer: 1` for treadmill), `WeightTraining` (gym/hybrid), or `Workout` (calisthenics) with full set/volume/`BW+kg`/RPE/pace descriptions, live upload status inside `Workout Complete!`, duplicate upload prevention (`stravaActivityId`), automatic offline queuing (`stravaPending`) with `online` auto-retry, and `Strava ✓` / `Sync Strava` controls in `Report → History`.
- **Stateless Cloudflare Worker Proxy (`scripts/strava-worker.js`) & CI/CD Config Injection**: keeps `STRAVA_CLIENT_SECRET` 100% server-side on Cloudflare Workers Free Tier; updated `.github/workflows/deploy-pages.yml` and `.github/workflows/deploy-staging.yml` to inject `STRAVA_CLIENT_ID` and `STRAVA_PROXY_URL` from either GitHub Secrets or GitHub Variables, and hides developer API setup fields from end users on deployed builds.

### Changed
- **Clear 2-Row `Daily Check-in` Card on `Plan` (`js/health-hub.js`, `styles.css`)**: redesigned the cramped 1-line status strip into a self-explanatory `⚡ Daily Check-in` header paired with unclipped `💧 Water + +250ml` controls on top and wrapping labeled pills (`Readiness X/5`, `Sleep Xh`, `Sore: ...`) or an explicit check-in prompt below.
- **Confirmation Before Removing a Scheduled Session (`js/app.js`)**: tapping `✕` on a scheduled session inside `Weekly Schedule` now opens a `Remove from Schedule?` confirmation modal (clarifying that the session remains intact in the `Training` tab) instead of removing immediately.

## v145–v154 — 2027-01-01 (`feat/laser-focused-training-os`)
### Added
- **Laser-Focused 4-Tab Default Architecture + Opt-In Nutrition (`settings.enableNutrition`)**: streamlined bottom navigation to 4 core gym-first tabs (`Plan` · `Training` · `Exercises` · `Report`) with `Nutrition & Macro Tracker` available as an opt-in 5th tab (with the restored leaf icon) in `Settings`, and retired `Carbon Footprint & Eco-Score` UI clutter.
- **`Report → Body & Goal` Unified Hub**: integrated a 1-tap `🎯 Training Goal & Body Mode` switcher (`Cutting`, `Recomp`, `Maintenance`, `Lean Bulk` + `✎ Metrics` modal) together with standalone `InBody Scan` & muscle imbalance alerts inside `Report`, eliminating duplication when `Nutrition` is enabled while ensuring goals remain always accessible when `Nutrition` is off.
- **In-Workout `📈 History` & Upgraded `Workout Complete!` Summary**: added a 1-tap `📈 History` pill on every exercise inside the Live Workout Runner opening `Sessions / Est. 1RM / Best Load`, SVG progress chart, and `🏆 PR` / `RPE` session history without leaving the active workout; upgraded `Workout Complete!` with automatic **🏆 New PR Hit Today!** celebration and **Weekly Muscle Volume (MAV 10–20 sets)** impact badges.
- **Pre-Workout Safety Brief (`⚡ Before You Start`)**: when starting a workout with active soreness or InBody alerts, automatically presents a single-tap acknowledgment sheet (`✓ Got it, Let's Train`) once per session so safety warnings are never missed, then collapses into a slim `34px` 1-line `View ›` / `✕` bar above Warm-Up and Exercise #1 with zero inline duplication.
- **Discipline-Based `Training` Tab & 5 Running Templates**: unified `Training Sessions` (removing the artificial `Default` vs `Custom` split) with discipline filters (`All` · `🏋️ Gym` · `🤸 Calis` · `🏃 Running` · `⚡ Hybrid`), `+ New Session` at top, newly created sessions pinned at the top, 3 new dedicated Running templates (`5K Speed Intervals`, `Long Endurance Run & Ankle Prep`, `Hill Sprints & Running Power`), and `⊞ Use Template` inside `Create Session`.
- **Per-Discipline Difficulty Advisor & Custom Session `✨ Auto-Tune`**: split difficulty recommendations into independent `🏋️ Gym`, `🤸 Calis`, and `🏃 Run` badges paired with the active Training Goal, removed noisy per-input threshold helper text, added `✨ Auto-Tune` inside `Create/Edit Session` (`Apply to This Session`) to prescribe sets, reps, rest, and 5K-based running speeds (`kph`) for custom exercises, and updated the advisor button to `Apply to All Sessions`.
- **Actionable Calisthenics Skill Trees (`+ Train`)**: added a `+ Train` / `+ Tạo buổi tập` button on every skill progression tree that pre-fills `Create Session` with auto-tuned steps tailored to the user's current unlocked progression level.

### Changed
- **Above-the-Fold `Plan` Tab & Monday → Sunday Week**: replaced bulky `Plan` cards with a bold full-width `▶ Start Workout` CTA in Hero, a compact 1-line Daily Status Strip (`Readiness · Water · +250ml`), and an inline `Weekly Schedule` header + Plan switcher (direct slide-up `Edit Plan` sheet with `+ New Plan` & `Delete`); switched `Weekly Schedule` and `Report → This Week` to **Monday → Sunday** while preserving backward-compatible `0..6` storage keys.
- **Clean `Nutrition` Tab & No Gemini API Key Prompts**: removed duplicate `Goals`/`InBody` sub-tabs from `Nutrition`, widened `Meal Log` header layout so subtitles span full width above equal action buttons, and removed all in-app Gemini API key prompt modals/banners/inputs (relying on GitHub-configured deployment keys).
- **Firestore Security Rules (`firestore.rules`)**: allowed optional boolean `settings.enableNutrition` inside `isValidSettings(settings)`.

### Fixed
- Fixed custom dropdown `.cselect-label` chevron overlap (`flex: 1; min-width: 0; padding-right: 34px`) and auto-closed open `.cselect-menu` popovers on page scroll so menus never float detached.
- Fixed missing vertical spacing (`14px`) between cards in `Report → Body & Goal` (`#report-inbody-host`).
- Fixed `Session Templates` top filter bar clipping when viewing `All` by placing filters in a sticky non-scrolling `.modal-subbar`.
- Fixed closing `✨ Auto-Tune` or `⊞ Use Template` from `Create Session` so it cleanly returns to the unsaved session draft instead of closing the builder.

## v144 — 2026-12-31 (`ux-review/hybrid-athlete-audit`)
### Added
- **Phase P3 Zero-Friction Micro-UX**: 1-tap `+ Log` & `✨ AI` quick meal logging on `Plan` with meal-slot switcher chips, tap-to-edit portion grams (`Edit Portion`) on logged foods, Live Workout Runner auto-expand on start and auto-collapse/auto-advance on set completion, and `Weight & Body Measurements` bridge card in `Goals`.

## v142 — 2026-12-31 (`ux-review/hybrid-athlete-audit`)
### Changed
- **Firestore Security Rules (`firestore.rules`)**: extended strict `hasOnly` validators for all P1 & P2 synced fields — `fitnessProfile.run5kMin`, `settings.{showEco, onboardingDone, trainingStyle}`, `payload.{healthLogs, bodyMeasurements, runningShoes}`, and `workout_sync.{source, detail}` — while preserving owner-only isolation, immutability, size/enum bounds, and default-deny access control.
- **Multi-Device Cloud Sync Merge (`js/firebase-sync.js`)**: updated `hasMeaningfulLocalData()` and `mergeStates()` to preserve and merge `healthLogs`, `bodyMeasurements`, `runningShoes`, and `nutrition.savedMeals` across devices; bumped PWA cache to `v142`.

## v141 — 2026-12-31 (`ux-review/hybrid-athlete-audit`)
### Added
- **Daily Hydration & Morning Readiness Check-In (`js/health-hub.js`)**: added a 1-tap Hydration & Readiness card on `Plan` (`+250ml`, `+500ml`, `−250ml` undo with weight-based daily ml target) plus a fast check-in modal for sleep hours, readiness scale (`1–5`), joint/muscle soreness chips, and recovery notes.
- **Smart Pain & Low-Readiness Live Workout Alert**: automatically displays a safety banner at the top of the Live Workout Runner when today's check-in flags joint/muscle soreness or low readiness (`≤ 2/5`).
- **Outdoor Run Quick-Log, `.GPX` Import & Running Shoe Tracker**: added `🏃 Log Run` modal on `Training` and `Report` with Run Type presets (`Easy Zone 2`, `Long Run`, `Tempo`, `Intervals`, `Race`), Distance + Duration auto-calculating live Pace (`m:ss/km`) & Speed (`kph`), HR Zone (`Z1–Z5`), RPE (`6–10`), pure client-side `.gpx` XML/Haversine track import (Strava/Garmin/Apple Watch), and Running Shoe mileage tracking with wear warnings (`≥ 85%`).
- **Report Pro Analytics — Running Mileage, Weekly Volume Zones & Deload Check**: added `Running Mileage & Shoes` card (weekly/monthly km, avg month pace, shoe wear bars), `10–20 sets/muscle` Weekly Hypertrophy MAV badges (`Low` / `Optimal` / `High`) in `Training Frequency` (`Week` mode), and a `Deload / Fatigue Check` warning when weekly volume (`≥ 80` working sets) or average RPE (`≥ 9.0`) is elevated.
- **Body Measurements Tracker (`cm`)**: added `Body Measurements` card in `Report` tracking Waist, Chest, Arm, and Thigh circumferences with start-to-latest deltas and history management.
- **Calisthenics Skill Progression Trees**: added `🤸 Skill Trees` modal (accessible from `Training` and `Exercises → Calis`) with 5 progression ladders (`Pull-Up → Bar Muscle-Up`, `Push-Up → Handstand Push-Up`, `Dip Mastery`, `Core → L-Sit`, `Single-Leg → Pistol Squat`) showing logged achievements and linking directly to exercise form guides.
- **Expanded Everyday Food Library**: added 15 athlete & Vietnamese snack/hydration staples (`Peanut Butter`, `Almonds`, `Chia Seeds`, `Protein Bar`, `Running Energy Gel`, `Coconut Water`, `Apple`, `Orange`, `Watermelon`, `Boiled Potato`, `Plain Yogurt`, `Xôi gà`, `Bánh cuốn`, `Trứng vịt lộn`, `Sardines`) with everyday serving presets (~78 built-in foods total).

### Changed
- **Exercise Detail Personal Notes Placeholder**: kept `Personal Notes` placeholder generic (`"Seat height, grip cue, pain-free angle, tempo..."`) so it no longer repeats the `Coach cue:` line below.
- **Layout & VI Localization Polish**: widened `.mb-row` right column (`auto`) with `Low/Optimal/High` badges cleanly beside set counts to avoid overlapping long muscle names, prevented duplicate `km` suffixes in the Nutrition actual-workout sync banner, and localized `+ Ghi chạy` and `Mốc lý tưởng/tuần` in `VI` mode.
- **PWA Cache (`v141`)**: precached `js/health-hub.js` in `sw.js` and updated cache query versions in `index.html`.

## v139 — 2026-12-31 (`ux-review/hybrid-athlete-audit`)
### Added
- **3-Step First-Run Onboarding Wizard**: guides brand-new users through (1) Body Profile (gender, age, height, weight, activity level + initial weight log), (2) Nutrition Goal with live BMR/TDEE/Macro preview, and (3) Training Style (`Hybrid`, `Gym`, `Calisthenics`, `Running`) that automatically activates a matching weekly plan and templates; can also be re-run anytime from `Settings → Setup Wizard`.
- **Hybrid, Running & Calisthenics Session Templates**: added 4 curated templates (`Calisthenics Upper & Skill`, `Zone 2 Easy Run & Strides`, `Threshold Tempo & Core`, `Hybrid Conditioning & Core`) alongside the 5 default Gym splits in `⊞ Templates`.
- **5K Run Benchmark & Difficulty Preview in `◎ Level Guide`**: added optional 5K Run Time (min) input and an explicit `Changes applied` preview explaining what Easy / Medium / Hard adjusts.
- **1-Tap Set RPE (`6–10`)**: added color-coded RPE cycling right on every set row in Live Workout Runner, saved and displayed (`• RPE X`) in Workout History.
- **Calisthenics `+Weighted / -Assisted` Load & Bodyweight-Inclusive Volume**: added `±` sign toggle on the custom Numpad for calisthenics exercises (`+KG` header, `BW` / `+10` / `-15` display) and bodyweight-adjusted load calculation (`Bodyweight + AddedKg`) for Volume and Estimated 1RM.
- **Edit Workout History (`Edit Workout Log`)**: added an `Edit` action on completed sessions in `Report → History` to edit session name, date, duration, weights/reps/speed/incline/RPE and automatically recalculate `totalSets` & `totalVolume`.
- **Everyday Food Servings & Saved Meal Combos**: added quick-tap serving presets (`1 egg 55g`, `1 bowl 150g`, `1 scoop 32g`, `1 bowl pho`, etc.) across all foods and `★ Save` / `★ Combos` 1-tap meal logging in `Body → Nutrition`.
- **Opt-In Carbon Footprint & Eco-Score Toggle**: added `Carbon Footprint & Eco-Score` setting (`settings.showEco`, off by default for a focused training/nutrition UI) controlling meal CO₂e badges, Smart Swap eco chips, and the Report Eco card.

### Changed
- **Actual-Workout Nutrition Sync**: `evaluateWorkoutSync()` now prioritizes real completed workouts logged on that date (cardio km + strength working sets) to calculate dynamic carb refueling calories, falling back to scheduled sessions only when no workout is logged yet.
- **Cleaner Calorie Ring Card**: removed the redundant `📸 Scan InBody` button from the daily macro card (already accessible via the `InBody` sub-tab).
- **Vietnamese (`VI`) Localization Cleanup**: fixed mixed EN/VI strings across Settings (`Tiếng Anh`), Training (`★ Yêu thích`, pinned subtext, favorite toasts), Body (`Mục tiêu cơ bản`, `Trước tập`, `Mỡ nội tạng Mức X`, `1 hiệp`, `Incline Treadmill Walk (15m)`), Report (`DẤU CHÂN CARBON & ĐIỂM XANH`, `Xanh — Tác động thấp`, `3T/6T/1N/2N`, `buổi tập`, `hiệp`, `TB ... km/h`, localized `Sẵn sàng tập` muscle names & `chưa tập`, `MẶT TRƯỚC`/`MẶT SAU`), and Live Workout modals/Rest Timer.

## v137 — 2026-12-31 (`ux-review/hybrid-athlete-audit`)
### Added
- **Cardio / Running Category & Custom Exercise Support**: added a `Cardio` filter pill in the `Exercises` tab and `Pace / Run` (`Count By`) + `Cardio / Running` (`Category`) options in `+ Custom Exercise`.
- **Standard Olympic Plates (`25 kg` & `15 kg`)**: added `25 kg` (red) and `15 kg` (yellow) plates to the Barbell Plate Calculator while keeping Dumbbell Plate Loader scoped to `10 / 5 / 2.5 / 1.25 kg`.
- **Dedicated Cloud Sync Modal**: separated the header Cloud Sync icon into its own `Google Cloud Sync` / `Đồng bộ Google Cloud` modal instead of duplicating `Settings & Backup`.
- **InBody Manual Entry & Opt-In Goal Switch**: added a direct `Enter Manually` option in `Scan InBody` and an explicit checkbox in `Review InBody Metrics` so saving an InBody scan never silently overwrites the user's chosen nutrition goal.
- **Upfront AI Key Notice**: added a clear banner at the top of `AI Quick Log` when no Gemini API key is connected yet.

### Changed
- **Smart Search & Exercise Picker Ranking**: searching (e.g., `"run"`) now ranks word-boundary/name matches ahead of mid-word substrings (like `"Crunch"`), and `Recommended for Full Body` prioritizes compound lifts over alphabetical ordering.
- **Exercise Detail Personal Notes**: kept the `Personal Notes` textarea blank by default and surfaced the system tip separately as a `Coach cue` / placeholder.
- **InBody Suggested Exercise Picker**: shows all user custom sessions (with a `Custom` badge prioritized at the top) alongside default sessions, and initializes running exercises with proper speed/incline/duration defaults when added.
- **Header, Buttons & Copy Polish**: prevented 2-line wrapping of header subtitles on `390px`, updated the `Auto` theme icon to a half-contrast sun/moon symbol (distinct from a clock), added consistent borders to `Duplicate`, `Reorder`, and `Clear plates`, made `Activity Level` full-width in `Body → Goals` to prevent truncation, fixed `"1 set"` singular/plural formatting, and simplified `This Week` subtitle to `Sun → Sat • Daily active minutes`.

### Fixed
- **Outdoor Running Recognition**: added `tempo-run` and `easy-recovery-run` to `RUNNING_DEFAULTS` so they use speed/pace/duration controls instead of falling back to bodyweight strength (`0 kg`).
- **Treadmill Progressive Overload & Workout Summary**: `Update Session Targets?` now displays and persists updated `speedKph`, `inclinePct`, and `durationSec` back to session templates, and `Workout Complete!` displays cardio Distance (`km`) and Avg Pace (`min/km`) alongside Strength Volume.
- **Minimized Active Workout Banner**: pinned `.active-banner` cleanly above the bottom nav bar (`position: fixed`) with ellipsis truncation so it never scrolls offscreen or overflows `390px`.
- **Toast & Rest Timer Overlays**: moved `.toast-root` above the bottom nav so toasts never cover modal titles or Live Workout toolbars; made `.rest-overlay` 100% solid opaque (`#070b13`) with hidden underlying workout layers to eliminate text bleed-through.
- **Weight Log Numpad Accessibility**: made `.numpad-root` non-blocking outside the keypad sheet, auto-scrolled focused inputs above the keypad, and auto-committed/closed the keypad when tapping `Optional note...` or `Log`.
- **Session & Exercise Result Counters**: fixed `Default Sessions (N)` / `Custom Sessions (N)` counts after favoriting and bound `#ex-results-count` explicitly so searching with open filter panels updates the results count without corrupting the `Equipment (All)` header.
- **Scan InBody Copy Contradiction**: replaced the disabled `Scan Photo` CTA when no Gemini API key is configured with clear `Connect Free Gemini API Key`, `Enter Manually`, and `Sample Scan` actions.

## v84 — 2026-12-25 (`feat/pr-notes-recovery-cardio`)
### Added
- **PR Detection, Progressive Overload Hints & Exercise Progress Chart**: highlights new personal records (`🏆`), suggests next target weight/reps/speed, and renders an SVG progress chart inside `Exercise Detail → History`.
- **Weekly Streak & Per-Exercise Notes**: shows `🔥 Xw streak` on the Plan hero and saves quick notes per exercise (`Add note...` / `Prev: ...`).
- **Set Type Tags (`W` / `D` / `F`)**: tap any set number to cycle Warm-Up, Drop Set, and Failure; warm-up sets are excluded from volume, muscle heatmaps, and PRs.
- **Two-Way Speed ⇄ Pace Calculator & Full-Screen Hands-Free Interval Timer**: reuses the shared ring-timer screen with audio cues and automatically syncs running card `Sets × Time / Rest`.
- **Recovery Hints (`Ready to Train`)** below the Training Frequency body map showing muscle groups rested 5+ days.

### Changed
- **Unified Live Workout Superset Box**: matches Session Builder with top header, `↓ Transition rest`, and `↻ Rest after round` footer (fixed flex-column collapse bug).
- **Click-to-Collapse by Default** on Live Workout exercise cards, Warm-Up, and Stretching, with one-tap **`▶ Start`** on running cards and dedicated flat **`⋮⋮ Reorder`** mode.
- **Consistent Layout, Icons & Modals**: enlarged `Done` buttons with clear vertical spacing, pinned `Replace` right on a unified metadata row, unified inline SVG icons for **Superset** (chain link) and **Replace** (swap arrows), centered hands-free timer screens with uniform `← Prev | Pause | Skip →` buttons, and standardized bottom-sheet setup modals.

## v73 — 2026-12-25 (`feat/ux-polish`)
### Added
- **Compact 2-row Session Builder header**, dedicated flat **`⋮⋮ Reorder`** mode with glowing insertion bar, and **multi-choice Focus Areas / Equipment filters** in both Session Builder and the main `Exercises` tab.
- **Deletable Default Sessions + `⊞ Templates` Modal** to recreate any default template at Easy / Medium / Hard.
- **Plan Hero multi-session list** when multiple sessions are scheduled today.
- **Custom Date Range** (`3M`, `6M`, `1Y`, `2Y`, `From → To`) with workout count badge in `Training Frequency`.
- **Estimated Distance (`~km`)** in Session Builder, Live Workout, and Report Cardio KPIs.

### Changed
- Removed `n` session count from `Training Sessions` subtitle, removed redundant `History` button from Training tab, and moved `+ Custom Session` to the `Custom Sessions` section.
- Fixed `.form-row-2` input overflow (`Max Pull-Ups`) and cleaned up unused event bindings.

## v68 — 2026-12-25 (`feat/running-speed-incline`)
### Added
- **Speed (`kph`), live Pace (`m:ss/km`), and Incline (`%`)** replacing `kg` for treadmill and outdoor running/walking exercises, plus editable **Rest** time in Session Builder.
- Full **`openNumpad`** sync across all numeric inputs in Session Builder.

## v64 — 2026-12-25 (`feat/cardio-and-picker-search-fix`)
### Added
- **12 Cardio, Treadmill & Walk exercises** (`Treadmill Incline Walk`, `Treadmill Easy Walk`, `Treadmill Jogging`, `Treadmill Tempo Run`, `Treadmill Sprint Intervals (HIIT)`, `Outdoor Brisk Walk`, `Outdoor Easy Run / Jog`, `Stairmaster / Stair Climber`, `Stationary Bike (Cycling)`, `Elliptical Cross-Trainer`, `Rowing Machine (Erg)`, `Jump Rope (Cardio)`).
- **2 Calisthenics exercises:** `Wall-Assisted Handstand Push-Up` and `Parallel Bar L-Sit Hold`.
- **10 new textbook line-art poses** (`assets/poses/`): `straight_arm_cable_pulldown.jpg`, `bent_over_db_rear_delt_fly.jpg`, `chest_supported_rear_delt_fly.jpg` (replacing `ek_487`), `dumbbell_preacher_curl.jpg`, `incline_db_curl.jpg`, `hanging_leg_raise.jpg`, `cable_kneeling_crunch.jpg`, `cable_rope_hammer_curl.jpg`, `rope_cable_pullover.jpg`, and `tibialis_wall_raise.jpg`.
- **Unified Superset Group Box**: single bordered container with `A1`/`A2` numbering, editable **transition rest** (`supersetRestSec`), unified **rest after round**, **`Sync Sets`**, and 1-tap **`Ungroup`** (both Session Builder and Live Workout).
- **New custom SVG poses (zero image quota):** `treadmill`, `stairmaster`, `cycling`, `kettlebell_halo`, `cable_preacher_curl`, and `lying_cable_curl`.

### Changed
- Renamed Session Builder tabs to **`Session` | `Exercises` | `Mobility`** for clarity and consistency.
- Shared Everkinetic `ek_465` frames between `EZ-Bar Preacher Curl` and `Preacher Barbell Curl`.
- Removed `Rice Bucket Hand Rotation` (322 total curated exercises).
- Updated `firestore.rules` (on `feat/session-replace-and-reorder`) to allow optional `settings.guidedRestSec` (0..600).

### Fixed
- **Session Builder input focus bug**: moved scroll-tracking attribute to `data-sb-scroll-tab` and restricted tab click handlers to `.modal-tab-btn[data-sb-tab]` so clicking inputs no longer triggers `draw()` and drops focus.
- **Session picker search layout**: fixed `.picker-search-wrap` stretching vertically (`flex: 0 0 auto; height: 42px`) so the magnifying glass and `✕` clear icon stay centered, and ensured `.picker-scroll-list` shrinks cleanly when the mobile keyboard opens.
- **Sticky Exercises filter bar**: fixed `top: var(--header-h)` so the search/category bar stays visible directly beneath `.app-header` while scrolling.
- **SVG pose & equipment accuracy**: fixed forward hip-hinge on `deadlift` / `kettlebell_swing`, added `propHandEquip()` / `propCableHandle()` so Kettlebell & Cable exercises no longer display dumbbells, added visible arms/props to `squat` (goblet hold) and `lunge`, and fixed an undefined `ACCENT` `ReferenceError` in `kettlebell_halo`.

## v48 — 2026-12-24 (`feat/session-replace-and-reorder`)
### Added
- **Replace Exercise (`⇄`)** directly inside Session Builder (`#sb-replace-root` overlay preserving draft state).
- **Pointer/touch drag-and-drop reordering (`⋮⋮`)** for both Session Builder and Live Workout cards.
- **Smart preservation on Replace**: keeps `sets`, `weight`/`setWeights`, `reps`/`setReps` (or `durationSec`/`setSecs`), `restSec`, and `supersetGroup` when the replacement shares the same `countType`.

### Fixed
- Made dragged cards opaque (`background: var(--surface); opacity: 1;`), widened exercise titles in Session Builder by moving actions into `.builder-ex-actions`, and preserved modal scroll position across `draw()` updates.

## v46 — 2026-12-24 (`fix/mobile-hero-and-tabs`)
### Fixed
- Full-width hero card title/description by placing `Train Again` / `Start Now` / `Pick Session` on the top kicker row.
- Prevented `Custom` category tab clipping in Exercises view by moving `.segmented.ex-cat-seg` rules after `.segmented button` with tighter mobile padding.
- Grouped `Edit` / `Delete` cleanly in `.plan-toolbar-actions` and fixed `.scheduled-chip` badge alignment.

## v44 — 2026-12-24 (`feat/ux-optimizations-v3`)
### Added
- **Android Back Button guard**: traverses overlays and tab history instead of closing the app, prompting before exit.
- **h / min / sec Duration Picker** (`Storage.formatSecs`) replacing raw seconds fields.
- **Warm low-pitched "tick-tick" Web Audio cues** for the last 5 seconds of rest and start of each new set.
- **Hands-free Warm-Up & Stretching runner** with auto countdown, rest between drills, bilateral left/right side switching, and wake-lock.
- **Dashboard `✓ Finished` badges** for completed sessions today.
- **12 new textbook line-art poses** (including redrawn `lat_pulldown.jpg`, `high_to_low_cable_fly.jpg`, `low_to_high_cable_fly.jpg`, `dead_hang.jpg`, `flat_db_bench_press.jpg`, `barbell_upright_row.jpg`, `barbell_shrug.jpg`, `cable_rope_pushdown.jpg`, `cable_lateral_raise.jpg`, `bulgarian_split_squat_db.jpg`, `single_leg_kb_rdl.jpg`, `seated_hip_adduction.jpg`, `seated_calf_raise.jpg`) + Everkinetic `ek_465` frames.
- Added `Single-Leg Kettlebell RDL` and restored `High-to-Low Cable Fly`, `Low-to-High Cable Fly`, and `Dead Hang`.

### Changed
- Removed total exercise count from the Exercises header subtitle.
- Pruned 200 niche/less common variations to keep a focused, balanced library.
- Enforced strict pose matching (same equipment, same cable attachment, same unilateral/bilateral stance).

### Fixed
- Guided warm-up timer contrast in light theme.
- Rest-between-exercises chip width clipping (`1m 30s`).
- Update-session diff modal scrollability when >4 exercises change.
