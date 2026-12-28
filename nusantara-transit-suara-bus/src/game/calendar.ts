import { Route } from './types';

export type SeasonKind =
  | 'normal'
  | 'akhir_pekan'
  | 'long_weekend'
  | 'libur_nasional'
  | 'ramadan'
  | 'mudik_lebaran'
  | 'lebaran'
  | 'arus_balik'
  | 'libur_sekolah'
  | 'nataru';

export interface CalendarDayInfo {
  day: number;
  year: number;
  month: number; // 1..12
  dateOfMonth: number; // 1..31
  dayOfWeek: number; // 0=Minggu .. 6=Sabtu
  weekdayName: string; // Senin..Minggu
  weekdayShort: string; // Sen..Min
  monthName: string;
  monthShort: string;
  shortDate: string; // "21 Mar 2026"
  formattedDate: string; // "Sab, 21 Mar 2026"
  isWeekend: boolean;
  season: SeasonKind;
  badgeLabel: string; // singkat untuk header & pill
  eventName: string; // nama resmi event / tanggal merah
  description: string;
  demandMultiplier: number; // penggali permintaan penumpang (termasuk akhir pekan)
  fareCapMultiplier: number; // penggali tarif pesaing & batas atas musiman (tuslah)
  trafficExtraScore: number; // 0, 1, atau 2
  isHoliday: boolean;
  accentClass: string;
  badgeClass: string;
}

export interface UpcomingCalendarEvent {
  startDay: number;
  daysUntil: number;
  shortDate: string;
  season: SeasonKind;
  badgeLabel: string;
  eventName: string;
  demandMultiplier: number;
  fareCapMultiplier: number;
  durationDays: number;
  badgeClass: string;
}

// Day 1 = Kamis, 1 Januari 2026 (mengikuti kalender nasional Indonesia 2026)
const BASE_UTC_MS = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 86_400_000;

const WEEKDAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const WEEKDAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const TOURIST_CITY_IDS = new Set([
  'bandung',
  'bogor',
  'yogyakarta',
  'solo',
  'malang',
  'banyuwangi',
  'denpasar',
  'singaraja',
  'mataram',
  'labuan_bajo',
  'bukittinggi',
  'manado',
  'sukabumi',
]);

const MUDIK_HUB_IDS = new Set([
  'jakarta',
  'serang',
  'bandung',
  'cirebon',
  'tegal',
  'pekalongan',
  'purwokerto',
  'semarang',
  'yogyakarta',
  'solo',
  'madiun',
  'surabaya',
  'malang',
  'lampung',
  'palembang',
  'padang',
  'medan',
  'makassar',
]);

interface YearlyDates {
  idulFitriUtc: number;
  hijriYear: number;
  namedHolidays: Record<string, string>; // key: "YYYY-M-D"
  cutiBersama: Record<string, string>;
}

const yearCache = new Map<number, YearlyDates>();

function keyOf(y: number, m: number, d: number): string {
  return `${y}-${m}-${d}`;
}

