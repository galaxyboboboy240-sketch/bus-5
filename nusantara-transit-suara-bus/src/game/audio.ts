// Web Audio API synthesizer untuk umpan balik ringan ruang kendali

let audioCtx: AudioContext | null = null;
let activeVoices = 0;
const MAX_ACTIVE_VOICES = 14;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx || audioCtx.state === 'closed') {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.05,
  delay = 0
) {
  if (activeVoices >= MAX_ACTIVE_VOICES) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);

    activeVoices += 1;
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Abaikan bila node sudah terlepas
      }
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    activeVoices = Math.max(0, activeVoices - 1);
  }
}

export function playCashChime(enabled: boolean) {
  if (!enabled) return;
  playTone(660, 0.14, 'triangle', 0.045, 0);
  playTone(880, 0.18, 'triangle', 0.04, 0.06);
}

export function playUpgradeClick(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.08, 'sine', 0.05, 0);
  playTone(554.37, 0.1, 'sine', 0.05, 0.06);
  playTone(659.25, 0.18, 'triangle', 0.045, 0.12);
}

export function playIncidentAlert(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 0.12, 'triangle', 0.06, 0);
  playTone(440, 0.16, 'triangle', 0.055, 0.11);
}

export function playUiTick(enabled: boolean) {
  if (!enabled) return;
  playTone(720, 0.045, 'sine', 0.03, 0);
}

export function playBusHorn(enabled: boolean) {
  if (!enabled) return;
  // Dua nada pendek khas klakson angin bus antar kota yang lembut
  playTone(392, 0.16, 'sawtooth', 0.025, 0);
  playTone(493.88, 0.16, 'sawtooth', 0.025, 0);
  playTone(392, 0.14, 'sawtooth', 0.022, 0.22);
  playTone(523.25, 0.22, 'sawtooth', 0.024, 0.22);
}

export function playBasuriHorn(enabled: boolean) {
  if (!enabled) return;
  // Melodi pendek ceria ala klakson Basuri / Telolet 6 nada
  const notes = [523.25, 587.33, 659.25, 523.25, 659.25, 783.99];
  const starts = [0, 0.13, 0.26, 0.42, 0.55, 0.68];
  const durs = [0.11, 0.11, 0.13, 0.11, 0.11, 0.34];
  notes.forEach((freq, i) => {
    playTone(freq, durs[i], 'triangle', 0.045, starts[i]);
    playTone(freq * 1.25, durs[i] * 0.85, 'sine', 0.018, starts[i]);
  });
}

export function playWashSound(enabled: boolean) {
  if (!enabled) return;
  playTone(320, 0.12, 'sine', 0.03, 0);
  playTone(480, 0.14, 'sine', 0.025, 0.1);
  playTone(620, 0.16, 'sine', 0.022, 0.22);
}
