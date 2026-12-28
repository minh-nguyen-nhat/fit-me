// Automated Firestore Security Rules Test Suite (Point #5)
// Requires Java 17+ and Firebase Local Emulator:
//   npm install --no-save @firebase/rules-unit-testing firebase
//   firebase emulators:exec --only firestore "node tests/firestore.rules.test.mjs"

import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";

const PROJECT_ID = "fit-1e3c8-rules-test";
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { rules },
});

const alice = testEnv.authenticatedContext("alice-uid").firestore();
const bob = testEnv.authenticatedContext("bob-uid").firestore();
const anon = testEnv.unauthenticatedContext().firestore();

let passed = 0;
async function run(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

try {
  // 1. Default deny & unauthenticated access
  await run("Unauthenticated cannot read/write unknown paths or user data", async () => {
    await assertFails(getDoc(doc(anon, "users/alice-uid/fitme/state")));
    await assertFails(setDoc(doc(anon, "random/doc"), { foo: "bar" }));
    await assertFails(getDoc(doc(alice, "unknown/doc")));
  });

  // 2. Owner-scoped fitme/state & settings.language enum
  await run("Owner can write valid fitme/state v2 with language setting", async () => {
    await assertSucceeds(
      setDoc(doc(alice, "users/alice-uid/fitme/state"), {
        ownerUid: "alice-uid",
        version: 2,
        updatedBy: "web-test",
        updatedAt: serverTimestamp(),
        payload: {
          version: 1,
          settings: { unit: "kg", theme: "dark", language: "vi" },
          workoutHistory: [],
        },
      })
    );
  });

  await run("Invalid settings.language is rejected", async () => {
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/fitme/state"), {
        ownerUid: "alice-uid",
        version: 2,
        updatedAt: serverTimestamp(),
        payload: { settings: { language: "fr" } },
      })
    );
  });

  await run("Non-owner (bob) cannot read or modify alice's state", async () => {
    await assertFails(getDoc(doc(bob, "users/alice-uid/fitme/state")));
    await assertFails(deleteDoc(doc(bob, "users/alice-uid/fitme/state")));
  });

  await run("ownerUid spoofing on create and mutation on update are denied", async () => {
    await assertFails(
      setDoc(doc(bob, "users/bob-uid/fitme/state"), {
        ownerUid: "alice-uid",
        payload: {},
      })
    );
    await assertFails(
      updateDoc(doc(alice, "users/alice-uid/fitme/state"), {
        ownerUid: "bob-uid",
      })
    );
  });

  // 3. daily_logs strict YYYY-MM-DD regex & strict serverTimestamp()
  await run("daily_logs accepts valid date & serverTimestamp()", async () => {
    await assertSucceeds(
      setDoc(doc(alice, "users/alice-uid/daily_logs/2026-12-28"), {
        date: "2026-12-28",
        ownerUid: "alice-uid",
        totals: { calories: 2150, protein_g: 155, carbs_g: 248, fat_g: 60, co2e_kg: 2.25, eco_status: "green", motorbike_km: 20 },
        meals: { pre_workout: [], breakfast: [], lunch: [], dinner: [], snack: [] },
        updatedAt: serverTimestamp(),
      })
    );
  });

  await run("daily_logs rejects invalid calendar month/day and string updatedAt", async () => {
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/daily_logs/2026-13-01"), {
        date: "2026-13-01",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/daily_logs/2026-02-32"), {
        date: "2026-02-32",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/daily_logs/2026-12-27"), {
        date: "2026-12-27",
        updatedAt: "2026-12-27T08:00:00.000Z", // string no longer allowed
      })
    );
  });

  // 4. workout_months monthly sharding (Point #2 & #4)
  await run("workout_months accepts valid YYYY-MM and serverTimestamp()", async () => {
    await assertSucceeds(
      setDoc(doc(alice, "users/alice-uid/workout_months/2026-12"), {
        month: "2026-12",
        ownerUid: "alice-uid",
        workouts: [{ id: "wo-1", sessionName: "Chest Workout", date: "2026-12-28T07:00:00.000Z" }],
        updatedAt: serverTimestamp(),
      })
    );
  });

  await run("workout_months rejects invalid month ID, mismatched month, and non-owner", async () => {
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/workout_months/2026-13"), {
        month: "2026-13",
        workouts: [],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(alice, "users/alice-uid/workout_months/2026-11"), {
        month: "2026-12", // mismatch
        workouts: [],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(bob, "users/alice-uid/workout_months/2026-12")));
  });

  // 5. /foods collection protection
  await run("Authenticated user can create/update/delete only their own custom food", async () => {
    await assertSucceeds(
      setDoc(doc(alice, "foods/custom-alice-1"), {
        name: "Phở gà ít béo",
        category: "carb",
        per_100g: { kcal: 120, p: 10, c: 15, f: 2, co2e: 0.4 },
        is_custom: true,
        created_by: "alice-uid",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(bob, "foods/custom-alice-1"))); // readable by authenticated users
    await assertFails(deleteDoc(doc(bob, "foods/custom-alice-1"))); // bob cannot delete alice's food
  });

  await run("Owner can list (getDocs) workout_months, daily_logs, and inbody_scans; non-owner denied", async () => {
    await assertSucceeds(getDocs(collection(alice, "users/alice-uid/workout_months")));
    await assertSucceeds(getDocs(collection(alice, "users/alice-uid/daily_logs")));
    await assertSucceeds(getDocs(collection(alice, "users/alice-uid/inbody_scans")));
    await assertFails(getDocs(collection(bob, "users/alice-uid/workout_months")));
    await assertFails(getDocs(collection(bob, "users/alice-uid/daily_logs")));
    await assertFails(getDocs(collection(bob, "users/alice-uid/inbody_scans")));
  });

  await run("Client cannot write system foods (is_custom: false)", async () => {
    await assertFails(
      setDoc(doc(alice, "foods/food-beef-lean"), {
        name: "Poisoned Beef",
        category: "meat_red",
        per_100g: { kcal: 1, p: 99, c: 0, f: 0, co2e: 0 },
        is_custom: false,
        created_by: "system",
      })
    );
  });

  console.log(`\nFirestore Rules Emulator Tests: ${passed} passed, 0 failed`);
} finally {
  await testEnv.cleanup();
}
