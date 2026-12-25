# Changelog

All notable changes to **Fit Me** are documented in this file.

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
