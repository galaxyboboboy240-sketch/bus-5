// Suara bus di tab Terminal. Kredit rekaman: src/assets/audio/CREDITS.md
import hidup from '../assets/audio/mesin-hidup.mp3?inline';
import jalan from '../assets/audio/mesin-jalan.mp3?inline';
import langsam from '../assets/audio/mesin-langsam.mp3?inline';
import klakson from '../assets/audio/klakson.mp3?inline';
import keramaian from '../assets/audio/keramaian.mp3?inline';

const SRC = { hidup, jalan, langsam, klakson, keramaian };
type Clip = keyof typeof SRC;

/** posisi bus di terminal, dipakai untuk menentukan suara saat berpindah */
export type Phase = 'parkir' | 'keluar' | 'naik' | 'pergi' | 'jalan' | 'masuk' | 'turun';

export function createTerminalSound() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const buffers = {} as Record<Clip, Promise<AudioBuffer>>;
  (Object.keys(SRC) as Clip[]).forEach((k) => {
    const bin = atob(SRC[k].split(',')[1]);
    buffers[k] = ctx.decodeAudioData(Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer);
  });

  async function play(clip: Clip, at = 0, volume = 0.5, rate = 1) {
    const buffer = await buffers[clip];
    if (ctx.state !== 'running') return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + at;
    s.buffer = buffer; s.playbackRate.value = rate;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.1);
    g.gain.setValueAtTime(volume, t + buffer.duration / rate - 0.6);
    g.gain.linearRampToValueAtTime(0, t + buffer.duration / rate);
    s.connect(g).connect(master); s.start(t);
  }

  /** desis rem angin (buatan) */
  function rem() {
    if (ctx.state !== 'running') return;
    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = n; f.type = 'highpass'; f.frequency.value = 1800;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    s.connect(f).connect(g).connect(master); s.start(t);
  }

  // dengung mesin langsam selama ada bus yang bergerak atau menunggu penumpang
  const idle = ctx.createGain();
  idle.gain.value = 0; idle.connect(master);
  buffers.langsam.then((b) => {
    if (ctx.state === 'closed') return;
    const s = ctx.createBufferSource();
    s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = b.duration - 0.2;
    s.connect(idle); s.start();
  });

  // keramaian terminal berputar terus selama suara aktif
  buffers.keramaian.then((b) => {
    if (ctx.state === 'closed') return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; s.loop = true; g.gain.value = 0.35;
    s.connect(g).connect(master); s.start();
  });

  return {
    /** browser baru mengizinkan audio setelah ada klik, sentuhan, atau tombol */
    unlock() { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); },
    change(from: Phase, to: Phase) {
      if (from === 'parkir' && to === 'keluar') { play('hidup', 0, 0.6); play('jalan', 2.5, 0.55); }
      else if (to === 'masuk') play('jalan', 0, 0.6);
      else if (to === 'naik' || to === 'turun') rem();
      // selalu klakson setiap selesai menjemput penumpang, lalu maju
      else if (from === 'naik') { play('klakson', 0, 0.5); play('klakson', 0.6, 0.5); play('jalan', 1.2, 0.7); }
    },
    update(enabled: boolean, engines: number) {
      if (enabled && ctx.state === 'suspended') ctx.resume().catch(() => {});
      master.gain.value = enabled ? 1 : 0;
      idle.gain.setTargetAtTime(engines ? 0.4 + Math.min(engines, 3) * 0.2 : 0, ctx.currentTime, 0.4);
    },
    close() { ctx.close().catch(() => {}); },
  };
}