function keyFromUtc(utcMs: number): string {
  const dt = new Date(utcMs);
  return keyOf(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function addHoliday(map: Record<string, string>, y: number, m: number, d: number, name: string) {
  map[keyOf(y, m, d)] = name;
}

// Tanggal kalender Indonesia (SKB 3 Menteri 2026 & proyeksi akurat 2027-2028+)
const KNOWN_IDUL_FITRI: Record<number, { m: number; d: number; hijriYear: number }> = {
  2026: { m: 3, d: 21, hijriYear: 1447 },
  2027: { m: 3, d: 10, hijriYear: 1448 },
  2028: { m: 2, d: 27, hijriYear: 1449 },
};

const KNOWN_LUNAR_HOLIDAYS: Record<
  number,
  Array<{ m: number; d: number; name: string; cuti?: boolean }>
> = {
  2026: [
    { m: 1, d: 16, name: "Isra' Mi'raj Nabi Muhammad SAW" },
    { m: 2, d: 16, name: 'Cuti Bersama Imlek', cuti: true },
    { m: 2, d: 17, name: 'Tahun Baru Imlek 2577' },
    { m: 3, d: 18, name: 'Cuti Bersama Nyepi', cuti: true },
    { m: 3, d: 19, name: 'Hari Suci Nyepi 1948' },
    { m: 4, d: 3, name: 'Wafat Yesus Kristus' },
    { m: 4, d: 5, name: 'Hari Paskah' },
    { m: 5, d: 14, name: 'Kenaikan Yesus Kristus' },
    { m: 5, d: 15, name: 'Cuti Bersama Kenaikan', cuti: true },
    { m: 5, d: 27, name: 'Hari Raya Idul Adha 1447 H' },
    { m: 5, d: 31, name: 'Hari Raya Waisak 2570' },
    { m: 6, d: 16, name: 'Tahun Baru Islam 1448 H' },
    { m: 8, d: 25, name: 'Maulid Nabi Muhammad SAW' },
  ],
  2027: [
    { m: 1, d: 6, name: "Isra' Mi'raj Nabi Muhammad SAW" },
    { m: 2, d: 6, name: 'Tahun Baru Imlek 2578' },
    { m: 3, d: 9, name: 'Hari Suci Nyepi 1949' },
    { m: 3, d: 26, name: 'Wafat Yesus Kristus' },
    { m: 3, d: 28, name: 'Hari Paskah' },
    { m: 5, d: 6, name: 'Kenaikan Yesus Kristus' },
    { m: 5, d: 17, name: 'Hari Raya Idul Adha 1448 H' },
    { m: 5, d: 20, name: 'Hari Raya Waisak 2571' },
    { m: 6, d: 6, name: 'Tahun Baru Islam 1449 H' },
    { m: 8, d: 15, name: 'Maulid Nabi Muhammad SAW' },
  ],
  2028: [
    { m: 1, d: 26, name: 'Tahun Baru Imlek 2579' },
    { m: 3, d: 26, name: 'Hari Suci Nyepi 1950' },
    { m: 4, d: 14, name: 'Wafat Yesus Kristus' },
    { m: 4, d: 16, name: 'Hari Paskah' },
    { m: 5, d: 5, name: 'Hari Raya Idul Adha 1449 H' },
    { m: 5, d: 9, name: 'Hari Raya Waisak 2572' },
    { m: 5, d: 25, name: 'Kenaikan Yesus Kristus' },
    { m: 5, d: 26, name: 'Tahun Baru Islam 1450 H' },
    { m: 8, d: 3, name: 'Maulid Nabi Muhammad SAW' },
  ],
};

function getYearlyDates(year: number): YearlyDates {
  const cached = yearCache.get(year);
  if (cached) return cached;

  const namedHolidays: Record<string, string> = {};
  const cutiBersama: Record<string, string> = {};

  // Hari libur nasional tanggal tetap
  addHoliday(namedHolidays, year, 1, 1, 'Tahun Baru Masehi');
  addHoliday(namedHolidays, year, 5, 1, 'Hari Buruh Internasional');
  addHoliday(namedHolidays, year, 6, 1, 'Hari Lahir Pancasila');
  addHoliday(namedHolidays, year, 8, 17, `Hari Kemerdekaan RI`);
  addHoliday(namedHolidays, year, 12, 25, 'Hari Raya Natal');

  // Hitung Idul Fitri (akurat 2026-2028, lalu proyeksi -11 hari/tahun kalender Hijriyah)
  let idulFitriUtc: number;
  let hijriYear: number;
  const knownFitri = KNOWN_IDUL_FITRI[year];
  if (knownFitri) {
    idulFitriUtc = Date.UTC(year, knownFitri.m - 1, knownFitri.d);
    hijriYear = knownFitri.hijriYear;
  } else {
    const diffYears = year - 2028;
    const baseUtc = Date.UTC(2028, 1, 27);
    // Siklus lunar maju ~10.875 hari per tahun Masehi
    const approxDays = Math.round(diffYears * 354.367);
    idulFitriUtc = baseUtc + approxDays * MS_PER_DAY;
    hijriYear = 1449 + diffYears;
  }

  addHoliday(
    namedHolidays,
    new Date(idulFitriUtc).getUTCFullYear(),
    new Date(idulFitriUtc).getUTCMonth() + 1,
    new Date(idulFitriUtc).getUTCDate(),
    `Hari Raya Idul Fitri ${hijriYear} H`
  );
  const fitri2 = new Date(idulFitriUtc + MS_PER_DAY);
  addHoliday(
    namedHolidays,
    fitri2.getUTCFullYear(),
    fitri2.getUTCMonth() + 1,
    fitri2.getUTCDate(),
    `Hari Raya Idul Fitri ${hijriYear} H (Hari ke-2)`
  );

  // Libur lunar / keagamaan
  const lunars = KNOWN_LUNAR_HOLIDAYS[year];
  if (lunars) {
    for (const h of lunars) {
      if (h.cuti) addHoliday(cutiBersama, year, h.m, h.d, h.name);
      else addHoliday(namedHolidays, year, h.m, h.d, h.name);
    }
  } else {
    // Proyeksi sederhana Idul Adha (~70 hari setelah Idul Fitri) untuk tahun > 2028
    const adha = new Date(idulFitriUtc + 70 * MS_PER_DAY);
    addHoliday(
      namedHolidays,
      adha.getUTCFullYear(),
      adha.getUTCMonth() + 1,
      adha.getUTCDate(),
      `Hari Raya Idul Adha ${hijriYear} H`
    );
  }

  const info: YearlyDates = { idulFitriUtc, hijriYear, namedHolidays, cutiBersama };
  yearCache.set(year, info);
  return info;
}

function isRedDateUtc(utcMs: number): boolean {
  const dt = new Date(utcMs);
  const dow = dt.getUTCDay();
  if (dow === 0 || dow === 6) return true;
  const yd = getYearlyDates(dt.getUTCFullYear());
  const k = keyFromUtc(utcMs);
  return Boolean(yd.namedHolidays[k] || yd.cutiBersama[k]);
}

function getConsecutiveRedDays(utcMs: number): number {
  if (!isRedDateUtc(utcMs)) return 0;
  let count = 1;
  let cursor = utcMs - MS_PER_DAY;
  while (count < 10 && isRedDateUtc(cursor)) {
    count += 1;
    cursor -= MS_PER_DAY;
  }
  cursor = utcMs + MS_PER_DAY;
  while (count < 10 && isRedDateUtc(cursor)) {
    count += 1;
    cursor += MS_PER_DAY;
  }
  return count;
}

function findBlockHolidayName(utcMs: number): string | null {
  let start = utcMs;
  while (isRedDateUtc(start - MS_PER_DAY)) start -= MS_PER_DAY;
  for (let i = 0; i < 8; i++) {
    const cur = start + i * MS_PER_DAY;
    if (!isRedDateUtc(cur)) break;
    const dt = new Date(cur);
    const yd = getYearlyDates(dt.getUTCFullYear());
    const k = keyFromUtc(cur);
    if (yd.namedHolidays[k]) return yd.namedHolidays[k];
  }
  return null;
}

export function getCalendarDayInfo(day: number): CalendarDayInfo {
  const safeDay = Math.max(1, Math.floor(day));
  const utcMs = BASE_UTC_MS + (safeDay - 1) * MS_PER_DAY;
  const dt = new Date(utcMs);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const dateOfMonth = dt.getUTCDate();
  const dayOfWeek = dt.getUTCDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  const weekdayName = WEEKDAY_NAMES_ID[dayOfWeek];
  const weekdayShort = WEEKDAY_SHORT_ID[dayOfWeek];
  const monthName = MONTH_NAMES_ID[month - 1];
  const monthShort = MONTH_SHORT_ID[month - 1];
  const shortDate = `${dateOfMonth} ${monthShort} ${year}`;
  const formattedDate = `${weekdayShort}, ${shortDate}`;

  const yd = getYearlyDates(year);
  const dateKey = keyOf(year, month, dateOfMonth);
  const exactHoliday = yd.namedHolidays[dateKey] ?? yd.cutiBersama[dateKey] ?? null;

  // Hitung jarak ke Idul Fitri terdekat (bisa tahun ini atau tahun depan saat akhir Desember)
  let deltaFitri = Math.round((utcMs - yd.idulFitriUtc) / MS_PER_DAY);
  let activeHijriYear = yd.hijriYear;
  if (deltaFitri > 200) {
    const nextYd = getYearlyDates(year + 1);
    const dNext = Math.round((utcMs - nextYd.idulFitriUtc) / MS_PER_DAY);
    if (Math.abs(dNext) < Math.abs(deltaFitri)) {
      deltaFitri = dNext;
      activeHijriYear = nextYd.hijriYear;
    }
  }

  // 1) Arus Mudik Lebaran (H-8 s/d H-1)
  if (deltaFitri >= -8 && deltaFitri <= -1) {
    const isPeak = deltaFitri >= -3;
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'mudik_lebaran',
      badgeLabel: isPeak ? 'Puncak Mudik' : 'Mudik Lebaran',
      eventName: `H${deltaFitri} Idul Fitri ${activeHijriYear} H`,
      description: isPeak
        ? 'Puncak arus mudik nasional! Penumpang membludak, tuslah Lebaran berlaku (+40% batas tarif), tol & feri rawan macet.'
        : 'Arus mudik mulai meningkat tajam. Naikkan frekuensi jadwal & manfaatkan tuslah tarif musiman.',
      demandMultiplier: isPeak ? 1.92 : 1.56,
      fareCapMultiplier: 1.4,
      trafficExtraScore: isPeak ? 2 : 1,
      isHoliday: Boolean(exactHoliday) || isWeekend,
      accentClass: 'text-[#B91C1C]',
      badgeClass: 'bg-red-50 text-[#B91C1C] border-red-200',
    };
  }

  // 2) Hari Raya Idul Fitri (H dan H+1)
  if (deltaFitri === 0 || deltaFitri === 1) {
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'lebaran',
      badgeLabel: 'Idul Fitri',
      eventName: `Idul Fitri ${activeHijriYear} H (Hari ${deltaFitri + 1})`,
      description:
        'Suasana Lebaran. Perjalanan jarak jauh sedikit melandai saat pagi hari raya, ramai silaturahmi lokal.',
      demandMultiplier: 1.18,
      fareCapMultiplier: 1.35,
      trafficExtraScore: 1,
      isHoliday: true,
      accentClass: 'text-[#15803D]',
      badgeClass: 'bg-emerald-50 text-[#15803D] border-emerald-200',
    };
  }

  // 3) Arus Balik Lebaran (H+2 s/d H+7)
  if (deltaFitri >= 2 && deltaFitri <= 7) {
    const isPeak = deltaFitri >= 3 && deltaFitri <= 5;
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'arus_balik',
      badgeLabel: isPeak ? 'Puncak Balik' : 'Arus Balik',
      eventName: `H+${deltaFitri} Arus Balik Lebaran`,
      description: isPeak
        ? 'Puncak arus balik menuju kota besar! Penumpang sangat tinggi, tuslah masih aktif (+35%), jalur tol padat.'
        : 'Gelombang arus balik Lebaran. Pastikan armada prima & stamina sopir terjaga.',
      demandMultiplier: isPeak ? 1.82 : 1.5,
      fareCapMultiplier: 1.35,
      trafficExtraScore: isPeak ? 2 : 1,
      isHoliday: Boolean(exactHoliday) || isWeekend,
      accentClass: 'text-[#C2410C]',
      badgeClass: 'bg-orange-50 text-[#C2410C] border-orange-200',
    };
  }

  // 4) Libur Natal & Tahun Baru (Nataru: 19 Des – 3 Jan)
  const isNataru = (month === 12 && dateOfMonth >= 19) || (month === 1 && dateOfMonth <= 3);
  if (isNataru) {
    const isPeak =
      (month === 12 && dateOfMonth >= 23 && dateOfMonth <= 26) ||
      (month === 12 && dateOfMonth >= 29) ||
      (month === 1 && dateOfMonth <= 2);
    const nataruLabel =
      month === 12 && dateOfMonth === 25
        ? 'Hari Raya Natal'
        : month === 1 && dateOfMonth === 1
        ? 'Tahun Baru Masehi'
        : 'Libur Natal & Tahun Baru';
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'nataru',
      badgeLabel: isPeak ? 'Puncak Nataru' : 'Musim Nataru',
      eventName: nataruLabel,
      description:
        'Lonjakan liburan akhir tahun & Natal. Permintaan tinggi terutama rute wisata, tuslah Nataru (+25% batas tarif) aktif.',
      demandMultiplier: isPeak ? 1.7 : 1.48,
      fareCapMultiplier: 1.25,
      trafficExtraScore: isPeak ? 2 : 1,
      isHoliday: Boolean(exactHoliday) || isWeekend,
      accentClass: 'text-[#0369A1]',
      badgeClass: 'bg-sky-50 text-[#0369A1] border-sky-200',
    };
  }

  // 5) Libur Kenaikan Kelas / Sekolah (20 Jun – 12 Jul)
  const isSchoolHoliday =
    (month === 6 && dateOfMonth >= 20) || (month === 7 && dateOfMonth <= 12);
  if (isSchoolHoliday) {
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'libur_sekolah',
      badgeLabel: 'Libur Sekolah',
      eventName: exactHoliday ?? 'Libur Kenaikan Kelas',
      description:
        'Masa liburan sekolah nasional. Rute wisata & keluarga ramai (+10% ekstra), batas tarif pasar naik +10%.',
      demandMultiplier: isWeekend ? 1.38 : 1.28,
      fareCapMultiplier: 1.1,
      trafficExtraScore: isWeekend ? 1 : 0,
      isHoliday: Boolean(exactHoliday) || isWeekend,
      accentClass: 'text-[#0F766E]',
      badgeClass: 'bg-teal-50 text-[#0F766E] border-teal-200',
    };
  }

  // 6) Long Weekend otomatis (≥ 3 hari merah berurutan)
  const blockLen = getConsecutiveRedDays(utcMs);
  if (blockLen >= 3) {
    const holidayTitle = exactHoliday ?? findBlockHolidayName(utcMs) ?? 'Libur Panjang';
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'long_weekend',
      badgeLabel: 'Long Weekend',
      eventName: `${holidayTitle} (${blockLen} hari)`,
      description: `Akhir pekan panjang ${blockLen} hari! Permintaan wisata & pulang kampung naik, batas tarif pasar +12%.`,
      demandMultiplier: 1.34,
      fareCapMultiplier: 1.12,
      trafficExtraScore: 1,
      isHoliday: true,
      accentClass: 'text-[#7C3AED]',
      badgeClass: 'bg-violet-50 text-[#7C3AED] border-violet-200',
    };
  }

  // 7) Libur Nasional tunggal (tengah minggu)
  if (exactHoliday) {
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'libur_nasional',
      badgeLabel: 'Tanggal Merah',
      eventName: exactHoliday,
      description: 'Hari libur nasional. Penumpang naik moderat dan arus jalan lebih ramai dari hari kerja biasa.',
      demandMultiplier: 1.2,
      fareCapMultiplier: 1.05,
      trafficExtraScore: 0,
      isHoliday: true,
      accentClass: 'text-[#B45309]',
      badgeClass: 'bg-amber-50 text-[#B45309] border-amber-200',
    };
  }

  // 8) Bulan Ramadan (sebelum periode arus mudik: H-30 s/d H-9)
  if (deltaFitri >= -30 && deltaFitri <= -9) {
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend,
      season: 'ramadan',
      badgeLabel: 'Ramadan',
      eventName: `Bulan Ramadan ${activeHijriYear} H`,
      description:
        'Bulan puasa. Penumpang siang hari sedikit lebih lengang sebelum lonjakan mudik Lebaran. Siapkan armada di bengkel!',
      demandMultiplier: isWeekend ? 1.08 : 0.92,
      fareCapMultiplier: 1.0,
      trafficExtraScore: 0,
      isHoliday: isWeekend,
      accentClass: 'text-[#047857]',
      badgeClass: 'bg-emerald-50 text-[#047857] border-emerald-200',
    };
  }

  // 9) Akhir Pekan Biasa
  if (isWeekend) {
    return {
      day: safeDay,
      year,
      month,
      dateOfMonth,
      dayOfWeek,
      weekdayName,
      weekdayShort,
      monthName,
      monthShort,
      shortDate,
      formattedDate,
      isWeekend: true,
      season: 'akhir_pekan',
      badgeLabel: 'Akhir Pekan',
      eventName: `Libur ${weekdayName}`,
      description: 'Akhir pekan rutin. Arus penumpang antar kota dan rute wisata sedikit lebih ramai.',
      demandMultiplier: 1.15,
      fareCapMultiplier: 1.0,
      trafficExtraScore: 1,
      isHoliday: false,
      accentClass: 'text-[#0369A1]',
      badgeClass: 'bg-sky-50 text-[#0369A1] border-sky-200',
    };
  }

  // 10) Hari Kerja Biasa
  return {
    day: safeDay,
    year,
    month,
    dateOfMonth,
    dayOfWeek,
    weekdayName,
    weekdayShort,
    monthName,
    monthShort,
    shortDate,
    formattedDate,
    isWeekend: false,
    season: 'normal',
    badgeLabel: 'Hari Biasa',
    eventName: 'Operasional Normal',
    description: 'Hari kerja normal. Persaingan tarif ketat, jaga harga kompetitif agar okupansi tetap tinggi.',
    demandMultiplier: 1.0,
    fareCapMultiplier: 1.0,
    trafficExtraScore: 0,
    isHoliday: false,
    accentClass: 'text-slate-600',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}

