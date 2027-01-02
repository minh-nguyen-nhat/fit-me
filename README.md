# Fit Me

A fast, offline-first, mobile-first **Gym, Calisthenics, Running & Hybrid Athlete PWA** built with zero external dependencies (HTML5, CSS3, vanilla JavaScript, SVG, and `localStorage`).

**Live App:** https://minh-nguyen-nhat.github.io/fit-me/  
**Release Notes & Updates:** See [CHANGELOG.md](CHANGELOG.md)

---

## Overview

Fit Me helps you plan your weekly training split, execute gym / calisthenics / cardio workouts smoothly, track progressive overload & InBody metrics, visualize muscle balance, and auto-sync structured exercises 2-way with **Strava** — all in a lightweight web app that installs onto your phone's home screen and works offline.

## Core Capabilities

### 1. Plan & Weekly Schedule (4-Tab Gym-First OS)
- **Monday → Sunday** weekly schedule with multi-plan switcher (`Edit Plan`, `+ New Plan`, safe removal confirmation).
- **Today's Workout Hero**: 1-tap `▶ Start Workout` CTA, `✓ Finished` badges, **weekly streak counter**, and **Daily Check-in** (`Readiness`, `Sleep`, `Soreness`, `💧 Water +250ml`).
- **Pre-Workout Safety Brief**: surfaces active soreness or InBody asymmetry alerts once before starting a session.
- **Bilingual UI (`EN / VI`)** with full exercise guide translations.

### 2. Training Sessions & Templates
- Unified **Training** tab filtered by discipline (`All` · `🏋️ Gym` · `🤸 Calis` · `🏃 Running` · `⚡ Hybrid`) with **Easy / Medium / Hard** difficulty presets, per-discipline difficulty advisor, and `✨ Auto-Tune`.
- **Calisthenics Skill Trees** with `+ Train` session generation tailored to your current progression level.
- **Custom Session Builder** (3 tabs: `Session` | `Exercises` | `Mobility`):
  - Multi-choice **Focus Areas** and **Equipment** filters, flat **`⋮⋮ Reorder`** drag-and-drop, **Unified Superset Box** (`Sync Sets`, `Ungroup`, transition/round rest), **Replace Exercise**, and customizable **Warm-Up & Stretching**.

### 3. Live Workout Runner
- **Collapsible Exercise & Mobility Cards** with hands-free circular timers (`▶ Start`) for Warm-Up, Stretching, and Running intervals.
- **Set Type Tags**: **Normal**, **`W` (Warm-Up)**, **`D` (Drop Set)**, and **`F` (Failure)** — warm-up sets are excluded from volume, heatmaps, PRs, and Strava sets.
- **Progressive Overload, PRs & In-Workout `📈 History`**: auto-fills previous weights/reps/speeds, shows `PREV`, suggests next targets, and celebrates **🏆 New PRs** + **Weekly Muscle Volume (MAV 10–20 sets)** inside `Workout Complete!`.
- **Custom Mobile Numpad & Duration Picker**, **Enforced Rest Timer** with Web Audio cues, and **Equipment Calculators** (Barbell/Smith plates, Dumbbell loader, Kettlebell selector).

### 4. Curated Exercise Library
- **322 curated exercises** across Gym, Calisthenics, Cardio/Running, Warm-Up, and Stretching covering 12 focus areas, plus **Custom Exercises**.
- **Two-frame textbook line-art poses** (`1. START` → `2. PEAK`) with highlighted target muscles, step-by-step execution cues, personal notes, Quick-Log, and SVG progress charts.

