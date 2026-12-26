"use client";

export type SoundKind =
  | "tick"
  | "clack"
  | "pop"
  | "glint"
  | "chime"
  | "confirm"
  | "whoosh"
  | "sparkle";

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;

const muteListeners = new Set<() => void>();

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  const durationSeconds = 0.28;
  const targetLength = Math.floor(audio.sampleRate * durationSeconds);
  if (
    noiseBuffer &&
    noiseBuffer.sampleRate === audio.sampleRate &&
    noiseBuffer.length === targetLength
  ) {
    return noiseBuffer;
  }

  const buffer = audio.createBuffer(1, targetLength, audio.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < targetLength; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function subscribeSoundMute(cb: () => void): () => void {
  muteListeners.add(cb);
  return () => {
    muteListeners.delete(cb);
  };
}

export function setSoundsMuted(next: boolean): void {
  if (muted === next) return;
  muted = next;
  muteListeners.forEach((listener) => listener());
}

export function getSoundsMuted(): boolean {
  return muted;
}

export function playSound(kind: SoundKind, force = false): void {
  if (muted && !force) return;
  const audio = getCtx();
  if (!audio) return;
  const now = audio.currentTime;

  if (kind === "tick") {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.03);
    return;
  }

  if (kind === "clack") {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.04);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.05);
    return;
  }

  if (kind === "pop") {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.075);
    return;
  }

  if (kind === "glint") {
    [1318.5, 1975.5].forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.035);
      gain.gain.setValueAtTime(0.055, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.035 + 0.22);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.24);
    });
    return;
  }

  if (kind === "chime") {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.05, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.3);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.32);
    });
    return;
  }

  if (kind === "whoosh") {
    // Soft bandpass-filtered air sweep
    const noise = audio.createBufferSource();
    noise.buffer = getNoiseBuffer(audio);

    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(1.65, now);
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(1420, now + 0.075);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.25);

    const noiseGain = audio.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.095, now + 0.055);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.255);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.destination);
    noise.start(now);
    noise.stop(now + 0.27);

    // Subtle warm sine body under-sweep
    const body = audio.createOscillator();
    const bodyGain = audio.createGain();
    body.type = "sine";
    body.frequency.setValueAtTime(185, now);
    body.frequency.exponentialRampToValueAtTime(510, now + 0.07);
    body.frequency.exponentialRampToValueAtTime(210, now + 0.22);
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.032, now + 0.045);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);

    body.connect(bodyGain);
    bodyGain.connect(audio.destination);
    body.start(now);
    body.stop(now + 0.24);
    return;
  }

  if (kind === "sparkle") {
    // Crisp rising 3-note crystalline arpeggio (D6 -> G6 -> D7)
    const notes = [1174.66, 1567.98, 2349.32];
    notes.forEach((freq, i) => {
      const start = now + i * 0.044;
      const tail = i === notes.length - 1 ? 0.3 : 0.2;

      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.052, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tail);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + tail + 0.02);

      // Soft airy overtone on the final peak note
      if (i === notes.length - 1) {
        const shimmer = audio.createOscillator();
        const shimmerGain = audio.createGain();
        shimmer.type = "triangle";
        shimmer.frequency.setValueAtTime(freq * 1.5, start);
        shimmerGain.gain.setValueAtTime(0.0001, start);
        shimmerGain.gain.linearRampToValueAtTime(0.014, start + 0.008);
        shimmerGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

        shimmer.connect(shimmerGain);
        shimmerGain.connect(audio.destination);
        shimmer.start(start);
        shimmer.stop(start + 0.24);
      }
    });
    return;
  }

  // confirm
  [587.33, 880].forEach((freq, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + i * 0.055);
    gain.gain.setValueAtTime(0.065, now + i * 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.18);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.2);
  });
}