/**
 * Penggali musiman spesifik rute:
 * - Rute wisata (Bali, Yogya, Bandung, Malang, Labuan Bajo, dll.) mendapat bonus saat Libur Sekolah/Long Weekend/Nataru.
 * - Koridor mudik utama (Jakarta, Trans-Jawa, Sumatera, Makassar) mendapat bonus saat Mudik & Arus Balik.
 */
export function getRouteSeasonMultiplier(route: Route, day: number): number {
  const info = getCalendarDayInfo(day);
  let mult = info.demandMultiplier;

  const isTourist =
    TOURIST_CITY_IDS.has(route.fromCityId) || TOURIST_CITY_IDS.has(route.toCityId);
  const isMudikHub =
    MUDIK_HUB_IDS.has(route.fromCityId) || MUDIK_HUB_IDS.has(route.toCityId);

  if (
    isTourist &&
    (info.season === 'libur_sekolah' ||
      info.season === 'long_weekend' ||
      info.season === 'nataru')
  ) {
    mult *= 1.1;
  }

  if (
    isMudikHub &&
    (info.season === 'mudik_lebaran' || info.season === 'arus_balik')
  ) {
    mult *= 1.08;
  }

  return +mult.toFixed(2);
}

/**
 * Ambil daftar event/musim ramai berikutnya dalam rentang hari ke depan
 * agar pemain bisa mempersiapkan armada, servis bengkel, dan strategi tarif.
 */
