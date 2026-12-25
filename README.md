# Fit Me

A fast, offline-ready, mobile-first **gym & calisthenics fitness tracker PWA** built with zero external dependencies (HTML5, CSS3, vanilla JavaScript, SVG, and `localStorage`).

**Live App (GitHub Pages):** https://minh-nguyen-nhat.github.io/fit-me/

## Features

### 1. Curated Gym, Calisthenics & Cardio Exercise Library
- **322 curated exercises** across 12 muscle groups (`Chest`, `Back`, `Shoulders`, `Biceps`, `Triceps`, `Forearms`, `Core`, `Quads`, `Hamstrings`, `Glutes`, `Calves`, `Full Body`) — pruned of niche variations and expanded with **Cardio, Treadmill, Walk, Running**, **Single-Leg Kettlebell RDL**, **Wall-Assisted Handstand Push-Up**, and **Parallel Bar L-Sit Hold**.
- **Unified textbook-style guidance illustrations** (`1. START` → `2. PEAK`) with strict equipment/attachment/stance matching (Dumbbell vs Barbell vs Cable vs Kettlebell, rope vs bar, bilateral vs unilateral), custom SVG fallbacks (including **Treadmill**, **Stairmaster**, **Cycling**, **Kettlebell Halo**, **Cable Preacher Curl**, **Lying Cable Curl**, forward-hinge **Deadlift**, and **Goblet Squat / Lunge** props), and highlighted primary target muscles. Selected two-frame line-art illustrations are sourced from **Everkinetic** via [wger.de](https://wger.de/) under **CC BY-SA 3.0**.
- Complete **Preparation**, step-by-step **Execution**, **Key Tips**, auto-saved personal **Notes**, and **Records** history with quick-logging and best weight/reps/hold stats.
- **Custom Exercises**: add exercises with **Name**, **Body Part**, **Equipment**, and **Count By (`Reps` or `Timer`)**, plus optional category, setup, and notes.

### 2. 5 Default Training Sessions + Custom Session Builder
- Preloaded default splits: **Chest Workout**, **Back Workout**, **Shoulders Workout**, **Lower Body Workout**, and **Upper Body Workout**.
- **Difficulty Modes (`Easy` / `Medium` / `Hard`) & Smart Regenerate**: switch levels or regenerate balanced, non-duplicate workout combinations directly from the exercise library.
- **Level Guide**: get a recommended starting difficulty based on your **Deadlift weight (kg)**, **max Push-Ups**, and **max Pull-Ups**.
- **Hands-Free Warm-Up & Stretching Runner**: tailored pre-workout warm-ups and post-workout stretches on every session — tap **Start** for automatic countdowns, rest between drills, bilateral left/right side switching, pause/skip controls, and wake-lock. Customize inside the Session Builder's **Mobility** tab.
- **Custom Sessions**: clean mobile-first 3-tab builder (`Session` | `Exercises` | `Mobility`) with scroll-preserving edits, touch/mouse **drag-and-drop reordering (`⋮⋮`)**, inline **Replace (`⇄`)** preserving weight & reps when mechanisms match, and keyboard-safe sticky search.

### 3. Live Workout Tracker
- **Enforced full-screen Rest Timer overlay** with circular SVG countdown ring, `-15s` / `+15s` / `Skip Rest →`, **h / min / sec Duration Picker**, warm low-pitched **"tick-tick" Web Audio cues** for the last 5 seconds and start of each new set, and an **UP NEXT** card displaying the next exercise thumbnail, name, set number, and target load/reps.
- **Inline Rest Between Exercises** configurable per session and editable live.
- **True Progressive Overload History**: automatically pre-fills sets from your last logged session and displays a **`PREV`** reference column. Auto-saves in-progress workouts across reloads and app switches.
- **Direct Replace Exercise**: swap any exercise mid-workout or in Session Builder while preserving weight & reps/duration for matching movement types (with optional save-to-session).
- **Unified Superset Box**: groups paired exercises cleanly inside one bordered container with editable **transition rest (`A1 → A2`)**, single **rest after round**, **`Sync Sets`**, and 1-tap **`Ungroup`**.
- **Clickable Guide Avatars** on every exercise and warm-up/stretch drill.
- **Custom Mobile Numeric Keypad**: slide-up keypad (`0–9`, `.`, `⌫`, `C`, `±step`, `Done`) for numeric workout inputs while keeping the normal OS keyboard for text/search fields.
- **Equipment-Aware Weight Calculators**:
  - **Barbell / Smith Machine Plate Calculator** (`20, 10, 5, 2.5, 1.25 kg` plates per side, selectable bar weight, visual sleeve diagram, and single-line `Plates/side` hint pill).
  - **Dumbbell Plate Loader** (per-hand weight + both-hands total, handle weight selector).
  - **Kettlebell Selector** (`4–40 kg` grid with `1` or `2` bell toggle).

### 4. Plans & Weekly Schedule
- Create, switch, rename, and delete training plans.
- Assign any training session (default or custom) to **Sunday → Saturday**, with a **Today's Workout** hero card and weekly completion counters.

### 5. Report Dashboard (4-Icon Bottom Nav: `Plan`, `Training`, `Exercises`, `Report`)
- **Total**: workouts completed, total time, volume (`weight × reps`), and workouts per week.
- **This Week**: `Sun → Sat` bar chart, **Today (min)**, and **Weekly Average (min)**.
- **Training Frequency**: realistic **Front & Back anatomical SVG Body Map** heatmap filterable by **This Week**, **This Month**, **This Year**, or **Total**, with tap-to-inspect muscle breakdown (plus optional **Preview Demo Data** toggle).
- **Weight Log**: weigh-in form, current weight, delta from start, editable goal weight, SVG trend line chart, and history list.

### 6. Polished Mobile UI & Installable Offline PWA
- Unified custom **dropdown popovers**, **centered in-app confirm/prompt modals** (zero native browser `alert`/`confirm`/`prompt`), **Android hardware Back guard** (walks back through overlays & tab history and asks before exiting), **Dark / Light theme**, **`kg` / `lb` unit toggle**, and **JSON Export / Import** backup.
- Offline **Service Worker** (`sw.js`) + `manifest.json` + PNG app icons (`icons/`):
  - **iPhone (Safari)**: open the GitHub Pages URL → **Share → Add to Home Screen**.
  - **Android (Chrome)**: open the URL → **⋮ → Install App** (or use **Install** inside Settings).
- **Data Storage**: all data is stored locally in `localStorage` (~5–10 MB quota, enough for thousands of workouts). Use **Settings → Export Backup (JSON)** periodically to keep a copy.

## Run Locally
```bash
cp js/firebase-config.example.js js/firebase-config.js  # optional: fill in for Google Sync
python3 -m http.server 8765 --directory .
```
Then open `http://127.0.0.1:8765/`.

## Firebase Google Cloud Sync (GitHub Actions Secrets)
No Firebase API key is committed to git. `js/firebase-config.js` is gitignored and generated at deploy time by [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) from the **`github-pages`** environment secret:
- **Required**: `FIREBASE_API_KEY`
- **Optional overrides** (default to this project's non-secret identifiers): `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_MEASUREMENT_ID`.

Also publish `firestore.rules` in Firebase Console (or run `npx -y firebase-tools@latest deploy --only firestore:rules`), enable **Google Sign-In**, and add your domain (`minh-nguyen-nhat.github.io`) to **Authorized domains**.
If `FIREBASE_API_KEY` is not set, the app still deploys cleanly and runs in local-only offline mode.

## Regenerate the 500-Exercise Library
```bash
python3 scripts/generate_exercises.py
```

## Project Structure
```
index.html                  # App shell & PWA meta tags
styles.css                  # Athletic dark/light responsive stylesheet
manifest.json               # PWA manifest
sw.js                       # Offline service worker (network-first)
firestore.rules             # Firestore security rules (per-user ownerUid + schema check)
icons/                      # App icons (180/192/512 PNG)
assets/poses/               # Textbook line-art poses & Everkinetic frames
js/
  exercises-data.js         # 322 curated gym, calisthenics & cardio exercises
  exercise-illustrations.js # Unified textbook-style SVG & line-art renderer
  body-map.js               # Anatomical Front & Back SVG body map
  default-data.js           # 5 default sessions, warm-ups, stretches, blueprints
  storage.js                # localStorage persistence, unit & h/m/s format helpers
  audio.js                  # Warm low-pitched Web Audio API cues
  app.js                    # State, views, live workout, guided warm-up, drag-reorder, modals
scripts/
  generate_exercises.py     # Seed generator script
.github/workflows/
  deploy-pages.yml          # GitHub Pages deployment workflow
```
