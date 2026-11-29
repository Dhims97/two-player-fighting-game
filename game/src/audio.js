// Sound, all synthesized with WebAudio — no audio files, no network.
// A tiny drum-and-bass loop runs under the fight; hits, blocks, jumps and
// the K.O. each get their own short synthesized voice.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let beat = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Resume the context on the first user gesture; browsers require it. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  const BEAT_NOTES = [55, 0, 55, 65.4, 55, 0, 82.4, 73.4];

  /** The fight's background loop: a soft bass pulse, one note per eighth. */
  function startMusic() {
    if (!ensure() || musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const note = BEAT_NOTES[beat % BEAT_NOTES.length];
      beat += 1;
      if (note > 0) tone(note, 0.22, 'triangle', 0.16);
      if (beat % 4 === 1) noise(0.05, 0.05, 3000);
    }, 190);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock,
    startMusic,
    stopMusic,
    hit(heavy) {
      noise(0.09, heavy ? 0.5 : 0.32, heavy ? 900 : 1400);
      tone(heavy ? 160 : 220, 0.1, 'square', 0.22, 60);
    },
    blocked() {
      tone(1180, 0.07, 'square', 0.14, 900);
      noise(0.04, 0.1, 5000);
    },
    jump() {
      tone(300, 0.14, 'sine', 0.12, 620);
    },
    special() {
      tone(880, 0.25, 'sawtooth', 0.14, 220);
      noise(0.18, 0.12, 2400);
    },
    ko() {
      tone(90, 0.6, 'sawtooth', 0.4, 30);
      noise(0.5, 0.4, 700);
      tone(440, 0.5, 'triangle', 0.18, 880);
    },
    round() {
      tone(523, 0.12, 'triangle', 0.2);
      window.setTimeout(() => tone(784, 0.18, 'triangle', 0.2), 120);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