export function getUpcomingCalendarEvents(
  fromDay: number,
  maxEvents = 4,
  lookaheadDays = 180
): UpcomingCalendarEvent[] {
  const current = getCalendarDayInfo(fromDay);
  const events: UpcomingCalendarEvent[] = [];
  let prevSeason: SeasonKind = current.season;

  for (let offset = 1; offset <= lookaheadDays && events.length < maxEvents; offset++) {
    const d = fromDay + offset;
    const info = getCalendarDayInfo(d);
    if (
      info.season === 'normal' ||
      info.season === 'akhir_pekan' ||
      info.season === prevSeason
    ) {
      prevSeason = info.season;
      continue;
    }

    // Hitung durasi blok event berurutan dengan musim yang sama
    let duration = 1;
    let peakDemand = info.demandMultiplier;
    let peakFareCap = info.fareCapMultiplier;
    while (duration < 40) {
      const next = getCalendarDayInfo(d + duration);
      if (next.season !== info.season) break;
      if (next.demandMultiplier > peakDemand) peakDemand = next.demandMultiplier;
      if (next.fareCapMultiplier > peakFareCap) peakFareCap = next.fareCapMultiplier;
      duration += 1;
    }

    events.push({
      startDay: d,
      daysUntil: offset,
      shortDate: info.shortDate,
      season: info.season,
      badgeLabel: info.badgeLabel,
      eventName: info.eventName,
      demandMultiplier: peakDemand,
      fareCapMultiplier: peakFareCap,
      durationDays: duration,
      badgeClass: info.badgeClass,
    });

    prevSeason = info.season;
  }

  return events;
}
