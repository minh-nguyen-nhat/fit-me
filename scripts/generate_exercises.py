#!/usr/bin/env python3
"""
Generates js/exercises-data.js containing 500 unique gym and calisthenics exercises.
Each exercise includes: id, name, category, focusArea, secondaryMuscles, equipment,
countType ('reps'|'timer'), difficulty, pattern, preparation, execution, keyTips, notes.
"""

import json
import os
import re

# Format for each tuple:
# (name, category, equipment, countType, difficulty, pattern, secondaryMuscles, prep, execution, tips, note)
# If prep/exec/tips/note are omitted (shorter tuple), pattern-specific rich coaching templates fill them accurately.

def slugify(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')

EXERCISES_BY_AREA = {
    "Chest": [
        # (name, category, equipment, countType, difficulty, pattern, secondary)
        ("Barbell Bench Press", "gym", "Barbell", "reps", "Intermediate", "bench_press", ["Triceps", "Shoulders"]),
        ("Incline Barbell Bench Press", "gym", "Barbell", "reps", "Intermediate", "incline_press", ["Shoulders", "Triceps"]),
        ("Decline Barbell Bench Press", "gym", "Barbell", "reps", "Intermediate", "decline_press", ["Triceps", "Shoulders"]),
        ("Close-Grip Barbell Bench Press", "gym", "Barbell", "reps", "Intermediate", "bench_press", ["Triceps", "Shoulders"]),
        ("Wide-Grip Barbell Bench Press", "gym", "Barbell", "reps", "Intermediate", "bench_press", ["Shoulders", "Triceps"]),
        ("Paused Barbell Bench Press", "gym", "Barbell", "reps", "Advanced", "bench_press", ["Triceps", "Shoulders"]),
        ("Spoto Press", "gym", "Barbell", "reps", "Advanced", "bench_press", ["Triceps", "Shoulders"]),
        ("Floor Barbell Press", "gym", "Barbell", "reps", "Intermediate", "floor_press", ["Triceps", "Shoulders"]),
        ("Larsen Press", "gym", "Barbell", "reps", "Advanced", "bench_press", ["Triceps", "Core"]),
        ("Guillotine Press", "gym", "Barbell", "reps", "Advanced", "incline_press", ["Shoulders", "Triceps"]),
        ("Flat Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Beginner", "bench_press", ["Triceps", "Shoulders"]),
        ("Incline Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Beginner", "incline_press", ["Shoulders", "Triceps"]),
        ("Decline Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Intermediate", "decline_press", ["Triceps", "Shoulders"]),
        ("Neutral-Grip Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Beginner", "bench_press", ["Triceps", "Shoulders"]),
        ("Alternating Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Intermediate", "bench_press", ["Triceps", "Core"]),
        ("Single-Arm Dumbbell Bench Press", "gym", "Dumbbell", "reps", "Intermediate", "bench_press", ["Core", "Triceps"]),
        ("Squeeze Dumbbell Press", "gym", "Dumbbell", "reps", "Beginner", "bench_press", ["Triceps", "Shoulders"]),
        ("Dumbbell Floor Press", "gym", "Dumbbell", "reps", "Beginner", "floor_press", ["Triceps", "Shoulders"]),
        ("Flat Dumbbell Chest Fly", "gym", "Dumbbell", "reps", "Beginner", "chest_fly", ["Shoulders"]),
        ("Incline Dumbbell Chest Fly", "gym", "Dumbbell", "reps", "Intermediate", "chest_fly", ["Shoulders"]),
        ("Decline Dumbbell Chest Fly", "gym", "Dumbbell", "reps", "Intermediate", "chest_fly", ["Shoulders"]),
        ("Dumbbell Pullover", "gym", "Dumbbell", "reps", "Intermediate", "pullover", ["Back", "Triceps"]),
        ("Svend Press", "gym", "Dumbbell", "reps", "Beginner", "chest_press_standing", ["Shoulders", "Core"]),
        ("Machine Chest Press", "gym", "Machine", "reps", "Beginner", "chest_press_seated", ["Triceps", "Shoulders"]),
        ("Incline Machine Chest Press", "gym", "Machine", "reps", "Beginner", "chest_press_seated", ["Shoulders", "Triceps"]),
        ("Decline Machine Chest Press", "gym", "Machine", "reps", "Beginner", "chest_press_seated", ["Triceps", "Shoulders"]),
        ("Iso-Lateral Chest Press", "gym", "Machine", "reps", "Beginner", "chest_press_seated", ["Triceps", "Shoulders"]),
        ("Pec Deck Fly", "gym", "Machine", "reps", "Beginner", "pec_deck", ["Shoulders"]),
        ("Standing Cable Chest Fly", "gym", "Cable", "reps", "Beginner", "cable_fly", ["Shoulders", "Core"]),
        ("High-to-Low Cable Fly", "gym", "Cable", "reps", "Intermediate", "cable_fly", ["Shoulders", "Core"]),
        ("Low-to-High Cable Fly", "gym", "Cable", "reps", "Intermediate", "cable_fly", ["Shoulders", "Core"]),
        ("Seated Cable Chest Press", "gym", "Cable", "reps", "Beginner", "chest_press_seated", ["Triceps", "Shoulders"]),
        ("Single-Arm Cable Chest Press", "gym", "Cable", "reps", "Intermediate", "chest_press_standing", ["Core", "Triceps"]),
        ("Cable Iron Cross", "gym", "Cable", "reps", "Advanced", "cable_fly", ["Shoulders", "Core"]),
        ("Smith Machine Bench Press", "gym", "Smith Machine", "reps", "Beginner", "bench_press", ["Triceps", "Shoulders"]),
        ("Smith Machine Incline Press", "gym", "Smith Machine", "reps", "Beginner", "incline_press", ["Shoulders", "Triceps"]),
        ("Smith Machine Decline Press", "gym", "Smith Machine", "reps", "Intermediate", "decline_press", ["Triceps", "Shoulders"]),
        ("Landmine Chest Press", "gym", "Barbell", "reps", "Intermediate", "incline_press", ["Shoulders", "Core"]),
        ("Kneeling Landmine Chest Press", "gym", "Barbell", "reps", "Intermediate", "incline_press", ["Shoulders", "Core"]),
        ("Resistance Band Chest Press", "gym", "Resistance Band", "reps", "Beginner", "chest_press_standing", ["Triceps", "Shoulders"]),
        ("Resistance Band Chest Fly", "gym", "Resistance Band", "reps", "Beginner", "cable_fly", ["Shoulders"]),
        ("Standard Push-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "pushup", ["Triceps", "Shoulders", "Core"]),
        ("Wide-Grip Push-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "pushup", ["Shoulders", "Core"]),
        ("Diamond Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pushup", ["Triceps", "Shoulders"]),
        ("Incline Push-Up", "calisthenics", "Bench", "reps", "Beginner", "pushup", ["Triceps", "Core"]),
        ("Decline Push-Up", "calisthenics", "Bench", "reps", "Intermediate", "pushup", ["Shoulders", "Triceps", "Core"]),
        ("Knee Push-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "pushup", ["Triceps", "Core"]),
        ("Deficit Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pushup", ["Shoulders", "Triceps"]),
        ("Archer Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Shoulders", "Triceps", "Core"]),
        ("Clap Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Triceps", "Shoulders", "Core"]),
        ("Tempo Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pushup", ["Triceps", "Core"]),
        ("Isometric Push-Up Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "pushup", ["Core", "Triceps"]),
        ("Single-Arm Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Core", "Triceps", "Shoulders"]),
        ("Pseudo Planche Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Shoulders", "Core", "Triceps"]),
        ("Spiderman Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pushup", ["Core", "Shoulders"]),
        ("Typewriter Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Shoulders", "Triceps"]),
        ("Chest Dip", "calisthenics", "Bodyweight", "reps", "Intermediate", "dip", ["Triceps", "Shoulders"]),
        ("Weighted Chest Dip", "gym", "Bodyweight", "reps", "Advanced", "dip", ["Triceps", "Shoulders"]),
        ("Ring Push-Up", "calisthenics", "Rings", "reps", "Intermediate", "pushup", ["Core", "Shoulders", "Triceps"]),
        ("Ring Chest Fly", "calisthenics", "Rings", "reps", "Advanced", "cable_fly", ["Shoulders", "Core"]),
    ],
    "Back": [
        ("Conventional Barbell Deadlift", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Hamstrings", "Glutes", "Core", "Forearms"]),
        ("Sumo Deadlift", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Glutes", "Quads", "Hamstrings"]),
        ("Trap Bar Deadlift", "gym", "Barbell", "reps", "Beginner", "deadlift", ["Quads", "Glutes", "Core"]),
        ("Rack Pull", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Glutes", "Forearms"]),
        ("Barbell Bent-Over Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Forearms", "Core"]),
        ("Pendlay Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Core", "Hamstrings"]),
        ("Yates Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Forearms"]),
        ("Underhand Barbell Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Forearms"]),
        ("Meadows Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Core"]),
        ("T-Bar Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Shoulders"]),
        ("Chest-Supported T-Bar Row", "gym", "Machine", "reps", "Beginner", "row", ["Biceps", "Shoulders"]),
        ("Landmine Single-Arm Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Core"]),
        ("Seal Row", "gym", "Barbell", "reps", "Intermediate", "row", ["Biceps", "Shoulders"]),
        ("Barbell Shrug", "gym", "Barbell", "reps", "Beginner", "shrug", ["Forearms"]),
        ("Snatch-Grip Deadlift", "gym", "Barbell", "reps", "Advanced", "deadlift", ["Hamstrings", "Glutes", "Forearms"]),
        ("Single-Arm Dumbbell Row", "gym", "Dumbbell", "reps", "Beginner", "row", ["Biceps", "Core"]),
        ("Chest-Supported Dumbbell Row", "gym", "Dumbbell", "reps", "Beginner", "row", ["Biceps", "Shoulders"]),
        ("Two-Arm Bent-Over Dumbbell Row", "gym", "Dumbbell", "reps", "Beginner", "row", ["Biceps", "Core"]),
        ("Dumbbell Kroc Row", "gym", "Dumbbell", "reps", "Advanced", "row", ["Biceps", "Forearms", "Core"]),
        ("Dumbbell Renegade Row", "gym", "Dumbbell", "reps", "Intermediate", "pushup", ["Core", "Biceps", "Shoulders"]),
        ("Dumbbell Shrug", "gym", "Dumbbell", "reps", "Beginner", "shrug", ["Forearms"]),
        ("Incline Dumbbell Shrug", "gym", "Dumbbell", "reps", "Beginner", "shrug", ["Shoulders"]),
        ("Helms Row", "gym", "Dumbbell", "reps", "Intermediate", "row", ["Biceps", "Shoulders"]),
        ("Kettlebell Bent-Over Row", "gym", "Kettlebell", "reps", "Beginner", "row", ["Biceps", "Core"]),
        ("Kettlebell Gorilla Row", "gym", "Kettlebell", "reps", "Intermediate", "row", ["Biceps", "Core", "Glutes"]),
        ("Lat Pulldown Wide Grip", "gym", "Cable", "reps", "Beginner", "pulldown", ["Biceps", "Forearms"]),
        ("Close-Grip Lat Pulldown", "gym", "Cable", "reps", "Beginner", "pulldown", ["Biceps", "Forearms"]),
        ("Underhand Lat Pulldown", "gym", "Cable", "reps", "Beginner", "pulldown", ["Biceps", "Forearms"]),
        ("Neutral-Grip Lat Pulldown", "gym", "Cable", "reps", "Beginner", "pulldown", ["Biceps", "Forearms"]),
        ("Single-Arm Cable Pulldown", "gym", "Cable", "reps", "Intermediate", "pulldown", ["Biceps", "Core"]),
        ("Straight-Arm Cable Pulldown", "gym", "Cable", "reps", "Beginner", "pullover", ["Core", "Triceps"]),
        ("Seated Cable Row", "gym", "Cable", "reps", "Beginner", "seated_row", ["Biceps", "Forearms"]),
        ("Wide-Grip Seated Cable Row", "gym", "Cable", "reps", "Beginner", "seated_row", ["Shoulders", "Biceps"]),
        ("Single-Arm Seated Cable Row", "gym", "Cable", "reps", "Intermediate", "seated_row", ["Biceps", "Core"]),
        ("Rope Cable Pullover", "gym", "Cable", "reps", "Beginner", "pullover", ["Core", "Triceps"]),
        ("Cable Face Pull", "gym", "Cable", "reps", "Beginner", "face_pull", ["Shoulders", "Biceps"]),
        ("Cable Shrug", "gym", "Cable", "reps", "Beginner", "shrug", ["Forearms"]),
        ("High-to-Low Single-Arm Cable Row", "gym", "Cable", "reps", "Intermediate", "seated_row", ["Biceps", "Core"]),
        ("Cable Upright Row", "gym", "Cable", "reps", "Intermediate", "raise", ["Shoulders", "Biceps"]),
        ("Assisted Pull-Up Machine", "gym", "Machine", "reps", "Beginner", "pullup", ["Biceps", "Core"]),
        ("Iso-Lateral High Row Machine", "gym", "Machine", "reps", "Beginner", "pulldown", ["Biceps"]),
        ("Iso-Lateral Low Row Machine", "gym", "Machine", "reps", "Beginner", "seated_row", ["Biceps"]),
        ("Hammer Strength DY Row", "gym", "Machine", "reps", "Intermediate", "seated_row", ["Biceps", "Shoulders"]),
        ("Back Extension 45-Degree", "gym", "Machine", "reps", "Beginner", "hyperextension", ["Glutes", "Hamstrings"]),
        ("Weighted Back Extension", "gym", "Machine", "reps", "Intermediate", "hyperextension", ["Glutes", "Hamstrings"]),
        ("Reverse Hyperextension", "gym", "Machine", "reps", "Intermediate", "hyperextension", ["Glutes", "Hamstrings"]),
        ("Smith Machine Bent-Over Row", "gym", "Smith Machine", "reps", "Beginner", "row", ["Biceps", "Forearms"]),
        ("Smith Machine Shrug", "gym", "Smith Machine", "reps", "Beginner", "shrug", ["Forearms"]),
        ("Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "pullup", ["Biceps", "Forearms", "Core"]),
        ("Wide-Grip Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "pullup", ["Biceps", "Shoulders"]),
        ("Close-Grip Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "pullup", ["Biceps", "Forearms"]),
        ("Neutral-Grip Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "pullup", ["Biceps", "Forearms"]),
        ("Chin-Up", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "pullup", ["Biceps", "Forearms"]),
        ("Weighted Pull-Up", "gym", "Pull-up Bar", "reps", "Advanced", "pullup", ["Biceps", "Forearms"]),
        ("Weighted Chin-Up", "gym", "Pull-up Bar", "reps", "Advanced", "pullup", ["Biceps", "Forearms"]),
        ("Negative Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Beginner", "pullup", ["Biceps", "Core"]),
        ("Archer Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "pullup", ["Biceps", "Core"]),
        ("Commando Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "pullup", ["Biceps", "Core"]),
        ("L-Sit Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "pullup", ["Core", "Biceps"]),
        ("Band-Assisted Pull-Up", "calisthenics", "Resistance Band", "reps", "Beginner", "pullup", ["Biceps", "Core"]),
        ("Dead Hang", "calisthenics", "Pull-up Bar", "timer", "Beginner", "pullup", ["Forearms", "Shoulders"]),
        ("Active Scapular Hang", "calisthenics", "Pull-up Bar", "timer", "Beginner", "pullup", ["Shoulders", "Core"]),
        ("Scapular Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Beginner", "pullup", ["Shoulders", "Forearms"]),
        ("Inverted Row", "calisthenics", "Pull-up Bar", "reps", "Beginner", "inverted_row", ["Biceps", "Core"]),
        ("Feet-Elevated Inverted Row", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "inverted_row", ["Biceps", "Core"]),
        ("Ring Row", "calisthenics", "Rings", "reps", "Beginner", "inverted_row", ["Biceps", "Core"]),
        ("Ring Pull-Up", "calisthenics", "Rings", "reps", "Intermediate", "pullup", ["Biceps", "Core", "Forearms"]),
        ("Tuck Front Lever Hold", "calisthenics", "Pull-up Bar", "timer", "Advanced", "front_lever", ["Core", "Shoulders"]),
        ("Front Lever Hold", "calisthenics", "Pull-up Bar", "timer", "Advanced", "front_lever", ["Core", "Shoulders", "Triceps"]),
        ("Superman Hold", "calisthenics", "Bodyweight", "timer", "Beginner", "hyperextension", ["Glutes", "Shoulders"]),
    ],
    "Shoulders": [
        ("Standing Barbell Overhead Press", "gym", "Barbell", "reps", "Intermediate", "overhead_press", ["Triceps", "Core"]),
        ("Seated Barbell Overhead Press", "gym", "Barbell", "reps", "Intermediate", "overhead_press", ["Triceps"]),
        ("Push Press", "gym", "Barbell", "reps", "Intermediate", "overhead_press", ["Triceps", "Quads", "Core"]),
        ("Behind-the-Neck Barbell Press", "gym", "Barbell", "reps", "Advanced", "overhead_press", ["Triceps"]),
        ("Z-Press Barbell", "gym", "Barbell", "reps", "Advanced", "overhead_press", ["Core", "Triceps"]),
        ("Barbell Upright Row", "gym", "Barbell", "reps", "Intermediate", "raise", ["Back", "Biceps"]),
        ("Barbell Front Raise", "gym", "Barbell", "reps", "Beginner", "raise", ["Chest"]),
        ("Landmine Overhead Press", "gym", "Barbell", "reps", "Intermediate", "overhead_press", ["Core", "Triceps"]),
        ("Seated Dumbbell Shoulder Press", "gym", "Dumbbell", "reps", "Beginner", "overhead_press", ["Triceps"]),
        ("Standing Dumbbell Shoulder Press", "gym", "Dumbbell", "reps", "Beginner", "overhead_press", ["Triceps", "Core"]),
        ("Arnold Press", "gym", "Dumbbell", "reps", "Intermediate", "overhead_press", ["Triceps"]),
        ("Single-Arm Dumbbell Overhead Press", "gym", "Dumbbell", "reps", "Intermediate", "overhead_press", ["Core", "Triceps"]),
        ("Alternating Dumbbell Shoulder Press", "gym", "Dumbbell", "reps", "Beginner", "overhead_press", ["Core", "Triceps"]),
        ("Dumbbell Lateral Raise", "gym", "Dumbbell", "reps", "Beginner", "lateral_raise", ["Back"]),
        ("Seated Dumbbell Lateral Raise", "gym", "Dumbbell", "reps", "Beginner", "lateral_raise", ["Back"]),
        ("Leaning Single-Arm Lateral Raise", "gym", "Dumbbell", "reps", "Intermediate", "lateral_raise", []),
        ("Lu Raise", "gym", "Dumbbell", "reps", "Intermediate", "lateral_raise", ["Back"]),
        ("Dumbbell Front Raise", "gym", "Dumbbell", "reps", "Beginner", "raise", ["Chest"]),
        ("Alternating Dumbbell Front Raise", "gym", "Dumbbell", "reps", "Beginner", "raise", ["Chest"]),
        ("Hammer-Grip Front Raise", "gym", "Dumbbell", "reps", "Beginner", "raise", ["Chest"]),
        ("Bent-Over Dumbbell Rear Delt Fly", "gym", "Dumbbell", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Chest-Supported Rear Delt Fly", "gym", "Dumbbell", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Incline Bench Lateral Raise", "gym", "Dumbbell", "reps", "Intermediate", "lateral_raise", []),
        ("Dumbbell Upright Row", "gym", "Dumbbell", "reps", "Beginner", "raise", ["Back", "Biceps"]),
        ("Dumbbell Scaption Raise", "gym", "Dumbbell", "reps", "Beginner", "lateral_raise", ["Back"]),
        ("Dumbbell Y-Raise", "gym", "Dumbbell", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Dumbbell W-Raise", "gym", "Dumbbell", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Dumbbell Cuban Press", "gym", "Dumbbell", "reps", "Intermediate", "overhead_press", ["Back"]),
        ("Dumbbell Around the World", "gym", "Dumbbell", "reps", "Beginner", "lateral_raise", ["Chest"]),
        ("Kettlebell Overhead Press", "gym", "Kettlebell", "reps", "Intermediate", "overhead_press", ["Core", "Triceps"]),
        ("Kettlebell Bottoms-Up Press", "gym", "Kettlebell", "reps", "Advanced", "overhead_press", ["Forearms", "Core"]),
        ("Kettlebell Halo", "gym", "Kettlebell", "reps", "Beginner", "overhead_press", ["Core", "Back"]),
        ("Cable Lateral Raise", "gym", "Cable", "reps", "Beginner", "lateral_raise", []),
        ("Behind-the-Back Cable Lateral Raise", "gym", "Cable", "reps", "Intermediate", "lateral_raise", []),
        ("Cable Front Raise", "gym", "Cable", "reps", "Beginner", "raise", ["Chest"]),
        ("Rope Front Raise", "gym", "Cable", "reps", "Beginner", "raise", ["Chest"]),
        ("Cable Reverse Fly", "gym", "Cable", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Single-Arm Cable Rear Delt Fly", "gym", "Cable", "reps", "Intermediate", "rear_delt_fly", ["Back"]),
        ("Cable Y-Raise", "gym", "Cable", "reps", "Intermediate", "rear_delt_fly", ["Back"]),
        ("Cable External Rotation", "gym", "Cable", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Cable Internal Rotation", "gym", "Cable", "reps", "Beginner", "rear_delt_fly", ["Chest"]),
        ("Overhead Cable Press", "gym", "Cable", "reps", "Beginner", "overhead_press", ["Triceps", "Core"]),
        ("Machine Shoulder Press", "gym", "Machine", "reps", "Beginner", "overhead_press", ["Triceps"]),
        ("Machine Lateral Raise", "gym", "Machine", "reps", "Beginner", "lateral_raise", []),
        ("Reverse Pec Deck Fly", "gym", "Machine", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Smith Machine Overhead Press", "gym", "Smith Machine", "reps", "Beginner", "overhead_press", ["Triceps"]),
        ("Smith Machine Upright Row", "gym", "Smith Machine", "reps", "Intermediate", "raise", ["Back", "Biceps"]),
        ("Plate Front Raise", "gym", "Other", "reps", "Beginner", "raise", ["Chest", "Core"]),
        ("Band Pull-Apart", "calisthenics", "Resistance Band", "reps", "Beginner", "rear_delt_fly", ["Back"]),
        ("Band Overhead Press", "calisthenics", "Resistance Band", "reps", "Beginner", "overhead_press", ["Triceps"]),
        ("Band Lateral Raise", "calisthenics", "Resistance Band", "reps", "Beginner", "lateral_raise", []),
        ("Band Face Pull", "calisthenics", "Resistance Band", "reps", "Beginner", "face_pull", ["Back"]),
        ("Pike Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pike_pushup", ["Triceps", "Core"]),
        ("Elevated Pike Push-Up", "calisthenics", "Bench", "reps", "Advanced", "pike_pushup", ["Triceps", "Core"]),
        ("Wall Handstand Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "handstand", ["Core", "Triceps", "Forearms"]),
        ("Chest-to-Wall Handstand Hold", "calisthenics", "Bodyweight", "timer", "Advanced", "handstand", ["Core", "Triceps"]),
        ("Wall Handstand Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "handstand", ["Triceps", "Core"]),
        ("Freestanding Handstand Hold", "calisthenics", "Bodyweight", "timer", "Advanced", "handstand", ["Core", "Forearms"]),
        ("Scapular Push-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "pushup", ["Chest", "Core"]),
        ("Hindu Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pike_pushup", ["Chest", "Triceps", "Core"]),
    ],
    "Biceps": [
        ("Standing Barbell Curl", "gym", "Barbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("EZ-Bar Curl", "gym", "Barbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Close-Grip EZ-Bar Curl", "gym", "Barbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Wide-Grip Barbell Curl", "gym", "Barbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Reverse Barbell Curl", "gym", "Barbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Preacher Barbell Curl", "gym", "Barbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("EZ-Bar Preacher Curl", "gym", "Barbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Drag Curl Barbell", "gym", "Barbell", "reps", "Intermediate", "curl", ["Forearms", "Back"]),
        ("21s Barbell Curl", "gym", "Barbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Cheat Barbell Curl", "gym", "Barbell", "reps", "Advanced", "curl", ["Forearms", "Core"]),
        ("Standing Dumbbell Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Alternating Dumbbell Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Seated Dumbbell Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Incline Dumbbell Curl", "gym", "Dumbbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Dumbbell Hammer Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Cross-Body Hammer Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Concentration Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Dumbbell Preacher Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Spider Curl Dumbbell", "gym", "Dumbbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Zottman Curl", "gym", "Dumbbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Waiter Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Reverse Dumbbell Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Dumbbell Drag Curl", "gym", "Dumbbell", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Seated Hammer Curl", "gym", "Dumbbell", "reps", "Beginner", "curl", ["Forearms"]),
        ("Isometric Dumbbell Curl Hold", "gym", "Dumbbell", "timer", "Beginner", "curl", ["Forearms"]),
        ("Cable Straight-Bar Curl", "gym", "Cable", "reps", "Beginner", "curl", ["Forearms"]),
        ("Cable Rope Hammer Curl", "gym", "Cable", "reps", "Beginner", "curl", ["Forearms"]),
        ("Single-Arm Cable Curl", "gym", "Cable", "reps", "Beginner", "curl", ["Forearms"]),
        ("Bayesian Cable Curl", "gym", "Cable", "reps", "Intermediate", "curl", ["Forearms"]),
        ("High-Pulley Dual Cable Curl", "gym", "Cable", "reps", "Intermediate", "curl", ["Shoulders"]),
        ("Cable Preacher Curl", "gym", "Cable", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Lying Cable Curl", "gym", "Cable", "reps", "Intermediate", "curl", ["Forearms"]),
        ("Reverse Cable Curl", "gym", "Cable", "reps", "Beginner", "curl", ["Forearms"]),
        ("Machine Bicep Curl", "gym", "Machine", "reps", "Beginner", "curl", ["Forearms"]),
        ("Machine Preacher Curl", "gym", "Machine", "reps", "Beginner", "curl", ["Forearms"]),
        ("Resistance Band Curl", "calisthenics", "Resistance Band", "reps", "Beginner", "curl", ["Forearms"]),
        ("Band Hammer Curl", "calisthenics", "Resistance Band", "reps", "Beginner", "curl", ["Forearms"]),
        ("Ring Bicep Curl", "calisthenics", "Rings", "reps", "Intermediate", "inverted_row", ["Core", "Forearms"]),
        ("Pelican Curl", "calisthenics", "Rings", "reps", "Advanced", "inverted_row", ["Shoulders", "Forearms"]),
        ("Chin-Up Isometric 90-Degree Hold", "calisthenics", "Pull-up Bar", "timer", "Intermediate", "pullup", ["Back", "Forearms"]),
    ],
    "Triceps": [
        ("EZ-Bar Skull Crusher", "gym", "Barbell", "reps", "Intermediate", "tricep_ext", ["Shoulders"]),
        ("Barbell Skull Crusher", "gym", "Barbell", "reps", "Intermediate", "tricep_ext", ["Shoulders"]),
        ("JM Press", "gym", "Barbell", "reps", "Advanced", "bench_press", ["Chest", "Shoulders"]),
        ("Overhead EZ-Bar Tricep Extension", "gym", "Barbell", "reps", "Intermediate", "tricep_ext", ["Core"]),
        ("Barbell Floor JM Press", "gym", "Barbell", "reps", "Advanced", "floor_press", ["Chest"]),
        ("Two-Arm Overhead Dumbbell Extension", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", ["Core"]),
        ("Single-Arm Overhead Dumbbell Extension", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", ["Core"]),
        ("Dumbbell Skull Crusher", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", ["Shoulders"]),
        ("Neutral-Grip Dumbbell Skull Crusher", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", []),
        ("Dumbbell Tricep Kickback", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", ["Shoulders"]),
        ("Incline Dumbbell Tricep Kickback", "gym", "Dumbbell", "reps", "Beginner", "tricep_ext", []),
        ("Tate Press", "gym", "Dumbbell", "reps", "Intermediate", "floor_press", ["Chest"]),
        ("Rolling Dumbbell Tricep Extension", "gym", "Dumbbell", "reps", "Intermediate", "tricep_ext", ["Back"]),
        ("Cable Rope Pushdown", "gym", "Cable", "reps", "Beginner", "pushdown", ["Core"]),
        ("Cable Straight-Bar Pushdown", "gym", "Cable", "reps", "Beginner", "pushdown", []),
        ("Cable V-Bar Pushdown", "gym", "Cable", "reps", "Beginner", "pushdown", []),
        ("Reverse-Grip Cable Pushdown", "gym", "Cable", "reps", "Beginner", "pushdown", ["Forearms"]),
        ("Single-Arm Cable Pushdown", "gym", "Cable", "reps", "Beginner", "pushdown", []),
        ("Overhead Cable Rope Extension", "gym", "Cable", "reps", "Beginner", "tricep_ext", ["Core"]),
        ("Single-Arm Overhead Cable Extension", "gym", "Cable", "reps", "Intermediate", "tricep_ext", ["Core"]),
        ("Cable Cross-Body Tricep Extension", "gym", "Cable", "reps", "Intermediate", "pushdown", []),
        ("Katana Cable Extension", "gym", "Cable", "reps", "Intermediate", "tricep_ext", ["Core"]),
        ("Cable Tricep Kickback", "gym", "Cable", "reps", "Beginner", "tricep_ext", []),
        ("Lying Cable Skull Crusher", "gym", "Cable", "reps", "Intermediate", "tricep_ext", []),
        ("Machine Tricep Dip", "gym", "Machine", "reps", "Beginner", "dip", ["Chest", "Shoulders"]),
        ("Machine Tricep Extension", "gym", "Machine", "reps", "Beginner", "pushdown", []),
        ("Assisted Tricep Dip Machine", "gym", "Machine", "reps", "Beginner", "dip", ["Chest", "Shoulders"]),
        ("Smith Machine Close-Grip Press", "gym", "Smith Machine", "reps", "Intermediate", "bench_press", ["Chest", "Shoulders"]),
        ("Resistance Band Pushdown", "calisthenics", "Resistance Band", "reps", "Beginner", "pushdown", []),
        ("Resistance Band Overhead Extension", "calisthenics", "Resistance Band", "reps", "Beginner", "tricep_ext", ["Core"]),
        ("Parallel Bar Tricep Dip", "calisthenics", "Bodyweight", "reps", "Intermediate", "dip", ["Chest", "Shoulders"]),
        ("Weighted Tricep Dip", "gym", "Bodyweight", "reps", "Advanced", "dip", ["Chest", "Shoulders"]),
        ("Bench Dip", "calisthenics", "Bench", "reps", "Beginner", "dip", ["Shoulders", "Chest"]),
        ("Feet-Elevated Bench Dip", "calisthenics", "Bench", "reps", "Intermediate", "dip", ["Shoulders"]),
        ("Ring Tricep Dip", "calisthenics", "Rings", "reps", "Advanced", "dip", ["Chest", "Shoulders", "Core"]),
        ("Ring Bodyweight Skull Crusher", "calisthenics", "Rings", "reps", "Intermediate", "tricep_ext", ["Core"]),
        ("Bodyweight Tricep Extension", "calisthenics", "Bench", "reps", "Intermediate", "tricep_ext", ["Core"]),
        ("Tiger Bend Push-Up", "calisthenics", "Bodyweight", "reps", "Advanced", "pushup", ["Shoulders", "Core"]),
        ("Sphinx Push-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "pushup", ["Core", "Shoulders"]),
        ("Narrow-Grip Push-Up Hold", "calisthenics", "Bodyweight", "timer", "Beginner", "pushup", ["Chest", "Core"]),
    ],
    "Forearms": [
        ("Barbell Wrist Curl", "gym", "Barbell", "reps", "Beginner", "wrist_curl", []),
        ("Reverse Barbell Wrist Curl", "gym", "Barbell", "reps", "Beginner", "wrist_curl", []),
        ("Behind-the-Back Barbell Wrist Curl", "gym", "Barbell", "reps", "Intermediate", "wrist_curl", []),
        ("Dumbbell Wrist Curl", "gym", "Dumbbell", "reps", "Beginner", "wrist_curl", []),
        ("Reverse Dumbbell Wrist Curl", "gym", "Dumbbell", "reps", "Beginner", "wrist_curl", []),
        ("Dumbbell Wrist Pronation", "gym", "Dumbbell", "reps", "Beginner", "wrist_curl", []),
        ("Dumbbell Wrist Supination", "gym", "Dumbbell", "reps", "Beginner", "wrist_curl", []),
        ("Dumbbell Radial Deviation", "gym", "Dumbbell", "reps", "Beginner", "wrist_curl", []),
        ("Dumbbell Farmer Hold", "gym", "Dumbbell", "timer", "Beginner", "carry", ["Back", "Core"]),
        ("Heavy Barbell Static Hold", "gym", "Barbell", "timer", "Intermediate", "carry", ["Back", "Core"]),
        ("Plate Pinch Hold", "gym", "Other", "timer", "Intermediate", "carry", []),
        ("Cable Wrist Curl", "gym", "Cable", "reps", "Beginner", "wrist_curl", []),
        ("Cable Reverse Wrist Curl", "gym", "Cable", "reps", "Beginner", "wrist_curl", []),
        ("Wrist Roller", "gym", "Other", "reps", "Intermediate", "wrist_curl", ["Shoulders"]),
        ("Hand Gripper Squeeze", "gym", "Other", "reps", "Beginner", "wrist_curl", []),
        ("Towel Pull-Up Hang", "calisthenics", "Pull-up Bar", "timer", "Intermediate", "pullup", ["Back"]),
        ("Single-Arm Dead Hang", "calisthenics", "Pull-up Bar", "timer", "Advanced", "pullup", ["Back", "Shoulders"]),
        ("Fingertip Plank Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "plank", ["Core", "Shoulders"]),
        ("Rice Bucket Hand Rotation", "gym", "Other", "timer", "Beginner", "wrist_curl", []),
        ("Kettlebell Bottoms-Up Carry", "gym", "Kettlebell", "timer", "Intermediate", "carry", ["Core", "Shoulders"]),
    ],
    "Core": [
        ("Forearm Plank", "calisthenics", "Bodyweight", "timer", "Beginner", "plank", ["Shoulders", "Glutes"]),
        ("High Plank", "calisthenics", "Bodyweight", "timer", "Beginner", "plank", ["Shoulders", "Chest"]),
        ("Side Plank Left", "calisthenics", "Bodyweight", "timer", "Beginner", "side_plank", ["Shoulders", "Glutes"]),
        ("Side Plank Right", "calisthenics", "Bodyweight", "timer", "Beginner", "side_plank", ["Shoulders", "Glutes"]),
        ("RKC Plank", "calisthenics", "Bodyweight", "timer", "Intermediate", "plank", ["Glutes", "Shoulders"]),
        ("Copenhagen Plank", "calisthenics", "Bench", "timer", "Advanced", "side_plank", ["Glutes", "Quads"]),
        ("Weighted Plank", "gym", "Bodyweight", "timer", "Intermediate", "plank", ["Shoulders", "Glutes"]),
        ("Plank Shoulder Tap", "calisthenics", "Bodyweight", "reps", "Beginner", "plank", ["Shoulders"]),
        ("Plank Saw", "calisthenics", "Bodyweight", "reps", "Intermediate", "plank", ["Shoulders"]),
        ("Hollow Body Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "hollow", ["Quads"]),
        ("Hollow Body Rock", "calisthenics", "Bodyweight", "reps", "Intermediate", "hollow", ["Quads"]),
        ("Dead Bug", "calisthenics", "Bodyweight", "reps", "Beginner", "hollow", ["Quads"]),
        ("Bird Dog", "calisthenics", "Bodyweight", "reps", "Beginner", "plank", ["Back", "Glutes"]),
        ("Bodyweight Crunch", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Reverse Crunch", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Bicycle Crunch", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Sit-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", ["Quads"]),
        ("Decline Sit-Up", "gym", "Bench", "reps", "Intermediate", "crunch", ["Quads"]),
        ("Weighted Decline Crunch", "gym", "Bench", "reps", "Intermediate", "crunch", []),
        ("V-Up", "calisthenics", "Bodyweight", "reps", "Intermediate", "crunch", ["Quads"]),
        ("Tuck-Up", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", ["Quads"]),
        ("Russian Twist", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Weighted Russian Twist", "gym", "Dumbbell", "reps", "Intermediate", "crunch", []),
        ("Heel Touch Crunch", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Toe Touch Crunch", "calisthenics", "Bodyweight", "reps", "Beginner", "crunch", []),
        ("Flutter Kicks", "calisthenics", "Bodyweight", "timer", "Beginner", "hollow", ["Quads"]),
        ("Scissor Kicks", "calisthenics", "Bodyweight", "timer", "Beginner", "hollow", ["Quads"]),
        ("Lying Leg Raise", "calisthenics", "Bodyweight", "reps", "Beginner", "leg_raise", ["Quads"]),
        ("Hanging Knee Raise", "calisthenics", "Pull-up Bar", "reps", "Beginner", "leg_raise", ["Forearms", "Quads"]),
        ("Hanging Leg Raise", "calisthenics", "Pull-up Bar", "reps", "Intermediate", "leg_raise", ["Forearms", "Quads"]),
        ("Toes-to-Bar", "calisthenics", "Pull-up Bar", "reps", "Advanced", "leg_raise", ["Back", "Forearms"]),
        ("Hanging Windshield Wiper", "calisthenics", "Pull-up Bar", "reps", "Advanced", "leg_raise", ["Forearms", "Back"]),
        ("Captain's Chair Knee Raise", "gym", "Machine", "reps", "Beginner", "leg_raise", ["Quads"]),
        ("Captain's Chair Leg Raise", "gym", "Machine", "reps", "Intermediate", "leg_raise", ["Quads"]),
        ("Tuck L-Sit Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "l_sit", ["Triceps", "Quads"]),
        ("Floor L-Sit Hold", "calisthenics", "Bodyweight", "timer", "Advanced", "l_sit", ["Triceps", "Quads", "Forearms"]),
        ("Parallel Bar L-Sit Hold", "calisthenics", "Bodyweight", "timer", "Advanced", "l_sit", ["Triceps", "Quads"]),
        ("Ring L-Sit Hold", "calisthenics", "Rings", "timer", "Advanced", "l_sit", ["Triceps", "Shoulders"]),
        ("Dragon Flag", "calisthenics", "Bench", "reps", "Advanced", "hollow", ["Back", "Glutes"]),
        ("Dragon Flag Hold", "calisthenics", "Bench", "timer", "Advanced", "hollow", ["Back", "Glutes"]),
        ("Ab Wheel Rollout", "gym", "Other", "reps", "Intermediate", "ab_wheel", ["Shoulders", "Back"]),
        ("Standing Ab Wheel Rollout", "gym", "Other", "reps", "Advanced", "ab_wheel", ["Shoulders", "Back"]),
        ("Ring Rollout", "calisthenics", "Rings", "reps", "Intermediate", "ab_wheel", ["Shoulders", "Back"]),
        ("Cable Kneeling Crunch", "gym", "Cable", "reps", "Beginner", "crunch", []),
        ("Cable Woodchopper High-to-Low", "gym", "Cable", "reps", "Intermediate", "cable_fly", ["Shoulders"]),
        ("Cable Woodchopper Low-to-High", "gym", "Cable", "reps", "Intermediate", "cable_fly", ["Shoulders"]),
        ("Pallof Press", "gym", "Cable", "reps", "Beginner", "chest_press_standing", ["Shoulders"]),
        ("Isometric Pallof Press Hold", "gym", "Cable", "timer", "Beginner", "chest_press_standing", ["Shoulders"]),
        ("Machine Ab Crunch", "gym", "Machine", "reps", "Beginner", "crunch", []),
        ("Dumbbell Side Bend", "gym", "Dumbbell", "reps", "Beginner", "carry", ["Forearms"]),
        ("Suitcase Carry", "gym", "Dumbbell", "timer", "Beginner", "carry", ["Forearms", "Back"]),
        ("Mountain Climber", "calisthenics", "Bodyweight", "timer", "Beginner", "plank", ["Shoulders", "Quads"]),
        ("Cross-Body Mountain Climber", "calisthenics", "Bodyweight", "timer", "Intermediate", "plank", ["Shoulders", "Quads"]),
        ("Band Pallof Press", "calisthenics", "Resistance Band", "reps", "Beginner", "chest_press_standing", []),
        ("L-Sit Leg Lift Over Object", "calisthenics", "Bodyweight", "reps", "Intermediate", "l_sit", ["Quads"]),
    ],
    "Quads": [
        ("Barbell Back Squat", "gym", "Barbell", "reps", "Intermediate", "squat", ["Glutes", "Hamstrings", "Core"]),
        ("High-Bar Back Squat", "gym", "Barbell", "reps", "Intermediate", "squat", ["Glutes", "Core"]),
        ("Low-Bar Back Squat", "gym", "Barbell", "reps", "Advanced", "squat", ["Glutes", "Hamstrings", "Back"]),
        ("Barbell Front Squat", "gym", "Barbell", "reps", "Advanced", "squat", ["Core", "Glutes", "Back"]),
        ("Paused Back Squat", "gym", "Barbell", "reps", "Advanced", "squat", ["Glutes", "Core"]),
        ("Box Squat", "gym", "Barbell", "reps", "Intermediate", "squat", ["Glutes", "Hamstrings"]),
        ("Zercher Squat", "gym", "Barbell", "reps", "Advanced", "squat", ["Core", "Back", "Glutes"]),
        ("Overhead Squat", "gym", "Barbell", "reps", "Advanced", "squat", ["Shoulders", "Core", "Glutes"]),
        ("Barbell Reverse Lunge", "gym", "Barbell", "reps", "Intermediate", "lunge", ["Glutes", "Hamstrings"]),
        ("Barbell Walking Lunge", "gym", "Barbell", "reps", "Intermediate", "lunge", ["Glutes", "Core"]),
        ("Barbell Split Squat", "gym", "Barbell", "reps", "Intermediate", "lunge", ["Glutes"]),
        ("Barbell Step-Up", "gym", "Barbell", "reps", "Intermediate", "lunge", ["Glutes", "Calves"]),
        ("Dumbbell Goblet Squat", "gym", "Dumbbell", "reps", "Beginner", "squat", ["Glutes", "Core"]),
        ("Heel-Elevated Goblet Squat", "gym", "Dumbbell", "reps", "Beginner", "squat", ["Glutes"]),
        ("Dumbbell Front Squat", "gym", "Dumbbell", "reps", "Intermediate", "squat", ["Glutes", "Core"]),
        ("Dumbbell Walking Lunge", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes", "Forearms"]),
        ("Dumbbell Reverse Lunge", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes", "Hamstrings"]),
        ("Dumbbell Forward Lunge", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Dumbbell Lateral Lunge", "gym", "Dumbbell", "reps", "Intermediate", "lunge", ["Glutes", "Hamstrings"]),
        ("Dumbbell Curtsy Lunge", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Dumbbell Step-Up", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes", "Calves"]),
        ("Dumbbell Split Squat", "gym", "Dumbbell", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Kettlebell Goblet Squat", "gym", "Kettlebell", "reps", "Beginner", "squat", ["Glutes", "Core"]),
        ("Double Kettlebell Front Squat", "gym", "Kettlebell", "reps", "Intermediate", "squat", ["Core", "Glutes"]),
        ("Kettlebell Reverse Lunge", "gym", "Kettlebell", "reps", "Beginner", "lunge", ["Glutes", "Core"]),
        ("Leg Press Machine", "gym", "Machine", "reps", "Beginner", "leg_press", ["Glutes", "Hamstrings"]),
        ("Single-Leg Press", "gym", "Machine", "reps", "Intermediate", "leg_press", ["Glutes"]),
        ("Narrow-Stance Leg Press", "gym", "Machine", "reps", "Intermediate", "leg_press", ["Glutes"]),
        ("Hack Squat Machine", "gym", "Machine", "reps", "Intermediate", "leg_press", ["Glutes"]),
        ("Pendulum Squat Machine", "gym", "Machine", "reps", "Intermediate", "squat", ["Glutes"]),
        ("V-Squat Machine", "gym", "Machine", "reps", "Intermediate", "squat", ["Glutes"]),
        ("Belt Squat Machine", "gym", "Machine", "reps", "Intermediate", "squat", ["Glutes"]),
        ("Seated Leg Extension", "gym", "Machine", "reps", "Beginner", "leg_ext", []),
        ("Single-Leg Extension", "gym", "Machine", "reps", "Beginner", "leg_ext", []),
        ("Smith Machine Squat", "gym", "Smith Machine", "reps", "Beginner", "squat", ["Glutes"]),
        ("Smith Machine Split Squat", "gym", "Smith Machine", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Cable Spanish Squat", "gym", "Cable", "reps", "Intermediate", "squat", ["Glutes"]),
        ("Resistance Band Squat", "calisthenics", "Resistance Band", "reps", "Beginner", "squat", ["Glutes"]),
        ("Bodyweight Air Squat", "calisthenics", "Bodyweight", "reps", "Beginner", "squat", ["Glutes"]),
        ("Tempo Bodyweight Squat", "calisthenics", "Bodyweight", "reps", "Beginner", "squat", ["Glutes", "Core"]),
        ("Jump Squat", "calisthenics", "Bodyweight", "reps", "Intermediate", "squat", ["Glutes", "Calves"]),
        ("Bodyweight Walking Lunge", "calisthenics", "Bodyweight", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Bodyweight Reverse Lunge", "calisthenics", "Bodyweight", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Split Squat Pulse", "calisthenics", "Bodyweight", "reps", "Beginner", "lunge", ["Glutes"]),
        ("Jumping Lunge", "calisthenics", "Bodyweight", "reps", "Advanced", "lunge", ["Glutes", "Calves"]),
        ("Wall Sit Hold", "calisthenics", "Bodyweight", "timer", "Beginner", "wall_sit", ["Glutes"]),
        ("Single-Leg Wall Sit", "calisthenics", "Bodyweight", "timer", "Intermediate", "wall_sit", ["Glutes"]),
        ("Pistol Squat", "calisthenics", "Bodyweight", "reps", "Advanced", "squat", ["Glutes", "Core", "Calves"]),
        ("Box Pistol Squat", "calisthenics", "Bench", "reps", "Intermediate", "squat", ["Glutes", "Core"]),
        ("Assisted Pistol Squat", "calisthenics", "Rings", "reps", "Intermediate", "squat", ["Glutes", "Core"]),
        ("Shrimp Squat", "calisthenics", "Bodyweight", "reps", "Advanced", "lunge", ["Glutes", "Core"]),
        ("Sissy Squat", "calisthenics", "Bodyweight", "reps", "Advanced", "leg_ext", ["Core"]),
        ("Reverse Nordic Curl", "calisthenics", "Bodyweight", "reps", "Intermediate", "leg_ext", ["Core"]),
        ("Cossack Squat", "calisthenics", "Bodyweight", "reps", "Intermediate", "lunge", ["Glutes", "Hamstrings"]),
        ("Skater Squat", "calisthenics", "Bodyweight", "reps", "Intermediate", "lunge", ["Glutes"]),
    ],
    "Hamstrings": [
        ("Barbell Romanian Deadlift", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Glutes", "Back", "Forearms"]),
        ("Stiff-Legged Barbell Deadlift", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Glutes", "Back"]),
        ("Deficit Romanian Deadlift", "gym", "Barbell", "reps", "Advanced", "deadlift", ["Glutes", "Back"]),
        ("Barbell Good Morning", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Glutes", "Back"]),
        ("Seated Barbell Good Morning", "gym", "Barbell", "reps", "Intermediate", "deadlift", ["Back"]),
        ("Single-Leg Barbell RDL", "gym", "Barbell", "reps", "Advanced", "deadlift", ["Glutes", "Core"]),
        ("Dumbbell Romanian Deadlift", "gym", "Dumbbell", "reps", "Beginner", "deadlift", ["Glutes", "Back"]),
        ("Single-Leg Dumbbell RDL", "gym", "Dumbbell", "reps", "Intermediate", "deadlift", ["Glutes", "Core"]),
        ("B-Stance Dumbbell RDL", "gym", "Dumbbell", "reps", "Beginner", "deadlift", ["Glutes"]),
        ("Dumbbell Stiff-Leg Deadlift", "gym", "Dumbbell", "reps", "Beginner", "deadlift", ["Glutes", "Back"]),
        ("Dumbbell Lying Leg Curl", "gym", "Dumbbell", "reps", "Intermediate", "leg_curl", []),
        ("Kettlebell Romanian Deadlift", "gym", "Kettlebell", "reps", "Beginner", "deadlift", ["Glutes", "Back"]),
        ("Kettlebell Swing", "gym", "Kettlebell", "reps", "Intermediate", "kettlebell_swing", ["Glutes", "Back", "Core"]),
        ("Single-Arm Kettlebell Swing", "gym", "Kettlebell", "reps", "Intermediate", "kettlebell_swing", ["Glutes", "Core", "Back"]),
        ("Seated Leg Curl Machine", "gym", "Machine", "reps", "Beginner", "leg_curl", []),
        ("Lying Leg Curl Machine", "gym", "Machine", "reps", "Beginner", "leg_curl", []),
        ("Standing Single-Leg Curl Machine", "gym", "Machine", "reps", "Beginner", "leg_curl", []),
        ("Smith Machine RDL", "gym", "Smith Machine", "reps", "Beginner", "deadlift", ["Glutes", "Back"]),
        ("Cable Pull-Through", "gym", "Cable", "reps", "Beginner", "kettlebell_swing", ["Glutes", "Core"]),
        ("Cable Standing Leg Curl", "gym", "Cable", "reps", "Beginner", "leg_curl", []),
        ("Glute-Ham Raise", "gym", "Machine", "reps", "Advanced", "nordic", ["Glutes", "Calves"]),
        ("Band Leg Curl", "calisthenics", "Resistance Band", "reps", "Beginner", "leg_curl", []),
        ("Band Good Morning", "calisthenics", "Resistance Band", "reps", "Beginner", "deadlift", ["Glutes", "Back"]),
        ("Band Romanian Deadlift", "calisthenics", "Resistance Band", "reps", "Beginner", "deadlift", ["Glutes"]),
        ("Nordic Hamstring Curl", "calisthenics", "Bodyweight", "reps", "Advanced", "nordic", ["Glutes", "Calves"]),
        ("Band-Assisted Nordic Curl", "calisthenics", "Resistance Band", "reps", "Intermediate", "nordic", ["Glutes"]),
        ("Slider Hamstring Curl", "calisthenics", "Bodyweight", "reps", "Intermediate", "hip_thrust", ["Glutes", "Core"]),
        ("Single-Leg Slider Curl", "calisthenics", "Bodyweight", "reps", "Advanced", "hip_thrust", ["Glutes", "Core"]),
        ("Glute Bridge Walkout", "calisthenics", "Bodyweight", "reps", "Beginner", "hip_thrust", ["Glutes", "Core"]),
        ("Single-Leg Hip Hinge", "calisthenics", "Bodyweight", "reps", "Beginner", "deadlift", ["Glutes", "Core"]),
        ("Elevated Heels Hamstring Bridge", "calisthenics", "Bench", "reps", "Beginner", "hip_thrust", ["Glutes"]),
        ("Long-Lever Hamstring Bridge Hold", "calisthenics", "Bodyweight", "timer", "Intermediate", "hip_thrust", ["Glutes"]),
        ("Single-Leg Long-Lever Bridge Hold", "calisthenics", "Bodyweight", "timer", "Advanced", "hip_thrust", ["Glutes"]),
        ("Swiss Ball Leg Curl", "calisthenics", "Other", "reps", "Intermediate", "hip_thrust", ["Glutes", "Core"]),
        ("Ring Hamstring Curl", "calisthenics", "Rings", "reps", "Intermediate", "hip_thrust", ["Glutes", "Core"]),
    ],
    "Glutes": [
        ("Barbell Hip Thrust", "gym", "Barbell", "reps", "Intermediate", "hip_thrust", ["Hamstrings", "Core"]),
        ("Paused Barbell Hip Thrust", "gym", "Barbell", "reps", "Intermediate", "hip_thrust", ["Hamstrings"]),
        ("Single-Leg Barbell Hip Thrust", "gym", "Barbell", "reps", "Advanced", "hip_thrust", ["Hamstrings", "Core"]),
        ("Barbell Glute Bridge", "gym", "Barbell", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Kas Glute Bridge", "gym", "Barbell", "reps", "Intermediate", "hip_thrust", ["Hamstrings"]),
        ("Bulgarian Split Squat Dumbbell", "gym", "Dumbbell", "reps", "Intermediate", "lunge", ["Quads", "Core"]),
        ("Dumbbell Hip Thrust", "gym", "Dumbbell", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Dumbbell Sumo Squat", "gym", "Dumbbell", "reps", "Beginner", "squat", ["Quads", "Hamstrings"]),
        ("Dumbbell Glute Bridge", "gym", "Dumbbell", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Dumbbell Frog Pump", "gym", "Dumbbell", "reps", "Beginner", "hip_thrust", []),
        ("Kettlebell Sumo Squat", "gym", "Kettlebell", "reps", "Beginner", "squat", ["Quads"]),
        ("Smith Machine Hip Thrust", "gym", "Smith Machine", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Hip Thrust Machine", "gym", "Machine", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Seated Hip Abduction Machine", "gym", "Machine", "reps", "Beginner", "leg_ext", []),
        ("Seated Hip Adduction Machine", "gym", "Machine", "reps", "Beginner", "leg_ext", []),
        ("Glute Kickback Machine", "gym", "Machine", "reps", "Beginner", "kickback", ["Hamstrings"]),
        ("Cable Glute Kickback", "gym", "Cable", "reps", "Beginner", "kickback", ["Hamstrings"]),
        ("Cable Hip Abduction", "gym", "Cable", "reps", "Beginner", "kickback", []),
        ("Cable Side-Lying Hip Raise", "gym", "Cable", "reps", "Intermediate", "side_plank", []),
        ("Bodyweight Glute Bridge", "calisthenics", "Bodyweight", "reps", "Beginner", "hip_thrust", ["Hamstrings", "Core"]),
        ("Single-Leg Glute Bridge", "calisthenics", "Bodyweight", "reps", "Intermediate", "hip_thrust", ["Hamstrings", "Core"]),
        ("Feet-Elevated Glute Bridge", "calisthenics", "Bench", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Glute Bridge Hold", "calisthenics", "Bodyweight", "timer", "Beginner", "hip_thrust", ["Hamstrings", "Core"]),
        ("Bodyweight Frog Pump", "calisthenics", "Bodyweight", "reps", "Beginner", "hip_thrust", []),
        ("Bodyweight Bulgarian Split Squat", "calisthenics", "Bench", "reps", "Intermediate", "lunge", ["Quads", "Core"]),
        ("Donkey Kick", "calisthenics", "Bodyweight", "reps", "Beginner", "kickback", ["Hamstrings"]),
        ("Fire Hydrant", "calisthenics", "Bodyweight", "reps", "Beginner", "kickback", []),
        ("Side-Lying Clamshell", "calisthenics", "Bodyweight", "reps", "Beginner", "hip_thrust", []),
        ("Banded Clamshell", "calisthenics", "Resistance Band", "reps", "Beginner", "hip_thrust", []),
        ("Banded Lateral Monster Walk", "calisthenics", "Resistance Band", "reps", "Beginner", "squat", ["Quads"]),
        ("Banded Glute Bridge", "calisthenics", "Resistance Band", "reps", "Beginner", "hip_thrust", ["Hamstrings"]),
        ("Banded Squat Walk", "calisthenics", "Resistance Band", "timer", "Beginner", "squat", ["Quads"]),
        ("Quadruped Hip Extension Pulse", "calisthenics", "Bodyweight", "reps", "Beginner", "kickback", ["Core"]),
        ("Side-Lying Leg Lift", "calisthenics", "Bodyweight", "reps", "Beginner", "side_plank", []),
        ("Step-Down Glute Tap", "calisthenics", "Bench", "reps", "Intermediate", "lunge", ["Quads"]),
    ],
    "Calves": [
        ("Standing Barbell Calf Raise", "gym", "Barbell", "reps", "Beginner", "calf_raise", []),
        ("Seated Barbell Calf Raise", "gym", "Barbell", "reps", "Beginner", "calf_raise", []),
        ("Standing Dumbbell Calf Raise", "gym", "Dumbbell", "reps", "Beginner", "calf_raise", []),
        ("Single-Leg Dumbbell Calf Raise", "gym", "Dumbbell", "reps", "Intermediate", "calf_raise", []),
        ("Seated Dumbbell Calf Raise", "gym", "Dumbbell", "reps", "Beginner", "calf_raise", []),
        ("Standing Calf Raise Machine", "gym", "Machine", "reps", "Beginner", "calf_raise", []),
        ("Seated Calf Raise Machine", "gym", "Machine", "reps", "Beginner", "calf_raise", []),
        ("Leg Press Calf Raise", "gym", "Machine", "reps", "Beginner", "leg_press", []),
        ("Smith Machine Calf Raise", "gym", "Smith Machine", "reps", "Beginner", "calf_raise", []),
        ("Donkey Calf Raise", "gym", "Machine", "reps", "Intermediate", "calf_raise", []),
        ("Bodyweight Calf Raise", "calisthenics", "Bodyweight", "reps", "Beginner", "calf_raise", []),
        ("Single-Leg Bodyweight Calf Raise", "calisthenics", "Bodyweight", "reps", "Intermediate", "calf_raise", []),
        ("Elevated Step Calf Raise", "calisthenics", "Bench", "reps", "Beginner", "calf_raise", []),
        ("Isometric Calf Raise Hold", "calisthenics", "Bodyweight", "timer", "Beginner", "calf_raise", []),
        ("Tibialis Anterior Wall Raise", "calisthenics", "Bodyweight", "reps", "Beginner", "calf_raise", []),
    ],
    "Full Body": [
        ("Barbell Clean and Press", "gym", "Barbell", "reps", "Advanced", "overhead_press", ["Quads", "Glutes", "Shoulders", "Back"]),
        ("Barbell Thruster", "gym", "Barbell", "reps", "Intermediate", "squat", ["Shoulders", "Triceps", "Glutes", "Core"]),
        ("Barbell Power Clean", "gym", "Barbell", "reps", "Advanced", "deadlift", ["Back", "Glutes", "Hamstrings", "Shoulders"]),
        ("Dumbbell Thruster", "gym", "Dumbbell", "reps", "Intermediate", "squat", ["Shoulders", "Triceps", "Glutes"]),
        ("Dumbbell Devil Press", "gym", "Dumbbell", "reps", "Advanced", "burpee", ["Chest", "Shoulders", "Core", "Quads"]),
        ("Dumbbell Man Maker", "gym", "Dumbbell", "reps", "Advanced", "pushup", ["Back", "Shoulders", "Quads", "Core"]),
        ("Kettlebell Turkish Get-Up", "gym", "Kettlebell", "reps", "Advanced", "carry", ["Core", "Shoulders", "Glutes", "Quads"]),
        ("Kettlebell Clean and Jerk", "gym", "Kettlebell", "reps", "Advanced", "overhead_press", ["Glutes", "Hamstrings", "Core"]),
        ("Farmer's Walk", "gym", "Dumbbell", "timer", "Beginner", "carry", ["Forearms", "Back", "Core"]),
        ("Sled Push", "gym", "Other", "timer", "Intermediate", "carry", ["Quads", "Glutes", "Calves", "Core"]),
        ("Battle Rope Waves", "gym", "Other", "timer", "Intermediate", "carry", ["Shoulders", "Core", "Forearms"]),
        ("Burpee", "calisthenics", "Bodyweight", "reps", "Intermediate", "burpee", ["Chest", "Quads", "Shoulders", "Core"]),
        ("Burpee Pull-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "burpee", ["Back", "Chest", "Quads", "Core"]),
        ("Bar Muscle-Up", "calisthenics", "Pull-up Bar", "reps", "Advanced", "pullup", ["Chest", "Back", "Triceps", "Core"]),
        ("Jumping Jacks", "calisthenics", "Bodyweight", "timer", "Beginner", "burpee", ["Calves", "Shoulders"]),
    ],
}

# Pattern-specific realistic coaching text so every exercise has clear, actionable guidance
PATTERN_COACHING = {
    "bench_press": {
        "prep": "Set your eyes directly beneath the weight, plant your feet flat, retract and depress your shoulder blades, and maintain a natural arch in your lower back.",
        "exec": [
            "Unrack or position the weight above your mid-chest with wrists stacked directly over elbows.",
            "Inhale and lower with control until you reach a deep chest stretch with elbows tucked roughly 45 degrees.",
            "Drive upward and slightly back toward the starting line, squeezing your chest at lockout without shrugging shoulders."
        ],
        "tips": [
            "Keep glutes glued to the bench and shoulder blades pinned together throughout the set.",
            "Avoid flaring elbows straight out to 90 degrees to protect your shoulders."
        ]
    },
    "incline_press": {
        "prep": "Adjust the bench to a 30–45 degree incline, plant both feet firmly, brace your core, and retract your shoulder blades back into the pad.",
        "exec": [
            "Hold the load over your upper chest with neutral wrists and elbows tucked slightly.",
            "Lower smoothly to just below the collarbone while maintaining steady tension.",
            "Press smoothly back up along a slight arc to full extension without locking out harshly."
        ],
        "tips": [
            "Keep the bench angle around 30 degrees to bias the upper chest over the front delts.",
            "Control the bottom pause briefly instead of bouncing."
        ]
    },
    "decline_press": {
        "prep": "Secure your legs on the decline bench pads, lie back carefully, draw shoulder blades together, and grip securely.",
        "exec": [
            "Start with the weight aligned over your lower chest.",
            "Lower steadily until elbows pass slightly below the torso plane.",
            "Press back smoothly over the lower pec line and exhale near the top."
        ],
        "tips": [
            "Keep your neck relaxed and chin slightly tucked.",
            "Move deliberately so you stay balanced against the decline angle."
        ]
    },
    "floor_press": {
        "prep": "Lie flat on the floor with knees bent and feet planted. Pack your shoulder blades down into the mat and grip the load tightly.",
        "exec": [
            "Lower the weight under control until the backs of your upper arms gently touch the floor.",
            "Pause for a brief beat while keeping your muscles tight and wrists stacked.",
            "Press explosively back up to arm's length over your mid-chest."
        ],
        "tips": [
            "Do not bounce your elbows off the floor; pause lightly.",
            "Tuck elbows roughly 45 degrees to emphasize triceps and mid-chest."
        ]
    },
    "chest_press_seated": {
        "prep": "Adjust the seat height so the handles line up with your mid-chest. Sit tall with upper back firmly against the pad and feet grounded.",
        "exec": [
            "Grip the handles with stacked wrists and engage your chest and core.",
            "Push forward smoothly until arms are nearly extended without rolling shoulders forward.",
            "Return slowly until you feel a comfortable stretch across your pectorals."
        ],
        "tips": [
            "Keep your head and upper back glued to the backrest.",
            "Control the eccentric return for 2 full seconds."
        ]
    },
    "chest_press_standing": {
        "prep": "Stand in a split or shoulder-width stance with ribs down, glutes tight, and core braced to resist twisting or leaning back.",
        "exec": [
            "Bring the load to chest level right along the midline.",
            "Press straight out while keeping shoulders packed down and away from ears.",
            "Return with control to the chest without letting your torso rotate."
        ],
        "tips": [
            "Brace your abs hard—this movement doubles as core stability work.",
            "Squeeze your pecs actively during the outward press."
        ]
    },
    "chest_fly": {
        "prep": "Set up with shoulder blades retracted, slight bend fixed in your elbows, and core braced against the bench.",
        "exec": [
            "Open your arms wide in a smooth hugging arc until you feel a strong chest stretch.",
            "Maintain the exact same elbow angle throughout the entire range of motion.",
            "Sweep your arms back together over your chest and squeeze hard at the top."
        ],
        "tips": [
            "Think of wrapping your arms around a large tree rather than pressing.",
            "Use lighter weight and slow tempo to maximize chest stretch."
        ]
    },
    "pec_deck": {
        "prep": "Adjust seat height so handles or pads align with mid-chest. Keep shoulder blades down and back against the pad.",
        "exec": [
            "Sweep arms forward in a wide arc until hands nearly meet in front of your sternum.",
            "Hold the peak squeeze for 1 full second.",
            "Open slowly until you feel a deep stretch without your shoulders rolling forward."
        ],
        "tips": [
            "Keep a soft, locked bend in your elbows the entire time.",
            "Stop slightly shy of the weight stack touching to keep constant tension."
        ]
    },
    "cable_fly": {
        "prep": "Set pulleys to the target height, step into a staggered athletic stance, keep chest proud, and maintain a slight elbow bend.",
        "exec": [
            "Arc both hands forward and together along the target chest line.",
            "Squeeze firmly at peak contraction, crossing slightly if mobility permits.",
            "Return slowly under tension until your chest feels fully stretched."
        ],
        "tips": [
            "Keep your torso completely still—don't heave with your hips.",
            "Lead the motion with your inner elbows, not your wrists."
        ]
    },
    "pushup": {
        "prep": "Place hands firmly on the surface with fingers spread, body in a rigid straight line from head to heels, glutes and core braced.",
        "exec": [
            "Lower your chest steadily toward the floor while elbows angle back roughly 45 degrees.",
            "Keep hips level and core locked so your lower back never sags.",
            "Push the floor away cleanly to full arm extension and gently protract the shoulders at the top."
        ],
        "tips": [
            "Imagine screwing your hands into the floor to create stable shoulder torque.",
            "Look slightly ahead of your hands to keep your neck neutral."
        ]
    },
    "dip": {
        "prep": "Support yourself on the bars or rings with arms straight, shoulders depressed down away from your ears, and core braced.",
        "exec": [
            "Lean slightly forward for chest bias (or stay more upright for triceps) and bend elbows slowly.",
            "Lower until shoulders reach roughly level with elbows without straining the joint.",
            "Drive back smoothly to full lockout while keeping shoulders packed down."
        ],
        "tips": [
            "Never let your shoulders shrug up near your ears at the bottom.",
            "Control every inch of the descent before pushing back up."
        ]
    },
    "pullover": {
        "prep": "Set your upper back firmly or stand tall facing the cable with chest lifted, slight bend in elbows, and ribs pulled down.",
        "exec": [
            "Lower or sweep the weight in a long smooth arc overhead while keeping arms nearly straight.",
            "Stretch through your lats and ribcage without arching your lower back.",
            "Pull back along the same arc toward your sternum/hips using your lats and chest."
        ],
        "tips": [
            "Focus on driving the movement with your elbows, not your hands.",
            "Stop if you feel sharp shoulder pinching and slightly narrow your range."
        ]
    },
    "deadlift": {
        "prep": "Stand with feet hip-to-shoulder width apart, hinge hips back with a neutral flat spine, grip firmly, and pull slack out of the load.",
        "exec": [
            "Brace your abdomen hard and keep your lats engaged as if protecting your armpits.",
            "Drive your feet through the floor, extending hips and knees together while keeping the weight close to your shins/thighs.",
            "Stand tall with glutes squeezed at the top, then hinge hips back smoothly to return."
        ],
        "tips": [
            "Keep a neutral spine from tailbone to neck—never round the lower back.",
            "Let your hips do the work rather than hyperextending your back at lockout."
        ]
    },
    "row": {
        "prep": "Hinge forward at the hips with a flat back, chest lifted, knees softly bent, and core braced tightly.",
        "exec": [
            "Let arms extend fully to stretch the mid-back and lats.",
            "Drive elbows back and slightly inward toward your hips, squeezing shoulder blades together.",
            "Pause briefly at the top, then lower slowly with total control."
        ],
        "tips": [
            "Keep your torso angle steady—avoid jerking upright with momentum.",
            "Pull with your elbows rather than curling with your biceps."
        ]
    },
    "seated_row": {
        "prep": "Sit tall with chest up, feet braced firmly on the footplates, knees slightly soft, and shoulders relaxed forward.",
        "exec": [
            "Pull the handle toward your lower ribcage or belly button while driving elbows behind your torso.",
            "Squeeze shoulder blades together firmly for 1 second at the finish.",
            "Extend arms smoothly back to start, allowing a gentle lat stretch without rounding your lower back."
        ],
        "tips": [
            "Keep your torso mostly vertical instead of rocking wildly back and forth.",
            "Lead with your elbows and depress your shoulders away from your ears."
        ]
    },
    "pulldown": {
        "prep": "Lock thighs firmly under the pad, grab the bar/handle evenly, lift your chest slightly, and pack shoulders down.",
        "exec": [
            "Initiate the pull by depressing your shoulder blades downward.",
            "Draw elbows toward your hips until the handle reaches your upper chest.",
            "Return smoothly all the way overhead until your lats reach a full stretch."
        ],
        "tips": [
            "Avoid leaning way back into a rowing angle; keep a slight steady tilt.",
            "Think of pulling the bar through your elbows into your side pockets."
        ]
    },
    "pullup": {
        "prep": "Grab the bar with a firm full grip, engage your shoulders gently (not dead-lax unless hanging), brace core, and keep legs steady.",
        "exec": [
            "Pull your shoulder blades down and back to initiate the ascent.",
            "Drive elbows down to your sides until your chin clears the bar or chest nears the bar.",
            "Lower smoothly to a controlled hang before beginning the next rep."
        ],
        "tips": [
            "Avoid kicking or kipping with your legs for strict strength.",
            "Squeeze your glutes and abs to prevent body swing."
        ]
    },
    "inverted_row": {
        "prep": "Grip the bar or rings with body suspended underneath in a rigid straight plank from head to heels.",
        "exec": [
            "Engage your core and glutes to keep your hips aligned with your torso.",
            "Pull your chest cleanly up toward the bar/rings, squeezing shoulder blades together.",
            "Lower with full control until arms are straight."
        ],
        "tips": [
            "Bend your knees to make it easier, or elevate your feet to increase difficulty.",
            "Keep wrists straight and elbows tucked around 45 degrees."
        ]
    },
    "front_lever": {
        "prep": "Grip the pull-up bar firmly, depress your shoulder blades, and brace your lats and core tightly before lifting.",
        "exec": [
            "Pull your hips up until your back is parallel to the floor in the selected tuck or straight progression.",
            "Press downward on the bar with straight arms and lock your pelvis flat.",
            "Hold steady breathing smoothly for the target duration before descending cleanly."
        ],
        "tips": [
            "Keep elbows completely locked out throughout the hold.",
            "Drop back a progression if your hips sag below shoulder height."
        ]
    },
    "face_pull": {
        "prep": "Set the anchor at upper-chest or eye level, hold the rope/band with thumbs pointed back, and step back to create tension.",
        "exec": [
            "Pull toward your forehead while separating your hands outward.",
            "Rotate your forearms back so wrists finish behind elbows in a double-biceps pose.",
            "Return slowly to full arm extension keeping shoulders down."
        ],
        "tips": [
            "Use lighter resistance and prioritize clean external rotation.",
            "Keep ribs tucked down—don't arch your lower back."
        ]
    },
    "shrug": {
        "prep": "Stand tall holding the load at arms' length, feet hip-width, core tight, and head in neutral alignment.",
        "exec": [
            "Elevate your shoulders straight up toward your ears without bending elbows.",
            "Pause and squeeze your upper traps hard at the top for 1 full second.",
            "Lower slowly back to a full stretched hang."
        ],
        "tips": [
            "Never roll your shoulders in circles—go straight up and straight down.",
            "Keep your chin tucked slightly rather than jutting forward."
        ]
    },
    "hyperextension": {
        "prep": "Position your hips snugly on the pad or lie face down on a mat with legs anchored and neck neutral.",
        "exec": [
            "Lower your torso gently by hinging at the hips (or lift from the floor for Superman).",
            "Contract glutes, hamstrings, and lower back to raise until your body forms a straight line.",
            "Pause briefly and lower with slow control."
        ],
        "tips": [
            "Stop at a straight line; avoid violently hyperextending your lower spine.",
            "Keep your gaze directed toward the floor ahead of you."
        ]
    },
    "overhead_press": {
        "prep": "Set your core tight, glutes squeezed, elbows slightly ahead of the load, and wrists stacked directly over forearms.",
        "exec": [
            "Press vertically overhead while slightly moving your chin clear of the bar path.",
            "Once past the forehead, stack the weight directly over your ears and mid-foot.",
            "Lower smoothly under control back to shoulder height."
        ],
        "tips": [
            "Do not lean back excessively—keep ribs pulled down toward your pelvis.",
            "Exhale forcefully as you drive through the sticking point."
        ]
    },
    "lateral_raise": {
        "prep": "Stand or sit tall with a slight forward lean, holding weights just outside your thighs with softly bent elbows.",
        "exec": [
            "Sweep your arms out to your sides slightly ahead of the torso plane (scapular plane).",
            "Raise smoothly until elbows reach roughly shoulder height without shrugging your traps.",
            "Lower with a slow 2–3 second descent back toward your sides."
        ],
        "tips": [
            "Think of pushing the weights out toward the walls rather than lifting upward.",
            "Keep pinky fingers level or slightly below thumbs to stay shoulder-friendly."
        ]
    },
    "raise": {
        "prep": "Stand tall with feet shoulder-width, core braced, and chest lifted holding the load in front of your thighs.",
        "exec": [
            "Raise cleanly with straight (softly unlocked) arms or high elbows up to roughly shoulder height.",
            "Pause briefly at the top without swinging your torso.",
            "Lower smoothly back down keeping tension on your front/side delts."
        ],
        "tips": [
            "Avoid using hip drive to heave heavy weight up.",
            "Keep shoulders depressed away from your ears."
        ]
    },
    "rear_delt_fly": {
        "prep": "Hinge forward with a neutral spine or sit facing the machine pad, arms hanging straight down with soft elbow bends.",
        "exec": [
            "Sweep arms outward and back leading with the backs of your hands and elbows.",
            "Squeeze your rear delts and upper back tightly at full width.",
            "Return slowly under control without letting shoulders slump loose."
        ],
        "tips": [
            "Avoid pinching the traps aggressively upward—sweep wide.",
            "Lighter weight with strict form builds rear delts much faster."
        ]
    },
    "pike_pushup": {
        "prep": "Enter an inverted V position with hips pushed high, hands slightly wider than shoulders, and heels pressing toward the floor.",
        "exec": [
            "Shift forward as elbows bend so the crown of your head tracks smoothly toward a tripod point in front of your hands.",
            "Touch down lightly or pause near the bottom with elbows tucked.",
            "Press back up and push your head through your arms toward the starting pike."
        ],
        "tips": [
            "Create a triangle between your two hands and head—don't drop straight between thumbs.",
            "Elevate your feet higher to increase shoulder load."
        ]
    },
    "handstand": {
        "prep": "Place hands shoulder-width apart with fingers spread firmly into the floor, wrists warm, and arms fully locked out.",
        "exec": [
            "Kick up cleanly into alignment with hips stacked over shoulders and ribs tucked down.",
            "Push tall through your shoulders and squeeze glutes and legs together.",
            "Hold calmly (or lower head gently for push-ups) while gripping fingertips for balance."
        ],
        "tips": [
            "Avoid arching your lower back into a banana shape; tuck your tailbone.",
            "Look right between your thumbs to keep alignment tight."
        ]
    },
    "curl": {
        "prep": "Stand or sit tall with elbows pinned comfortably near your ribs, shoulders back, and core braced.",
        "exec": [
            "Curl the load upward by flexing strictly at the elbow joint while squeezing your biceps.",
            "Hold the peak contraction for a full second at the top.",
            "Lower smoothly to nearly straight arms for a complete stretch."
        ],
        "tips": [
            "Keep upper arms locked in place—don't swing elbows forward or lean back.",
            "Control the lowering phase; that's where big bicep growth happens."
        ]
    },
    "tricep_ext": {
        "prep": "Stabilize your upper arms vertically overhead or angled behind your ears with elbows tucked inward and core braced.",
        "exec": [
            "Bend only at the elbows to lower the weight smoothly into a deep tricep stretch.",
            "Keep your upper arms motionless throughout the entire rep.",
            "Extend powerfully back to full elbow lockout, squeezing the triceps tightly."
        ],
        "tips": [
            "Avoid flaring your elbows wide apart.",
            "Brace your abs hard so your lower back stays neutral."
        ]
    },
    "pushdown": {
        "prep": "Stand facing the pulley/anchor, hinge slightly forward, and pin both upper arms firmly to your ribcage.",
        "exec": [
            "Extend your forearms smoothly downward until arms are straight and triceps fully flexed.",
            "Spread the rope slightly apart at the bottom if using a rope attachment.",
            "Allow forearms to rise back up under control until just above parallel."
        ],
        "tips": [
            "Keep your elbows anchored to your sides like hinges.",
            "Don't press downward using your body weight or rolling shoulders."
        ]
    },
    "wrist_curl": {
        "prep": "Rest your forearms comfortably along your thighs or a flat bench with wrists hanging freely past the edge.",
        "exec": [
            "Lower your hands smoothly to open up the forearm stretch.",
            "Curl or rotate strictly through the wrists/forearms into a strong peak squeeze.",
            "Control the return back to the stretched start."
        ],
        "tips": [
            "Keep elbows and upper arms planted still throughout the set.",
            "Higher reps (12–20) respond best for stubborn forearm development."
        ]
    },
    "carry": {
        "prep": "Pick up the load safely with a flat back, lift chest proud, pack shoulders down and back, and lock in your brace.",
        "exec": [
            "Maintain crisp tall posture with level hips and shoulders.",
            "Take steady controlled steps (or hold completely still for static holds) while breathing behind a braced core.",
            "Set the weight down carefully with bent knees once time expires."
        ],
        "tips": [
            "Avoid leaning away from the load on single-arm holds.",
            "Crush the handles tightly to recruit maximum grip and upper-back tension."
        ]
    },
    "plank": {
        "prep": "Set forearms or palms directly beneath your shoulders, extend legs straight back, and tuck your pelvis slightly.",
        "exec": [
            "Squeeze your quads, glutes, and abs together as hard as possible.",
            "Push the floor away lightly through your shoulder blades and keep neck neutral.",
            "Hold steady with rhythmic diaphragmatic breathing for the full timer."
        ],
        "tips": [
            "Never let your hips sag toward the ground or pike upward.",
            "Quality rigid tension for 30s beats a sloppy 2-minute hold."
        ]
    },
    "side_plank": {
        "prep": "Lie on your side stacking your elbow directly under your shoulder and stacking or staggering your feet.",
        "exec": [
            "Drive hips high off the floor so your body forms a straight diagonal plank.",
            "Keep your chest open and top arm on your hip or reaching straight up.",
            "Hold calmly for the full timer, then repeat evenly on the opposite side."
        ],
        "tips": [
            "Don't let your hips roll forward or backward.",
            "Pull your supporting shoulder blade firmly down your back."
        ]
    },
    "hollow": {
        "prep": "Lie face up on the floor, tilt your pelvis backward, and glue your lower back solidly into the mat.",
        "exec": [
            "Lift shoulder blades off the mat and extend arms/legs as low as your core can control without arching.",
            "Hold rigid tension (or perform slow alternating moves/rocks) breathing steadily.",
            "Reset immediately if your lower back lifts off the floor."
        ],
        "tips": [
            "Zero gap under the lower back is the #1 rule.",
            "Bend your knees closer to your chest to scale down smoothly."
        ]
    },
    "crunch": {
        "prep": "Position your torso with lower back supported, hands lightly beside temples or holding weight close to your chest.",
        "exec": [
            "Exhale forcefully as you curl your ribs toward your pelvis (and pelvis toward ribs for reverse crunches).",
            "Pause briefly at peak ab contraction without pulling on your neck.",
            "Lower smoothly under full muscular control."
        ],
        "tips": [
            "Move through spinal flexion—not by yanking upward with your chin.",
            "Slow each rep down so momentum never takes over."
        ]
    },
    "leg_raise": {
        "prep": "Lie flat or hang steadily from the bar/chair with shoulders engaged and core lightly braced.",
        "exec": [
            "Raise your knees or straight legs smoothly upward while actively curling your pelvis slightly upward at the top.",
            "Pause briefly with abs fully shortened.",
            "Lower slowly without swinging your torso or arching your lower back."
        ],
        "tips": [
            "Posteriorly tilt your pelvis at the top to truly hit the lower abs.",
            "Avoid dropping legs rapidly on the way down."
        ]
    },
    "l_sit": {
        "prep": "Place hands firmly on the floor, parallette bars, or rings with elbows fully locked and shoulders pushed downward.",
        "exec": [
            "Depress your shoulder blades aggressively to lift your hips off the ground.",
            "Raise tucked knees or completely straight legs parallel to the floor.",
            "Hold tight with pointed toes and steady breaths for the full target time."
        ],
        "tips": [
            "Keep your elbows bone-straight and shoulders far away from your ears.",
            "Use tucked legs first to build compression strength cleanly."
        ]
    },
    "ab_wheel": {
        "prep": "Kneel on a padded surface holding the wheel/rings directly under shoulders with glutes squeezed and ribs tucked down.",
        "exec": [
            "Roll forward smoothly letting your hips and shoulders open together in one straight line.",
            "Go only as far as you can maintain zero lower-back arch.",
            "Pull back sharply through your abs and lats to return to the start."
        ],
        "tips": [
            "Never stick your butt back first before rolling—your hips move with your torso.",
            "Brace your core as if bracing for a punch the entire rep."
        ]
    },
    "squat": {
        "prep": "Set feet roughly shoulder-width apart (toes angled slightly outward), brace your core 360 degrees, and keep chest tall.",
        "exec": [
            "Initiate by unlocking knees and hips simultaneously, tracking knees directly over your toes.",
            "Descend under control until thighs hit parallel or deeper while heels stay firmly grounded.",
            "Drive hard through the whole foot to stand tall and finish with glutes tight."
        ],
        "tips": [
            "Keep weight balanced across your midfoot—don't tip onto your toes.",
            "Inhale and brace before each rep; exhale as you clear the sticking point."
        ]
    },
    "lunge": {
        "prep": "Stand tall with feet hip-width apart, core braced, chest lifted, and hands holding load or on hips.",
        "exec": [
            "Step forward, backward, or out laterally and lower straight down until both knees reach roughly 90 degrees.",
            "Keep your front knee aligned cleanly over your midfoot and heel planted.",
            "Drive through your front heel/midfoot to return powerfully to standing."
        ],
        "tips": [
            "Avoid letting your front knee collapse inward.",
            "Keep a slight forward torso lean for extra glute bias or stay upright for more quads."
        ]
    },
    "leg_press": {
        "prep": "Sit deep into the seat so your lower back and tailbone remain pinned flat against the pad. Place feet securely on the sled.",
        "exec": [
            "Release the safety catches and lower the sled smoothly until knees reach deep flexion without tailbone lifting.",
            "Pause briefly at the bottom while staying tight.",
            "Press smoothly back up leaving a tiny soft bend in the knees—never snap into lockout."
        ],
        "tips": [
            "Higher feet bias glutes/hamstrings; lower feet bias quads.",
            "Stop lowering right before your hips peel off the seat pad."
        ]
    },
    "leg_ext": {
        "prep": "Adjust the backrest so knees align straight with the machine's pivot point and pad rests right above your ankles.",
        "exec": [
            "Grip the side handles firmly to anchor your hips into the seat.",
            "Extend legs smoothly until fully straight and squeeze your quads for 1 full second.",
            "Lower slowly back to the stretched start without slamming the stack."
        ],
        "tips": [
            "Keep your toes pulled slightly upward toward your shins for maximal quad engagement.",
            "Control the negative descent for 2–3 seconds."
        ]
    },
    "wall_sit": {
        "prep": "Press your back flat against a sturdy wall and walk feet forward about two feet apart.",
        "exec": [
            "Slide down until hips and knees sit at crisp 90-degree angles with shins vertical.",
            "Press lower back gently into the wall and keep hands off your thighs.",
            "Breathe calmly and hold steady until time completes."
        ],
        "tips": [
            "Never rest your hands on your knees—keep all load on the quads.",
            "Distribute pressure evenly across heels and balls of your feet."
        ]
    },
    "leg_curl": {
        "prep": "Align your knee joints with the machine pivot (or grip securely) and keep hips pressed firmly down against the pad.",
        "exec": [
            "Flex your knees smoothly to draw your heels toward your glutes.",
            "Hold the peak hamstring squeeze briefly at full bend.",
            "Extend back slowly all the way to nearly straight legs for a deep stretch."
        ],
        "tips": [
            "Don't let your hips pop off the pad when curling heavy.",
            "Keep ankles neutral or slightly flexed toward your shins."
        ]
    },
    "nordic": {
        "prep": "Kneel on a thick pad with ankles firmly anchored by a partner, rack, or sturdy support. Squeeze glutes hard.",
        "exec": [
            "Keep hips fully extended so your body stays straight from knees to head.",
            "Lower your torso toward the floor as slowly as possible using hamstring tension.",
            "Catch yourself softly on your hands and lightly push back up to repeat."
        ],
        "tips": [
            "Never bend at the waist—maintain a straight line from knee to ear.",
            "Focus on slow 4–6 second eccentrics while building strength."
        ]
    },
    "kettlebell_swing": {
        "prep": "Stand wider than shoulder-width with the weight slightly ahead of you. Hinge hips back sharply with flat back and braced lats.",
        "exec": [
            "Hike the weight cleanly back between your legs with wrists high.",
            "Snap your hips forward powerfully so glutes drive the weight to chest height—arms stay relaxed.",
            "Let gravity guide the weight down and hinge only at the very last second."
        ],
        "tips": [
            "This is a hip hinge, NOT a squat—keep shins mostly vertical.",
            "Finish standing straight and tall, never leaning backward."
        ]
    },
    "hip_thrust": {
        "prep": "Rest upper back against the bench edge or lie flat on the floor with feet firmly planted and knees bent.",
        "exec": [
            "Tuck your chin slightly, brace your abs, and drive through your heels to lift hips high.",
            "Squeeze glutes intensely at the top for 1 full second so hips lock out cleanly without arching lower back.",
            "Lower smoothly back down under control to repeat."
        ],
        "tips": [
            "Keep shins roughly vertical at the top position for max glute leverage.",
            "Keep ribs tucked down—don't flare your chest toward the ceiling."
        ]
    },
    "kickback": {
        "prep": "Stand tall facing anchor or set up on hands and knees with neutral spine and core firmly braced.",
        "exec": [
            "Drive your leg backward/outward in a smooth arc leading with your heel.",
            "Squeeze your glute strongly at full extension without rotating your hips.",
            "Return smoothly to start keeping constant tension."
        ],
        "tips": [
            "Keep your lower back completely quiet—zero arching.",
            "Hold the peak squeeze for a full second on every single rep."
        ]
    },
    "calf_raise": {
        "prep": "Stand or sit tall with balls of feet planted firmly on the platform and heels hanging slightly free.",
        "exec": [
            "Lower your heels steadily down until you feel a deep stretch in your calves.",
            "Pause briefly at the bottom to kill momentum, then press high onto your big toes.",
            "Squeeze calves firmly at the very top for 1 full second."
        ],
        "tips": [
            "Full pause at the bottom is the secret to real calf growth.",
            "Keep knees steady (straight for gastrocnemius, bent for soleus)."
        ]
    },
    "burpee": {
        "prep": "Stand athletic with feet shoulder-width apart and clear space around you.",
        "exec": [
            "Squat down, place hands on the floor, and jump or step feet back into a tight plank.",
            "Perform a smooth push-up (or chest touch), hop feet forward, and explode cleanly upward.",
            "Land softly with bent knees and flow rhythmically into the next rep."
        ],
        "tips": [
            "Brace your core during the plank so hips never slap down.",
            "Pace your breathing to sustain crisp reps."
        ]
    }
}

DEFAULT_COACHING = {
    "prep": "Set up with stable footing, neutral spine, braced core, and shoulders packed down and back.",
    "exec": [
        "Initiate the movement smoothly with control.",
        "Pause briefly at peak contraction while maintaining proper alignment.",
        "Return slowly to the starting position under full muscular tension."
    ],
    "tips": [
        "Prioritize clean range of motion over rushing reps.",
        "Breathe steadily throughout every set."
    ]
}

def main():
    exercises = []
    seen_ids = set()
    seen_names = set()
    idx = 1

    for area, items in EXERCISES_BY_AREA.items():
        for entry in items:
            name, category, equipment, count_type, difficulty, pattern, secondary = entry
            if name.lower() in seen_names:
                raise ValueError(f"Duplicate exercise name detected: {name}")
            seen_names.add(name.lower())

            ex_id = slugify(name)
            if ex_id in seen_ids:
                ex_id = f"{ex_id}-{idx}"
            seen_ids.add(ex_id)

            coaching = PATTERN_COACHING.get(pattern, DEFAULT_COACHING)
            mode_note = (
                "Track time under tension in seconds; focus on clean form throughout the full hold."
                if count_type == "timer"
                else "Focus on controlled lowering (2–3s) and a crisp squeeze on every rep."
            )
            cat_label = "Calisthenics" if category == "calisthenics" else "Gym"

            exercises.append({
                "id": ex_id,
                "name": name,
                "category": category,
                "focusArea": area,
                "secondaryMuscles": secondary,
                "equipment": equipment,
                "countType": count_type,
                "difficulty": difficulty,
                "pattern": pattern,
                "preparation": f"{coaching['prep']} ({equipment} • {cat_label}).",
                "execution": coaching["exec"],
                "keyTips": coaching["tips"],
                "notes": mode_note,
            })
            idx += 1

    assert len(exercises) == 500, f"Expected 500 exercises, got {len(exercises)}"

    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "js")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "exercises-data.js")

    content = "// Auto-generated by scripts/generate_exercises.py — 500 curated gym & calisthenics exercises\n"
    content += "window.EXERCISES_DATA = " + json.dumps(exercises, ensure_ascii=False, indent=2) + ";\n"

    with open(out_path, "w", encoding="utf-8") as f:
        f.write(content)

    # Print summary counts
    from collections import Counter
    print(f"Successfully generated {len(exercises)} unique exercises -> {out_path}")
    print("By focus area:", dict(Counter(e["focusArea"] for e in exercises)))
    print("By category:", dict(Counter(e["category"] for e in exercises)))
    print("By countType:", dict(Counter(e["countType"] for e in exercises)))

if __name__ == "__main__":
    main()