### 5. Strava 2-Way Sync & Structured Exercises
- **Native Strava Exercise Sync (`POST /api/v3/uploads`, `data_type=json`, `version: "1.0"`)**: pushes Gym, Calisthenics, and Cardio workouts as structured Strava exercises with per-set `exercise_type`, `repetitions`, `weight` (kg), `duration` (sec), `distance` (m), and `start_time` — instead of text-only logs.
- **Verified 322-Exercise Mapping (`js/strava-exercise-map.js`)**: maps **299 / 322** built-in exercises to official Strava enums (out of Strava's 656 official `exercise_type` values, including weight-aware weighted/assisted variants and 51 aliases for custom exercises). The **23** exercises absent from Strava's API catalog are cleanly preserved in the activity `description`.
- **Cardio & Watch Conflict Prevention**:
  - `Stairmaster`, `Rowing Machine`, and `Jump Rope` sync as native Strava Cardio sets; standalone `Elliptical` / `Stationary Bike` / `Walk` sync as `Elliptical` / `VirtualRide` / `Walk`.
  - **2-Way Run Pull (`GET /activities`)**: pulls runs recorded via **Samsung Health / Garmin / Watch** from Strava into Fit Me, auto-checking off scheduled running days and updating running mileage & shoe wear (with `Skip pushing Outdoor Runs` watch mode and offline retry queue).
- **Post-Workout Body Map Card**: 1-tap `📸 Save Card` exports a 1080×1350 Strava-style dark muscle heatmap PNG card.

### 6. Report, Body & Opt-In Nutrition
- **Overview & Weekly Activity**: total workouts, training time, strength volume, cardio distance/pace, and **Front & Back SVG Body Map** filterable by Week / Month / Year / Total / Custom range.
- **Body & Goal Hub (`Report → Body & Goal`)**: Training Goal modes (`Cutting`, `Recomp`, `Maintenance`, `Lean Bulk`), **InBody Scan** tracking (manual or Gemini Vision AI scan) with segmental muscle imbalance alerts, and body weight log.
- **Opt-In Nutrition & Macro Tracker** (`Settings → Enable Nutrition`): meal logging, seeded food database, macro targets, and optional Google Drive meal photo upload.

### 7. PWA, Offline Storage & Cloud Sync
- **Bottom-sheet modals**, **dark/light/auto theme**, **`kg` / `lb` toggle**, **JSON Export / Import**, and offline PWA caching (`sw.js`).
- Optional **Google Cloud Sync** via Firebase Auth + sharded Cloud Firestore ([firestore.rules](firestore.rules)).

---

## Run Locally

```bash
cp js/firebase-config.example.js js/firebase-config.js  # optional: for Google Sync
cp js/strava-config.example.js js/strava-config.js      # optional: for Strava Sync
cp js/gemini-config.example.js js/gemini-config.js      # optional: for InBody AI Scan
python3 -m http.server 8765 --directory .
```

Open `http://127.0.0.1:8765/`.

## Strava 2-Way Sync Proxy (Cloudflare Worker)

Strava OAuth token exchange requires `STRAVA_CLIENT_SECRET` server-side, and `/api/v3/uploads` does not allow direct browser CORS. Deploy the stateless proxy in [scripts/strava-worker.js](scripts/strava-worker.js) on Cloudflare Workers Free Tier:
- **Routes:** `POST /token`, `POST /uploads` (multipart JSON upload), `GET /uploads/:id` (poll status), `POST /activities`, `GET /activities`
- **Worker Env Vars / Secrets:** `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` (Secret), `ALLOWED_ORIGINS`
- **GitHub Actions Secrets / Variables:** `STRAVA_CLIENT_ID`, `STRAVA_PROXY_URL` (auto-injected into `js/strava-config.js` during deploy)

## Firebase Cloud Sync (Optional)

No API keys are committed to git. At deploy time, [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) (production) and [.github/workflows/deploy-staging.yml](.github/workflows/deploy-staging.yml) (Firebase Preview staging) generate `js/firebase-config.js`, `js/strava-config.js`, and `js/gemini-config.js` from environment secrets/variables:
- **Required for Cloud Sync:** `FIREBASE_API_KEY`
- **Optional overrides:** `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_MEASUREMENT_ID`
- **Optional AI / Strava:** `GEMINI_API_KEY`, `STRAVA_CLIENT_ID`, `STRAVA_PROXY_URL`

Publish [firestore.rules](firestore.rules) in Firebase Console, enable **Google Sign-In**, and add your domain to **Authorized domains**. Without secrets configured, the app runs cleanly in offline local-only mode.

## Unit Tests

Run locally on macOS using built-in JavaScriptCore (`jsc`):

```bash
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc

# Strava structured exercise mapping, JSON v1.0 upload & async polling tests
$JSC -e 'globalThis.window = globalThis;' \
  js/exercises-data.js js/strava-exercise-map.js js/strava-sync.js tests/strava_structured_sync.test.js

# Nutrition & InBody engine tests
$JSC js/foods-seed.js js/nutrition-engine.js js/inbody-engine.js tests/nutrition_inbody.test.js
```

## Project Structure

```text
index.html                      # App shell & PWA meta tags
styles.css                      # Responsive dark/light theme stylesheet
manifest.json                   # Web app manifest
sw.js                           # Offline service worker (network-first cache)
firestore.rules                 # Per-user Firestore security rules
firebase.json                   # Firebase Hosting & Firestore config
icons/                          # PNG app icons (180 / 192 / 512)
assets/poses/                   # Line-art exercise pose illustrations
js/
  exercises-data.js             # 322 curated gym, calisthenics & cardio exercises
  exercise-illustrations.js     # Two-frame illustration & SVG renderer
  body-map.js                   # Front & Back SVG muscle heatmap + PNG share card
  default-data.js               # Default sessions, warm-ups, stretches & difficulty logic
  storage.js                    # localStorage persistence, unit & duration helpers
  guides-i18n-vi.js             # Vietnamese exercise guide translations
  i18n.js                       # EN / VI UI localization helper
  audio.js                      # Warm low-pitched Web Audio timer cues
  firebase-config.example.js    # Template for Firebase config (real file gitignored)
  firebase-sync.js              # Optional Google Auth + sharded Firestore sync
  strava-config.example.js      # Template for Strava config (real file gitignored)
  strava-exercise-map.js        # 656 official Strava enums + 322-exercise mapping & aliases
  strava-sync.js                # 2-way Strava sync (JSON v1.0 /uploads + /activities pull)
  foods-seed.js                 # Seeded food & nutrition database
  nutrition-engine.js           # Macro, TDEE & goal calculation engine
  inbody-engine.js              # InBody scan parsing & segmental balance analysis
  nutrition-ui.js               # Opt-in Nutrition & Meal Log UI
  health-hub.js                 # Daily Check-in, Running/GPX hub, InBody & Goal UI
  gemini-config.example.js      # Template for Gemini Vision config (real file gitignored)
  gemini-vision.js              # Optional Gemini AI InBody scan & meal photo analysis
  drive-upload.js               # Optional Google Drive image upload helper
  app.js                        # Core views, builders, live workout runner & modals
scripts/
  generate_exercises.py         # Exercise catalog generator script
  strava-worker.js              # Stateless Cloudflare Worker proxy for Strava OAuth & /uploads
tests/
  strava_structured_sync.test.js # Unit tests for Strava exercise mapping & JSON v1.0 upload
  nutrition_inbody.test.js      # Unit tests for Nutrition & InBody engines
  sharding.test.js              # Unit tests for Firestore monthly workout sharding
  firestore.rules.test.mjs      # Firestore security rules test suite
.github/workflows/
  deploy-pages.yml              # Production deployment to GitHub Pages (master)
  deploy-staging.yml            # Staging preview deployment to Firebase Hosting
```

## Changelog

For a detailed history of releases and improvements, see **[CHANGELOG.md](CHANGELOG.md)**.
