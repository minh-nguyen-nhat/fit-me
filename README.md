# Fit Me

A fast, offline-first, mobile-first **Gym, Calisthenics & Running Tracker PWA** built with zero external dependencies (HTML5, CSS3, vanilla JavaScript, SVG, and `localStorage`).

**Live App:** https://minh-nguyen-nhat.github.io/fit-me/  
**Release Notes & Updates:** See [CHANGELOG.md](CHANGELOG.md)

---

## Overview

Fit Me helps you plan your weekly training split, execute workouts smoothly in the gym or on the treadmill, track progressive overload, and visualize your muscle balance — all in a lightweight web app that installs right onto your phone's home screen and works offline.

## Core Capabilities

### 1. Plan & Weekly Schedule
- Create, switch, edit, and delete training plans across **Sunday → Saturday**.
- **Today's Workout Hero**: displays every session scheduled for today (with `✓ Finished` badges and a **weekly streak counter**).
- Weekly progress counters for workouts completed, active training time, and total sessions logged.

### 2. Training Sessions & Templates
- **5 Default Split Templates** (`Chest`, `Back`, `Shoulders`, `Lower Body`, `Upper Body`) with **Easy / Medium / Hard** difficulty modes and smart regeneration.
- **Template Manager (`⊞ Templates`) & Level Guide (`◎ Level Guide`)**: delete any default session you don't use and recreate it anytime at your chosen difficulty.
- **Custom Session Builder** (3 tabs: `Session` | `Exercises` | `Mobility`):
  - Compact 2-row header with color accent picker, multi-select focus areas, and editable rest between exercises.
  - Multi-choice **Focus Areas** and **Equipment** chip filters in the exercise picker.
  - Dedicated flat **`⋮⋮ Reorder`** mode with pointer/touch drag-and-drop and clear drop indicators (works seamlessly across supersets).
  - **Unified Superset Box** with editable transition rest (`A1 → A2`), round rest, `Sync Sets`, and `Ungroup`.
  - **Replace Exercise** preserving weights, reps, and durations when movement types match.
  - Full **Warm-Up & Stretching** customization per session.

### 3. Live Workout Runner
- **Collapsible Exercise & Mobility Cards**: keep your workout scannable by default; tap any header to expand details, or tap **`▶ Start`** on Warm-Up, Stretching, or Running cards to jump straight into a hands-free timer.
- **Unified Superset Groups** matching the Session Builder layout, plus dedicated **`⋮⋮ Reorder`** mode.
- **Set Type Tags**: tap any set number to cycle between **Normal**, **`W` (Warm-Up)**, **`D` (Drop Set)**, and **`F` (Failure)** — warm-up sets are automatically excluded from volume, muscle heatmaps, and PRs.
- **Progressive Overload & PRs**: auto-fills previous weights/reps/speeds, shows a **`PREV`** column, suggests your next target (`Next: try ...`), and flags new personal records with `🏆`.
- **Per-Exercise Notes**: save quick cues per exercise and view your previous session's note as a placeholder.
- **Custom Mobile Numpad & Duration Picker**: consistent slide-up numeric keypad across all numeric fields (`Session Builder`, `Live Workout`, `Quick Log`, `Level Guide`, `Weight Log`, `Interval Setup`, `Pace Calculator`) and an `h / min / sec` duration picker for timers and rest.
- **Enforced Rest Timer**: circular SVG countdown with warm, low-pitched Web Audio cues, `-15s / +15s / Skip`, and an **Up Next** preview.
- **Equipment Calculators**: Barbell/Smith **Plate Calculator**, **Dumbbell Plate Loader**, and **Kettlebell Selector** (`1` or `2` bells).

### 4. Running, Treadmill & Cardio
- Log **Speed (`kph`)**, **Pace (`min/km`)**, **Incline (`%`)**, **Time**, and estimated **Distance (`~km`)** instead of weight (`kg`).
- **Two-Way Speed ⇄ Pace Calculator** with quick presets (`Walk`, `Easy`, `6:00/km`, `5:00/km`, `4:00/km`).
- **Hands-Free Interval Timer**: uses the same full-screen circular ring timer and audio cues as Warm-Up & Stretching — automatically synced to each running card's `Sets × Time / Rest`, checking off each set as you complete each round.

