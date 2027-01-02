// Crisp athletic Web Audio API cues (stopwatch ticks, escalating 5s countdown, energetic GO bell)
(function () {
  let ctx = null;
  let master = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // Smooth low-pass filter keeps transients crisp without ear-piercing harshness
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 3600;
      filter.Q.value = 0.7;
      filter.connect(ctx.destination);
      master = filter;
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Unlock iOS Safari / Android Chrome AudioContext on the very first user gesture
  if (typeof document !== "undefined") {
    const unlockOnce = () => {
      try {
        const ac = ensureContext();
        if (ac && ac.state === "running") {
          document.removeEventListener("pointerdown", unlockOnce, true);
          document.removeEventListener("touchstart", unlockOnce, true);
        }
      } catch {}
    };
    document.addEventListener("pointerdown", unlockOnce, { capture: true, passive: true });
    document.addEventListener("touchstart", unlockOnce, { capture: true, passive: true });
  }

  function tone(freq, start, duration, volume = 0.22, endFreq = null, wave = "sine") {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master || ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.025);
  }

  function buzz(pattern) {
    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
  }

  // Crisp tactile click-pop (checking off sets / quick confirm)
  function playBeep() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(560, t, 0.055, 0.2, 780, "triangle");
  }

  // Rhythmic stopwatch tick while timer is actively running (> 5s left)
  function playRunTick(isWork = true) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    if (isWork) {
      // Lively mechanical/digital gym stopwatch tick
      tone(960, t, 0.026, 0.14, 580, "triangle");
      tone(480, t, 0.02, 0.08, 360, "sine");
    } else {
      // Subtle soft recovery tick during rest
      tone(540, t, 0.022, 0.06, 380, "sine");
    }
  }

  // Escalating urgent countdown for the final 5 seconds (5 -> 4 -> 3 -> 2 -> 1)
  function playCountdownTick(secsOrFinal = 3) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    let s;
    if (typeof secsOrFinal === "boolean") {
      s = secsOrFinal ? 1 : 3;
    } else {
      s = Math.max(1, Math.min(5, Math.round(Number(secsOrFinal) || 3)));
    }
    if (s === 5) {
      // Heads-up alert
      tone(587.33, t, 0.075, 0.22, 560, "triangle");
    } else if (s === 4) {
      // Rising tension
      tone(659.25, t, 0.075, 0.25, 630, "triangle");
    } else if (s === 3) {
      // Sharper athletic ping
      tone(739.99, t, 0.08, 0.28, 710, "triangle");
      tone(1479.98, t, 0.045, 0.09, null, "sine");
    } else if (s === 2) {
      // Urgent double-pulse: hurry up!
      tone(880.0, t, 0.065, 0.29, 850, "triangle");
      tone(880.0, t + 0.115, 0.07, 0.31, 860, "triangle");
      buzz(25);
    } else {
      // Final second: high-energy urgent double-tap right before GO
      tone(987.77, t, 0.06, 0.32, 987.77, "triangle");
      tone(1174.66, t + 0.095, 0.075, 0.35, 1174.66, "triangle");
      tone(1975.53, t + 0.095, 0.055, 0.12, null, "sine");
      buzz(45);
    }
  }

  // Punchy athletic HIIT/boxing bell when starting an exercise / set ("GO!")
  function playGo() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    // Snappy rising power triad (C5 -> G5 -> C6) with bright bell attack
    tone(523.25, t, 0.075, 0.28, 540, "triangle");
    tone(783.99, t + 0.06, 0.095, 0.31, 800, "triangle");
    tone(1046.5, t + 0.12, 0.26, 0.36, 1020, "triangle");
    tone(2093.0, t + 0.12, 0.18, 0.13, 1980, "sine");
    buzz([100, 50, 160]);
  }

  // Bright double-bell finish chime when a timer / set finishes
  function playTimerDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(659.25, t, 0.12, 0.26, null, "triangle");
    tone(987.77, t + 0.1, 0.14, 0.28, null, "triangle");
    tone(1318.51, t + 0.2, 0.26, 0.3, null, "sine");
  }

  // Triumphant arpeggio on workout complete
  function playWorkoutDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(523.25, t, 0.14, 0.22, null, "triangle");
    tone(659.25, t + 0.11, 0.14, 0.24, null, "triangle");
    tone(783.99, t + 0.22, 0.16, 0.26, null, "triangle");
    tone(1046.5, t + 0.34, 0.38, 0.3, null, "sine");
  }

  // Quick 2-second sound preview for Settings (tick -> 3-2-1 urgent -> GO!)
  function playPreviewSequence() {
    const ac = ensureContext();
    if (!ac) return;
    playRunTick(true);
    setTimeout(() => playCountdownTick(5), 350);
    setTimeout(() => playCountdownTick(3), 750);
    setTimeout(() => playCountdownTick(2), 1150);
    setTimeout(() => playCountdownTick(1), 1550);
    setTimeout(() => playGo(), 1950);
  }

  // --- iOS Background Keepalive + Lock Screen MediaSession Progress + PWA Notifications ---
  let silentAudioEl = null;
  let keepAliveActive = false;

  // Build a tiny 1-second silent 8kHz mono PCM WAV Blob URL once (zero network cost)
  function getSilentWavUrl() {
    const sampleRate = 8000;
    const numSamples = sampleRate;
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);
    // All samples remain 0 (silent)
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  }

  function startKeepAlive(meta) {
    ensureContext();
    try {
      if (!silentAudioEl && typeof document !== "undefined") {
        silentAudioEl = document.createElement("audio");
        silentAudioEl.setAttribute("playsinline", "");
        silentAudioEl.loop = true;
        silentAudioEl.volume = 0.01;
        silentAudioEl.src = getSilentWavUrl();
      }
      if (silentAudioEl && silentAudioEl.paused) {
        const p = silentAudioEl.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
      keepAliveActive = true;
      if (meta) updateMediaSession(meta);
    } catch {}
  }

  function stopKeepAlive() {
    keepAliveActive = false;
    try {
      if (silentAudioEl && !silentAudioEl.paused) silentAudioEl.pause();
      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "none";
      }
    } catch {}
  }

  function updateMediaSession({ title, artist, duration, position } = {}) {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      if (typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: String(title || "Fit Me Workout"),
          artist: String(artist || "Fit Me"),
          album: "Fit Me",
          artwork: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          ],
        });
      }
      navigator.mediaSession.playbackState = keepAliveActive ? "playing" : "paused";
      if (typeof navigator.mediaSession.setActionHandler === "function") {
        try { navigator.mediaSession.setActionHandler("play", () => { if (silentAudioEl && silentAudioEl.paused) silentAudioEl.play().catch(() => {}); }); } catch {}
        try { navigator.mediaSession.setActionHandler("pause", () => {}); } catch {}
      }
      if (
        typeof navigator.mediaSession.setPositionState === "function" &&
        Number(duration) > 0 &&
        Number(position) >= 0
      ) {
        const dur = Math.max(1, Number(duration));
        const pos = Math.max(0, Math.min(dur, Number(position)));
        navigator.mediaSession.setPositionState({ duration: dur, playbackRate: 1, position: pos });
      }
    } catch {}
  }

  async function requestNotificationPermission() {
    if (typeof Notification === "undefined") return "unsupported";
    if (Notification.permission === "granted") return "granted";
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission || "denied";
    }
  }

  async function showNotification(title, body, opts = {}) {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
    const payload = {
      body: String(body || ""),
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: opts.tag || "fitme-workout",
      renotify: Boolean(opts.renotify),
      silent: Boolean(opts.silent),
      data: { url: "./" },
    };
    try {
      if (typeof navigator !== "undefined" && navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && typeof reg.showNotification === "function") {
          await reg.showNotification(String(title || "Fit Me"), payload);
          return true;
        }
      }
    } catch {}
    try {
      new Notification(String(title || "Fit Me"), payload);
      return true;
    } catch {
      return false;
    }
  }

  window.FitAudio = {
    playRunTick,
    playCountdownTick,
    playGo,
    playBeep,
    playTimerDone,
    playWorkoutDone,
    playPreviewSequence,
    startKeepAlive,
    stopKeepAlive,
    updateMediaSession,
    requestNotificationPermission,
    showNotification,
  };
})();
