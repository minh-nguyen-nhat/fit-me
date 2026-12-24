// Subtle Web Audio API chimes for rest timer & workout completion
(function () {
  let ctx = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, start, duration, volume = 0.08, type = "sine") {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playBeep() {
    const ac = ensureContext();
    if (!ac) return;
    tone(660, ac.currentTime, 0.12, 0.06);
  }

  function playTimerDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(587.33, t, 0.14, 0.08);
    tone(880, t + 0.15, 0.22, 0.09);
  }

  function playWorkoutDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(523.25, t, 0.16, 0.08);
    tone(659.25, t + 0.14, 0.16, 0.08);
    tone(783.99, t + 0.28, 0.18, 0.08);
    tone(1046.5, t + 0.44, 0.35, 0.1);
  }

  // Short tick for the last seconds of a countdown
  function playCountdownTick(final = false) {
    const ac = ensureContext();
    if (!ac) return;
    tone(final ? 988 : 784, ac.currentTime, final ? 0.18 : 0.1, 0.09, "triangle");
  }

  // "Go!" chime when a new set / drill starts
  function playGo() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(784, t, 0.12, 0.1, "triangle");
    tone(1174.66, t + 0.12, 0.3, 0.12, "triangle");
  }

  window.FitAudio = {
    playCountdownTick,
    playGo,
    playBeep,
    playTimerDone,
    playWorkoutDone,
  };
})();
