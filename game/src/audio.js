// Tiny WebAudio bleeps, no files: a pluck for planting, a splash for water,
// a chime for harvest, a low thud for wither, a little arpeggio for a win.
// Sound stays off until the first click, and M mutes it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return null;
        context = new Ctor();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, seconds, type, gain, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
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