### 5. Curated Exercise Library
- **322 exercises** spanning Gym, Calisthenics, Cardio/Running, Warm-Up, and Stretching across 12 focus areas.
- **Two-frame textbook line-art guidance** (`1. START` → `2. PEAK`) with equipment-accurate illustrations and highlighted target muscles. Selected illustrations are sourced from **Everkinetic** via [wger.de](https://wger.de/) under **CC BY-SA 3.0**.
- **Multi-choice filters** by Focus Area, Equipment, Category, and Count Type (`Reps` / `Timer`), plus **Custom Exercises**.
- **Detail View**: step-by-step Preparation & Execution, Key Tips, personal Notes, Quick-Log, PR stats, and an **SVG Progress Chart**.

### 6. Report & Analytics
- **Totals**: workouts completed, training time, strength volume, workouts/week, plus **Cardio / Running** totals (time, estimated distance, average pace).
- **This Week**: Sunday → Saturday activity bar chart.
- **Training Frequency Body Map**: anatomical front & back SVG heatmap filterable by **Week**, **Month**, **Year**, **Total**, or **Custom** date range (`3M`, `6M`, `1Y`, `2Y`, or `From → To`).
- **Recovery Hints (`Ready to Train`)**: highlights muscle groups rested 5+ days.
- **Workout History & Body Weight Log**: searchable workout log with set chips, plus weigh-in tracker with goal weight and trend chart.

### 7. PWA, Offline Storage & Sync
- **Bottom-sheet modals**, **dark/light/auto real-time theme**, **`kg` / `lb` toggle**, **Android Back Button guard**, and **JSON Export / Import** backups.
- Installable on **iOS** (Safari → *Share → Add to Home Screen*) and **Android** (Chrome → *⋮ → Install App*).
- Runs offline via `sw.js` and `localStorage`, with optional **Google Cloud Sync** via Firebase Auth + Cloud Firestore.

---

## Run Locally

```bash
cp js/firebase-config.example.js js/firebase-config.js  # optional: for Google Sync
python3 -m http.server 8765 --directory .
```

Open `http://127.0.0.1:8765/`.

## Firebase Cloud Sync (Optional)

No API keys are committed to git. At deploy time, [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) generates `js/firebase-config.js` from the `github-pages` environment secrets:
- **Required:** `FIREBASE_API_KEY`
- **Optional overrides:** `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_MEASUREMENT_ID`

Publish [firestore.rules](firestore.rules) in Firebase Console, enable **Google Sign-In**, and add your domain to **Authorized domains**. Without `FIREBASE_API_KEY`, the app runs cleanly in offline local-only mode.

## Project Structure

```text
index.html                  # App shell & PWA meta tags
styles.css                  # Responsive dark/light theme stylesheet
manifest.json               # Web app manifest
sw.js                       # Offline service worker
firestore.rules             # Per-user Firestore security rules
icons/                      # PNG app icons (180 / 192 / 512)
assets/poses/               # Line-art exercise illustrations
js/
  exercises-data.js         # 322 curated exercises
  exercise-illustrations.js # Two-frame illustration & SVG renderer
  body-map.js               # Front & Back SVG muscle heatmap
  default-data.js           # Default sessions, warm-ups, stretches & difficulty logic
  storage.js                # localStorage persistence, unit & duration helpers
  audio.js                  # Warm low-pitched Web Audio cues
  firebase-sync.js          # Optional Google Cloud Sync
  app.js                    # Views, builders, live workout, timers & modals
scripts/
  generate_exercises.py     # Library seed script
.github/workflows/
  deploy-pages.yml          # GitHub Pages deployment
```

## Changelog

For a detailed history of releases and improvements, see **[CHANGELOG.md](CHANGELOG.md)**.
