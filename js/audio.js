// Warm, low-pitched "tick-tick" Web Audio API cues (soft on the ears)
(function () {
  let ctx = null;
  let master = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // Gentle low-pass filter removes any harsh/shrill edge
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1400;
      filter.Q.value = 0.7;
      filter.connect(ctx.destination);
      master = filter;
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, start, duration, volume = 0.22, endFreq = null) {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master || ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  // Soft wooden "tích"
  function playBeep() {
    const ac = ensureContext();
    if (!ac) return;
    tone(420, ac.currentTime, 0.07, 0.2, 260);
  }

  // Gentle warm finish chime
  function playTimerDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(392, t, 0.14, 0.22);
    tone(523.25, t + 0.12, 0.22, 0.25);
  }

  // Mellow low arpeggio on workout complete
  function playWorkoutDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(261.63, t, 0.18, 0.2);
    tone(329.63, t + 0.12, 0.18, 0.22);
    tone(392.0, t + 0.24, 0.2, 0.24);
    tone(523.25, t + 0.36, 0.4, 0.26);
  }

  // Soft, low "tích tích" for the last 5 seconds of a countdown
  function playCountdownTick(final = false) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    if (final) {
      tone(520, t, 0.065, 0.26, 300);
      tone(520, t + 0.11, 0.075, 0.28, 300);
    } else {
      tone(440, t, 0.06, 0.22, 260);
    }
  }

  // Warm low "tích-bụp" when starting a new set / drill
  function playGo() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(392, t, 0.08, 0.24, 340);
    tone(523.25, t + 0.09, 0.16, 0.28, 480);
  }

  window.FitAudio = {
    playCountdownTick,
    playGo,
    playBeep,
    playTimerDone,
    playWorkoutDone,
  };
})();
