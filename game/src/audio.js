// Synthesised sound effects with WebAudio: no audio files, nothing loaded over
// the network. The context is created on the first user gesture, so a silent
// page load never asks the browser for sound. M mutes everything.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type, gainValue, when) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    const start = ctx.currentTime + (when || 0);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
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
    scan() {
      tone(880, 0.12, 'sine', 0.12);
      tone(1320, 0.16, 'sine', 0.1, 0.09);
    },
    mine() {
      tone(220 + Math.random() * 60, 0.05, 'square', 0.04);
    },
    sell() {
      tone(660, 0.1, 'sine', 0.12);
      tone(990, 0.12, 'sine', 0.12, 0.08);
      tone(1320, 0.18, 'sine', 0.1, 0.16);
    },
    hit() {
      tone(140, 0.22, 'sawtooth', 0.16);
    },
    cargo() {
      tone(520, 0.1, 'triangle', 0.12);
      tone(780, 0.14, 'triangle', 0.1, 0.08);
    },
    win() {
      tone(523, 0.16, 'sine', 0.14);
      tone(659, 0.16, 'sine', 0.14, 0.14);
      tone(784, 0.22, 'sine', 0.14, 0.28);
      tone(1047, 0.3, 'sine', 0.12, 0.42);
    },
    over() {
      tone(330, 0.25, 'sawtooth', 0.1);
      tone(220, 0.4, 'sawtooth', 0.1, 0.2);
    },
  };
}
