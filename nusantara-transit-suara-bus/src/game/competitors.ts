import { CITIES } from './constants';
import { getCalendarDayInfo } from './calendar';
import { City, CompetitorPO, IslandName, Route } from './types';

export const BRANCH_HUB_IDS = [
  'jakarta',
  'bandung',
  'semarang',
  'surabaya',
  'denpasar',
  'medan',
  'pekanbaru',
  'palembang',
  'balikpapan',
  'banjarmasin',
  'makassar',
  'manado',
] as const;

export function getBranchOpenCost(city: City): number {
  const base = 250_000_000;
  return base + city.marketSize * 85_000_000;
}

export function createInitialCompetitors(): CompetitorPO[] {
  return [
    {
      id: 'po-sinar-khatulistiwa',
      name: 'PO Sinar Khatulistiwa',
      color: '#D97706',
      homeIsland: 'Jawa',
      strategy: 'seimbang',
      fareBias: 0.0,
      reputation: 74,
      fleetCount: 16,
      passengersServed: 1_850,
    },
    {
      id: 'po-cahaya-mandiri',
      name: 'PO Cahaya Mandiri',
      color: '#059669',
      homeIsland: 'Jawa',
      strategy: 'murah',
      fareBias: -0.07,
      reputation: 64,
      fleetCount: 20,
      passengersServed: 2_120,
    },
    {
      id: 'po-bintang-andalas',
      name: 'PO Bintang Andalas',
      color: '#7C3AED',
      homeIsland: 'Sumatera',
      strategy: 'premium',
      fareBias: 0.06,
      reputation: 77,
      fleetCount: 14,
      passengersServed: 1_480,
    },
    {
      id: 'po-samudera-borneo',
      name: 'PO Samudera Borneo',
      color: '#0284C7',
      homeIsland: 'Kalimantan',
      strategy: 'seimbang',
      fareBias: 0.02,
      reputation: 69,
      fleetCount: 11,
      passengersServed: 980,
    },
    {
      id: 'po-lintas-celebes',
      name: 'PO Lintas Celebes',
      color: '#DC2626',
      homeIsland: 'Sulawesi',
      strategy: 'premium',
      fareBias: 0.05,
      reputation: 72,
      fleetCount: 10,
      passengersServed: 890,
    },
  ];
}

export const COMPETITOR_STRATEGY_LABEL: Record<CompetitorPO['strategy'], string> = {
  murah: 'Tarif Murah',
  seimbang: 'Seimbang',
  premium: 'Layanan Premium',
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface RouteCompetitorQuote {
  id: string;
  name: string;
  color: string;
  strategy: CompetitorPO['strategy'];
  reputation: number;
  fare: number;
}

/**
 * Mengembalikan 2–3 PO pesaing yang aktif bersaing pada rute tertentu,
 * beserta tarif harian realistis mereka (sudah termasuk bias strategi + tuslah musiman).
 */
export function getRouteCompetitors(
  route: Route,
  competitors: CompetitorPO[],
  day: number
): RouteCompetitorQuote[] {
  const fromIsland = CITIES.find((c) => c.id === route.fromCityId)?.island;
  const toIsland = CITIES.find((c) => c.id === route.toCityId)?.island;
  const cal = getCalendarDayInfo(day);
  const pool = competitors.length > 0 ? competitors : createInitialCompetitors();

  const matching = pool.filter(
    (po) =>
      po.homeIsland === fromIsland ||
      po.homeIsland === toIsland ||
      (fromIsland === 'Bali' && po.homeIsland === 'Jawa') ||
      (toIsland === 'Bali' && po.homeIsland === 'Jawa') ||
      (fromIsland === 'Nusa Tenggara' && (po.homeIsland === 'Jawa' || po.homeIsland === 'Sulawesi')) ||
      (toIsland === 'Nusa Tenggara' && (po.homeIsland === 'Jawa' || po.homeIsland === 'Sulawesi')) ||
      (fromIsland === 'Maluku & Papua' && po.homeIsland === 'Sulawesi') ||
      (toIsland === 'Maluku & Papua' && po.homeIsland === 'Sulawesi')
  );

  const selected =
    matching.length >= 2
      ? matching.slice(0, 3)
      : [...matching, ...pool.filter((p) => !matching.includes(p))].slice(0, 2);

  return selected.map((po) => {
    const seed = hashSeed(`${route.id}:${po.id}:${day}`);
    const dailyJitter = ((seed % 7) - 3) * 0.01; // -3% .. +3% fluktuasi harian pasar
    const raw = route.recommendedFare * cal.fareCapMultiplier * (1 + po.fareBias + dailyJitter);
    const fare = Math.max(35_000, Math.round(raw / 5_000) * 5_000);
    return {
      id: po.id,
      name: po.name,
      color: po.color,
      strategy: po.strategy,
      reputation: po.reputation,
      fare,
    };
  });
}

export function advanceCompetitorsDaily(
  competitors: CompetitorPO[],
  day: number
): CompetitorPO[] {
  const cal = getCalendarDayInfo(day);
  const mult = cal.demandMultiplier;
  return competitors.map((po) => {
    const seed = hashSeed(`${po.id}:day:${day}`);
    const dailyPax = Math.round((po.fleetCount * (18 + (seed % 9))) * mult);
    const repDrift = ((seed % 5) - 2) * 0.25;
    return {
      ...po,
      passengersServed: po.passengersServed + dailyPax,
      reputation: Math.max(48, Math.min(94, +(po.reputation + repDrift).toFixed(1))),
    };
  });
}

export interface MarketStandingRow {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  strategyLabel: string;
  fleetCount: number;
  reputation: number;
  passengersServed: number;
  marketSharePct: number;
  homeIsland: IslandName | 'Nasional';
}

export function getMarketLeaderboard(
  companyName: string,
  playerFleet: number,
  playerReputation: number,
  playerPassengers: number,
  competitors: CompetitorPO[]
): MarketStandingRow[] {
  const rows: Omit<MarketStandingRow, 'marketSharePct'>[] = [
    {
      id: 'player',
      name: companyName,
      color: '#0369A1',
      isPlayer: true,
      strategyLabel: 'PO Anda',
      fleetCount: playerFleet,
      reputation: Math.round(playerReputation),
      passengersServed: playerPassengers,
      homeIsland: 'Nasional',
    },
    ...competitors.map((po) => ({
      id: po.id,
      name: po.name,
      color: po.color,
      isPlayer: false,
      strategyLabel: COMPETITOR_STRATEGY_LABEL[po.strategy],
      fleetCount: po.fleetCount,
      reputation: Math.round(po.reputation),
      passengersServed: po.passengersServed,
      homeIsland: po.homeIsland,
    })),
  ];

  const totalPax = Math.max(1, rows.reduce((sum, r) => sum + r.passengersServed, 0));
  return rows
    .map((r) => ({
      ...r,
      marketSharePct: +((r.passengersServed / totalPax) * 100).toFixed(1),
    }))
    .sort((a, b) => b.passengersServed - a.passengersServed);
}
