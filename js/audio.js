// Clear, punchy Web Audio API chimes for rest timer, countdown & workout completion
(function () {
  let ctx = null;
  let master = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // Compressor keeps louder phone-speaker cues crisp without clipping
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.1;
      comp.connect(ctx.destination);
      master = comp;
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, start, duration, volume = 0.3, type = "triangle", overtone = false) {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master || ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);

    if (overtone) {
      const osc2 = ac.createOscillator();
      const gain2 = ac.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, start);
      gain2.gain.setValueAtTime(0.0001, start);
      gain2.gain.linearRampToValueAtTime(volume * 0.35, start + 0.008);
      gain2.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.7);
      osc2.connect(gain2);
      gain2.connect(master || ac.destination);
      osc2.start(start);
      osc2.stop(start + duration + 0.03);
    }
  }

  function playBeep() {
    const ac = ensureContext();
    if (!ac) return;
    tone(784, ac.currentTime, 0.14, 0.28, "triangle", true);
  }

  function playTimerDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(783.99, t, 0.14, 0.34, "triangle", true);
    tone(987.77, t + 0.13, 0.14, 0.36, "triangle", true);
    tone(1318.51, t + 0.26, 0.32, 0.42, "triangle", true);
  }

  function playWorkoutDone() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(523.25, t, 0.18, 0.3, "triangle", true);
    tone(659.25, t + 0.14, 0.18, 0.32, "triangle", true);
    tone(783.99, t + 0.28, 0.2, 0.35, "triangle", true);
    tone(1046.5, t + 0.44, 0.45, 0.42, "triangle", true);
  }

  // Crisp tick for the last 5 seconds of a countdown
  function playCountdownTick(final = false) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    if (final) {
      tone(1174.66, t, 0.14, 0.38, "square", false);
      tone(1318.51, t + 0.12, 0.18, 0.36, "triangle", true);
    } else {
      tone(932.33, t, 0.1, 0.32, "triangle", true);
    }
  }

  // Bright ascending "Go!" chime when a new set / drill starts
  function playGo() {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    tone(880, t, 0.13, 0.38, "triangle", true);
    tone(1318.51, t + 0.11, 0.34, 0.44, "triangle", true);
  }

  window.FitAudio = {
    playCountdownTick,
    playGo,
    playBeep,
    playTimerDone,
    playWorkoutDone,
  };
})();
