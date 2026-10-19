# Feature: Deep Focus Mode (Pomodoro + AI Distraction Guardian)

## Overview
An AI-powered Pomodoro focus timer with real-time computer vision head-pose tracking, ambient voice/talking detection, and instant auditory distraction alarms.

## Core Components

### 1. Pomodoro Timer
- Configurable work duration (default: 25 minutes)
- Recovery break duration (default: 5 minutes)
- Visual circular clock with color-coded states
- Session completion tracking
- 528Hz Solfeggio sine wave chime on session completion

### 2. AI Focus Guardian (Computer Vision)
Every 500ms the system:
1. Captures video frame to hidden 160x120 canvas
2. Detects skin-tone pixels using heuristic (R>60, G>40, B>20, R>G, R>B)
3. Computes centroid of detected face region
4. Absence of face for 2+ seconds triggers DISTRACTION alert
5. Large centroid shift (>25px) triggers HEAD TURN alert

### 3. Voice Detection (Web Audio API)
AudioContext -> MediaStream source -> AnalyserNode
Volume threshold above 0.15 for 500ms triggers TALKING DETECTED alert

### 4. Distraction Buzzer System
On detection: Full-screen red alert, 440Hz buzzer tone, incident log entry
Focus Efficiency = 100 - (distractionCount x 4)

## Technical Notes
- All video processing is local - no data sent to server
- Falls back to manual timer if camera/mic denied
- Canvas uses willReadFrequently optimization
