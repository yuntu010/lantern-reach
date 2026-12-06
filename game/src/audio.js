// Lantern Reach — all sound is synthesized with WebAudio oscillators in
// code. No audio files exist, so the game loads nothing over the network.
// The context is created on the first user gesture, as browsers require.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** A short two-note bleep: frequency, length and glide in one call. */
  function blip(freqA, freqB, seconds, type, gainValue) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqA, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), now + seconds);
    gain.gain.setValueAtTime(gainValue || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    thrustTick() {
      blip(90, 70, 0.08, 'triangle', 0.03);
    },
    scanTick() {
      blip(620, 940, 0.16, 'sine', 0.06);
    },
    discovery() {
      blip(523, 523, 0.12, 'sine', 0.09);
      setTimeout(() => blip(659, 784, 0.22, 'sine', 0.09), 110);
    },
    relic() {
      blip(392, 392, 0.14, 'triangle', 0.09);
      setTimeout(() => blip(523, 523, 0.14, 'triangle', 0.09), 130);
      setTimeout(() => blip(784, 1046, 0.3, 'sine', 0.1), 260);
    },
    dock() {
      blip(330, 494, 0.2, 'sine', 0.08);
    },
    buy() {
      blip(880, 1174, 0.14, 'square', 0.05);
    },
    denied() {
      blip(220, 140, 0.2, 'sawtooth', 0.05);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => blip(f, f, 0.28, 'sine', 0.09), i * 150);
      });
    },
    lose() {
      blip(392, 98, 0.7, 'triangle', 0.08);
    },
  };
}
