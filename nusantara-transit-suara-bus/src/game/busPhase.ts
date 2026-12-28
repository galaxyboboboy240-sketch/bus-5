import type { Bus } from './types';
import { isBusAtTerminal } from './engine';
import type { Phase } from './terminalSound';

export const BOARD_FROM = 0.3 + 0.7 * 0.4;
export const ALIGHT_FROM = 0.7 * 0.4;
export const BOARD_SPAN = 10 / 60;

/** lama bus keluar atau masuk terminal, dalam menit game (60 menit = 20 detik pada kecepatan 1x) */
export const DRIVE_MINUTES = 60;

/** posisi bus murni dihitung dari data game, jadi selalu cocok dengan jam game */
export function drivePosition(bus: Bus): { t: number; leaving: boolean } {
  if (isBusAtTerminal(bus)) return { t: 0, leaving: false };
  // baru berangkat: parkir -> jalan raya
  if (bus.legElapsedMinutes < DRIVE_MINUTES) return { t: bus.legElapsedMinutes / DRIVE_MINUTES, leaving: true };
  // hampir tiba: jalan raya -> parkir, sampai tepat saat perjalanan selesai
  const remaining = Math.max(0, 1 - bus.progress) * bus.legPlannedMinutes;
  if (remaining < DRIVE_MINUTES) return { t: remaining / DRIVE_MINUTES, leaving: false };
  return { t: 1, leaving: true };
}

/** kegiatan bus di tempat naik/turun dan sisa menit game, atau null */
export function stopInfo(bus: Bus): { text: string; left: number } | null {
  if (bus.status !== 'berjalan') return null;
  const total = BOARD_SPAN * DRIVE_MINUTES;
  const { t, leaving } = drivePosition(bus);
  const passed = (leaving ? t - BOARD_FROM : 1 - t - ALIGHT_FROM) * DRIVE_MINUTES;
  if (passed < 0 || passed >= total) return null;
  return { text: leaving ? 'mengangkut penumpang' : 'menurunkan penumpang', left: Math.ceil(total - passed) };
}

export function phaseOf(bus: Bus): Phase {
  if (isBusAtTerminal(bus)) return 'parkir';
  const { t, leaving } = drivePosition(bus);
  if (stopInfo(bus)) return leaving ? 'naik' : 'turun';
  if (t <= 0 || t >= 1) return 'jalan';
  if (!leaving) return 'masuk';
  return t < BOARD_FROM ? 'keluar' : 'pergi';
}
