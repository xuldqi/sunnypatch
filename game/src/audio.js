// Sunnypatch — tiny synthesized sound effects through WebAudio. No audio
// files, no network: every blip is an oscillator with a short envelope.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, gain, when = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds + 0.05);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    tone,
    till() {
      tone(180, 0.09, 'triangle', 0.12);
      tone(120, 0.12, 'triangle', 0.1, 0.05);
    },
    plant() {
      tone(520, 0.1, 'sine', 0.12);
      tone(660, 0.14, 'sine', 0.1, 0.07);
    },
    water() {
      tone(900, 0.08, 'sine', 0.07);
      tone(700, 0.1, 'sine', 0.07, 0.06);
      tone(540, 0.12, 'sine', 0.06, 0.12);
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.12);
      tone(880, 0.16, 'triangle', 0.12, 0.08);
    },
    coin() {
      tone(1180, 0.09, 'square', 0.05);
      tone(1560, 0.14, 'square', 0.045, 0.07);
    },
    pest() {
      tone(220, 0.16, 'sawtooth', 0.05);
      tone(180, 0.2, 'sawtooth', 0.05, 0.1);
    },
    wither() {
      tone(140, 0.3, 'triangle', 0.1);
    },
    order() {
      tone(784, 0.1, 'triangle', 0.1);
      tone(988, 0.18, 'triangle', 0.1, 0.09);
    },
    victory() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.12));
    },
    defeat() {
      [392, 330, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, i * 0.16));
    },
  };
}
