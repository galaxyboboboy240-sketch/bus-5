import {
  ACCESSORY_PRICES,
  AGENT_COMMISSION_RATE,
  CHASSIS_SPECS,
  CITIES,
  DAILY_LOAN_INTEREST_RATE,
  DIESEL_BASE_PRICE,
  DRIVING_STYLE_META,
  ENGINE_TIERS,
  FUEL_TANK_TIERS,
  INITIAL_CASH,
  INITIAL_DRIVER_POOL,
  LIVERY_PRESETS,
  ONBOARD_SERVICE_ORDER,
  ONBOARD_SERVICES,
  ROAD_TYPE_META,
  ROUTES,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  SUSPENSION_TIERS,
  WEATHER_META,
} from './constants';
import {
  CalendarDayInfo,
  getCalendarDayInfo,
  getRouteSeasonMultiplier,
  getUpcomingCalendarEvents,
  SeasonKind,
  UpcomingCalendarEvent,
} from './calendar';
export type { CalendarDayInfo, SeasonKind, UpcomingCalendarEvent };
export { getCalendarDayInfo, getRouteSeasonMultiplier, getUpcomingCalendarEvents };
import {
  computeInsuranceClaim,
  createMonthlyBillSummary,
  getBusKirDueDay,
  getBusKirQuote,
  getBusStnkDueDay,
  getBusStnkQuote,
  getDaysUntilNextBilling,
  getEstimatedMonthlyTax,
  getFleetLegalSummary,
  getMonthKey,
  getMonthlyRentBreakdown,
  getTotalMonthlyInsuranceCost,
  getUsedBusInitialLegalDays,
  INSURANCE_PLAN_META,
  INSURANCE_PLAN_ORDER,
  KIR_CYCLE_DAYS,
  LEGAL_WARNING_DAYS,
  STNK_CYCLE_DAYS,
} from './obligations';
export {
  computeInsuranceClaim,
  createMonthlyBillSummary,
  getBusKirDueDay,
  getBusKirQuote,
  getBusStnkDueDay,
  getBusStnkQuote,
  getDaysUntilNextBilling,
  getEstimatedMonthlyTax,
  getFleetLegalSummary,
  getMonthKey,
  getMonthlyRentBreakdown,
  getTotalMonthlyInsuranceCost,
  getUsedBusInitialLegalDays,
  INSURANCE_PLAN_META,
  INSURANCE_PLAN_ORDER,
  KIR_CYCLE_DAYS,
  LEGAL_WARNING_DAYS,
  STNK_CYCLE_DAYS,
};
import {
  formatRouteTerrainLabel,
  getFerrySegments,
  getRouteLandRatio,
  getRouteLandRoadType,
  isNearFerrySegment,
  isPointOnFerrySegment,
  planCityToCityRoute,
} from './routing';
export {
  formatRouteTerrainLabel,
  getFerrySegments,
  getRouteLandRatio,
  getRouteLandRoadType,
  isNearFerrySegment,
};
import {
  advanceCompetitorsDaily,
  BRANCH_HUB_IDS,
  COMPETITOR_STRATEGY_LABEL,
  createInitialCompetitors,
  getBranchOpenCost,
  getMarketLeaderboard,
  getRouteCompetitors,
  MarketStandingRow,
  RouteCompetitorQuote,
} from './competitors';
export type { MarketStandingRow, RouteCompetitorQuote };
export {
  BRANCH_HUB_IDS,
  COMPETITOR_STRATEGY_LABEL,
  createInitialCompetitors,
  getBranchOpenCost,
  getMarketLeaderboard,
  getRouteCompetitors,
};
import {
  Bus,
  BusComponents,
  BusTier,
  CharterCategory,
  CharterContract,
  ChassisId,
  Cleaner,
  ComputedBusStats,
  DailyLedger,
  Driver,
  GameStateSnapshot,
  LegFacts,
  OperationLog,
  PassengerReview,
  Point,
  RoadIncident,
  Route,
  RouteProfitStat,
  RouteRuntimeState,
  ServicePart,
  TrafficLevel,
  UsedBusListing,
  WeatherType,
} from './types';
import {
  createEmptyLegFacts,
  generateTripReviews,
  MAX_STORED_REVIEWS,
} from './reviews';
export { createEmptyLegFacts, MAX_STORED_REVIEWS };

export function getWeekdayName(day: number): string {
  return getCalendarDayInfo(day).weekdayName;
}

export function getStaminaStatus(stamina: number): {
  label: 'Prima' | 'Normal' | 'Lelah' | 'Sangat Lelah';
  barClass: string;
  textClass: string;
} {
  if (stamina < 28) {
    return { label: 'Sangat Lelah', barClass: 'bg-[#B91C1C]', textClass: 'text-[#B91C1C]' };
  }
  if (stamina < 50) {
    return { label: 'Lelah', barClass: 'bg-[#D97706]', textClass: 'text-[#B45309]' };
  }
  if (stamina < 75) {
    return { label: 'Normal', barClass: 'bg-[#0369A1]', textClass: 'text-[#0369A1]' };
  }
  return { label: 'Prima', barClass: 'bg-[#15803D]', textClass: 'text-[#15803D]' };
}

export function formatDriveDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}j`;
  return `${h}j ${m}m`;
}

export function isWeekendDay(day: number): boolean {
  return getCalendarDayInfo(day).isWeekend;
}

export function getTimeDemandPeriod(day: number, minutesOfDay: number): {
  label: string;
  multiplier: number;
} {
  const hour = (minutesOfDay % 1440) / 60;
  const cal = getCalendarDayInfo(day);
  const isSpecial = cal.season !== 'normal' && cal.season !== 'akhir_pekan';

  if (hour >= 16 && hour < 21.5) {
    return {
      label: isSpecial
        ? `Malam ${cal.badgeLabel}`
        : cal.isWeekend
        ? 'Puncak Akhir Pekan'
        : 'Jam Sibuk AKAP Malam',
      multiplier: 1.22,
    };
  }
  if (hour >= 5.5 && hour < 9) {
    return {
      label: isSpecial
        ? `Pagi ${cal.badgeLabel}`
        : cal.isWeekend
        ? 'Pagi Libur Ramai'
        : 'Jam Sibuk Pagi',
      multiplier: 1.12,
    };
  }
  if (hour >= 0 && hour < 4.5) {
    return {
      label: 'Dini Hari Sepi',
      multiplier: 0.68,
    };
  }
  return {
    label: isSpecial ? cal.badgeLabel : cal.isWeekend ? 'Akhir Pekan Ramai' : 'Arus Normal',
    multiplier: 1.0,
  };
}

export function getCorridorTraffic(
  route: Route,
  day: number,
  minutesOfDay: number,
  weather: WeatherType
): { level: TrafficLevel; label: string; speedFactor: number } {
  const hour = (minutesOfDay % 1440) / 60;
  const cal = getCalendarDayInfo(day);
  let score = 0;

  if ((hour >= 6 && hour < 9) || (hour >= 16.5 && hour < 20.5)) score += 2;
  else if (hour >= 9 && hour < 16.5) score += 1;

  score += cal.trafficExtraScore;
  if (route.roadType === 'tol' || route.fromCityId === 'jakarta' || route.toCityId === 'jakarta') {
    score += 1;
  }
  if (
    route.roadType === 'feri' &&
    (cal.isWeekend ||
      cal.season === 'mudik_lebaran' ||
      cal.season === 'arus_balik' ||
      cal.season === 'nataru' ||
      cal.season === 'long_weekend')
  ) {
    score += 1;
  }
  if (weather === 'hujan' || weather === 'kabut') score += 1;

  if (score >= 4) return { level: 'macet', label: 'Macet', speedFactor: 0.72 };
  if (score >= 2) return { level: 'padat', label: 'Padat', speedFactor: 0.88 };
  return { level: 'lancar', label: 'Lancar', speedFactor: 1.0 };
}

export function computeComponentCondition(c: BusComponents): number {
  return Math.max(5, Math.min(100, Math.round(c.tires * 0.36 + c.brakes * 0.34 + c.oil * 0.3)));
}

export function getServicePartCost(bus: Bus, part: ServicePart): number {
  const c = bus.components;
  if (part === 'tires') {
    return Math.max(175_000, Math.round(((100 - c.tires) * 12_000) / 25_000) * 25_000);
  }
  if (part === 'brakes') {
    return Math.max(150_000, Math.round(((100 - c.brakes) * 9_500) / 25_000) * 25_000);
  }
  if (part === 'oil') {
    return Math.max(150_000, Math.round(((100 - c.oil) * 8_200) / 25_000) * 25_000);
  }
  const totalMissing = (100 - c.tires) * 10_000 + (100 - c.brakes) * 8_200 + (100 - c.oil) * 6_800;
  return Math.max(250_000, Math.round(totalMissing / 50_000) * 50_000);
}

export interface BusResaleQuote {
  value: number;
  baseRef: number;
  percentOfNew: number;
  upgradeBonus: number;
  mileagePenaltyPct: number;
  conditionPct: number;
}

export function computeBusResaleValue(bus: Bus): BusResaleQuote {
  const spec = CHASSIS_SPECS[bus.chassisId];
  let upgradeInvested = 0;
  for (let lv = 2; lv <= bus.upgrades.engine; lv++) upgradeInvested += ENGINE_TIERS[lv - 1]?.cost ?? 0;
  for (let lv = 2; lv <= bus.upgrades.fuelTank; lv++) upgradeInvested += FUEL_TANK_TIERS[lv - 1]?.cost ?? 0;
  for (let lv = 2; lv <= bus.upgrades.suspension; lv++) upgradeInvested += SUSPENSION_TIERS[lv - 1]?.cost ?? 0;
  if (bus.hasStrobo) upgradeInvested += ACCESSORY_PRICES.strobo;
  if (bus.hasWingSpoiler) upgradeInvested += ACCESSORY_PRICES.wingSpoiler;
  if (bus.hasUprightExhaust) upgradeInvested += ACCESSORY_PRICES.uprightExhaust;
  if (bus.hornStyle === 'basuri') upgradeInvested += ACCESSORY_PRICES.basuriHorn;
  if (bus.services) {
    for (const k of ONBOARD_SERVICE_ORDER) {
      if (bus.services[k] !== undefined) {
        upgradeInvested += ONBOARD_SERVICES[k].installCost;
      }
    }
  }

  const upgradeBonus = Math.round(upgradeInvested * 0.42);
  const baseRef = spec.purchasePrice + upgradeBonus;

  const mileageFactor = Math.max(0.56, 1 - (bus.totalKm / 100_000) * 0.032);
  const mileagePenaltyPct = Math.round((1 - mileageFactor) * 100);
  const conditionFactor = 0.6 + (bus.condition / 100) * 0.36;
  const cleanlinessFactor = 0.96 + (bus.cleanliness / 100) * 0.05;
  const dealerMarginFactor = 0.78;

  const repairCost = getServicePartCost(bus, 'all');
  const raw = baseRef * mileageFactor * conditionFactor * cleanlinessFactor * dealerMarginFactor - repairCost;
  const minVal = Math.round((spec.purchasePrice * 0.22) / 5_000_000) * 5_000_000;
  const maxVal = Math.round((baseRef * 0.72) / 5_000_000) * 5_000_000;
  const value = Math.max(minVal, Math.min(maxVal, Math.round(raw / 5_000_000) * 5_000_000));
  const percentOfNew = Math.round((value / Math.max(1, spec.purchasePrice)) * 100);

  return {
    value,
    baseRef: spec.purchasePrice,
    percentOfNew,
    upgradeBonus,
    mileagePenaltyPct,
    conditionPct: Math.round(bus.condition),
  };
}

export const AUTO_REPAIR_MIN_THRESHOLD = 20;
export const AUTO_REPAIR_MAX_THRESHOLD = 90;
export const DEFAULT_AUTO_REPAIR_THRESHOLD = 50;

export function clampAutoRepairThreshold(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_AUTO_REPAIR_THRESHOLD;
  const snapped = Math.round(value / 5) * 5;
  return Math.max(AUTO_REPAIR_MIN_THRESHOLD, Math.min(AUTO_REPAIR_MAX_THRESHOLD, snapped));
}

export const DAILY_APPLICANT_COUNT = 30;

const DRIVER_FIRST_NAMES = [
  'Budi', 'Agus', 'Riko', 'Hendra', 'Dedi', 'Fajar', 'Wahyu', 'Reza', 'Surya', 'Andi',
  'Joko', 'Slamet', 'Eko', 'Bambang', 'Rudi', 'Arief', 'Yanto', 'Taufik', 'Imam', 'Rizal',
  'Hadi', 'Kurnia', 'Anton', 'Doni', 'Bayu', 'Dimas', 'Ilham', 'Farhan', 'Adi', 'Tegar',
  'Ginanjar', 'Irwan', 'Sugeng', 'Mulyadi', 'Sugiarto', 'Purnomo', 'Nanda', 'Gilang', 'Bagus', 'Arifin',
  'Wawan', 'Herman', 'Lukman', 'Nasir', 'Syahrul', 'Zulfikar', 'Rahmat', 'Ferry', 'Aldi', 'Yogi',
];

const DRIVER_LAST_NAMES = [
  'Santoso', 'Wijaya', 'Pratama', 'Gunawan', 'Kurniawan', 'Nugroho', 'Hidayat', 'Mahendra',
  'Saputra', 'Setiawan', 'Susanto', 'Wibowo', 'Saputro', 'Purnama', 'Firmansyah', 'Ramadhan',
  'Permana', 'Haryanto', 'Hermawan', 'Suryadi', 'Hartono', 'Kurnia', 'Utomo', 'Irawan',
  'Cahyono', 'Subekti', 'Nasution', 'Siregar', 'Simanjuntak', 'Harahap', 'Prasetyo', 'Mardiansyah',
  'Hakim', 'Fadillah', 'Maulana', 'Budiman', 'Sulaiman', 'Kusuma', 'Laksono', 'Handoko',
];

export function generateDailyDriverPool(
  day: number,
  count: number = DAILY_APPLICANT_COUNT,
  seedDrivers: Driver[] = [],
  existingNames: Set<string> = new Set()
): Driver[] {
  const result: Driver[] = seedDrivers.map((d) => ({ ...d, assignedBusId: null }));
  const usedNames = new Set<string>(existingNames);
  for (const d of result) usedNames.add(d.name);

  let idx = 0;
  while (result.length < count) {
    idx += 1;
    const roll = result.length % 10;
    const rank: Driver['rank'] =
      roll < 3 ? 'Senior' : roll < 7 ? 'Reguler' : 'Pemula';
    const prefix = rank === 'Senior' ? 'Pak' : rank === 'Reguler' ? (Math.random() < 0.45 ? 'Bang' : 'Pak') : 'Mas';

    let name = '';
    for (let attempt = 0; attempt < 25; attempt++) {
      const fn = DRIVER_FIRST_NAMES[Math.floor(Math.random() * DRIVER_FIRST_NAMES.length)];
      const ln = DRIVER_LAST_NAMES[Math.floor(Math.random() * DRIVER_LAST_NAMES.length)];
      const candidateName = `${prefix} ${fn} ${ln}`;
      if (!usedNames.has(candidateName)) {
        name = candidateName;
        break;
      }
    }
    if (!name) {
      const fn = DRIVER_FIRST_NAMES[(idx + day) % DRIVER_FIRST_NAMES.length];
      const ln = DRIVER_LAST_NAMES[(idx * 3 + day) % DRIVER_LAST_NAMES.length];
      name = `${prefix} ${fn} ${ln} ${idx}`;
    }
    usedNames.add(name);

    const skill =
      rank === 'Senior'
        ? 84 + Math.floor(Math.random() * 13)
        : rank === 'Reguler'
        ? 70 + Math.floor(Math.random() * 14)
        : 56 + Math.floor(Math.random() * 15);
    const safety =
      rank === 'Senior'
        ? 85 + Math.floor(Math.random() * 13)
        : rank === 'Reguler'
        ? 73 + Math.floor(Math.random() * 15)
        : 62 + Math.floor(Math.random() * 15);
    const stamina = 86 + Math.floor(Math.random() * 14);

    const dailySalaryRaw =
      rank === 'Senior'
        ? 320_000 + (skill - 84) * 7_500 + (safety - 85) * 4_000
        : rank === 'Reguler'
        ? 215_000 + (skill - 70) * 5_000 + (safety - 73) * 2_500
        : 150_000 + (skill - 56) * 3_200 + (safety - 62) * 1_800;
    const dailySalary = Math.round(dailySalaryRaw / 5_000) * 5_000;

    const hireCostRaw =
      rank === 'Senior'
        ? 5_200_000 + (skill - 84) * 180_000 + (safety - 85) * 90_000
        : rank === 'Reguler'
        ? 2_900_000 + (skill - 70) * 100_000 + (safety - 73) * 50_000
        : 1_800_000 + (skill - 56) * 55_000 + (safety - 62) * 30_000;
    const hireCost = Math.round(hireCostRaw / 100_000) * 100_000;

    result.push({
      id: `cand-d${day}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      rank,
      skill,
      safety,
      stamina,
      dailySalary,
      hireCost,
      assignedBusId: null,
      continuousDriveMinutes: 0,
      dailyDriveMinutes: 0,
    });
  }

  return result;
}

export const DAILY_CLEANER_COUNT = 30;

const CLEANER_FIRST_NAMES = [
  'Siti', 'Rina', 'Wati', 'Dewi', 'Sri', 'Yanti', 'Fitri', 'Ningsih', 'Ayu', 'Lestari',
  'Ujang', 'Asep', 'Dadan', 'Cecep', 'Maman', 'Yusuf', 'Soleh', 'Karto', 'Parman', 'Tono',
  'Sumi', 'Ratna', 'Indah', 'Mawar', 'Euis', 'Kurnia', 'Heri', 'Jajang', 'Tatang', 'Sardi',
];

const CLEANER_LAST_NAMES = [
  'Rahmawati', 'Handayani', 'Susanti', 'Puspita', 'Anggraini', 'Safitri', 'Mulyani', 'Astuti',
  'Suryana', 'Hidayat', 'Setiawan', 'Nugroho', 'Supriadi', 'Kusnadi', 'Rohmadi', 'Sugianto',
  'Wulandari', 'Kartika', 'Pratiwi', 'Marlina', 'Gunawan', 'Wahyu', 'Saputra', 'Kurniawan',
];

export function generateDailyCleanerPool(
  day: number,
  count: number = DAILY_CLEANER_COUNT,
  existingNames: Set<string> = new Set()
): Cleaner[] {
  const result: Cleaner[] = [];
  const usedNames = new Set<string>(existingNames);
  let idx = 0;
  while (result.length < count) {
    idx += 1;
    const roll = result.length % 10;
    const rank: Cleaner['rank'] = roll < 2 ? 'Pro' : roll < 7 ? 'Reguler' : 'Magang';
    const isFemale = (result.length + day) % 2 === 0;
    const title = isFemale ? (rank === 'Magang' ? 'Mbak' : 'Bu') : rank === 'Magang' ? 'Mas' : 'Pak';

    let name = '';
    for (let attempt = 0; attempt < 25; attempt++) {
      const fnPool = isFemale ? CLEANER_FIRST_NAMES.slice(0, 10).concat(CLEANER_FIRST_NAMES.slice(20, 26)) : CLEANER_FIRST_NAMES.slice(10, 20).concat(CLEANER_FIRST_NAMES.slice(26));
      const fn = fnPool[Math.floor(Math.random() * fnPool.length)];
      const ln = CLEANER_LAST_NAMES[Math.floor(Math.random() * CLEANER_LAST_NAMES.length)];
      const candidateName = `${title} ${fn} ${ln}`;
      if (!usedNames.has(candidateName)) {
        name = candidateName;
        break;
      }
    }
    if (!name) {
      const fn = CLEANER_FIRST_NAMES[(idx + day) % CLEANER_FIRST_NAMES.length];
      const ln = CLEANER_LAST_NAMES[(idx * 3 + day) % CLEANER_LAST_NAMES.length];
      name = `${title} ${fn} ${ln} ${idx}`;
    }
    usedNames.add(name);

    const efficiency =
      rank === 'Pro'
        ? 89 + Math.floor(Math.random() * 10)
        : rank === 'Reguler'
        ? 77 + Math.floor(Math.random() * 12)
        : 65 + Math.floor(Math.random() * 12);
    const maxWashesPerDay = rank === 'Pro' ? 8 : rank === 'Reguler' ? 5 : 3;
    const dailySalary =
      rank === 'Pro'
        ? Math.round((185_000 + (efficiency - 89) * 5_500) / 5_000) * 5_000
        : rank === 'Reguler'
        ? Math.round((125_000 + (efficiency - 77) * 3_500) / 5_000) * 5_000
        : Math.round((80_000 + (efficiency - 65) * 2_500) / 5_000) * 5_000;
    const hireCost =
      rank === 'Pro'
        ? Math.round((650_000 + (efficiency - 89) * 22_000) / 50_000) * 50_000
        : rank === 'Reguler'
        ? Math.round((400_000 + (efficiency - 77) * 12_000) / 50_000) * 50_000
        : Math.round((200_000 + (efficiency - 65) * 8_000) / 50_000) * 50_000;

    result.push({
      id: `cln-d${day}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      rank,
      efficiency,
      maxWashesPerDay,
      washesDoneToday: 0,
      dailySalary,
      hireCost,
    });
  }
  return result;
}

export const DAILY_USED_BUS_COUNT = 20;

const USED_BUS_CHASSIS_IDS: ChassisId[] = [
  'eko_canter_espacio',
  'eko_of917_medium',
  'eko_gb150_laksana',
  'eko_ak240_bumel',
  'eko_isuzu_lt134',
  'eko_ak8_nucleus',
  'eko_oh1526_nonac',
  'eko_ak240_sr3',
  'ekonomi',
  'eko_rk280_patas',
  'eko_rg_euro4',
];

const POPULAR_RESALE_CHASSIS = new Set<ChassisId>([
  'eko_ak240_bumel',
  'eko_ak8_nucleus',
  'eko_oh1526_nonac',
  'eko_rk280_patas',
  'ekonomi',
]);

const USED_BUS_ORIGIN_CITIES = [
  'Surabaya',
  'Semarang',
  'Bandung',
  'Jakarta Timur',
  'Bekasi',
  'Sidoarjo',
  'Malang',
  'Solo',
  'Yogyakarta',
  'Cirebon',
  'Tegal',
  'Purwokerto',
  'Palembang',
  'Lampung',
  'Medan',
  'Denpasar',
  'Makassar',
  'Kediri',
];

const USED_BUS_PREVIOUS_OWNERS = [
  'PO Harapan Pantura',
  'PO Sinar Priangan',
  'PO Lancar Jaya',
  'PO Maju Sentosa',
  'PO Bina Sejahtera',
  'PO Mitra Nusantara',
  'PO Karya Utama',
  'PO Setia Abadi',
  'PO Putra Daerah',
  'PO Sumber Makmur',
  'PO Tri Dharma',
  'PO Berkah Mandiri',
  'PO Intan Selatan',
  'PO Surya Trans',
  'PO Agung Perdana',
  'PO Roda Timur',
];

const USED_BUS_TAX_NOTES = [
  'Pajak & KIR aktif',
  'Pajak baru diperpanjang',
  'KIR aktif, pajak s.d. akhir tahun',
  'Pajak aktif, uji KIR 2 bln lagi',
  'Pajak telat 3 bln (terima beres)',
  'Surat lengkap, perlu uji KIR ulang',
];

const USED_BUS_READY_NOTES = [
  'Bekas pariwisata ringan, mesin kering & AC dingin.',
  'Rawatan rutin bengkel resmi, kaki-kaki senyap.',
  'Cat masih mulus, jok rapi & siap langsung narik AKDP.',
  'Unit peremajaan armada, tarikan enteng di tanjakan.',
];

const USED_BUS_FAIR_NOTES = [
  'Pemakaian harian AKDP, mesin sehat perlu servis berkala.',
  'Interior cukup terawat, ban depan masih layak jalan.',
  'Eks trayek lintas provinsi, disarankan cek rem sebelum jalan jauh.',
  'Mesin bandel standar pabrik, bodi ada lecet pemakaian wajar.',
];

const USED_BUS_PROJECT_NOTES = [
  'Harga bahan, perlu peremajaan ban, rem & ganti oli penuh.',
  'Unit tua ex-bumel, sasis kokoh tapi wajib masuk bengkel dulu.',
  'Cocok untuk dibangun ulang / cadangan rute jarak dekat.',
  'Dijual cepat apa adanya, AC & kaki-kaki butuh penyegaran.',
];

const REFERENCE_YEAR = 2025;

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function generateDailyUsedBusPool(
  day: number,
  count: number = DAILY_USED_BUS_COUNT
): UsedBusListing[] {
  const result: UsedBusListing[] = [];

  for (let i = 0; i < count; i++) {
    // Pastikan variasi sasis merata di seluruh 11 model ekonomi setiap hari
    const chassisId =
      i < USED_BUS_CHASSIS_IDS.length
        ? USED_BUS_CHASSIS_IDS[i]
        : USED_BUS_CHASSIS_IDS[Math.floor(Math.random() * USED_BUS_CHASSIS_IDS.length)];
    const spec = CHASSIS_SPECS[chassisId];

    // Distribusi kondisi realistis: 6 Siap Jalan, 10 Cukup/Layak, 4 Butuh Servis (bahan)
    const bucketRoll = i % 10;
    const conditionBucket: 'siap' | 'cukup' | 'servis' =
      bucketRoll < 3 ? 'siap' : bucketRoll < 8 ? 'cukup' : 'servis';

    const modelYear =
      conditionBucket === 'siap'
        ? 2019 + Math.floor(Math.random() * 5) // 2019..2023
        : conditionBucket === 'cukup'
        ? 2015 + Math.floor(Math.random() * 6) // 2015..2020
        : 2011 + Math.floor(Math.random() * 6); // 2011..2016
    const age = Math.max(1, REFERENCE_YEAR - modelYear);

    const kmPerYear =
      conditionBucket === 'siap'
        ? 44_000 + Math.random() * 24_000
        : conditionBucket === 'cukup'
        ? 54_000 + Math.random() * 28_000
        : 62_000 + Math.random() * 32_000;
    const odometerKm = Math.max(65_000, Math.round((age * kmPerYear) / 1_000) * 1_000);

    const baseTarget =
      conditionBucket === 'siap'
        ? 76 + Math.floor(Math.random() * 17) // 76..92
        : conditionBucket === 'cukup'
        ? 56 + Math.floor(Math.random() * 19) // 56..74
        : 38 + Math.floor(Math.random() * 17); // 38..54

    const components: BusComponents = {
      tires: clampInt(baseTarget + (Math.random() * 18 - 9), 28, 96),
      brakes: clampInt(baseTarget + (Math.random() * 18 - 9), 30, 96),
      oil: clampInt(baseTarget + (Math.random() * 22 - 11), 24, 95),
    };
    const condition = computeComponentCondition(components);

    const cleanliness = clampInt(
      conditionBucket === 'siap'
        ? 72 + Math.random() * 22
        : conditionBucket === 'cukup'
        ? 50 + Math.random() * 30
        : 32 + Math.random() * 32,
      25,
      95
    );
    const fuelPercent = clampInt(25 + Math.random() * 52, 20, 80);

    // Hitung estimasi biaya servis penuh agar sinkron dengan harga Bengkel
    const totalMissing =
      (100 - components.tires) * 8_000 +
      (100 - components.brakes) * 6_500 +
      (100 - components.oil) * 5_500;
    const estimatedRepairCost = Math.max(150_000, Math.round(totalMissing / 50_000) * 50_000);

    // Formula depresiasi realistis pasar bus bekas Indonesia
    const newPriceRef = spec.purchasePrice;
    const yearlyDep = POPULAR_RESALE_CHASSIS.has(chassisId) ? 0.036 : 0.043;
    const ageFactor = Math.max(0.42, 1 - age * yearlyDep);
    const mileageFactor = Math.max(0.76, 1 - (odometerKm / 100_000) * 0.025);
    const conditionFactor = 0.62 + (condition / 100) * 0.46; // 0.79 (38%) s.d. 1.04 (92%)
    const cleanlinessFactor = 0.96 + (cleanliness / 100) * 0.05;
    const marketNegotiation = 0.95 + Math.random() * 0.09; // ±4.5% variasi tawar

    const rawPrice =
      newPriceRef * ageFactor * mileageFactor * conditionFactor * cleanlinessFactor * marketNegotiation -
      estimatedRepairCost * 1.4;

    const minAllowed = Math.round((newPriceRef * 0.28) / 5_000_000) * 5_000_000;
    const maxAllowed = Math.round((newPriceRef * 0.74) / 5_000_000) * 5_000_000;
    const roundedPrice = Math.round(rawPrice / 5_000_000) * 5_000_000;
    const price = Math.max(minAllowed, Math.min(maxAllowed, roundedPrice));

    const livery = LIVERY_PRESETS[Math.floor(Math.random() * LIVERY_PRESETS.length)];
    const originCity =
      USED_BUS_ORIGIN_CITIES[Math.floor(Math.random() * USED_BUS_ORIGIN_CITIES.length)];
    const previousOwner =
      USED_BUS_PREVIOUS_OWNERS[Math.floor(Math.random() * USED_BUS_PREVIOUS_OWNERS.length)];

    const notePool =
      condition >= 75
        ? USED_BUS_READY_NOTES
        : condition >= 55
        ? USED_BUS_FAIR_NOTES
        : USED_BUS_PROJECT_NOTES;
    const sellerNote = notePool[Math.floor(Math.random() * notePool.length)];
    const taxKirNote =
      condition >= 75
        ? USED_BUS_TAX_NOTES[Math.floor(Math.random() * 3)]
        : condition >= 55
        ? USED_BUS_TAX_NOTES[Math.floor(Math.random() * 5)]
        : USED_BUS_TAX_NOTES[2 + Math.floor(Math.random() * 4)];

    result.push({
      id: `used-d${day}-${i + 1}-${Math.random().toString(36).slice(2, 6)}`,
      chassisId,
      modelYear,
      odometerKm,
      originCity,
      previousOwner,
      liveryColor: livery.base,
      liveryStripe: livery.stripe,
      components,
      condition,
      cleanliness,
      fuelPercent,
      price,
      newPriceRef,
      estimatedRepairCost,
      sellerNote,
      taxKirNote,
    });
  }

  return result.sort((a, b) => a.price - b.price);
}

export function autoAssignIdleDrivers(
  buses: Bus[],
  drivers: Driver[],
  customRoutes: Route[] | undefined,
  logs: OperationLog[],
  day: number,
  minutesOfDay: number
): { buses: Bus[]; drivers: Driver[]; logs: OperationLog[]; assignedCount: number } {
  const idleDrivers = drivers
    .filter((d) => !d.assignedBusId && d.stamina >= 35)
    .sort((a, b) => b.stamina - a.stamina || b.skill - a.skill);
  if (idleDrivers.length === 0 || buses.length === 0) {
    return { buses, drivers, logs, assignedCount: 0 };
  }

  const nextBuses = buses.map((b) => ({ ...b }));
  const nextDrivers = drivers.map((d) => ({ ...d }));
  const driverById = new Map(nextDrivers.map((d) => [d.id, d]));
  let nextLogs = logs;
  let assignedCount = 0;

  // Prioritas 1: isi bus yang belum punya sopir utama (dahulukan yang sudah ada rute)
  const busesWithoutPrimary = nextBuses
    .filter((b) => !b.driverId)
    .sort((a, b) => Number(Boolean(b.routeId)) - Number(Boolean(a.routeId)));

  const availableQueue = [...idleDrivers];
  for (const bus of busesWithoutPrimary) {
    const picked = availableQueue.shift();
    if (!picked) break;
    const drvRef = driverById.get(picked.id);
    if (!drvRef || drvRef.assignedBusId) continue;
    bus.driverId = drvRef.id;
    drvRef.assignedBusId = bus.id;
    assignedCount += 1;
    nextLogs = addLog(
      nextLogs,
      day,
      minutesOfDay,
      'perjalanan',
      `Otomatis menugaskan ${drvRef.name} sebagai sopir utama ${bus.hullNumber}.`
    );
  }

  // Prioritas 2: isi sopir cadangan pada bus ber-rute (dahulukan rute terjauh)
  if (availableQueue.length > 0) {
    const busesWithoutBackup = nextBuses
      .filter((b) => b.driverId && !b.backupDriverId && Boolean(b.routeId))
      .sort((a, b) => {
        const ra = getRouteById(a.routeId, customRoutes)?.distanceKm ?? 0;
        const rb = getRouteById(b.routeId, customRoutes)?.distanceKm ?? 0;
        return rb - ra;
      });

    for (const bus of busesWithoutBackup) {
      const picked = availableQueue.shift();
      if (!picked) break;
      const drvRef = driverById.get(picked.id);
      if (!drvRef || drvRef.assignedBusId || bus.driverId === drvRef.id) continue;
      bus.backupDriverId = drvRef.id;
      drvRef.assignedBusId = bus.id;
      assignedCount += 1;
      nextLogs = addLog(
        nextLogs,
        day,
        minutesOfDay,
        'perjalanan',
        `Otomatis menugaskan ${drvRef.name} sebagai sopir cadangan ${bus.hullNumber}.`
      );
    }
  }

  return { buses: nextBuses, drivers: nextDrivers, logs: nextLogs, assignedCount };
}

export function autoAssignIdleCleaners(
  buses: Bus[],
  cleaners: Cleaner[],
  customRoutes: Route[] | undefined,
  logs: OperationLog[],
  day: number,
  minutesOfDay: number
): { buses: Bus[]; cleaners: Cleaner[]; logs: OperationLog[]; assignedCount: number } {
  const idleCleaners = cleaners
    .filter((c) => !c.assignedBusId)
    .sort((a, b) => b.efficiency - a.efficiency || b.maxWashesPerDay - a.maxWashesPerDay);
  if (idleCleaners.length === 0 || buses.length === 0) {
    return { buses, cleaners, logs, assignedCount: 0 };
  }

  const nextBuses = buses.map((b) => ({ ...b }));
  const nextCleaners = cleaners.map((c) => ({ ...c }));
  const cleanerById = new Map(nextCleaners.map((c) => [c.id, c]));
  let nextLogs = logs;
  let assignedCount = 0;

  // Prioritaskan bus yang sudah memiliki rute (rute terjauh dulu), lalu bus paling kotor
  const busesWithoutCleaner = nextBuses
    .filter((b) => !b.cleanerId)
    .sort((a, b) => {
      const hasRouteDiff = Number(Boolean(b.routeId)) - Number(Boolean(a.routeId));
      if (hasRouteDiff !== 0) return hasRouteDiff;
      const ra = getRouteById(a.routeId, customRoutes)?.distanceKm ?? 0;
      const rb = getRouteById(b.routeId, customRoutes)?.distanceKm ?? 0;
      if (rb !== ra) return rb - ra;
      return a.cleanliness - b.cleanliness;
    });

  const queue = [...idleCleaners];
  for (const bus of busesWithoutCleaner) {
    const picked = queue.shift();
    if (!picked) break;
    const clnRef = cleanerById.get(picked.id);
    if (!clnRef || clnRef.assignedBusId) continue;
    bus.cleanerId = clnRef.id;
    clnRef.assignedBusId = bus.id;
    assignedCount += 1;
    nextLogs = addLog(
      nextLogs,
      day,
      minutesOfDay,
      'bengkel',
      `Otomatis menempatkan ${clnRef.name} sebagai petugas kebersihan ${bus.hullNumber}.`
    );
  }

  return { buses: nextBuses, cleaners: nextCleaners, logs: nextLogs, assignedCount };
}

export function autoCleanDirtyBuses(
  buses: Bus[],
  cleaners: Cleaner[],
  logs: OperationLog[],
  day: number,
  minutesOfDay: number
): { buses: Bus[]; cleaners: Cleaner[]; logs: OperationLog[]; washedCount: number } {
  const readyCleaners = cleaners
    .filter((c) => c.washesDoneToday < c.maxWashesPerDay)
    .sort((a, b) => b.efficiency - a.efficiency);
  if (readyCleaners.length === 0) {
    return { buses, cleaners, logs, washedCount: 0 };
  }

  const dirtyAtTerminal = buses.filter((b) => isBusAtTerminal(b) && b.cleanliness < 80);
  if (dirtyAtTerminal.length === 0) {
    return { buses, cleaners, logs, washedCount: 0 };
  }

  const nextBuses = buses.map((b) => ({ ...b }));
  const nextCleaners = cleaners.map((c) => ({ ...c }));
  const cleanerMap = new Map(nextCleaners.map((c) => [c.id, c]));
  let nextLogs = logs;
  let washedCount = 0;

  for (const target of dirtyAtTerminal) {
    const busRef = nextBuses.find((b) => b.id === target.id);
    if (!busRef) continue;

    // 1. Dahulukan petugas kebersihan yang memang ditempatkan di bus ini
    let chosen: Cleaner | undefined = busRef.cleanerId
      ? cleanerMap.get(busRef.cleanerId)
      : undefined;
    if (chosen && chosen.washesDoneToday >= chosen.maxWashesPerDay) {
      chosen = undefined;
    }

    // 2. Jika belum ada / kuota habis, pakai petugas standby dulu baru petugas lain yg tersisa kuotanya
    if (!chosen) {
      chosen = nextCleaners
        .filter((c) => c.washesDoneToday < c.maxWashesPerDay)
        .sort((a, b) => {
          const standbyDiff = Number(!a.assignedBusId) - Number(!b.assignedBusId);
          if (standbyDiff !== 0) return -standbyDiff;
          return b.efficiency - a.efficiency;
        })[0];
    }
    if (!chosen) break;

    const cleanedLevel = Math.max(
      busRef.cleanliness,
      Math.min(100, Math.round(92 + (chosen.efficiency - 70) * 0.28))
    );
    busRef.cleanliness = cleanedLevel;
    chosen.washesDoneToday += 1;
    washedCount += 1;
    const roleNote = chosen.assignedBusId === busRef.id ? ' (petugas tetap)' : '';
    nextLogs = addLog(
      nextLogs,
      day,
      minutesOfDay,
      'bengkel',
      `${chosen.name}${roleNote} mencuci ${busRef.hullNumber} di pool (kebersihan ${cleanedLevel}%).`
    );
  }

  return { buses: nextBuses, cleaners: nextCleaners, logs: nextLogs, washedCount };
}

export function computeCrewAllowance(route: Route): number {
  return Math.round((85_000 + route.distanceKm * 420) / 5_000) * 5_000;
}

export function isBusAtTerminal(bus: Bus): boolean {
  return bus.status === 'siap' || bus.status === 'perbaikan';
}

export function computeBusAppeal(bus: Bus): number {
  let bonus = 0;
  if (bus.hasStrobo) bonus += 0.03;
  if (bus.hasWingSpoiler) bonus += 0.02;
  if (bus.hasUprightExhaust) bonus += 0.02;
  if (bus.hornStyle === 'basuri') bonus += 0.04;
  if (bus.services) {
    for (const k of ONBOARD_SERVICE_ORDER) {
      if (bus.services[k] === true) {
        bonus += ONBOARD_SERVICES[k].appealBonus;
      }
    }
  }
  if (bus.cleanliness >= 80) bonus += 0.04;
  else if (bus.cleanliness < 45) bonus -= 0.09;
  return bonus;
}

export function computePlannedLegMinutes(bus: Bus, route: Route): number {
  const stats = computeBusStats(bus);
  const landRatio = getRouteLandRatio(route);
  const landMeta = ROAD_TYPE_META[getRouteLandRoadType(route)];
  const ferryMeta = ROAD_TYPE_META.feri;
  const landSpeed = Math.max(35, stats.maxSpeedKmh * landMeta.speedFactor * 0.96);
  const ferrySpeed = Math.max(24, stats.maxSpeedKmh * ferryMeta.speedFactor * 0.96);
  const landKm = route.distanceKm * landRatio;
  const seaKm = route.distanceKm * (1 - landRatio);
  return Math.round((landKm / landSpeed + seaKm / ferrySpeed) * 60);
}

export function formatRupiah(amount: number, compact = false): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
    }
    if (abs >= 1_000_000) {
      return `${sign}Rp ${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1).replace('.', ',')} jt`;
    }
    if (abs >= 1_000) {
      return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
    }
  }
  return `${sign}Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatClock(minutesOfDay: number): string {
  const m = ((Math.floor(minutesOfDay) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatEta(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return 'Tiba';
  const total = Math.ceil(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} mnt`;
  return `${h} j ${m} m`;
}

export function estimateRouteTravelMinutes(
  route: Route,
  trafficSpeedFactor = 1,
  cruiseKmh = 78
): number {
  const landRatio = getRouteLandRatio(route);
  const landFactor = ROAD_TYPE_META[getRouteLandRoadType(route)].speedFactor;
  const ferryFactor = ROAD_TYPE_META.feri.speedFactor;
  const effLandSpeed = Math.max(24, cruiseKmh * landFactor * Math.max(0.5, trafficSpeedFactor));
  const effFerrySpeed = Math.max(24, cruiseKmh * ferryFactor);
  const minutes = (route.distanceKm * landRatio) / effLandSpeed * 60 + (route.distanceKm * (1 - landRatio)) / effFerrySpeed * 60;
  return Math.max(25, Math.round(minutes));
}

export function formatArrivalTime(departureMinutesOfDay: number, durationMinutes: number): string {
  const total = Math.max(0, Math.round(departureMinutesOfDay + durationMinutes));
  const dayOffset = Math.floor(total / 1440);
  const hhmm = formatClock(total % 1440);
  return dayOffset > 0 ? `${hhmm} (+${dayOffset}h)` : hhmm;
}

export function getDefaultDepartureTimes(route?: Route): string[] {
  if (route && route.distanceKm >= 420) return ['07:00', '17:00'];
  return ['06:00', '12:00', '18:00'];
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const safe = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(safe / 60)).padStart(2, '0');
  const mm = String(safe % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function normalizeDepartureTimes(times?: string[]): string[] {
  if (!Array.isArray(times)) return [];
  const validMins = new Set<number>();
  for (const t of times) {
    const parsed = parseTimeToMinutes(t);
    if (parsed !== null) validMins.add(parsed);
  }
  return [...validMins].sort((a, b) => a - b).map(formatMinutesToHHMM);
}

export function getNextDepartureInfo(
  minutesOfDay: number,
  times?: string[]
): { timeStr: string; minutesUntil: number; targetMinutes: number } | null {
  const normalized = normalizeDepartureTimes(times);
  if (normalized.length === 0) return null;
  const nowMin = ((minutesOfDay % 1440) + 1440) % 1440;
  for (const t of normalized) {
    const tm = parseTimeToMinutes(t)!;
    if (tm >= nowMin) {
      return { timeStr: t, minutesUntil: tm - nowMin, targetMinutes: tm };
    }
  }
  const first = normalized[0];
  const firstMin = parseTimeToMinutes(first)!;
  return { timeStr: first, minutesUntil: 1440 - nowMin + firstMin, targetMinutes: firstMin };
}

export function didCrossDepartureTime(
  prevMinutes: number,
  nextMinutes: number,
  times?: string[]
): string | null {
  const normalized = normalizeDepartureTimes(times);
  if (normalized.length === 0) return null;
  const prevMod = ((prevMinutes % 1440) + 1440) % 1440;
  const delta = nextMinutes - prevMinutes;
  if (delta <= 0) return null;
  const nextMod = prevMod + delta;
  for (const t of normalized) {
    const tm = parseTimeToMinutes(t)!;
    if (tm > prevMod && tm <= nextMod) return t;
    if (nextMod >= 1440 && tm + 1440 > prevMod && tm + 1440 <= nextMod) return t;
  }
  return null;
}

export function formatHour(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

export function isHourWithinOperatingWindow(
  hour: number,
  startHour: number,
  endHour: number
): boolean {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const s = ((Math.floor(startHour) % 24) + 24) % 24;
  const e = ((Math.floor(endHour) % 24) + 24) % 24;
  if (s === e) return true; // 24 jam penuh
  if (s < e) return h >= s && h < e;
  // Jadwal lintas tengah malam (misal 18:00 - 06:00)
  return h >= s || h < e;
}

export function formatOperatingWindow(startHour: number, endHour: number): string {
  const s = ((Math.floor(startHour) % 24) + 24) % 24;
  const e = ((Math.floor(endHour) % 24) + 24) % 24;
  if (s === e) return '24 Jam';
  return `${formatHour(s)} – ${formatHour(e)}`;
}

const CITY_BY_ID_MAP = new Map(CITIES.map((c) => [c.id, c]));
const ROUTE_BY_ID_MAP = new Map(ROUTES.map((r) => [r.id, r]));

export function getCityById(id: string) {
  return CITY_BY_ID_MAP.get(id);
}

export function getAllRoutes(customRoutes?: Route[]): Route[] {
  if (!customRoutes || customRoutes.length === 0) return ROUTES;
  return [...ROUTES, ...customRoutes];
}

export function getRouteById(id: string | null, customRoutes?: Route[]): Route | undefined {
  if (!id) return undefined;
  return ROUTE_BY_ID_MAP.get(id) ?? customRoutes?.find((r) => r.id === id);
}

export function buildCustomRoute(fromCityId: string, toCityId: string): Route | null {
  if (!fromCityId || !toCityId || fromCityId === toCityId) return null;
  const from = getCityById(fromCityId);
  const to = getCityById(toCityId);
  if (!from || !to) return null;

  const plan = planCityToCityRoute(from, to);
  const isInterIsland = plan.isInterIsland;
  // Kalibrasi jarak dari panjang polyline nyata (darat via pelabuhan + penyeberangan)
  const rawKm = Math.round(plan.landPixelDist * 5.8 + plan.seaPixelDist * 6.4);
  const distanceKm = Math.max(45, Math.min(3400, Math.round(rawKm / 5) * 5));

  const roadType: Route['roadType'] = isInterIsland
    ? 'feri'
    : from.island === 'Jawa' && distanceKm >= 85
    ? 'tol'
    : from.island === 'Sumatera' || from.island === 'Sulawesi' || from.island === 'Kalimantan'
    ? distanceKm > 380
      ? 'pegunungan'
      : 'nasional'
    : 'nasional';

  const landKm = Math.round(distanceKm * plan.landRatio);
  const crossesJava =
    from.island === 'Jawa' ||
    to.island === 'Jawa' ||
    plan.crossingNames.includes('Selat Sunda') ||
    plan.crossingNames.includes('Selat Bali');

  const tollFee =
    roadType === 'tol'
      ? Math.round((distanceKm * 760) / 5_000) * 5_000
      : roadType === 'nasional' && from.island === 'Jawa'
      ? Math.round((distanceKm * 300) / 5_000) * 5_000
      : isInterIsland && crossesJava && landKm >= 120
      ? Math.round((Math.min(landKm, 900) * 320) / 5_000) * 5_000
      : 0;

  const ferryFee = isInterIsland
    ? Math.max(240_000, plan.ferryFee)
    : 0;

  const baseFarePerKm =
    roadType === 'feri' ? 620 : roadType === 'pegunungan' ? 640 : roadType === 'tol' ? 610 : 590;
  const ferryFareSurcharge = isInterIsland ? Math.min(180_000, Math.round(ferryFee * 0.14 / 5_000) * 5_000) : 0;
  const recommendedFare = Math.max(
    55_000,
    Math.round((25_000 + distanceKm * baseFarePerKm + ferryFareSurcharge) / 5_000) * 5_000
  );

  const avgMarket = (from.marketSize + to.marketSize) / 2;
  const dailyDemand = Math.max(22, Math.min(54, Math.round(24 + avgMarket * 6)));

  return {
    id: `custom-${fromCityId}-${toCityId}`,
    fromCityId,
    toCityId,
    distanceKm,
    roadType,
    tollFee,
    ferryFee,
    dailyDemand,
    recommendedFare,
    unlockCost: 0,
    defaultUnlocked: true,
    waypoints: plan.waypoints,
    ferrySegmentIndices: plan.ferrySegmentIndices,
    ferrySegments: plan.ferrySegments.length > 0 ? plan.ferrySegments : undefined,
    routeCheckpoints: plan.checkpoints,
    crossingNames: plan.crossingNames.length > 0 ? plan.crossingNames : undefined,
  };
}

export function getRouteLabel(route: Route, direction: 'outbound' | 'inbound' = 'outbound'): string {
  const from = getCityById(direction === 'outbound' ? route.fromCityId : route.toCityId);
  const to = getCityById(direction === 'outbound' ? route.toCityId : route.fromCityId);
  return `${from?.name ?? route.fromCityId} → ${to?.name ?? route.toCityId}`;
}

export const ROUTE_CHECKPOINTS: Record<string, string[]> = {
  'jkt-bdg': ['Terminal Pulo Gebang', 'Tol Cikampek / Cikarang', 'Tol Cipularang (Purwakarta)', 'Padalarang', 'Terminal Leuwi Panjang'],
  'jkt-smg': ['Jakarta', 'Subang / Cipali', 'Cirebon', 'Tegal / Pemalang', 'Pekalongan', 'Terminal Mangkang'],
  'smg-yog': ['Semarang', 'Bawen / Ambarawa', 'Secang / Magelang', 'Terminal Giwangan'],
  'bdg-yog': ['Bandung', 'Garut / Tasikmalaya', 'Banjar / Majenang', 'Kebumen / Purworejo', 'Yogyakarta'],
  'smg-sby': ['Semarang', 'Salatiga / Boyolali', 'Sragen / Ngawi', 'Nganjuk / Mojokerto', 'Terminal Bungurasih'],
  'yog-sby': ['Yogyakarta', 'Klaten / Solo', 'Madiun / Caruban', 'Jombang / Mojokerto', 'Terminal Bungurasih'],
  'sby-bwi': ['Surabaya', 'Pasuruan / Probolinggo', 'Besuki / Situbondo', 'Ketapang Banyuwangi'],
  'bwi-dps': ['Pelabuhan Ketapang', 'Selat Bali (Feri)', 'Pelabuhan Gilimanuk', 'Tabanan', 'Terminal Mengwi'],
  'sby-dps': ['Surabaya', 'Probolinggo / Situbondo', 'Ketapang', 'Selat Bali (Feri)', 'Gilimanuk / Tabanan', 'Denpasar'],
  'jkt-lpg': ['Jakarta', 'Serang / Cilegon', 'Selat Sunda (Feri)', 'Pelabuhan Bakauheni', 'Bandar Lampung'],
  'lpg-plb': ['Bandar Lampung', 'Terbanggi Besar', 'Mesuji / Kayuagung', 'Ogan Ilir', 'Terminal Alang-Alang Lebar'],
  'plb-pdg': ['Palembang', 'Lahat / Lubuklinggau', 'Bangko / Muara Bungo', 'Solok', 'Terminal Anak Air'],
  'pdg-mdn': ['Padang', 'Bukittinggi / Pasaman', 'Padang Sidempuan', 'Rantauprapat / Tebing Tinggi', 'Terminal Amplas'],
  'jkt-ptk': ['Pelabuhan Tanjung Priok', 'Laut Jawa (Feri Utara)', 'Laut Jawa (Karimata)', 'Pelabuhan Dwikora Pontianak'],
  'ptk-bpp': ['Pontianak', 'Sintang / Nanga Pinoh', 'Pangkalan Bun / Sampit', 'Palangkaraya / Banjarmasin', 'Balikpapan'],
  'bpp-mks': ['Pelabuhan Semayang', 'Selat Makassar (Feri)', 'Selat Makassar (Tengah)', 'Pelabuhan Soekarno-Hatta'],
  'mks-plu': ['Makassar', 'Parepare / Pinrang', 'Mamuju / Pasangkayu', 'Donggala', 'Terminal Tipo Palu'],
  'plu-mnd': ['Palu', 'Parigi / Tolitoli', 'Gorontalo', 'Kotamobagu', 'Terminal Malalayang'],
  'sby-mks': ['Pelabuhan Tanjung Perak', 'Laut Jawa Timur', 'Laut Flores (Feri)', 'Pelabuhan Makassar'],
  'srg-lpg': ['Serang', 'Pelabuhan Merak', 'Selat Sunda (Feri)', 'Pelabuhan Bakauheni', 'Bandar Lampung'],
  'dps-mtr': ['Denpasar', 'Pelabuhan Padangbai', 'Selat Lombok (Feri)', 'Pelabuhan Lembar', 'Mataram'],
  'bwi-sgr': ['Banyuwangi', 'Pelabuhan Ketapang', 'Selat Bali (Feri)', 'Pelabuhan Gilimanuk', 'Singaraja'],
  'mtr-swb': ['Mataram', 'Pelabuhan Kayangan', 'Selat Alas (Feri)', 'Pelabuhan Poto Tano', 'Sumbawa Besar'],
  'mtr-bma': ['Mataram', 'Pelabuhan Kayangan', 'Selat Alas (Feri)', 'Pelabuhan Poto Tano', 'Sumbawa Besar', 'Bima'],
  'bma-lbj': ['Bima', 'Pelabuhan Sape', 'Selat Sape (Feri)', 'Pelabuhan Labuan Bajo'],
  'lbj-kpg': ['Labuan Bajo', 'Ende / Maumere', 'Pelabuhan Larantuka', 'Laut Sawu (Feri)', 'Pelabuhan Tenau Kupang'],
  'mks-kdi': ['Makassar', 'Pelabuhan Bajoe / Bone', 'Teluk Bone (Feri)', 'Kolaka', 'Kendari'],
  'sby-bjm': ['Pelabuhan Tanjung Perak', 'Laut Jawa (Feri)', 'Pelabuhan Trisakti Banjarmasin'],
  'sby-bpp': ['Pelabuhan Tanjung Perak', 'Laut Jawa / Selat Makassar (Feri)', 'Pelabuhan Semayang Balikpapan'],
  'mnd-tnt': ['Pelabuhan Bitung / Manado', 'Laut Maluku (Feri)', 'Pelabuhan Ahmad Yani Ternate'],
  'amb-srq': ['Pelabuhan Yos Sudarso Ambon', 'Laut Seram (Feri)', 'Pelabuhan Sorong'],
  'mnk-jyp': ['Pelabuhan Manokwari', 'Samudera Pasifik (Feri)', 'Pelabuhan Jayapura'],
  'srq-jyp': ['Pelabuhan Sorong', 'Perairan Papua Barat', 'Manokwari', 'Pelabuhan Jayapura'],
};

export function getBusLiveLocation(bus: Bus, route: Route | undefined): {
  landmark: string;
  kmDone: number;
  kmTotal: number;
  progressPct: number;
  statusTag: string;
} {
  if (!route || bus.status === 'siap') {
    return {
      landmark: 'Pool Utama Jakarta (Siaga)',
      kmDone: 0,
      kmTotal: route?.distanceKm ?? 0,
      progressPct: 0,
      statusTag: 'Standby',
    };
  }
  const rawList = route.routeCheckpoints && route.routeCheckpoints.length >= 2
    ? route.routeCheckpoints
    : ROUTE_CHECKPOINTS[route.id];
  const checkpoints =
    rawList && rawList.length >= 2
      ? bus.direction === 'outbound'
        ? rawList
        : [...rawList].reverse()
      : [
          getCityById(bus.direction === 'outbound' ? route.fromCityId : route.toCityId)?.name ?? 'Asal',
          getCityById(bus.direction === 'outbound' ? route.toCityId : route.fromCityId)?.name ?? 'Tujuan',
        ];
  const p = Math.max(0, Math.min(1, bus.progress));
  const idx = Math.min(checkpoints.length - 1, Math.floor(p * checkpoints.length));
  const kmDone = Math.round(route.distanceKm * p);
  const progressPct = Math.round(p * 100);
  const statusTag =
    bus.status === 'feri'
      ? 'Di Kapal Feri'
      : bus.status === 'isi_bbm'
      ? 'SPBU Rest Area'
      : bus.status === 'istirahat'
      ? 'Istirahat Sopir'
      : bus.status === 'gangguan'
      ? 'Tertahan'
      : bus.status === 'perbaikan'
      ? 'Bengkel'
      : 'Melaju';
  const rawLandmark = checkpoints[idx];
  const landmark =
    bus.status === 'feri' &&
    route.crossingNames &&
    route.crossingNames.length > 0 &&
    !rawLandmark.toLowerCase().includes('feri') &&
    !rawLandmark.toLowerCase().includes('selat') &&
    !rawLandmark.toLowerCase().includes('laut')
      ? `${route.crossingNames[0]} (Feri)`
      : rawLandmark;
  return {
    landmark,
    kmDone,
    kmTotal: route.distanceKm,
    progressPct,
    statusTag,
  };
}

export function splitPolylineAtProgress(
  points: Point[],
  t: number
): { traveled: Point[]; remaining: Point[] } {
  if (points.length < 2) return { traveled: points, remaining: points };
  const clamped = Math.max(0, Math.min(1, t));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen === 0) return { traveled: [points[0]], remaining: [points[points.length - 1]] };

  const target = clamped * totalLen;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    if (acc + segLengths[i] >= target || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? Math.max(0, Math.min(1, (target - acc) / segLengths[i])) : 0;
      const p1 = points[i];
      const p2 = points[i + 1];
      const mid: Point = {
        x: p1.x + (p2.x - p1.x) * ratio,
        y: p1.y + (p2.y - p1.y) * ratio,
      };
      return {
        traveled: [...points.slice(0, i + 1), mid],
        remaining: [mid, ...points.slice(i + 1)],
      };
    }
    acc += segLengths[i];
  }
  return { traveled: points, remaining: [] };
}

export function computeBusStats(bus: Bus): ComputedBusStats {
  const spec = CHASSIS_SPECS[bus.chassisId];
  const engineBonusSpeed = [0, 9, 18, 28, 38][bus.upgrades.engine - 1] ?? 0;
  const engineFuelPenalty = [1, 1.04, 1.08, 1.12, 1.16][bus.upgrades.engine - 1] ?? 1;

  const tankBonusLiters = [0, 60, 130, 210, 300][bus.upgrades.fuelTank - 1] ?? 0;
  const tankEfficiencyFactor = [1, 0.92, 0.85, 0.78, 0.71][bus.upgrades.fuelTank - 1] ?? 1;

  const suspensionWearMultiplier = [1, 0.82, 0.66, 0.52, 0.38][bus.upgrades.suspension - 1] ?? 1;
  const suspensionComfortBonus = [0, 4, 8, 12, 16][bus.upgrades.suspension - 1] ?? 0;

  let serviceComfortBonus = 0;
  let serviceDailyUpkeep = 0;
  if (bus.services) {
    for (const k of ONBOARD_SERVICE_ORDER) {
      if (bus.services[k] === true) {
        serviceComfortBonus += ONBOARD_SERVICES[k].comfortBonus;
        serviceDailyUpkeep += ONBOARD_SERVICES[k].dailyUpkeep;
      }
    }
  }
  const styleMeta = DRIVING_STYLE_META[bus.drivingStyle ?? 'normal'];
  const maxSpeedKmh = spec.baseSpeedKmh + engineBonusSpeed;
  const tankCapacityLiters = spec.baseTankLiters + tankBonusLiters;
  const fuelPerKm = +(spec.baseConsumptionLPerKm * engineFuelPenalty * tankEfficiencyFactor).toFixed(3);
  const comfort = Math.max(
    25,
    Math.min(100, spec.baseComfort + suspensionComfortBonus + styleMeta.comfortBonus + serviceComfortBonus)
  );
  const maintenancePerDay =
    Math.round(
      spec.dailyMaintenanceBase *
        1.18 *
        (1 + (bus.upgrades.engine - 1) * 0.07) *
        (0.84 + suspensionWearMultiplier * 0.16)
    ) + serviceDailyUpkeep;
  const maxRangeKm = Math.round(tankCapacityLiters / Math.max(0.05, fuelPerKm));

  return {
    maxSpeedKmh,
    tankCapacityLiters,
    fuelPerKm,
    comfort,
    wearResistance: suspensionWearMultiplier,
    maintenancePerDay,
    maxRangeKm,
    seats: spec.seats,
  };
}

export function getUpgradeTier(kind: 'engine' | 'fuelTank' | 'suspension', level: number) {
  const arr = kind === 'engine' ? ENGINE_TIERS : kind === 'fuelTank' ? FUEL_TANK_TIERS : SUSPENSION_TIERS;
  return arr[Math.max(0, Math.min(arr.length - 1, level - 1))];
}

export interface RouteFareLimits {
  competitorFare: number;
  baseCompetitorFare: number;
  minFare: number;
  maxFare: number;
  step: number;
  seasonalSurchargePct: number;
}

export function getRouteFareLimits(route: Route, day = 1): RouteFareLimits {
  const cal = getCalendarDayInfo(day);
  const baseCompetitorFare = Math.max(35_000, Math.round(route.recommendedFare / 5_000) * 5_000);
  // Harga pesaing & batas tarif ikut menyesuaikan tuslah musim ramai (Lebaran/Nataru/Libur Sekolah)
  const competitorFare = Math.max(
    35_000,
    Math.round((baseCompetitorFare * cal.fareCapMultiplier) / 5_000) * 5_000
  );
  // Batas bawah realistis: maks 25% lebih murah dari harga pasar normal (minimal Rp 35.000)
  const minFare = Math.max(35_000, Math.round((competitorFare * 0.75) / 5_000) * 5_000);
  // Batas atas realistis: maks 25% di atas harga pesaing musim berjalan
  const maxFare = Math.max(minFare + 10_000, Math.round((competitorFare * 1.25) / 5_000) * 5_000);
  const seasonalSurchargePct = Math.round((cal.fareCapMultiplier - 1) * 100);
  return { competitorFare, baseCompetitorFare, minFare, maxFare, step: 5_000, seasonalSurchargePct };
}

export function clampRouteFare(route: Route, fare: number, day = 1): number {
  const { minFare, maxFare, step } = getRouteFareLimits(route, day);
  const rounded = Math.round(fare / step) * step;
  return Math.max(minFare, Math.min(maxFare, rounded));
}

export type FareCompetitivenessTier = 'murah' | 'kompetitif' | 'agak_mahal' | 'mahal';

export function getFareCompetitiveness(
  fare: number,
  competitorFare: number
): {
  tier: FareCompetitivenessTier;
  diffPct: number;
  label: string;
  textClass: string;
  bgClass: string;
} {
  const diffPct = Math.round(((fare - competitorFare) / Math.max(10_000, competitorFare)) * 100);
  if (diffPct <= -8) {
    return {
      tier: 'murah',
      diffPct,
      label: `Murah ${Math.abs(diffPct)}%`,
      textClass: 'text-[#15803D]',
      bgClass: 'bg-emerald-50 border-emerald-200',
    };
  }
  if (diffPct <= 3) {
    return {
      tier: 'kompetitif',
      diffPct,
      label: diffPct === 0 ? 'Setara Pesaing' : `${diffPct > 0 ? '+' : ''}${diffPct}% vs Pesaing`,
      textClass: 'text-[#0369A1]',
      bgClass: 'bg-sky-50 border-sky-200',
    };
  }
  if (diffPct <= 12) {
    return {
      tier: 'agak_mahal',
      diffPct,
      label: `+${diffPct}% (Di Atas Pesaing)`,
      textClass: 'text-[#B45309]',
      bgClass: 'bg-amber-50 border-amber-200',
    };
  }
  return {
    tier: 'mahal',
    diffPct,
    label: `+${diffPct}% (Kemahalan)`,
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-red-50 border-red-200',
  };
}

export function computeFareDemandFactor(
  fare: number,
  recommendedFare: number,
  comfort: number,
  reputation: number
): number {
  const priceRatio = fare / Math.max(10_000, recommendedFare);
  // Kenyamanan & reputasi hanya memberi toleransi kecil (maks ~+8%) agar tarif pesaing tetap menentukan pasar
  const comfortBonus = Math.max(-0.04, Math.min(0.045, (comfort - 65) * 0.0014));
  const repBonus = Math.max(-0.05, Math.min(0.035, (reputation - 55) * 0.0009));
  const effectiveRatio = priceRatio - comfortBonus - repBonus;

  let factor = 1.0;
  if (effectiveRatio <= 0.75) {
    factor = 1.28;
  } else if (effectiveRatio <= 1.0) {
    // Lebih murah dari pesaing -> tarik lebih banyak penumpang (+1.12% per 1% diskon)
    factor = 1.0 + (1.0 - effectiveRatio) * 1.12;
  } else if (effectiveRatio <= 1.12) {
    // Sedikit di atas pesaing -> penumpang mulai beralih ke PO lain (-2.4% per 1% lebih mahal)
    factor = 1.0 - (effectiveRatio - 1.0) * 2.4;
  } else {
    // Jauh di atas pesaing -> penurunan drastis penumpang (-3.2% per 1% tambahan)
    factor = 0.712 - (effectiveRatio - 1.12) * 3.2;
  }

  return Math.max(0.18, Math.min(1.28, +factor.toFixed(3)));
}

export function computeEstimatedTripPassengers(
  route: Route,
  fare: number,
  bus: Bus,
  reputation: number,
  day = 1,
  minutesOfDay = 480
): number {
  const stats = computeBusStats(bus);
  const limits = getRouteFareLimits(route, day);
  const fareFactor = computeFareDemandFactor(fare, limits.competitorFare, stats.comfort, reputation);
  const timeFactor = getTimeDemandPeriod(day, minutesOfDay).multiplier;
  const seasonFactor = getRouteSeasonMultiplier(route, day);
  const appealFactor = 1 + computeBusAppeal(bus);
  const conditionFactor = bus.condition < 40 ? 0.78 : bus.condition < 65 ? 0.92 : 1.0;
  const raw = Math.round(
    route.dailyDemand * fareFactor * timeFactor * seasonFactor * appealFactor * conditionFactor
  );
  // Okupansi: reputasi terasa nyata, rute pendek tidak lagi jadi mesin uang
  const trust = 0.6 + 0.4 * (reputation / 100);
  const distanceFactor = Math.min(1, OCC_BASE + route.distanceKm / 1000);
  return Math.max(2, Math.round(Math.min(stats.seats, raw) * trust * distanceFactor * OCC_SCALE));
}
const OCC_BASE = 0.38;
const OCC_SCALE = 0.92;

export function getPointOnPolyline(
  points: Point[],
  t: number
): { x: number; y: number; angleDeg: number } {
  if (points.length < 2) {
    return { x: points[0]?.x ?? 0, y: points[0]?.y ?? 0, angleDeg: 0 };
  }
  const clamped = Math.max(0, Math.min(1, t));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen === 0) return { x: points[0].x, y: points[0].y, angleDeg: 0 };

  let target = clamped * totalLen;
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? target / segLengths[i] : 0;
      const p1 = points[i];
      const p2 = points[i + 1];
      const x = p1.x + (p2.x - p1.x) * ratio;
      const y = p1.y + (p2.y - p1.y) * ratio;
      const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      return { x, y, angleDeg };
    }
    target -= segLengths[i];
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angleDeg: 0 };
}

export function isOnFerrySegment(route: Route, t: number): boolean {
  return isPointOnFerrySegment(route, t);
}

export function captureBusTotals(
  buses: Bus[]
): Record<string, { revenue: number; expenses: number }> {
  const out: Record<string, { revenue: number; expenses: number }> = {};
  for (const b of buses) {
    out[b.id] = {
      revenue: b.totalRevenue ?? 0,
      expenses: b.totalExpenses ?? 0,
    };
  }
  return out;
}

export function emptyLedger(day: number): DailyLedger {
  return {
    day,
    ticketRevenue: 0,
    charterRevenue: 0,
    fuelExpense: 0,
    tollFerryExpense: 0,
    maintenanceExpense: 0,
    agentCommissionExpense: 0,
    crewAllowanceExpense: 0,
    loanInterestExpense: 0,
    incidentExpense: 0,
    legalExpense: 0,
    insuranceExpense: 0,
    rentExpense: 0,
    taxExpense: 0,
    upgradePurchaseExpense: 0,
    tripsCompleted: 0,
    passengersCarried: 0,
    incidentCount: 0,
  };
}

export function ledgerOperatingExpense(l: DailyLedger): number {
  return (
    l.fuelExpense +
    l.tollFerryExpense +
    l.maintenanceExpense +
    (l.agentCommissionExpense ?? 0) +
    (l.crewAllowanceExpense ?? 0) +
    (l.loanInterestExpense ?? 0) +
    l.incidentExpense +
    (l.legalExpense ?? 0) +
    (l.insuranceExpense ?? 0) +
    (l.rentExpense ?? 0) +
    (l.taxExpense ?? 0)
  );
}

export function ledgerProfit(l: DailyLedger): number {
  return l.ticketRevenue + l.charterRevenue - (ledgerOperatingExpense(l) + l.upgradePurchaseExpense);
}

export function ledgerOperatingProfit(l: DailyLedger): number {
  return l.ticketRevenue + l.charterRevenue - ledgerOperatingExpense(l);
}

export function addLog(
  logs: OperationLog[],
  day: number,
  minutesOfDay: number,
  category: OperationLog['category'],
  message: string,
  amountDelta?: number
): OperationLog[] {
  const entry: OperationLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    day,
    timeText: formatClock(minutesOfDay),
    category,
    message,
    amountDelta,
  };
  return [entry, ...logs].slice(0, 60);
}

export function isRouteConnectedToBranches(route: Route, branchCityIds: string[]): boolean {
  const set = branchCityIds.length > 0 ? branchCityIds : ['jakarta'];
  return set.includes(route.fromCityId) || set.includes(route.toCityId);
}

/**
 * Tentukan arah keberangkatan agar bus SELALU mulai dari pool cabang pemain,
 * bukan tiba-tiba muncul di kota ujung yang bukan cabang.
 */
export function getRouteDirectionFromBranch(
  route: Route,
  branchCityIds: string[],
  preferredCityId?: string
): 'outbound' | 'inbound' {
  if (preferredCityId) {
    if (route.fromCityId === preferredCityId) return 'outbound';
    if (route.toCityId === preferredCityId) return 'inbound';
  }
  const set = branchCityIds.length > 0 ? branchCityIds : ['jakarta'];
  if (set.includes(route.fromCityId)) return 'outbound';
  if (set.includes(route.toCityId)) return 'inbound';
  return 'outbound';
}

export function createInitialState(
  companyName = 'PO Nusantara Jaya',
  homeCityId = 'jakarta'
): GameStateSnapshot {
  const safeHomeCity = getCityById(homeCityId)?.id ?? 'jakarta';
  const homeCityName = getCityById(safeHomeCity)?.name ?? 'Jakarta';
  const routeStates: Record<string, RouteRuntimeState> = {};
  for (const r of ROUTES) {
    routeStates[r.id] = {
      routeId: r.id,
      unlocked: true,
      fare: r.recommendedFare,
      autoLoop: true,
      scheduleEnabled: false,
      departureTimes: getDefaultDepartureTimes(r),
    };
  }

  const seedDrivers: Driver[] = INITIAL_DRIVER_POOL.map((d) => ({
    ...d,
    assignedBusId: null,
    continuousDriveMinutes: 0,
    dailyDriveMinutes: 0,
  }));
  const candidateDrivers: Driver[] = generateDailyDriverPool(1, DAILY_APPLICANT_COUNT, seedDrivers);

  const initialLogs = addLog(
    [],
    1,
    420,
    'keuangan',
    `${companyName} membuka pool pusat di ${homeCityName} dengan modal awal Rp 2,75 M. Pertimbangkan bus bekas Ekonomi untuk menghemat modal awal.`
  );

  return {
    version: SAVE_VERSION,
    companyName: companyName.trim() || 'PO Nusantara Jaya',
    homeCityId: safeHomeCity,
    branchCityIds: [safeHomeCity],
    competitors: createInitialCompetitors(),
    cash: INITIAL_CASH,
    reputation: 60,
    day: 1,
    minutesOfDay: 420, // 07:00
    totalPassengers: 0,
    totalTrips: 0,
    loanTaken: false,
    loanAmountOwed: 0,
    soundEnabled: true,
    dieselPricePerLiter: DIESEL_BASE_PRICE,
    previousDieselPrice: DIESEL_BASE_PRICE,
    weather: 'cerah',
    weatherHoursRemaining: 4.5,
    cities: CITIES,
    buses: [],
    drivers: [],
    availableDrivers: candidateDrivers,
    routeStates,
    customRoutes: [],
    activeIncidents: [],
    ledgerHistory: [],
    currentLedger: emptyLedger(1),
    logs: initialLogs,
    nextIncidentCooldown: 110,
    nextBusSequence: 1,
    tutorialDismissed: false,
    autoRepairEnabled: false,
    autoRepairThreshold: DEFAULT_AUTO_REPAIR_THRESHOLD,
    autoAssignDrivers: true,
    autoAssignCleaners: true,
    autoCleanBuses: true,
    cleaners: [],
    availableCleaners: generateDailyCleanerPool(1, DAILY_CLEANER_COUNT),
    usedBuses: generateDailyUsedBusPool(1, DAILY_USED_BUS_COUNT),
    charterContracts: generateDailyCharterContracts(1, CITIES, []),
    insurancePlan: 'tlo',
    autoPayLegal: false,
    lastMonthlyBillKey: getMonthKey(1),
    currentMonthProfit: 0,
    charterContractsDay: 1,
    routeStats: {},
    assistantEnabled: true,
    assistantProactiveAlerts: true,
    assistantName: 'Raka — Asisten Operasi',
    assistantPlans: [],
    reviews: [],
    dayStartBusTotals: {},
    showDailySummaryModal: true,
  };
}

export const DAILY_CHARTER_COUNT = 6;

const TIER_RANK: Record<BusTier, number> = {
  ekonomi: 1,
  menengah: 2,
  eksekutif: 3,
};

export function busMeetsTier(busTier: BusTier, requiredTier: BusTier): boolean {
  return TIER_RANK[busTier] >= TIER_RANK[requiredTier];
}

const CHARTER_TEMPLATES: Array<{
  category: CharterCategory;
  titles: string[];
  clients: string[];
  minTier: BusTier;
  bonusMult: number;
  paxRange: [number, number];
}> = [
  {
    category: 'study_tour',
    titles: ['Study Tour SMA', 'Kunjungan Industri SMK', 'Field Trip Mahasiswa'],
    clients: ['SMAN 1 Nusantara', 'SMK Teknik Karya', 'BEM Fakultas Ekonomi', 'SMA Harapan Bangsa'],
    minTier: 'ekonomi',
    bonusMult: 1.24,
    paxRange: [38, 50],
  },
  {
    category: 'ziarah',
    titles: ['Rombongan Ziarah Wali', 'Wisata Religi Jamaah', 'Carter Majelis Taklim'],
    clients: ['Majelis Nurul Iman', 'Paguyuban Al-Ikhlas', 'Rombongan Jamaah Kota', 'Keluarga Besar Darussalam'],
    minTier: 'ekonomi',
    bonusMult: 1.2,
    paxRange: [36, 48],
  },
  {
    category: 'wisata',
    titles: ['Wisata Akhir Pekan', 'Tur Kuliner & Budaya', 'Carter Rombongan Wisata'],
    clients: ['Komunitas Jelajah', 'Arisan Srikandi', 'Alumni Angkatan 2012', 'Grup Wisata Nusantara'],
    minTier: 'menengah',
    bonusMult: 1.38,
    paxRange: [30, 42],
  },
  {
    category: 'pernikahan',
    titles: ['Rombongan Akad & Resepsi', 'Carter Keluarga Pengantin', 'Antar Tamu Walimah'],
    clients: ['Kel. H. Santoso', 'Kel. Wijaya', 'Kel. Pratomo', 'Kel. Siregar'],
    minTier: 'menengah',
    bonusMult: 1.42,
    paxRange: [28, 40],
  },
  {
    category: 'korporat',
    titles: ['Outing Karyawan', 'Gathering Tahunan Kantor', 'Kunjungan Cabang Perusahaan'],
    clients: ['PT Karya Mandiri', 'CV Sinar Abadi', 'PT Bintang Logistik', 'Bank Daerah Sejahtera'],
    minTier: 'eksekutif',
    bonusMult: 1.62,
    paxRange: [22, 34],
  },
  {
    category: 'konferensi',
    titles: ['Antar-Jemput Seminar Nasional', 'Delegasi Rapat Regional', 'Carter VIP Konferensi'],
    clients: ['Asosiasi Pengusaha Daerah', 'Panitia Rakernas', 'Forum Inovasi Digital', 'Ikatan Profesi Indonesia'],
    minTier: 'eksekutif',
    bonusMult: 1.68,
    paxRange: [20, 30],
  },
];

const CHARTER_HUB_CITY_IDS = [
  'jakarta',
  'bandung',
  'cirebon',
  'semarang',
  'yogyakarta',
  'solo',
  'surabaya',
  'malang',
  'denpasar',
  'medan',
  'palembang',
  'lampung',
  'makassar',
  'balikpapan',
];

function seededPick<T>(arr: T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed)) % arr.length;
  return arr[idx];
}

export function generateDailyCharterContracts(
  day: number,
  cities: typeof CITIES = CITIES,
  existingContracts: CharterContract[] = []
): CharterContract[] {
  const activeKept = existingContracts.filter((c) => c.status === 'active');
  const cityPool = CHARTER_HUB_CITY_IDS.map((id) => cities.find((c) => c.id === id)).filter(
    (c): c is NonNullable<typeof c> => Boolean(c)
  );
  const pool = cityPool.length >= 4 ? cityPool : cities.slice(0, 12);
  const results: CharterContract[] = [...activeKept];

  for (let i = 0; i < DAILY_CHARTER_COUNT; i++) {
    const seed = day * 97 + i * 31 + 17;
    const tpl = seededPick(CHARTER_TEMPLATES, seed + i * 3);
    const origin = seededPick(pool, seed * 3 + 5);
    const candidates = pool.filter((c) => c.id !== origin.id && c.island === origin.island);
    const destPool = candidates.length > 0 ? candidates : pool.filter((c) => c.id !== origin.id);
    const dest = seededPick(destPool, seed * 7 + 11);

    const preview = buildCustomRoute(origin.id, dest.id);
    const distanceKm = preview ? Math.max(70, Math.round(preview.distanceKm)) : 180;
    const durationMinutes = preview
      ? Math.max(95, Math.round(estimateRouteTravelMinutes(preview)))
      : 240;

    const [minPax, maxPax] = tpl.paxRange;
    const passengers = minPax + (Math.abs(seed * 13) % (maxPax - minPax + 1));

    const baseRatePerKm =
      tpl.minTier === 'eksekutif' ? 42_000 : tpl.minTier === 'menengah' ? 30_000 : 21_000;
    const rawPayout = distanceKm * baseRatePerKm * tpl.bonusMult + (preview?.tollFee ?? 0) + (preview?.ferryFee ?? 0);
    const payout = Math.max(4_500_000, Math.round(rawPayout / 250_000) * 250_000);
    const penalty = Math.round((payout * 0.2) / 100_000) * 100_000;

    results.push({
      id: `chr-d${day}-${i + 1}`,
      title: `${seededPick(tpl.titles, seed + 2)} (${origin.name} → ${dest.name})`,
      clientName: seededPick(tpl.clients, seed + 9),
      category: tpl.category,
      originCityId: origin.id,
      destCityId: dest.id,
      distanceKm,
      passengers,
      requiredTier: tpl.minTier,
      durationMinutes,
      payout,
      penalty,
      expiresDay: day + (i % 2 === 0 ? 1 : 2),
      status: 'open',
      assignedBusId: null,
    });
  }

  return results;
}

function recordRouteStat(
  statsMap: Record<string, RouteProfitStat>,
  routeId: string,
  label: string,
  patch: {
    isCharter?: boolean;
    trips?: number;
    onTimeTrips?: number;
    passengers?: number;
    revenue?: number;
    operatingCost?: number;
  }
): Record<string, RouteProfitStat> {
  const prev = statsMap[routeId] ?? {
    routeId,
    label,
    isCharter: patch.isCharter,
    trips: 0,
    onTimeTrips: 0,
    passengers: 0,
    revenue: 0,
    operatingCost: 0,
  };
  return {
    ...statsMap,
    [routeId]: {
      ...prev,
      label: label || prev.label,
      isCharter: prev.isCharter ?? patch.isCharter,
      trips: prev.trips + (patch.trips ?? 0),
      onTimeTrips: prev.onTimeTrips + (patch.onTimeTrips ?? 0),
      passengers: prev.passengers + (patch.passengers ?? 0),
      revenue: prev.revenue + (patch.revenue ?? 0),
      operatingCost: prev.operatingCost + (patch.operatingCost ?? 0),
    },
  };
}

export type SaveSlotIndex = 1 | 2 | 3;

export const SAVE_SLOT_COUNT = 3;
export const SAVE_SLOT_LIST: SaveSlotIndex[] = [1, 2, 3];

const ACTIVE_SLOT_STORAGE_KEY = 'nusantara_transit_active_slot_v1';
const getSlotStorageKey = (slot: SaveSlotIndex) => `nusantara_transit_save_slot_${slot}_v1`;
const getSlotMetaKey = (slot: SaveSlotIndex) => `nusantara_transit_save_meta_${slot}_v1`;

export interface SaveSlotSummary {
  slot: SaveSlotIndex;
  exists: boolean;
  companyName: string;
  day: number;
  minutesOfDay: number;
  cash: number;
  busCount: number;
  reputation: number;
  homeCityName: string;
  savedAt: string;
}

function emptySlotSummary(slot: SaveSlotIndex): SaveSlotSummary {
  return {
    slot,
    exists: false,
    companyName: '',
    day: 0,
    minutesOfDay: 0,
    cash: 0,
    busCount: 0,
    reputation: 0,
    homeCityName: '',
    savedAt: '',
  };
}

function buildSlotSummary(
  slot: SaveSlotIndex,
  state: GameStateSnapshot,
  savedAt = new Date().toISOString()
): SaveSlotSummary {
  const homeCityName = getCityById(state.homeCityId)?.name ?? 'Jakarta';
  return {
    slot,
    exists: true,
    companyName: state.companyName || 'PO Nusantara Jaya',
    day: Math.max(1, state.day ?? 1),
    minutesOfDay: state.minutesOfDay ?? 360,
    cash: Math.round(state.cash ?? 0),
    busCount: Array.isArray(state.buses) ? state.buses.length : 0,
    reputation: Math.round(state.reputation ?? 0),
    homeCityName,
    savedAt,
  };
}

function isValidSlot(val: unknown): val is SaveSlotIndex {
  return val === 1 || val === 2 || val === 3;
}

export function getActiveSaveSlot(): SaveSlotIndex {
  try {
    const raw = Number(window.localStorage.getItem(ACTIVE_SLOT_STORAGE_KEY));
    if (isValidSlot(raw)) return raw;
  } catch {
    // Abaikan
  }
  return 1;
}

export function setActiveSaveSlot(slot: SaveSlotIndex): void {
  try {
    window.localStorage.setItem(ACTIVE_SLOT_STORAGE_KEY, String(slot));
  } catch {
    // Abaikan
  }
}

function migrateLegacySaveIfNeeded(): void {
  try {
    const slot1Raw = window.localStorage.getItem(getSlotStorageKey(1));
    if (slot1Raw) return;
    const legacyRaw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!legacyRaw) return;
    const migrated = migrateSavedState(JSON.parse(legacyRaw));
    if (!migrated) return;
    const savedAt = new Date().toISOString();
    window.localStorage.setItem(getSlotStorageKey(1), JSON.stringify(migrated));
    window.localStorage.setItem(
      getSlotMetaKey(1),
      JSON.stringify(buildSlotSummary(1, migrated, savedAt))
    );
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Abaikan bila gagal migrasi
  }
}

export function loadSaveSlot(slot: SaveSlotIndex): GameStateSnapshot | null {
  try {
    migrateLegacySaveIfNeeded();
    const raw =
      window.localStorage.getItem(getSlotStorageKey(slot)) ??
      (slot === 1 ? window.localStorage.getItem(SAVE_STORAGE_KEY) : null);
    if (!raw) return null;
    return migrateSavedState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function pruneRouteStats(
  routeStats: Record<string, RouteProfitStat> | undefined,
  maxCharterEntries = 25
): Record<string, RouteProfitStat> {
  if (!routeStats || typeof routeStats !== 'object') return {};
  const entries = Object.entries(routeStats);
  const regular: [string, RouteProfitStat][] = [];
  const charters: [string, RouteProfitStat][] = [];
  for (const entry of entries) {
    if (entry[0].startsWith('charter-') || entry[1]?.isCharter) {
      charters.push(entry);
    } else {
      regular.push(entry);
    }
  }
  const keptCharters =
    charters.length > maxCharterEntries ? charters.slice(-maxCharterEntries) : charters;
  const out: Record<string, RouteProfitStat> = {};
  for (const [k, v] of regular) out[k] = v;
  for (const [k, v] of keptCharters) out[k] = v;
  return out;
}

function pruneOrphanCharterRoutes(
  customRoutes: Route[] | undefined,
  charterContracts: CharterContract[] | undefined,
  buses: Bus[]
): Route[] {
  if (!Array.isArray(customRoutes) || customRoutes.length === 0) return [];
  const liveIds = new Set<string>();
  for (const c of charterContracts ?? []) {
    if (c.status === 'active' && c.charterRouteId) liveIds.add(c.charterRouteId);
  }
  for (const b of buses) {
    if (b.routeId && b.routeId.startsWith('charter-')) liveIds.add(b.routeId);
  }
  return customRoutes.filter((r) => !r.id.startsWith('charter-') || liveIds.has(r.id));
}

function compactStateForSave(state: GameStateSnapshot, aggressive = false): GameStateSnapshot {
  const buses = Array.isArray(state.buses) ? state.buses : [];
  const busIds = new Set(buses.map((b) => b.id));
  const cleanBusTotals: Record<string, { revenue: number; expenses: number }> = {};
  if (state.dayStartBusTotals && typeof state.dayStartBusTotals === 'object') {
    for (const [id, val] of Object.entries(state.dayStartBusTotals)) {
      if (busIds.has(id) && val && Number.isFinite(val.revenue) && Number.isFinite(val.expenses)) {
        cleanBusTotals[id] = val;
      }
    }
  }
  const maxReviews = aggressive ? 60 : MAX_STORED_REVIEWS;
  const maxLogs = aggressive ? 30 : 60;
  const maxLedger = aggressive ? 14 : 30;
  const maxCharterStats = aggressive ? 12 : 25;
  return {
    ...state,
    // Kota selalu direstore dari konstanta statis CITIES saat memuat simpanan
    cities: [],
    customRoutes: pruneOrphanCharterRoutes(state.customRoutes, state.charterContracts, buses),
    routeStats: pruneRouteStats(state.routeStats, maxCharterStats),
    dayStartBusTotals: cleanBusTotals,
    logs: Array.isArray(state.logs) ? state.logs.slice(0, maxLogs) : [],
    reviews: Array.isArray(state.reviews) ? state.reviews.slice(0, maxReviews) : [],
    ledgerHistory: Array.isArray(state.ledgerHistory)
      ? state.ledgerHistory.slice(-maxLedger)
      : [],
    assistantPlans: Array.isArray(state.assistantPlans)
      ? state.assistantPlans.slice(0, 30)
      : [],
  };
}

export function saveToSlot(state: GameStateSnapshot, slot: SaveSlotIndex): SaveSlotSummary | null {
  const summary = buildSlotSummary(slot, state, new Date().toISOString());
  const writeAttempt = (compact: boolean): boolean => {
    const serialized = JSON.stringify(compactStateForSave(state, compact));
    window.localStorage.setItem(getSlotStorageKey(slot), serialized);
    window.localStorage.setItem(getSlotMetaKey(slot), JSON.stringify(summary));
    if (slot === 1) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    }
    return true;
  };
  try {
    writeAttempt(false);
    return summary;
  } catch {
    // Jika quota penuh, coba lagi dengan versi ramping otomatis agar progres tetap aman
    try {
      writeAttempt(true);
      return summary;
    } catch {
      return null;
    }
  }
}

export function deleteSaveSlot(slot: SaveSlotIndex): void {
  try {
    window.localStorage.removeItem(getSlotStorageKey(slot));
    window.localStorage.removeItem(getSlotMetaKey(slot));
    if (slot === 1) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    }
  } catch {
    // Abaikan
  }
}

export function getSaveSlotSummaries(): SaveSlotSummary[] {
  migrateLegacySaveIfNeeded();
  return SAVE_SLOT_LIST.map((slot) => {
    try {
      const metaRaw = window.localStorage.getItem(getSlotMetaKey(slot));
      if (metaRaw) {
        const parsed = JSON.parse(metaRaw) as SaveSlotSummary;
        if (parsed && parsed.exists && parsed.slot === slot) {
          return parsed;
        }
      }
      const loaded = loadSaveSlot(slot);
      if (loaded) {
        const summary = buildSlotSummary(slot, loaded);
        window.localStorage.setItem(getSlotMetaKey(slot), JSON.stringify(summary));
        return summary;
      }
    } catch {
      // Abaikan slot rusak
    }
    return emptySlotSummary(slot);
  });
}

export function loadSavedState(): GameStateSnapshot | null {
  const activeSlot = getActiveSaveSlot();
  const activeData = loadSaveSlot(activeSlot);
  if (activeData) return activeData;
  if (activeSlot !== 1) {
    const fallback = loadSaveSlot(1);
    if (fallback) {
      setActiveSaveSlot(1);
      return fallback;
    }
  }
  return null;
}

export function exportSaveJson(state: GameStateSnapshot): string {
  return JSON.stringify(
    {
      app: 'Nusantara Transit',
      exportedAt: new Date().toISOString(),
      version: SAVE_VERSION,
      state: compactStateForSave(state, false),
    },
    null,
    2
  );
}

const SAVE_CODE_PREFIX = 'NT1:';

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return window.btoa(binary);
}

function decodeUtf8Base64(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = window.atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportSaveCode(state: GameStateSnapshot): string {
  const payload = JSON.stringify({
    app: 'Nusantara Transit',
    exportedAt: new Date().toISOString(),
    version: SAVE_VERSION,
    state: compactStateForSave(state, false),
  });
  return `${SAVE_CODE_PREFIX}${encodeUtf8Base64(payload)}`;
}

export function importSaveJson(rawText: string): {
  state: GameStateSnapshot | null;
  error?: string;
} {
  try {
    const parsedOuter = JSON.parse(rawText);
    if (!parsedOuter || typeof parsedOuter !== 'object') {
      return { state: null, error: 'Format file JSON tidak valid.' };
    }
    const candidate =
      'state' in parsedOuter && parsedOuter.state && typeof parsedOuter.state === 'object'
        ? parsedOuter.state
        : parsedOuter;
    const migrated = migrateSavedState(candidate);
    if (!migrated) {
      return {
        state: null,
        error: 'Data simpanan tidak cocok atau versi tidak didukung.',
      };
    }
    return { state: migrated };
  } catch {
    return { state: null, error: 'File tidak bisa dibaca sebagai JSON yang valid.' };
  }
}

export function importSaveCodeOrJson(rawText: string): {
  state: GameStateSnapshot | null;
  error?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { state: null, error: 'Tempel kode progres atau teks JSON terlebih dahulu.' };
  }
  if (trimmed.startsWith(SAVE_CODE_PREFIX)) {
    try {
      const jsonText = decodeUtf8Base64(trimmed.slice(SAVE_CODE_PREFIX.length));
      return importSaveJson(jsonText);
    } catch {
      return {
        state: null,
        error: 'Kode progres rusak atau terpotong. Pastikan semua karakter disalin lengkap.',
      };
    }
  }
  return importSaveJson(trimmed);
}

function migrateSavedState(rawParsed: unknown): GameStateSnapshot | null {
  try {
    const parsed = rawParsed as GameStateSnapshot;
    if (!parsed || parsed.version !== SAVE_VERSION || !Array.isArray(parsed.buses)) {
      return null;
    }
    // Migrasi aman untuk save versi sebelumnya tanpa aksesoris/sopir/komponen/cuaca
    const rawDrivers: Driver[] = Array.isArray(parsed.drivers)
      ? parsed.drivers
      : [
          { ...INITIAL_DRIVER_POOL[0], assignedBusId: parsed.buses[0]?.id ?? null },
          ...(parsed.buses[1] ? [{ ...INITIAL_DRIVER_POOL[1], assignedBusId: parsed.buses[1].id }] : []),
        ];
    const drivers: Driver[] = rawDrivers.map((d) => ({
      ...d,
      stamina: typeof d.stamina === 'number' ? d.stamina : 90,
      continuousDriveMinutes:
        typeof d.continuousDriveMinutes === 'number' ? d.continuousDriveMinutes : 0,
      dailyDriveMinutes: typeof d.dailyDriveMinutes === 'number' ? d.dailyDriveMinutes : 0,
    }));
    const hiredIds = new Set(drivers.map((d) => d.id));
    const availableDrivers: Driver[] = (
      Array.isArray(parsed.availableDrivers)
        ? parsed.availableDrivers
        : generateDailyDriverPool(
            Math.max(1, parsed.day ?? 1),
            DAILY_APPLICANT_COUNT,
            INITIAL_DRIVER_POOL.filter((d) => !hiredIds.has(d.id)).map((d) => ({
              ...d,
              assignedBusId: null,
              continuousDriveMinutes: 0,
              dailyDriveMinutes: 0,
            })),
            new Set(drivers.map((d) => d.name))
          )
    ).map((d) => ({
      ...d,
      stamina: typeof d.stamina === 'number' ? d.stamina : 92,
      continuousDriveMinutes: 0,
      dailyDriveMinutes: 0,
    }));

    const buses: Bus[] = parsed.buses.map((b, idx) => {
      const baseCond = typeof b.condition === 'number' ? b.condition : 90;
      const components: BusComponents = b.components ?? {
        tires: baseCond,
        brakes: baseCond,
        oil: baseCond,
      };
      const primaryId = b.driverId !== undefined ? b.driverId : drivers[idx]?.id ?? null;
      const backupId =
        b.backupDriverId && b.backupDriverId !== primaryId ? b.backupDriverId : null;
      return {
        ...b,
        rimColor: b.rimColor ?? '#D0D7E2',
        hasStrobo: typeof b.hasStrobo === 'boolean' ? b.hasStrobo : idx === 0,
        hasWingSpoiler: typeof b.hasWingSpoiler === 'boolean' ? b.hasWingSpoiler : idx === 0,
        hasUprightExhaust: typeof b.hasUprightExhaust === 'boolean' ? b.hasUprightExhaust : false,
        hornStyle: b.hornStyle ?? (idx === 0 ? 'basuri' : 'standar'),
        services: b.services && typeof b.services === 'object' ? { ...b.services } : undefined,
        cleanliness: typeof b.cleanliness === 'number' ? b.cleanliness : 85,
        driverId: primaryId,
        backupDriverId: backupId,
        cleanerId: b.cleanerId ?? null,
        components,
        condition: computeComponentCondition(components),
        drivingStyle: b.drivingStyle ?? 'normal',
        onTimeTrips: typeof b.onTimeTrips === 'number' ? b.onTimeTrips : b.totalTrips ?? 0,
        lateTrips: typeof b.lateTrips === 'number' ? b.lateTrips : 0,
        legElapsedMinutes: typeof b.legElapsedMinutes === 'number' ? b.legElapsedMinutes : 0,
        legPlannedMinutes: typeof b.legPlannedMinutes === 'number' ? b.legPlannedMinutes : 180,
        operatingScheduleEnabled: Boolean(b.operatingScheduleEnabled),
        operatingStartHour:
          typeof b.operatingStartHour === 'number'
            ? Math.max(0, Math.min(23, Math.floor(b.operatingStartHour)))
            : 6,
        operatingEndHour:
          typeof b.operatingEndHour === 'number'
            ? Math.max(0, Math.min(23, Math.floor(b.operatingEndHour)))
            : 22,
        stnkDueDay:
          typeof b.stnkDueDay === 'number' && Number.isFinite(b.stnkDueDay)
            ? Math.floor(b.stnkDueDay)
            : Math.max(1, parsed.day ?? 1) + 45 + ((idx * 37) % 160),
        kirDueDay:
          typeof b.kirDueDay === 'number' && Number.isFinite(b.kirDueDay)
            ? Math.floor(b.kirDueDay)
            : Math.max(1, parsed.day ?? 1) + 25 + ((idx * 29) % 110),
      };
    });

    const migrateLedger = (l: DailyLedger): DailyLedger => ({
      ...l,
      agentCommissionExpense: typeof l.agentCommissionExpense === 'number' ? l.agentCommissionExpense : 0,
      crewAllowanceExpense: typeof l.crewAllowanceExpense === 'number' ? l.crewAllowanceExpense : 0,
      loanInterestExpense: typeof l.loanInterestExpense === 'number' ? l.loanInterestExpense : 0,
      legalExpense: typeof l.legalExpense === 'number' ? l.legalExpense : 0,
      insuranceExpense: typeof l.insuranceExpense === 'number' ? l.insuranceExpense : 0,
      rentExpense: typeof l.rentExpense === 'number' ? l.rentExpense : 0,
      taxExpense: typeof l.taxExpense === 'number' ? l.taxExpense : 0,
    });

    const rawCustomRoutes: Route[] = Array.isArray(parsed.customRoutes) ? parsed.customRoutes : [];
    const customRoutes: Route[] = rawCustomRoutes.map((cr) => {
      if (!cr.routeCheckpoints && cr.fromCityId && cr.toCityId) {
        const rebuilt = buildCustomRoute(cr.fromCityId, cr.toCityId);
        if (rebuilt) {
          return { ...rebuilt, id: cr.id };
        }
      }
      return cr;
    });
    const routeStates: Record<string, RouteRuntimeState> = { ...(parsed.routeStates ?? {}) };
    for (const r of [...ROUTES, ...customRoutes]) {
      const existing = routeStates[r.id];
      const savedFare = existing?.fare;
      const savedTimes = normalizeDepartureTimes(existing?.departureTimes);
      routeStates[r.id] = {
        routeId: r.id,
        unlocked: true,
        fare:
          typeof savedFare === 'number'
            ? clampRouteFare(r, savedFare, Math.max(1, parsed.day ?? 1))
            : getRouteFareLimits(r, Math.max(1, parsed.day ?? 1)).competitorFare,
        autoLoop: existing?.autoLoop !== false,
        scheduleEnabled: Boolean(existing?.scheduleEnabled),
        departureTimes: savedTimes.length > 0 ? savedTimes : getDefaultDepartureTimes(r),
      };
    }

    const migratedHomeCity =
      parsed.homeCityId && getCityById(parsed.homeCityId) ? parsed.homeCityId : 'jakarta';
    const migratedBranches =
      Array.isArray(parsed.branchCityIds) && parsed.branchCityIds.length > 0
        ? Array.from(new Set([migratedHomeCity, ...parsed.branchCityIds.filter((id) => Boolean(getCityById(id)))]))
        : [migratedHomeCity];
    const migratedCompetitors =
      Array.isArray(parsed.competitors) && parsed.competitors.length > 0
        ? parsed.competitors
        : createInitialCompetitors();

    return {
      ...parsed,
      homeCityId: migratedHomeCity,
      branchCityIds: migratedBranches,
      competitors: migratedCompetitors,
      cities: CITIES,
      routeStates,
      customRoutes,
      buses,
      drivers,
      availableDrivers,
      previousDieselPrice: parsed.previousDieselPrice ?? parsed.dieselPricePerLiter ?? DIESEL_BASE_PRICE,
      weather: parsed.weather ?? 'cerah',
      weatherHoursRemaining: typeof parsed.weatherHoursRemaining === 'number' ? parsed.weatherHoursRemaining : 4,
      currentLedger: migrateLedger(parsed.currentLedger ?? emptyLedger(parsed.day ?? 1)),
      ledgerHistory: Array.isArray(parsed.ledgerHistory) ? parsed.ledgerHistory.map(migrateLedger) : [],
      tutorialDismissed: Boolean(parsed.tutorialDismissed),
      autoRepairEnabled: Boolean(parsed.autoRepairEnabled),
      autoRepairThreshold:
        typeof parsed.autoRepairThreshold === 'number'
          ? clampAutoRepairThreshold(parsed.autoRepairThreshold)
          : DEFAULT_AUTO_REPAIR_THRESHOLD,
      autoAssignDrivers:
        typeof parsed.autoAssignDrivers === 'boolean' ? parsed.autoAssignDrivers : true,
      autoAssignCleaners:
        typeof parsed.autoAssignCleaners === 'boolean' ? parsed.autoAssignCleaners : true,
      autoCleanBuses:
        typeof parsed.autoCleanBuses === 'boolean' ? parsed.autoCleanBuses : true,
      cleaners: Array.isArray(parsed.cleaners)
        ? parsed.cleaners.map((c) => {
            const matchedBus = buses.find((b) => b.cleanerId === c.id);
            return {
              ...c,
              washesDoneToday: typeof c.washesDoneToday === 'number' ? c.washesDoneToday : 0,
              assignedBusId: matchedBus ? matchedBus.id : null,
            };
          })
        : [],
      availableCleaners:
        Array.isArray(parsed.availableCleaners) && parsed.availableCleaners.length > 0
          ? parsed.availableCleaners.map((c) => ({ ...c, washesDoneToday: 0 }))
          : generateDailyCleanerPool(
              Math.max(1, parsed.day ?? 1),
              DAILY_CLEANER_COUNT,
              new Set((Array.isArray(parsed.cleaners) ? parsed.cleaners : []).map((c) => c.name))
            ),
      usedBuses: Array.isArray(parsed.usedBuses)
        ? parsed.usedBuses
        : generateDailyUsedBusPool(Math.max(1, parsed.day ?? 1), DAILY_USED_BUS_COUNT),
      charterContracts: Array.isArray(parsed.charterContracts)
        ? parsed.charterContracts
        : generateDailyCharterContracts(Math.max(1, parsed.day ?? 1), CITIES, []),
      charterContractsDay:
        typeof parsed.charterContractsDay === 'number'
          ? parsed.charterContractsDay
          : Math.max(1, parsed.day ?? 1),
      routeStats:
        parsed.routeStats && typeof parsed.routeStats === 'object' ? parsed.routeStats : {},
      assistantEnabled:
        typeof parsed.assistantEnabled === 'boolean' ? parsed.assistantEnabled : true,
      assistantProactiveAlerts:
        typeof parsed.assistantProactiveAlerts === 'boolean'
          ? parsed.assistantProactiveAlerts
          : true,
      assistantName:
        typeof parsed.assistantName === 'string' && parsed.assistantName.trim()
          ? parsed.assistantName.trim().slice(0, 32)
          : 'Raka — Asisten Operasi',
      assistantPlans: Array.isArray(parsed.assistantPlans)
        ? parsed.assistantPlans
            .filter(
              (p) =>
                p &&
                typeof p === 'object' &&
                typeof p.id === 'string' &&
                typeof p.text === 'string'
            )
            .slice(0, 30)
        : [],
      reviews: Array.isArray(parsed.reviews)
        ? parsed.reviews.slice(0, MAX_STORED_REVIEWS)
        : [],
      dayStartBusTotals:
        parsed.dayStartBusTotals && typeof parsed.dayStartBusTotals === 'object'
          ? parsed.dayStartBusTotals
          : captureBusTotals(buses),
      insurancePlan:
        parsed.insurancePlan === 'none' || parsed.insurancePlan === 'tlo' || parsed.insurancePlan === 'all_risk'
          ? parsed.insurancePlan
          : 'tlo',
      autoPayLegal: Boolean(parsed.autoPayLegal),
      lastMonthlyBillKey:
        typeof parsed.lastMonthlyBillKey === 'string' && parsed.lastMonthlyBillKey.trim()
          ? parsed.lastMonthlyBillKey
          : getMonthKey(Math.max(1, parsed.day ?? 1)),
      currentMonthProfit:
        typeof parsed.currentMonthProfit === 'number' && Number.isFinite(parsed.currentMonthProfit)
          ? parsed.currentMonthProfit
          : 0,
      lastMonthlyBillSummary: parsed.lastMonthlyBillSummary,
      showDailySummaryModal:
        typeof parsed.showDailySummaryModal === 'boolean' ? parsed.showDailySummaryModal : true,
    };
  } catch {
    return null;
  }
}

export function saveState(state: GameStateSnapshot, slot?: SaveSlotIndex): void {
  const target = slot ?? getActiveSaveSlot();
  if (!saveToSlot(state, target) && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('nt-save-failed'));
  }
}

export function clearSavedState(slot?: SaveSlotIndex): void {
  const target = slot ?? getActiveSaveSlot();
  deleteSaveSlot(target);
}

function buildRandomIncident(
  state: GameStateSnapshot,
  bus: Bus,
  route: Route,
  driver?: Driver
): RoadIncident {
  const routeLabel = getRouteLabel(route, bus.direction);
  const rand = Math.random();
  const id = `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Insiden dipicu kondisi nyata sopir (kelelahan)
  if (driver && driver.stamina < 45 && rand < 0.65) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'sopir',
      title: `Sopir Kelelahan (${driver.name})`,
      description: `Stamina ${driver.name} tersisa ${Math.round(driver.stamina)}%. Sangat disarankan istirahat di Rest Area.`,
      remainingSeconds: 26,
      defaultOptionId: 'rest_area',
      options: [
        {
          id: 'rest_area',
          label: 'Istirahat 45 Menit di Rest Area',
          detail: 'Gratis · Stamina pulih, reputasi keselamatan +2',
          cost: 0,
          delayMinutes: 45,
          conditionDelta: 0,
          reputationDelta: 2,
        },
        {
          id: 'coffee_push',
          label: 'Lanjut Jalan Sambil Beli Kopi',
          detail: 'Biaya Rp 50.000 · Tiba tepat waktu, risiko reputasi -3',
          cost: 50_000,
          delayMinutes: 10,
          conditionDelta: -6,
          reputationDelta: -3,
        },
      ],
    };
  }

  // 2. Insiden dipicu ban / rem aus
  if ((bus.components.tires < 48 || bus.components.brakes < 48) && rand < 0.62) {
    const isBrake = bus.components.brakes < bus.components.tires;
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'mekanik',
      title: isBrake ? 'Kampas Rem Panas & Kurang Pakem' : 'Ban Aus / Kempes di Jalur',
      description: isBrake
        ? `Indikasi kampas rem ${bus.hullNumber} menurun (${Math.round(bus.components.brakes)}%) pada koridor ${routeLabel}.`
        : `Tekanan ban ${bus.hullNumber} drop (${Math.round(bus.components.tires)}%) di jalur ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'crew_fix',
      options: [
        {
          id: 'mobile_mech',
          label: isBrake ? 'Panggil Mekanik & Ganti Kampas' : 'Tambal / Ganti Ban Cadangan Resmi',
          detail: 'Biaya Rp 750.000 · Kondisi komponen +24%, tunda singkat',
          cost: 750_000,
          delayMinutes: 25,
          conditionDelta: 24,
          reputationDelta: 1,
        },
        {
          id: 'crew_fix',
          label: 'Penanganan Darurat & Jalan Pelan',
          detail: 'Gratis · Kondisi -6%, tunda ~1 jam 10 mnt',
          cost: 0,
          delayMinutes: 70,
          conditionDelta: -6,
          reputationDelta: -2,
        },
      ],
    };
  }

  // 2b. Razia Dishub khusus karena STNK atau Uji KIR kedaluwarsa
  const stnkOverdue = getBusStnkQuote(bus, state.day).status === 'overdue';
  const kirOverdue = getBusKirQuote(bus, state.day).status === 'overdue';
  if ((stnkOverdue || kirOverdue) && rand < 0.62) {
    const missingDocs = [stnkOverdue ? 'STNK' : '', kirOverdue ? 'Uji KIR' : ''].filter(Boolean).join(' & ');
    const fineAmount = stnkOverdue && kirOverdue ? 2_500_000 : stnkOverdue ? 1_750_000 : 1_250_000;
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'razia',
      title: `Tilang Razia Dishub (${missingDocs} Mati)`,
      description: `${bus.hullNumber} dihentikan petugas di ${routeLabel} karena ${missingDocs} melewati masa berlaku.`,
      remainingSeconds: 26,
      defaultOptionId: 'tilang_resmi',
      options: [
        {
          id: 'tilang_resmi',
          label: `Bayar Denda Resmi (${missingDocs})`,
          detail: `Denda Rp ${fineAmount.toLocaleString('id-ID')} · Tunda 40 mnt, reputasi -3`,
          cost: fineAmount,
          delayMinutes: 40,
          conditionDelta: 0,
          reputationDelta: -3,
        },
        {
          id: 'sidang_cepat',
          label: 'Urus Berita Acara & Peringatan',
          detail: `Biaya Rp ${Math.round(fineAmount * 1.15).toLocaleString('id-ID')} · Tunda 15 mnt, reputasi -4`,
          cost: Math.round(fineAmount * 1.15),
          delayMinutes: 15,
          conditionDelta: 0,
          reputationDelta: -4,
        },
      ],
    };
  }

  // 3. Razia Dishub / Uji KIR jika kondisi kurang atau gaya cepat
  if ((bus.drivingStyle === 'cepat' || bus.condition < 60) && rand < 0.34) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'razia',
      title: 'Pemeriksaan Dishub & Uji Kelaikan',
      description: `Petugas memeriksa surat trayek, kecepatan, dan kondisi rem ${bus.hullNumber} di ${routeLabel}.`,
      remainingSeconds: 25,
      defaultOptionId: 'patuh',
      options: [
        {
          id: 'patuh',
          label: 'Kooperatif & Lakukan Cek Lengkap',
          detail: bus.condition >= 60 ? 'Lolos pemeriksaan · Tunda 20 mnt, reputasi +1' : 'Denda ringan Rp 350.000 · Tunda 35 mnt',
          cost: bus.condition >= 60 ? 0 : 350_000,
          delayMinutes: bus.condition >= 60 ? 20 : 35,
          conditionDelta: 0,
          reputationDelta: bus.condition >= 60 ? 1 : -1,
        },
        {
          id: 'bayar_denda',
          label: 'Selesaikan Tilang Administrasi',
          detail: 'Biaya Rp 500.000 · Segera melanjutkan jalan',
          cost: 500_000,
          delayMinutes: 10,
          conditionDelta: 0,
          reputationDelta: -2,
        },
      ],
    };
  }

  // 4. Istirahat Makan Khas Bus AKAP
  if (rand < 0.44 && route.distanceKm >= 240) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'restarea',
      title: 'Jadwal Istirahat Makan di Rest Area',
      description: `Penumpang ${bus.hullNumber} tiba di titik singgah rumah makan jalur ${routeLabel}.`,
      remainingSeconds: 24,
      defaultOptionId: 'rm_standar',
      options: [
        {
          id: 'rm_premium',
          label: 'RM Rekanan Prasmanan Bersih',
          detail: 'Biaya kupon Rp 280.000 · Reputasi +3, stamina sopir +18',
          cost: 280_000,
          delayMinutes: 35,
          conditionDelta: 0,
          reputationDelta: 3,
        },
        {
          id: 'rm_standar',
          label: 'Rest Area Reguler',
          detail: 'Gratis · Tunda 30 mnt, stamina sopir +10',
          cost: 0,
          delayMinutes: 30,
          conditionDelta: 0,
          reputationDelta: 0,
        },
      ],
    };
  }

  // 5. Feri & Gelombang Tinggi (hanya dekat pelabuhan / sedang menyeberang)
  const dirT = bus.direction === 'outbound' ? bus.progress : 1 - bus.progress;
  const nearFerry = route.roadType === 'feri' && isNearFerrySegment(route, dirT, 0.1);
  if (nearFerry && (state.weather === 'gelombang' || rand < 0.58)) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'feri',
      title: state.weather === 'gelombang' ? 'Antrean & Gelombang Tinggi Dermaga' : 'Antrean Panjang Dermaga Feri',
      description: `Armada ${bus.hullNumber} tertahan antrean masuk kapal penyeberangan di koridor ${routeLabel}.`,
      remainingSeconds: 28,
      defaultOptionId: 'wait',
      options: [
        {
          id: 'priority',
          label: 'Tiket Jalur Prioritas',
          detail: 'Biaya Rp 450.000 · Tanpa penundaan, reputasi +1',
          cost: 450_000,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 1,
        },
        {
          id: 'wait',
          label: 'Ikut Antrean Reguler',
          detail: 'Gratis · Tunda ~1 jam 15 menit',
          cost: 0,
          delayMinutes: 75,
          conditionDelta: 0,
          reputationDelta: -1,
        },
      ],
    };
  }

  // 6. Operan penumpang kerja sama PO lain
  if (rand >= 0.84) {
    const bonus = Math.round((route.recommendedFare * 4 + 280_000) / 25_000) * 25_000;
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'operan',
      title: 'Operan Penumpang Agen Lokal',
      description: `PO rekanan di jalur ${routeLabel} menitipkan 5 penumpang tambahan dengan potongan cepat.`,
      remainingSeconds: 24,
      defaultOptionId: 'skip',
      options: [
        {
          id: 'accept_operan',
          label: 'Terima Operan (+5 Penumpang)',
          detail: `Pendapatan +${formatRupiah(bonus, true)} · Tunda 15 mnt`,
          cost: -bonus,
          delayMinutes: 15,
          conditionDelta: -1,
          reputationDelta: 1,
        },
        {
          id: 'skip',
          label: 'Langsung Jalan Sesuai Jadwal',
          detail: 'Tanpa tambahan beban maupun penundaan',
          cost: 0,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 0,
        },
      ],
    };
  }

  if (rand < 0.25) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'macet',
      title: 'Kemacetan Padat di Jalur Utama',
      description: `Terjadi penyempitan lajur dan perbaikan jalan pada perjalanan ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'stay',
      options: [
        {
          id: 'detour',
          label: 'Alihkan ke Jalur Tol / Lingkar',
          detail: 'Biaya Rp 260.000 · Solar -12 L, tiba tepat waktu',
          cost: 260_000,
          delayMinutes: 0,
          conditionDelta: 0,
          reputationDelta: 1,
          fuelDelta: -12,
        },
        {
          id: 'stay',
          label: 'Tunggu Arus Normal',
          detail: 'Gratis · Tunda ~1 jam, reputasi -1',
          cost: 0,
          delayMinutes: 60,
          conditionDelta: -2,
          reputationDelta: -1,
        },
      ],
    };
  }

  if (rand < 0.5) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'mekanik',
      title: 'Indikasi Ban Aus / Overheat Ringan',
      description: `Kru ${bus.hullNumber} melaporkan getaran kaki-kaki dan suhu mesin naik di ${routeLabel}.`,
      remainingSeconds: 26,
      defaultOptionId: 'crew_fix',
      options: [
        {
          id: 'mobile_mech',
          label: 'Panggil Mekanik Keliling',
          detail: 'Biaya Rp 650.000 · Kondisi +12%, tunda singkat',
          cost: 650_000,
          delayMinutes: 25,
          conditionDelta: 12,
          reputationDelta: 1,
        },
        {
          id: 'crew_fix',
          label: 'Penanganan Darurat Kru',
          detail: 'Gratis · Kondisi -6%, tunda ~55 menit',
          cost: 0,
          delayMinutes: 55,
          conditionDelta: -6,
          reputationDelta: -2,
        },
      ],
    };
  }

  if (rand < 0.74) {
    return {
      id,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      routeId: route.id,
      routeLabel,
      category: 'cuaca',
      title: 'Hujan Lebat & Angin Samping',
      description: `Jarak pandang terbatas pada segmen ${routeLabel}. Utamakan keselamatan penumpang?`,
      remainingSeconds: 25,
      defaultOptionId: 'slow',
      options: [
        {
          id: 'slow',
          label: 'Turunkan Kecepatan Aman',
          detail: 'Gratis · Tunda ~45 mnt, reputasi keselamatan +2',
          cost: 0,
          delayMinutes: 45,
          conditionDelta: 0,
          reputationDelta: 2,
        },
        {
          id: 'push',
          label: 'Pertahankan Jadwal Normal',
          detail: 'Risiko keausan -8%, reputasi -2',
          cost: 0,
          delayMinutes: 0,
          conditionDelta: -8,
          reputationDelta: -2,
        },
      ],
    };
  }

  const bonus = Math.round((route.recommendedFare * 6 + 950_000) / 50_000) * 50_000;
  return {
    id,
    busId: bus.id,
    busHullNumber: bus.hullNumber,
    routeId: route.id,
    routeLabel,
    category: 'charter',
    title: 'Permintaan Rombongan Khusus',
    description: `Agen wisata lokal menawarkan tambahan muatan paket & rombongan di rute ${routeLabel}.`,
    remainingSeconds: 24,
    defaultOptionId: 'decline',
    options: [
      {
        id: 'accept',
        label: 'Terima Muatan Tambahan',
        detail: `Pendapatan +${formatRupiah(bonus, true)} · Tunda 25 mnt, solar -10 L`,
        cost: -bonus,
        delayMinutes: 25,
        conditionDelta: -3,
        reputationDelta: 2,
        fuelDelta: -10,
      },
      {
        id: 'decline',
        label: 'Tetap Sesuai Jadwal Reguler',
        detail: 'Tanpa tambahan biaya maupun penundaan',
        cost: 0,
        delayMinutes: 0,
        conditionDelta: 0,
        reputationDelta: 0,
      },
    ],
  };
}

export interface ArrivalEvent {
  busId: string;
  busHullNumber: string;
  busName: string;
  destinationName: string;
  routeLabel: string;
  passengers: number;
  netProfit: number;
  onTime: boolean;
}

export interface RestStopEvent {
  busId: string;
  busHullNumber: string;
  driverName: string;
  landmark: string;
  delayMinutes: number;
  reason: 'kritis' | 'aturan_4jam';
}

export interface DayRolloverSummary {
  day: number;
  weekday: string;
  revenue: number;
  operatingExpense: number;
  netOperatingProfit: number;
  tripsCompleted: number;
  passengersCarried: number;
  closedLedger: DailyLedger;
  previousNetOperatingProfit?: number;
}

export interface TickEvents {
  revenueEarned: number;
  incidentSpawned: boolean;
  tripCompletedCount: number;
  dayRolledOver: boolean;
  daySummary?: DayRolloverSummary;
  seasonChanged?: CalendarDayInfo;
  arrivals: ArrivalEvent[];
  restStops: RestStopEvent[];
  reviewsAdded: PassengerReview[];
  toast?: string;
}

// 1 detik waktu nyata pada 1x = 3 menit waktu simulasi (8 menit nyata = 1 hari game)
export const GAME_MINUTES_PER_REAL_SECOND_AT_1X = 1; // 1 jam game = 1 menit nyata
// Satuan lama untuk timer delay/servis (1 unit = 3 menit game)
export const GAME_MINUTES_PER_TIMER_UNIT = 3;

export function tickSimulation(
  state: GameStateSnapshot,
  realDtSeconds: number,
  speedMultiplier: number
): { next: GameStateSnapshot; events: TickEvents } {
  const events: TickEvents = {
    revenueEarned: 0,
    incidentSpawned: false,
    tripCompletedCount: 0,
    dayRolledOver: false,
    arrivals: [],
    restStops: [],
    reviewsAdded: [],
  };

  if (speedMultiplier <= 0 || realDtSeconds <= 0) {
    return { next: state, events };
  }

  const dtSimMinutes = realDtSeconds * GAME_MINUTES_PER_REAL_SECOND_AT_1X * speedMultiplier;
  let cash = state.cash;
  let reputation = state.reputation;
  let totalPassengers = state.totalPassengers;
  let totalTrips = state.totalTrips;
  let day = state.day;
  let minutesOfDay = state.minutesOfDay + dtSimMinutes;
  let currentLedger = { ...state.currentLedger };
  let ledgerHistory = state.ledgerHistory;
  let dayStartBusTotals =
    state.dayStartBusTotals && Object.keys(state.dayStartBusTotals).length > 0
      ? state.dayStartBusTotals
      : captureBusTotals(state.buses);
  let logs = state.logs;
  let reviews: PassengerReview[] = Array.isArray(state.reviews) ? state.reviews : [];
  let dieselPricePerLiter = state.dieselPricePerLiter;
  let previousDieselPrice = state.previousDieselPrice;
  let weather: WeatherType = state.weather;
  let weatherHoursRemaining = state.weatherHoursRemaining - dtSimMinutes / 60;
  let loanAmountOwed = state.loanAmountOwed;
  let competitors = state.competitors?.length > 0 ? state.competitors : createInitialCompetitors();
  const autoRepairEnabled = Boolean(state.autoRepairEnabled);
  const autoRepairThreshold = clampAutoRepairThreshold(
    state.autoRepairThreshold ?? DEFAULT_AUTO_REPAIR_THRESHOLD
  );
  const autoAssignDrivers = state.autoAssignDrivers !== false;
  const autoAssignCleaners = state.autoAssignCleaners !== false;
  const autoCleanBuses = state.autoCleanBuses !== false;
  let drivers: Driver[] = state.drivers.map((d) => ({ ...d }));
  let availableDrivers: Driver[] = state.availableDrivers;
  let cleaners: Cleaner[] = (state.cleaners ?? []).map((c) => ({ ...c }));
  let availableCleaners: Cleaner[] =
    state.availableCleaners && state.availableCleaners.length > 0
      ? state.availableCleaners
      : generateDailyCleanerPool(day, DAILY_CLEANER_COUNT, new Set(cleaners.map((c) => c.name)));
  let usedBuses: UsedBusListing[] = Array.isArray(state.usedBuses)
    ? state.usedBuses
    : generateDailyUsedBusPool(day, DAILY_USED_BUS_COUNT);
  let charterContracts: CharterContract[] = Array.isArray(state.charterContracts)
    ? state.charterContracts
    : generateDailyCharterContracts(day, CITIES, []);
  let charterContractsDay = state.charterContractsDay ?? day;
  let customRoutes: Route[] = Array.isArray(state.customRoutes) ? state.customRoutes : [];
  let routeStats: Record<string, RouteProfitStat> = state.routeStats ?? {};
  const insurancePlan = state.insurancePlan ?? 'tlo';
  const autoPayLegal = Boolean(state.autoPayLegal);
  let lastMonthlyBillKey = state.lastMonthlyBillKey ?? getMonthKey(day);
  let currentMonthProfit = Number.isFinite(state.currentMonthProfit) ? (state.currentMonthProfit ?? 0) : 0;
  let lastMonthlyBillSummary = state.lastMonthlyBillSummary;
  let pendingLegalBuses: Bus[] | null = null;

  // Pergantian cuaca dinamis tiap 3.5 - 6 jam simulasi
  if (weatherHoursRemaining <= 0) {
    const roll = Math.random();
    const nextWeather: WeatherType =
      roll < 0.52 ? 'cerah' : roll < 0.78 ? 'hujan' : roll < 0.9 ? 'kabut' : 'gelombang';
    if (nextWeather !== weather) {
      weather = nextWeather;
      const wLabel = WEATHER_META[weather].label;
      logs = addLog(logs, day, minutesOfDay, 'perjalanan', `Prakiraan cuaca berganti menjadi ${wLabel}.`);
      events.toast = `Cuaca berubah: ${wLabel}`;
    }
    weatherHoursRemaining = 3.5 + Math.random() * 2.5;
  }

  // Ganti hari & potong biaya perawatan harian, gaji sopir, serta bunga pinjaman
  if (minutesOfDay >= 1440) {
    minutesOfDay -= 1440;
    const prevLedger =
      ledgerHistory.length > 0 ? ledgerHistory[ledgerHistory.length - 1] : undefined;
    const completedDay: DailyLedger = { ...currentLedger };
    const closedDayNumber = day;

    // Hitung statistik tutup hari: armada, reputasi, rating ulasan hari itu, & bus terbaik/terendah
    completedDay.fleetCount = state.buses.length;
    completedDay.reputationEnd = Math.round(reputation * 10) / 10;
    const dayReviews = reviews.filter((r) => r.day === closedDayNumber);
    completedDay.reviewCount = dayReviews.length;
    if (dayReviews.length > 0) {
      const avg = dayReviews.reduce((acc, r) => acc + r.rating, 0) / dayReviews.length;
      completedDay.avgRating = Math.round(avg * 100) / 100;
    } else {
      completedDay.avgRating = undefined;
    }

    if (state.buses.length > 0) {
      const rankedBuses = state.buses
        .map((b) => {
          const base = dayStartBusTotals[b.id] ?? { revenue: 0, expenses: 0 };
          const dayRev = (b.totalRevenue ?? 0) - base.revenue;
          const dayExp = (b.totalExpenses ?? 0) - base.expenses;
          return {
            busId: b.id,
            hullNumber: b.hullNumber,
            name: b.name,
            profit: Math.round(dayRev - dayExp),
          };
        })
        .sort((a, b) => b.profit - a.profit);
      completedDay.bestBus = rankedBuses[0];
      if (rankedBuses.length >= 2) {
        completedDay.worstBus = rankedBuses[rankedBuses.length - 1];
      }
    }

    day += 1;
    currentLedger = emptyLedger(day);
    dayStartBusTotals = captureBusTotals(state.buses);
    events.dayRolledOver = true;
    competitors = advanceCompetitorsDaily(competitors, day);

    // Fluktuasi realistis harga solar campuran (Rp 6.800 - Rp 8.600)
    previousDieselPrice = dieselPricePerLiter;
    const deltaSolar = Math.round(((Math.random() - 0.48) * 650) / 50) * 50;
    dieselPricePerLiter = Math.max(6800, Math.min(8600, dieselPricePerLiter + deltaSolar));

    let dailyMaint = 0;
    for (const bus of state.buses) {
      dailyMaint += computeBusStats(bus).maintenancePerDay;
    }
    for (const drv of drivers) {
      dailyMaint += drv.dailySalary;
      // Pemulihan stamina penuh setelah tidur malam & reset jam kerja harian
      drv.stamina = Math.min(100, drv.stamina + 34);
      drv.continuousDriveMinutes = 0;
      drv.dailyDriveMinutes = 0;
    }
    for (const cln of cleaners) {
      dailyMaint += cln.dailySalary;
      // Reset kuota cuci harian setiap ganti hari
      cln.washesDoneToday = 0;
    }
    const loanInterest = loanAmountOwed > 0 ? Math.round(loanAmountOwed * DAILY_LOAN_INTEREST_RATE) : 0;

    cash -= dailyMaint + loanInterest;
    completedDay.closingCash = Math.round(cash);
    ledgerHistory = [...ledgerHistory, completedDay].slice(-30);

    currentLedger.maintenanceExpense += dailyMaint;
    if (loanInterest > 0) {
      currentLedger.loanInterestExpense += loanInterest;
    }
    const closedRevenue = completedDay.ticketRevenue + completedDay.charterRevenue;
    const closedExpense = ledgerOperatingExpense(completedDay);
    const closedNet = closedRevenue - closedExpense;
    const closedCal = getCalendarDayInfo(closedDayNumber);
    const newCal = getCalendarDayInfo(day);

    // Akumulasi laba operasi bulan berjalan (sebelum pajak/tagihan bulanan hari ini)
    currentMonthProfit += closedNet;

    // 1) Tagihan Rutin Bulanan setiap tanggal 1 (Asuransi Armada, Sewa Pool/Agen, Pajak Usaha)
    const newMonthKey = getMonthKey(day);
    let monthlyTotalCharge = 0;
    if (newCal.dateOfMonth === 1 && newMonthKey !== lastMonthlyBillKey) {
      const insuranceAmount = getTotalMonthlyInsuranceCost(state.buses, insurancePlan);
      const rentBreakdown = getMonthlyRentBreakdown(
        state.cities,
        state.homeCityId,
        state.branchCityIds
      );
      const rentAmount = rentBreakdown.total;
      const taxAmount = getEstimatedMonthlyTax(currentMonthProfit);
      monthlyTotalCharge = insuranceAmount + rentAmount + taxAmount;

      if (monthlyTotalCharge > 0) {
        cash -= monthlyTotalCharge;
        currentLedger.insuranceExpense = (currentLedger.insuranceExpense ?? 0) + insuranceAmount;
        currentLedger.rentExpense = (currentLedger.rentExpense ?? 0) + rentAmount;
        currentLedger.taxExpense = (currentLedger.taxExpense ?? 0) + taxAmount;

        const prevMonthLabel = `${closedCal.monthName} ${closedCal.year}`;
        lastMonthlyBillSummary = createMonthlyBillSummary({
          day,
          previousMonthLabel: prevMonthLabel,
          insuranceAmount,
          rentAmount,
          taxAmount,
          taxableProfit: currentMonthProfit,
        });

        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'keuangan',
          `Tagihan bulanan ${newCal.monthName} ${newCal.year}: Asuransi ${formatRupiah(
            insuranceAmount,
            true
          )} · Sewa Pool/Agen ${formatRupiah(rentAmount, true)} · Pajak Usaha ${formatRupiah(
            taxAmount,
            true
          )} (Total -${formatRupiah(monthlyTotalCharge, true)}).`,
          -monthlyTotalCharge
        );
      }

      lastMonthlyBillKey = newMonthKey;
      currentMonthProfit = 0;
    }

    // 2) Auto-perpanjang STNK / Uji KIR atau catat peringatan tunggakan legal
    let overdueDocBuses = 0;
    let legalAutoPaidTotal = 0;
    let legalAutoCount = 0;
    pendingLegalBuses = state.buses.map((b) => {
      let nextBus = { ...b };
      const stnkQuote = getBusStnkQuote(nextBus, day);
      if (stnkQuote.daysRemaining <= 0) {
        if (autoPayLegal && cash >= stnkQuote.totalCost) {
          cash -= stnkQuote.totalCost;
          currentLedger.legalExpense = (currentLedger.legalExpense ?? 0) + stnkQuote.totalCost;
          nextBus.totalExpenses += stnkQuote.totalCost;
          nextBus.stnkDueDay = Math.max(stnkQuote.dueDay, day) + STNK_CYCLE_DAYS;
          legalAutoPaidTotal += stnkQuote.totalCost;
          legalAutoCount += 1;
          logs = addLog(
            logs,
            day,
            minutesOfDay,
            'keuangan',
            `Auto-bayar STNK ${nextBus.hullNumber} berhasil (-${formatRupiah(stnkQuote.totalCost, true)}).`,
            -stnkQuote.totalCost
          );
        } else if (stnkQuote.daysRemaining < 0) {
          overdueDocBuses += 1;
        }
      }

      const kirQuote = getBusKirQuote(nextBus, day);
      if (kirQuote.daysRemaining <= 0) {
        if (autoPayLegal && cash >= kirQuote.totalCost) {
          cash -= kirQuote.totalCost;
          currentLedger.legalExpense = (currentLedger.legalExpense ?? 0) + kirQuote.totalCost;
          nextBus.totalExpenses += kirQuote.totalCost;
          nextBus.kirDueDay = Math.max(kirQuote.dueDay, day) + KIR_CYCLE_DAYS;
          legalAutoPaidTotal += kirQuote.totalCost;
          legalAutoCount += 1;
          logs = addLog(
            logs,
            day,
            minutesOfDay,
            'keuangan',
            `Auto-bayar Uji KIR ${nextBus.hullNumber} berhasil (-${formatRupiah(kirQuote.totalCost, true)}).`,
            -kirQuote.totalCost
          );
        } else if (kirQuote.daysRemaining < 0) {
          overdueDocBuses += 1;
        }
      }
      return nextBus;
    });

    if (overdueDocBuses > 0) {
      const repPenalty = Math.min(1, overdueDocBuses * 0.2);
      reputation = Math.max(10, reputation - repPenalty);
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'insiden',
        `Peringatan Legal: ${overdueDocBuses} dokumen STNK/Uji KIR kedaluwarsa. Rawan tilang Dishub & denda harian.`
      );
    }

    if (monthlyTotalCharge > 0) {
      events.toast = `Tagihan bulanan ${newCal.monthName}: -${formatRupiah(monthlyTotalCharge, true)}`;
    } else if (legalAutoCount > 0) {
      events.toast = `Auto-bayar ${legalAutoCount} dokumen STNK/KIR (-${formatRupiah(legalAutoPaidTotal, true)})`;
    }

    events.daySummary = {
      day: closedDayNumber,
      weekday: `${closedCal.weekdayName}, ${closedCal.shortDate}`,
      revenue: closedRevenue,
      operatingExpense: closedExpense,
      netOperatingProfit: closedNet,
      tripsCompleted: completedDay.tripsCompleted,
      passengersCarried: completedDay.passengersCarried,
      closedLedger: completedDay,
      previousNetOperatingProfit: prevLedger ? ledgerOperatingProfit(prevLedger) : undefined,
    };

    logs = addLog(
      logs,
      day,
      minutesOfDay,
      'keuangan',
      `Tutup buku ${closedCal.formattedDate}: ${
        closedNet > 0 ? 'LABA' : closedNet < 0 ? 'RUGI' : 'IMPAS'
      } ${formatRupiah(closedNet, true)} · Beban harian ${formatRupiah(dailyMaint + loanInterest, true)}${
        loanInterest > 0 ? ` (termasuk bunga ${formatRupiah(loanInterest, true)})` : ''
      }.`,
      -(dailyMaint + loanInterest)
    );

    if (
      newCal.season !== closedCal.season &&
      !(newCal.season === 'normal' && closedCal.season === 'akhir_pekan') &&
      !(newCal.season === 'akhir_pekan' && closedCal.season === 'normal')
    ) {
      events.seasonChanged = newCal;
      const surchargeNote =
        newCal.fareCapMultiplier > 1
          ? ` Tuslah musiman +${Math.round((newCal.fareCapMultiplier - 1) * 100)}% aktif.`
          : '';
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'rute',
        `Kalender: ${newCal.eventName} (${newCal.badgeLabel}) dimulai! ${newCal.description}${surchargeNote}`
      );
    }

    availableDrivers = generateDailyDriverPool(
      day,
      DAILY_APPLICANT_COUNT,
      [],
      new Set(drivers.map((d) => d.name))
    );
    availableCleaners = generateDailyCleanerPool(
      day,
      DAILY_CLEANER_COUNT,
      new Set(cleaners.map((c) => c.name))
    );
    usedBuses = generateDailyUsedBusPool(day, DAILY_USED_BUS_COUNT);
    charterContracts = generateDailyCharterContracts(day, CITIES, charterContracts);
    charterContractsDay = day;

    // Pembersihan berkala agar sesi bermain ratusan hari tetap ringan & bebas NaN
    customRoutes = pruneOrphanCharterRoutes(customRoutes, charterContracts, state.buses);
    routeStats = pruneRouteStats(routeStats, 25);
    if (!Number.isFinite(cash)) cash = 0;
    if (!Number.isFinite(reputation)) reputation = 50;
    reputation = Math.max(0, Math.min(100, reputation));
    if (!Number.isFinite(dieselPricePerLiter)) dieselPricePerLiter = DIESEL_BASE_PRICE;
    if (!Number.isFinite(loanAmountOwed) || loanAmountOwed < 0) loanAmountOwed = 0;

    logs = addLog(
      logs,
      day,
      minutesOfDay,
      'keuangan',
      `Bursa harian diperbarui: ${DAILY_APPLICANT_COUNT} sopir, ${DAILY_CLEANER_COUNT} kebersihan, ${DAILY_USED_BUS_COUNT} bus bekas & ${DAILY_CHARTER_COUNT} kontrak carter baru.`
    );

    if (monthlyTotalCharge === 0 && legalAutoCount === 0) {
      events.toast = undefined;
    }
  }

  // Hitung mundur batas waktu insiden aktif
  let activeIncidents: RoadIncident[] = [];
  const autoResolveMap = new Map<string, { incident: RoadIncident; optionId: string }>();
  for (const inc of state.activeIncidents) {
    const remaining = inc.remainingSeconds - realDtSeconds;
    if (remaining <= 0) {
      autoResolveMap.set(inc.id, { incident: inc, optionId: inc.defaultOptionId });
    } else {
      activeIncidents.push({ ...inc, remainingSeconds: remaining });
    }
  }

  // Update stamina sopir yang standby di pool (istirahat penuh, pulih cepat)
  for (const drv of drivers) {
    if (!drv.assignedBusId) {
      drv.stamina = Math.min(100, drv.stamina + (dtSimMinutes / 60) * 18);
      drv.continuousDriveMinutes = Math.max(
        0,
        (drv.continuousDriveMinutes ?? 0) - dtSimMinutes * 2.5
      );
    }
  }

  const weatherMeta = WEATHER_META[weather];

  // Update armada
  const baseBusesForTick = pendingLegalBuses ?? state.buses;
  let buses: Bus[] = baseBusesForTick.map((origBus) => {
    let bus: Bus = {
      ...origBus,
      components: { ...origBus.components },
    };
    let driver = bus.driverId ? drivers.find((d) => d.id === bus.driverId) : undefined;
    let backupDriver =
      bus.backupDriverId && bus.backupDriverId !== bus.driverId
        ? drivers.find((d) => d.id === bus.backupDriverId)
        : undefined;

    // Sopir cadangan beristirahat di kabin bus agar siap bertukar kapan saja
    if (backupDriver) {
      const restRatePerHour =
        bus.status === 'siap' || bus.status === 'perbaikan' || bus.status === 'feri' ? 18 : 13;
      backupDriver.stamina = Math.min(
        100,
        backupDriver.stamina + (dtSimMinutes / 60) * restRatePerHour
      );
      backupDriver.continuousDriveMinutes = Math.max(
        0,
        (backupDriver.continuousDriveMinutes ?? 0) - dtSimMinutes * 2.5
      );
    }

    // Tukar otomatis sopir utama ↔ cadangan setiap kali stamina sopir utama menyentuh <= 50%
    if (
      driver &&
      backupDriver &&
      driver.stamina <= 50 &&
      (backupDriver.stamina > 50 || backupDriver.stamina >= driver.stamina + 10)
    ) {
      const prevPrimary = driver;
      const newPrimary = backupDriver;
      const prevName = prevPrimary.name.split(' ').slice(0, 2).join(' ');
      const newName = newPrimary.name.split(' ').slice(0, 2).join(' ');
      const prevStamina = Math.round(prevPrimary.stamina);
      const newStamina = Math.round(newPrimary.stamina);

      bus.driverId = newPrimary.id;
      bus.backupDriverId = prevPrimary.id;
      newPrimary.continuousDriveMinutes = 0;

      driver = newPrimary;
      backupDriver = prevPrimary;

      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'perjalanan',
        `${bus.hullNumber}: Ganti sopir otomatis (stamina ${prevName} ${prevStamina}% ≤ 50%) — ${newName} (${newStamina}%) ambil kemudi, ${prevName} istirahat sebagai cadangan.`
      );
      if (!events.toast) {
        events.toast = `${bus.hullNumber}: Ganti sopir otomatis (${prevName} ${prevStamina}% → ${newName} ${newStamina}%)`;
      }
    }

    // Terapkan resolusi otomatis insiden kedaluwarsa
    if (bus.activeIncidentId && autoResolveMap.has(bus.activeIncidentId)) {
      const { incident, optionId } = autoResolveMap.get(bus.activeIncidentId)!;
      const opt = incident.options.find((o) => o.id === optionId) ?? incident.options[0];
      const claim = computeInsuranceClaim(incident.category, opt.cost, insurancePlan);
      const effectiveCost = opt.cost > 0 ? claim.netCost : opt.cost;
      cash -= effectiveCost;
      if (effectiveCost > 0) {
        currentLedger.incidentExpense += effectiveCost;
        bus.totalExpenses += effectiveCost;
      } else if (effectiveCost < 0) {
        currentLedger.charterRevenue += -effectiveCost;
        bus.totalRevenue += -effectiveCost;
      }
      if (opt.conditionDelta !== 0) {
        bus.components = {
          tires: Math.max(8, Math.min(100, bus.components.tires + opt.conditionDelta)),
          brakes: Math.max(8, Math.min(100, bus.components.brakes + opt.conditionDelta)),
          oil: Math.max(8, Math.min(100, bus.components.oil + opt.conditionDelta * 0.6)),
        };
        bus.condition = computeComponentCondition(bus.components);
      }
      if (driver && (incident.category === 'sopir' || incident.category === 'restarea')) {
        driver.stamina = Math.min(100, driver.stamina + (opt.id === 'rest_area' ? 36 : opt.id === 'rm_premium' ? 18 : 10));
        if (opt.id === 'rest_area' || opt.id === 'rm_premium' || opt.id === 'rm_standar') {
          driver.continuousDriveMinutes = 0;
        }
      }
      reputation = Math.max(10, Math.min(100, reputation + opt.reputationDelta));
      bus.delaySecondsRemaining += opt.delayMinutes / GAME_MINUTES_PER_TIMER_UNIT;
      bus.legElapsedMinutes += opt.delayMinutes;
      if (opt.fuelDelta) {
        bus.fuelLiters = Math.max(0, bus.fuelLiters + opt.fuelDelta);
      }
      bus.activeIncidentId = null;
      const baseFacts: LegFacts = bus.currentLegFacts
        ? {
            ...bus.currentLegFacts,
            weathersSeen: [...bus.currentLegFacts.weathersSeen],
            incidents: [...bus.currentLegFacts.incidents],
          }
        : createEmptyLegFacts(minutesOfDay - bus.legElapsedMinutes, weather, driver?.stamina ?? 85);
      baseFacts.incidents.push({
        title: incident.title,
        category: incident.category,
        optionLabel: opt.label,
        delayMinutes: opt.delayMinutes,
        reputationDelta: opt.reputationDelta,
      });
      bus.currentLegFacts = baseFacts;
      if (bus.status === 'gangguan') bus.status = 'berjalan';
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'insiden',
        `${bus.hullNumber}: Otomatis memilih "${opt.label}" (${incident.title}).`,
        opt.cost !== 0 ? -opt.cost : undefined
      );
    }

    // Jika sedang diperbaiki di bengkel
    if (bus.status === 'perbaikan') {
      bus.repairTimeRemaining = Math.max(0, bus.repairTimeRemaining - dtSimMinutes / GAME_MINUTES_PER_TIMER_UNIT);
      if (driver) driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 16);
      if (bus.repairTimeRemaining <= 0) {
        bus.components = { tires: 100, brakes: 100, oil: 100 };
        bus.condition = 100;
        const stats = computeBusStats(bus);
        bus.fuelLiters = stats.tankCapacityLiters;
        if (bus.routeId) {
          const rState = state.routeStates[bus.routeId];
          const times = normalizeDepartureTimes(rState?.departureTimes);
          const currentHour = Math.floor(((minutesOfDay % 1440) + 1440) % 1440 / 60);
          const opEnabled = Boolean(bus.operatingScheduleEnabled);
          const opStart = bus.operatingStartHour ?? 6;
          const opEnd = bus.operatingEndHour ?? 22;
          const outsideOpWindow =
            opEnabled && !isHourWithinOperatingWindow(currentHour, opStart, opEnd);
          const routeUsesSchedule = Boolean(rState?.scheduleEnabled && times.length > 0);
          if (outsideOpWindow) {
            bus.status = 'siap';
            bus.lastLegNote = `Servis selesai · menunggu jam operasi ${formatHour(opStart)}`;
          } else if (routeUsesSchedule) {
            const nextDep = getNextDepartureInfo(minutesOfDay, times);
            bus.status = 'siap';
            bus.lastLegNote = nextDep
              ? `Servis selesai · menunggu jadwal ${nextDep.timeStr}`
              : 'Servis selesai, menunggu jadwal berikutnya';
          } else {
            bus.status = 'berjalan';
            bus.lastLegNote = 'Servis selesai, kembali beroperasi';
          }
        } else {
          bus.status = 'siap';
          bus.lastLegNote = 'Siap ditugaskan di garasi';
        }
        logs = addLog(logs, day, minutesOfDay, 'bengkel', `${bus.hullNumber} selesai diservis penuh dan siap jalan.`);
      }
      return bus;
    }

    // Jika sedang menunggu keputusan insiden
    if (bus.activeIncidentId) {
      bus.status = 'gangguan';
      return bus;
    }

    // Jika sedang menunggu penundaan, istirahat sopir, atau isi BBM di SPBU / Rest Area
    if (bus.delaySecondsRemaining > 0) {
      bus.delaySecondsRemaining = Math.max(0, bus.delaySecondsRemaining - dtSimMinutes / GAME_MINUTES_PER_TIMER_UNIT);
      if (driver) {
        if (bus.status === 'istirahat') {
          // Pemulihan bertahap saat tidur singkat / istirahat di Rest Area
          driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / GAME_MINUTES_PER_TIMER_UNIT) * 5.2);
          driver.continuousDriveMinutes = Math.max(
            0,
            (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 8
          );
        } else {
          driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 12);
          driver.continuousDriveMinutes = Math.max(
            0,
            (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 3
          );
        }
      }
      if (bus.delaySecondsRemaining <= 0 && bus.status === 'isi_bbm') {
        const stats = computeBusStats(bus);
        const needed = Math.max(0, stats.tankCapacityLiters - bus.fuelLiters);
        const cost = Math.round(needed * dieselPricePerLiter);
        cash -= cost;
        currentLedger.fuelExpense += cost;
        bus.totalExpenses += cost;
        if (bus.routeId) {
          const rFuel = getRouteById(bus.routeId, customRoutes);
          if (rFuel) {
            routeStats = recordRouteStat(routeStats, rFuel.id, getRouteLabel(rFuel, 'outbound'), {
              isCharter: Boolean(bus.activeCharterId),
              operatingCost: cost,
            });
          }
        }
        bus.fuelLiters = stats.tankCapacityLiters;
        bus.status = 'berjalan';
        bus.lastLegNote = 'Pengisian solar di SPBU selesai, melanjutkan perjalanan';
      } else if (bus.delaySecondsRemaining <= 0 && bus.status === 'istirahat') {
        if (driver) {
          driver.continuousDriveMinutes = 0;
          driver.stamina = Math.min(100, Math.max(driver.stamina, 58));
        }
        bus.status = 'berjalan';
        bus.lastLegNote = driver
          ? `${driver.name.split(' ').slice(0, 2).join(' ')} selesai istirahat, lanjut jalan`
          : 'Istirahat selesai, melanjutkan perjalanan';
        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'perjalanan',
          `${bus.hullNumber}: Istirahat Rest Area selesai (${driver ? driver.name : 'Sopir'} bugar kembali).`
        );
      } else if (bus.delaySecondsRemaining <= 0 && bus.routeId && bus.status !== 'siap') {
        bus.status = 'berjalan';
      }
      return bus;
    }

    const route = getRouteById(bus.routeId, state.customRoutes);
    if (!route || bus.status === 'siap') {
      // Auto-perbaiki unit yang sedang berada di terminal bila kondisi <= batas yang diatur
      if (autoRepairEnabled && bus.condition <= autoRepairThreshold) {
        const repairCost = getServicePartCost(bus, 'all');
        if (cash >= repairCost) {
          const condBefore = Math.round(bus.condition);
          cash -= repairCost;
          currentLedger.maintenanceExpense += repairCost;
          bus.totalExpenses += repairCost;
          if (route) {
            routeStats = recordRouteStat(routeStats, route.id, getRouteLabel(route, 'outbound'), {
              operatingCost: repairCost,
            });
          }
          bus.status = 'perbaikan';
          bus.passengersOnBoard = 0;
          bus.repairTimeRemaining = route ? 3.5 : 2.5;
          bus.lastLegNote = `Auto-perbaiki di bengkel (kondisi ${condBefore}% ≤ ${autoRepairThreshold}%)`;
          logs = addLog(
            logs,
            day,
            minutesOfDay,
            'bengkel',
            `${bus.hullNumber}: Auto-perbaiki aktif (kondisi ${condBefore}% ≤ ${autoRepairThreshold}%) — mulai servis penuh.`,
            -repairCost
          );
          if (!events.toast) {
            events.toast = `${bus.hullNumber} masuk auto-servis bengkel (≤ ${autoRepairThreshold}%)`;
          }
          return bus;
        }
      }

      // Jika bus terpasang pada rute & sedang standby di terminal, cek jam operasi bus & jadwal rute
      if (route && bus.status === 'siap') {
        const currentHour = Math.floor(((minutesOfDay % 1440) + 1440) % 1440 / 60);
        const opEnabled = Boolean(bus.operatingScheduleEnabled);
        const opStart = bus.operatingStartHour ?? 6;
        const opEnd = bus.operatingEndHour ?? 22;
        const withinOpWindow = !opEnabled || isHourWithinOperatingWindow(currentHour, opStart, opEnd);

        const rState = state.routeStates[route.id];
        const times = normalizeDepartureTimes(rState?.departureTimes);
        const routeUsesSchedule = Boolean(rState?.scheduleEnabled && times.length > 0);

        if (withinOpWindow) {
          const crossed = routeUsesSchedule
            ? didCrossDepartureTime(state.minutesOfDay, state.minutesOfDay + dtSimMinutes, times)
            : null;
          // Berangkat jika cocok jam jadwal rute, atau otomatis jalan saat memasuki jam operasi bus (bila rute bebas)
          const shouldAutoStartFree = opEnabled && !routeUsesSchedule;

          if (crossed || shouldAutoStartFree) {
            const fare = rState?.fare ?? route.recommendedFare;
            bus.status = 'berjalan';
            bus.progress = 0;
            bus.legElapsedMinutes = 0;
            bus.legPlannedMinutes = computePlannedLegMinutes(bus, route);
            bus.currentLegFacts = createEmptyLegFacts(minutesOfDay, weather, driver?.stamina ?? 90);
            bus.passengersOnBoard = computeEstimatedTripPassengers(
              route,
              fare,
              bus,
              reputation,
              day,
              minutesOfDay
            );
            bus.lastLegNote = crossed
              ? `Berangkat sesuai jadwal ${crossed}`
              : `Berangkat jam operasi (${formatOperatingWindow(opStart, opEnd)})`;
            logs = addLog(
              logs,
              day,
              minutesOfDay,
              'perjalanan',
              `${bus.hullNumber} berangkat ${crossed ? `terjadwal (${crossed})` : `jam operasi (${formatHour(opStart)})`} · ${getRouteLabel(route, bus.direction)} (${bus.passengersOnBoard} pnp).`
            );
            return bus;
          }
        } else {
          bus.lastLegNote = `Di luar jam operasi (${formatOperatingWindow(opStart, opEnd)})`;
        }
      }
      bus.status = 'siap';
      if (driver) {
        driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 16);
        driver.continuousDriveMinutes = Math.max(
          0,
          (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 2
        );
      }
      return bus;
    }

    const stats = computeBusStats(bus);
    const roadMeta = ROAD_TYPE_META[route.roadType];
    const styleMeta = DRIVING_STYLE_META[bus.drivingStyle ?? 'normal'];
    const traffic = getCorridorTraffic(route, day, minutesOfDay, weather);

    // Pastikan telemetry perjalanan ini tercatat akurat untuk sistem ulasan penumpang
    const legFacts: LegFacts = bus.currentLegFacts
      ? {
          ...bus.currentLegFacts,
          weathersSeen: [...bus.currentLegFacts.weathersSeen],
          incidents: [...bus.currentLegFacts.incidents],
        }
      : createEmptyLegFacts(minutesOfDay - bus.legElapsedMinutes, weather, driver?.stamina ?? 85);
    if (!legFacts.weathersSeen.includes(weather)) {
      legFacts.weathersSeen.push(weather);
    }
    const trafficRank = (t: TrafficLevel) => (t === 'macet' ? 2 : t === 'padat' ? 1 : 0);
    if (trafficRank(traffic.level) > trafficRank(legFacts.worstTraffic)) {
      legFacts.worstTraffic = traffic.level;
    }
    if (driver) {
      legFacts.minDriverStamina = Math.min(legFacts.minDriverStamina, driver.stamina);
    }
    bus.currentLegFacts = legFacts;

    // Mampir SPBU realistis saat solar di bawah 16% (bukan tunggu kering)
    if (bus.fuelLiters <= stats.tankCapacityLiters * 0.16) {
      legFacts.hadRefuelStop = true;
      bus.status = 'isi_bbm';
      bus.delaySecondsRemaining = 3.8;
      bus.legElapsedMinutes += 25;
      bus.lastLegNote = 'Solar <16% — singgah isi BBM di SPBU Rest Area';
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'perjalanan',
        `${bus.hullNumber} singgah mengisi solar di SPBU jalur ${getRouteLabel(route, bus.direction)}.`
      );
      return bus;
    }

    const onFerry = isOnFerrySegment(route, bus.direction === 'outbound' ? bus.progress : 1 - bus.progress);
    if (onFerry) legFacts.usedFerry = true;

    // Aturan keselamatan & kelelahan nyata: sopir lelah/mengantuk wajib menepi di Rest Area (delay nyata)
    if (driver && !onFerry && bus.progress > 0.08 && bus.progress < 0.92) {
      const continuousMin = driver.continuousDriveMinutes ?? 0;
      const isCriticalFatigue = driver.stamina <= 24;
      const isFourHourRule = continuousMin >= 240 && driver.stamina <= 62;
      if (isCriticalFatigue || isFourHourRule) {
        const delayMinutes = isCriticalFatigue ? 60 : 35;
        const delayRealSec = isCriticalFatigue ? 8.5 : 5.5;
        const loc = getBusLiveLocation(bus, route);
        legFacts.hadRestStop = true;
        legFacts.restStopDelayMinutes += delayMinutes;
        legFacts.restStopReason = isCriticalFatigue ? 'kritis' : 'aturan_4jam';
        bus.status = 'istirahat';
        bus.delaySecondsRemaining = delayRealSec;
        bus.legElapsedMinutes += delayMinutes;
        const shortName = driver.name.split(' ').slice(0, 2).join(' ');
        bus.lastLegNote = isCriticalFatigue
          ? `${shortName} sangat lelah — istirahat tidur singkat (+${delayMinutes} mnt) di ${loc.landmark}`
          : `${shortName} istirahat wajib 4 jam (+${delayMinutes} mnt) di Rest Area ${loc.landmark}`;
        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'perjalanan',
          `${bus.hullNumber}: Delay +${delayMinutes} mnt — ${shortName} ${
            isCriticalFatigue ? 'sangat lelah dan tidur singkat' : 'menjalani istirahat wajib 4 jam'
          } di Rest Area ${loc.landmark}.`
        );
        events.restStops.push({
          busId: bus.id,
          busHullNumber: bus.hullNumber,
          driverName: shortName,
          landmark: loc.landmark,
          delayMinutes,
          reason: isCriticalFatigue ? 'kritis' : 'aturan_4jam',
        });
        return bus;
      }
    }

    // Kecepatan efektif dari medan aktual segmen saat ini (darat vs feri)
    const activeLandType = getRouteLandRoadType(route);
    const activeRoadMeta = onFerry ? ROAD_TYPE_META.feri : ROAD_TYPE_META[activeLandType];

    const driverSkillFactor = driver ? 0.94 + (driver.skill / 100) * 0.14 : 0.88;
    const driverFatiguePenalty =
      driver && driver.stamina < 28
        ? 0.78
        : driver && driver.stamina < 45
        ? 0.87
        : driver && driver.stamina < 60
        ? 0.94
        : 1.0;
    const driverWearFactor = driver ? 1.08 - (driver.safety / 100) * 0.22 : 1.1;

    const conditionFactor = bus.condition < 35 ? 0.62 : bus.condition < 60 ? 0.84 : 1.0;
    const weatherSpeedFactor = onFerry
      ? weatherMeta.ferryFactor
      : activeLandType === 'pegunungan' && weather === 'kabut'
      ? 0.78
      : weatherMeta.speedFactor;

    const effectiveSpeedKmh = Math.max(
      24,
      stats.maxSpeedKmh *
        activeRoadMeta.speedFactor *
        styleMeta.speedFactor *
        weatherSpeedFactor *
        (onFerry ? 1 : traffic.speedFactor) *
        conditionFactor *
        driverSkillFactor *
        driverFatiguePenalty
    );

    const kmThisTick = (effectiveSpeedKmh * dtSimMinutes) / 60;
    const progressDelta = kmThisTick / route.distanceKm;

    // Konsumsi solar realistis
    const fuelConsumed = kmThisTick * stats.fuelPerKm * activeRoadMeta.fuelFactor * styleMeta.fuelFactor * (onFerry ? 0.35 : 1);
    bus.fuelLiters = Math.max(0, bus.fuelLiters - fuelConsumed);

    // Keausan spesifik tiap komponen (Ban, Rem, Oli Mesin)
    const baseWear = kmThisTick * 0.022 * stats.wearResistance * driverWearFactor * styleMeta.wearFactor;
    if (onFerry) {
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 0.25);
    } else if (activeLandType === 'pegunungan') {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.3);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 1.85 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 1.15);
    } else if (activeLandType === 'tol') {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.15);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 0.55 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 1.25);
    } else {
      bus.components.tires = Math.max(6, bus.components.tires - baseWear * 1.0);
      bus.components.brakes = Math.max(6, bus.components.brakes - baseWear * 1.05 * weatherMeta.brakeWearFactor);
      bus.components.oil = Math.max(6, bus.components.oil - baseWear * 0.95);
    }
    bus.condition = computeComponentCondition(bus.components);

    // Kotoran bodi dipengaruhi medan & cuaca; petugas kebersihan di bus menjaga kabin tetap rapi
    const assignedCleaner = bus.cleanerId
      ? cleaners.find((c) => c.id === bus.cleanerId)
      : undefined;
    const cleanerShield = assignedCleaner
      ? 1 - (0.35 + (assignedCleaner.efficiency / 100) * 0.35)
      : 1;
    const dirtPerKm =
      (activeLandType === 'pegunungan' ? 0.055 : activeLandType === 'tol' ? 0.02 : 0.032) *
      weatherMeta.dirtFactor *
      cleanerShield;
    bus.cleanliness = Math.max(10, bus.cleanliness - kmThisTick * dirtPerKm);

    // Stamina sopir realistis: dipengaruhi medan, ritme sirkadian (jam biologis), cuaca, macet, suspensi, & jam kerja
    if (driver) {
      if (onFerry) {
        driver.stamina = Math.min(100, driver.stamina + (dtSimMinutes / 60) * 10);
        driver.continuousDriveMinutes = Math.max(
          0,
          (driver.continuousDriveMinutes ?? 0) - dtSimMinutes * 1.5
        );
      } else {
        const hour = (minutesOfDay % 1440) / 60;
        // Ritme biologis manusia (paling ngantuk dini hari 00:00-04:30)
        const circadianFactor =
          hour >= 0 && hour < 4.5
            ? 1.45
            : hour >= 22
            ? 1.2
            : hour >= 13 && hour < 15.5
            ? 1.1
            : 1.0;
        const trafficFatigueFactor =
          traffic.level === 'macet' ? 1.22 : traffic.level === 'padat' ? 1.1 : 1.0;
        const weatherFatigueFactor =
          weather === 'hujan' || weather === 'kabut' ? 1.25 : 1.0;
        const suspensionComfortBonus =
          bus.upgrades.suspension >= 4 ? 0.88 : bus.upgrades.suspension >= 3 ? 0.93 : 1.0;
        const skillResilience = 1.06 - (driver.skill / 100) * 0.16;
        const continuousMin = (driver.continuousDriveMinutes ?? 0) + dtSimMinutes;
        const dailyMin = (driver.dailyDriveMinutes ?? 0) + dtSimMinutes;
        driver.continuousDriveMinutes = continuousMin;
        driver.dailyDriveMinutes = dailyMin;
        const continuousPenalty = continuousMin > 240 ? 1.35 : continuousMin > 180 ? 1.15 : 1.0;
        const dailyPenalty = dailyMin > 480 ? 1.25 : dailyMin > 360 ? 1.1 : 1.0;

        const baseRoadDrain =
          activeLandType === 'pegunungan' ? 8.8 : activeLandType === 'tol' ? 5.0 : 6.4;
        const fatigueDrainPerHour =
          baseRoadDrain *
          styleMeta.fatigueFactor *
          circadianFactor *
          trafficFatigueFactor *
          weatherFatigueFactor *
          suspensionComfortBonus *
          skillResilience *
          continuousPenalty *
          dailyPenalty;
        driver.stamina = Math.max(8, driver.stamina - (dtSimMinutes / 60) * fatigueDrainPerHour);
      }
    }

    bus.totalKm += kmThisTick;
    bus.legElapsedMinutes += dtSimMinutes;
    bus.progress += progressDelta;
    bus.status = onFerry ? 'feri' : 'berjalan';

    // Sampai di kota tujuan
    if (bus.progress >= 1) {
      // Penanganan khusus selesai Kontrak Carter / Pariwisata
      if (bus.activeCharterId) {
        const contractIdx = charterContracts.findIndex(
          (c) => c.id === bus.activeCharterId && c.status === 'active'
        );
        const contract = contractIdx >= 0 ? charterContracts[contractIdx] : null;
        if (contract) {
          const crewAllowance = computeCrewAllowance(route);
          const tollAndFerry = route.tollFee + route.ferryFee;
          const totalLegExpense = tollAndFerry + crewAllowance;
          const net = contract.payout - totalLegExpense;

          cash += net;
          currentLedger.charterRevenue += contract.payout;
          currentLedger.tollFerryExpense += tollAndFerry;
          currentLedger.crewAllowanceExpense += crewAllowance;
          currentLedger.tripsCompleted += 1;
          currentLedger.passengersCarried += contract.passengers;

          totalPassengers += contract.passengers;
          totalTrips += 1;
          events.revenueEarned += contract.payout;
          events.tripCompletedCount += 1;

          bus.totalTrips += 1;
          bus.totalRevenue += contract.payout;
          bus.totalExpenses += totalLegExpense;
          const onTime = bus.legElapsedMinutes <= bus.legPlannedMinutes * 1.25;
          if (onTime) bus.onTimeTrips += 1;
          else bus.lateTrips += 1;

          reputation = Math.min(100, reputation + (onTime ? 0.9 : 0.3));

          const originName = getCityById(contract.originCityId)?.name ?? contract.originCityId;
          const destName = getCityById(contract.destCityId)?.name ?? contract.destCityId;
          const charterLabel = `Carter: ${originName} → ${destName}`;
          routeStats = recordRouteStat(routeStats, `charter-${contract.originCityId}-${contract.destCityId}`, charterLabel, {
            isCharter: true,
            trips: 1,
            onTimeTrips: onTime ? 1 : 0,
            passengers: contract.passengers,
            revenue: contract.payout,
            operatingCost: totalLegExpense,
          });

          charterContracts = charterContracts.map((c, idx) =>
            idx === contractIdx ? { ...contract, status: 'completed' } : c
          );
          events.arrivals.push({
            busId: bus.id,
            busHullNumber: bus.hullNumber,
            busName: bus.name,
            destinationName: destName,
            routeLabel: charterLabel,
            passengers: contract.passengers,
            netProfit: net,
            onTime,
          });
          logs = addLog(
            logs,
            day,
            minutesOfDay,
            'keuangan',
            `${bus.hullNumber} menyelesaikan ${contract.title} · ${contract.passengers} pnp · Bayaran ${formatRupiah(contract.payout, true)}!`,
            net
          );
          if (!events.toast) {
            events.toast = `Carter selesai: ${bus.hullNumber} (+${formatRupiah(contract.payout, true)})`;
          }

          if (contract.charterRouteId) {
            customRoutes = customRoutes.filter((r) => r.id !== contract.charterRouteId);
          }

          // Isi solar otomatis bila < 55%
          if (bus.fuelLiters < stats.tankCapacityLiters * 0.55) {
            const refill = stats.tankCapacityLiters - bus.fuelLiters;
            const fuelCost = Math.round(refill * dieselPricePerLiter);
            cash -= fuelCost;
            currentLedger.fuelExpense += fuelCost;
            bus.totalExpenses += fuelCost;
            bus.fuelLiters = stats.tankCapacityLiters;
          }
          if (driver) {
            driver.stamina = Math.min(100, driver.stamina + 18);
            driver.continuousDriveMinutes = 0;
          }
          bus.activeCharterId = null;
          bus.routeId = bus.preCharterRouteId ?? null;
          bus.preCharterRouteId = null;
          bus.progress = 0;
          bus.direction = 'outbound';
          bus.passengersOnBoard = 0;
          bus.legElapsedMinutes = 0;
          bus.status = 'siap';
          bus.lastLegNote = `Carter selesai (${destName}) · siap ditugaskan`;
          bus.currentLegFacts = createEmptyLegFacts(
            minutesOfDay,
            weather,
            backupDriver ? backupDriver.stamina : driver?.stamina ?? 90
          );
          return bus;
        }
        bus.activeCharterId = null;
      }

      const rState = state.routeStates[route.id];
      const fare = rState?.fare ?? route.recommendedFare;
      const passengers =
        bus.passengersOnBoard > 0
          ? bus.passengersOnBoard
          : computeEstimatedTripPassengers(route, fare, bus, reputation, day, minutesOfDay);

      const ticketIncome = passengers * fare;
      const agentCommission = Math.round(ticketIncome * AGENT_COMMISSION_RATE);
      const crewAllowance = computeCrewAllowance(route);
      const tollAndFerry = route.tollFee + route.ferryFee;
      const totalLegExpense = tollAndFerry + agentCommission + crewAllowance;

      cash += ticketIncome - totalLegExpense;
      currentLedger.ticketRevenue += ticketIncome;
      currentLedger.tollFerryExpense += tollAndFerry;
      currentLedger.agentCommissionExpense += agentCommission;
      currentLedger.crewAllowanceExpense += crewAllowance;
      currentLedger.tripsCompleted += 1;
      currentLedger.passengersCarried += passengers;

      totalPassengers += passengers;
      totalTrips += 1;
      events.revenueEarned += ticketIncome;
      events.tripCompletedCount += 1;

      bus.totalTrips += 1;
      bus.totalRevenue += ticketIncome;
      bus.totalExpenses += totalLegExpense;

      const onTime = bus.legElapsedMinutes <= bus.legPlannedMinutes * 1.15;
      if (onTime) bus.onTimeTrips += 1;
      else bus.lateTrips += 1;

      const label = getRouteLabel(route, bus.direction);
      routeStats = recordRouteStat(routeStats, route.id, getRouteLabel(route, 'outbound'), {
        trips: 1,
        onTimeTrips: onTime ? 1 : 0,
        passengers,
        revenue: ticketIncome,
        operatingCost: totalLegExpense,
      });
      const originCityId = bus.direction === 'outbound' ? route.fromCityId : route.toCityId;
      const destinationCityId = bus.direction === 'outbound' ? route.toCityId : route.fromCityId;
      const originName = getCityById(originCityId)?.name ?? originCityId;
      const destinationName = getCityById(destinationCityId)?.name ?? destinationCityId;
      const fareLimits = getRouteFareLimits(route, day);

      // Ulasan penumpang realistis berbasis fakta nyata selama perjalanan ini
      const tripReviews = generateTripReviews({
        bus,
        route,
        fromCityName: originName,
        toCityName: destinationName,
        driver,
        hadBackupDriver: Boolean(backupDriver),
        statsComfort: stats.comfort,
        fare,
        competitorFare: fareLimits.competitorFare,
        passengers,
        day,
        arrivalMinutesOfDay: minutesOfDay,
        currentWeather: weather,
        legFacts,
      });
      reviews = [...tripReviews, ...reviews].slice(0, MAX_STORED_REVIEWS);
      events.reviewsAdded.push(...tripReviews);

      // Dampak reputasi nyata: diselaraskan dengan rata-rata rating ulasan perjalanan ini
      const avgTripRating =
        tripReviews.length > 0
          ? tripReviews.reduce((acc, r) => acc + r.rating, 0) / tripReviews.length
          : onTime
          ? 4
          : 2.5;
      let repChange = styleMeta.repDelta * 0.5;
      if (avgTripRating >= 4.5) repChange += 0.6;
      else if (avgTripRating >= 3.8) repChange += 0.35;
      else if (avgTripRating >= 3.0) repChange += 0.05;
      else if (avgTripRating >= 2.2) repChange -= 0.45;
      else repChange -= 0.8;
      reputation = Math.max(12, Math.min(100, reputation + repChange));

      const net = ticketIncome - totalLegExpense;
      events.arrivals.push({
        busId: bus.id,
        busHullNumber: bus.hullNumber,
        busName: bus.name,
        destinationName,
        routeLabel: label,
        passengers,
        netProfit: net,
        onTime,
      });
      logs = addLog(
        logs,
        day,
        minutesOfDay,
        'perjalanan',
        `${bus.hullNumber} tiba (${label}) · ${passengers} pnp · ${onTime ? 'Tepat waktu' : 'Terlambat'} · Ulasan ${avgTripRating.toFixed(1)}★.`,
        net
      );
      // Reset fakta perjalanan untuk leg berikutnya
      bus.currentLegFacts = createEmptyLegFacts(
        minutesOfDay,
        weather,
        backupDriver ? backupDriver.stamina : driver?.stamina ?? 90
      );

      // Isi solar otomatis di terminal bila < 55%
      if (bus.fuelLiters < stats.tankCapacityLiters * 0.55) {
        const refill = stats.tankCapacityLiters - bus.fuelLiters;
        const fuelCost = Math.round(refill * dieselPricePerLiter);
        cash -= fuelCost;
        currentLedger.fuelExpense += fuelCost;
        bus.totalExpenses += fuelCost;
        routeStats = recordRouteStat(routeStats, route.id, getRouteLabel(route, 'outbound'), {
          operatingCost: fuelCost,
        });
        bus.fuelLiters = stats.tankCapacityLiters;
      }

      // Sopir istirahat di terminal antar trip & reset jam setir beruntun
      if (driver) {
        driver.stamina = Math.min(100, driver.stamina + 16);
        driver.continuousDriveMinutes = 0;
      }

      // Tukar otomatis sopir utama & cadangan saat tiba di tujuan jika cadangan lebih segar atau utama <= 50%
      if (backupDriver && (!driver || driver.stamina <= 50 || backupDriver.stamina > driver.stamina)) {
        const prevPrimaryId = bus.driverId;
        const prevPrimaryName = driver ? driver.name.split(' ').slice(0, 2).join(' ') : null;
        const newPrimaryName = backupDriver.name.split(' ').slice(0, 2).join(' ');
        bus.driverId = backupDriver.id;
        bus.backupDriverId = prevPrimaryId && prevPrimaryId !== backupDriver.id ? prevPrimaryId : null;
        backupDriver.stamina = Math.min(100, backupDriver.stamina + 8);
        backupDriver.continuousDriveMinutes = 0;
        logs = addLog(
          logs,
          day,
          minutesOfDay,
          'perjalanan',
          prevPrimaryName
            ? `${bus.hullNumber}: Tukar sopir di ${destinationName} — ${newPrimaryName} ambil kemudi, ${prevPrimaryName} istirahat (cadangan).`
            : `${bus.hullNumber}: Sopir cadangan ${newPrimaryName} mengambil alih kemudi di ${destinationName}.`
        );
      }

      // Auto-perbaiki langsung di bengkel terminal setelah tiba jika kondisi <= batas yang diatur
      let triggeredAutoRepair = false;
      if (autoRepairEnabled && bus.condition <= autoRepairThreshold) {
        const repairCost = getServicePartCost(bus, 'all');
        if (cash >= repairCost) {
          const condBefore = Math.round(bus.condition);
          cash -= repairCost;
          currentLedger.maintenanceExpense += repairCost;
          bus.totalExpenses += repairCost;
          routeStats = recordRouteStat(routeStats, route.id, getRouteLabel(route, 'outbound'), {
            operatingCost: repairCost,
          });
          bus.passengersOnBoard = 0;
          bus.progress = 0;
          bus.legElapsedMinutes = 0;
          bus.legPlannedMinutes = computePlannedLegMinutes(bus, route);
          if (rState?.autoLoop !== false) {
            bus.direction = bus.direction === 'outbound' ? 'inbound' : 'outbound';
          }
          bus.status = 'perbaikan';
          bus.repairTimeRemaining = 3.5;
          bus.lastLegNote = `Auto-perbaiki di bengkel (kondisi ${condBefore}% ≤ ${autoRepairThreshold}%)`;
          logs = addLog(
            logs,
            day,
            minutesOfDay,
            'bengkel',
            `${bus.hullNumber}: Auto-perbaiki aktif (kondisi ${condBefore}% ≤ ${autoRepairThreshold}%) — mulai servis penuh.`,
            -repairCost
          );
          if (!events.toast) {
            events.toast = `${bus.hullNumber} masuk auto-servis bengkel (≤ ${autoRepairThreshold}%)`;
          }
          triggeredAutoRepair = true;
        }
      }

      if (triggeredAutoRepair) {
        // sudah ditangani di atas
      } else if (rState?.autoLoop !== false) {
        bus.direction = bus.direction === 'outbound' ? 'inbound' : 'outbound';
        bus.progress = 0;
        bus.legElapsedMinutes = 0;
        bus.legPlannedMinutes = computePlannedLegMinutes(bus, route);
        const currentHour = Math.floor(((minutesOfDay % 1440) + 1440) % 1440 / 60);
        const opEnabled = Boolean(bus.operatingScheduleEnabled);
        const opStart = bus.operatingStartHour ?? 6;
        const opEnd = bus.operatingEndHour ?? 22;
        const outsideOpWindow = opEnabled && !isHourWithinOperatingWindow(currentHour, opStart, opEnd);
        const times = normalizeDepartureTimes(rState?.departureTimes);
        if (outsideOpWindow) {
          bus.status = 'siap';
          bus.passengersOnBoard = 0;
          bus.lastLegNote = `Selesai jam operasi · istirahat hingga ${formatHour(opStart)}`;
        } else if (rState?.scheduleEnabled && times.length > 0) {
          const nextDep = getNextDepartureInfo(minutesOfDay, times);
          bus.status = 'siap';
          bus.passengersOnBoard = 0;
          bus.lastLegNote = nextDep
            ? `Di terminal · menunggu jadwal ${nextDep.timeStr}`
            : 'Tiba di terminal, menunggu jadwal berikutnya';
        } else {
          bus.passengersOnBoard = computeEstimatedTripPassengers(
            route,
            fare,
            bus,
            reputation,
            day,
            minutesOfDay
          );
          bus.status = 'berjalan';
          bus.lastLegNote = `Putaran balik: ${getRouteLabel(route, bus.direction)}`;
        }
      } else {
        bus.progress = 0;
        bus.legElapsedMinutes = 0;
        bus.status = 'siap';
        bus.lastLegNote = 'Tiba di terminal, menunggu jadwal berikutnya';
      }
    }

    return bus;
  });

  // Munculkan kejadian jalan raya sesekali saja (maks 1 aktif, berbasis peluang risiko nyata)
  let nextIncidentCooldown = state.nextIncidentCooldown - dtSimMinutes / (GAME_MINUTES_PER_TIMER_UNIT * speedMultiplier);
  if (nextIncidentCooldown <= 0 && activeIncidents.length < 1) {
    const candidates = buses.filter((b) => {
      if (!b.routeId || b.activeIncidentId || b.status !== 'berjalan') return false;
      return b.progress > 0.16 && b.progress < 0.84;
    });

    if (candidates.length > 0) {
      // Prioritaskan bus yang berisiko lebih tinggi agar kejadian terasa masuk akal
      const weighted = candidates.map((b) => {
        const drv = b.driverId ? drivers.find((d) => d.id === b.driverId) : undefined;
        let weight = DRIVING_STYLE_META[b.drivingStyle ?? 'normal'].incidentRisk;
        if (b.condition < 55) weight += 0.9;
        if (b.components.tires < 40 || b.components.brakes < 40) weight += 0.8;
        if (drv && drv.stamina < 40) weight += 0.9;
        return { bus: b, weight };
      });
      const totalW = weighted.reduce((acc, w) => acc + w.weight, 0);
      let cursor = Math.random() * totalW;
      let picked = weighted[0].bus;
      for (const w of weighted) {
        cursor -= w.weight;
        if (cursor <= 0) {
          picked = w.bus;
          break;
        }
      }
      const pickedDriver = picked.driverId ? drivers.find((d) => d.id === picked.driverId) : undefined;

      // Peluang muncul kejadian dikurangi agar perjalanan normal lebih lancar (~9% untuk bus terawat)
      let spawnChance = 0.09;
      if (picked.drivingStyle === 'hemat') spawnChance -= 0.04;
      if (picked.drivingStyle === 'cepat') spawnChance += 0.06;
      if (picked.condition < 55) spawnChance += 0.08;
      if (picked.components.tires < 40 || picked.components.brakes < 40) spawnChance += 0.07;
      if (pickedDriver && pickedDriver.stamina < 40) spawnChance += 0.08;
      if (weather !== 'cerah') spawnChance += 0.04;
      const pickedStnkOverdue = getBusStnkQuote(picked, day).status === 'overdue';
      const pickedKirOverdue = getBusKirQuote(picked, day).status === 'overdue';
      if (pickedStnkOverdue || pickedKirOverdue) spawnChance += 0.14;
      spawnChance = Math.max(0.04, Math.min(0.45, spawnChance));

      if (Math.random() < spawnChance) {
        const route = getRouteById(picked.routeId, state.customRoutes)!;
        const newInc = buildRandomIncident({ ...state, day, weather }, picked, route, pickedDriver);
        activeIncidents = [...activeIncidents, newInc];
        picked.activeIncidentId = newInc.id;
        picked.status = 'gangguan';
        picked.lastLegNote = newInc.title;
        currentLedger.incidentCount = (currentLedger.incidentCount ?? 0) + 1;
        events.incidentSpawned = true;
        nextIncidentCooldown =
          picked.drivingStyle === 'cepat' ? 85 + Math.random() * 45 : 115 + Math.random() * 55;
      } else {
        // Perjalanan lancar — jeda pengecekan lebih panjang
        nextIncidentCooldown = 55 + Math.random() * 35;
      }
    } else {
      nextIncidentCooldown = 30;
    }
  }

  // Penugasan otomatis sopir nganggur (default ON, bisa dimatikan player)
  if (autoAssignDrivers) {
    const res = autoAssignIdleDrivers(buses, drivers, state.customRoutes, logs, day, minutesOfDay);
    if (res.assignedCount > 0) {
      buses = res.buses;
      drivers = res.drivers;
      logs = res.logs;
    }
  }

  // Penempatan otomatis petugas kebersihan di bus (default ON, bisa dimatikan player)
  if (autoAssignCleaners && cleaners.length > 0) {
    const assignClnRes = autoAssignIdleCleaners(
      buses,
      cleaners,
      state.customRoutes,
      logs,
      day,
      minutesOfDay
    );
    if (assignClnRes.assignedCount > 0) {
      buses = assignClnRes.buses;
      cleaners = assignClnRes.cleaners;
      logs = assignClnRes.logs;
    }
  }

  // Pencucian otomatis armada kotor di pool oleh tim kebersihan (default ON, bisa dimatikan player)
  if (autoCleanBuses && cleaners.length > 0) {
    const cleanRes = autoCleanDirtyBuses(buses, cleaners, logs, day, minutesOfDay);
    if (cleanRes.washedCount > 0) {
      buses = cleanRes.buses;
      cleaners = cleanRes.cleaners;
      logs = cleanRes.logs;
    }
  }

  return {
    next: {
      ...state,
      cash,
      reputation,
      day,
      minutesOfDay,
      totalPassengers,
      totalTrips,
      dieselPricePerLiter,
      previousDieselPrice,
      weather,
      weatherHoursRemaining,
      loanAmountOwed,
      drivers,
      availableDrivers,
      cleaners,
      availableCleaners,
      usedBuses,
      charterContracts,
      charterContractsDay,
      customRoutes,
      routeStats,
      buses,
      competitors,
      activeIncidents,
      ledgerHistory,
      currentLedger,
      dayStartBusTotals,
      logs,
      nextIncidentCooldown,
      reviews,
      insurancePlan,
      autoPayLegal,
      lastMonthlyBillKey,
      currentMonthProfit,
      lastMonthlyBillSummary,
    },
    events,
  };
}
