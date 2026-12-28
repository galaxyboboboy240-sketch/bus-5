import { CHASSIS_SPECS } from './constants';
import { getCalendarDayInfo } from './calendar';
import { Bus, City, InsurancePlan, MonthlyBillSummary, UsedBusListing } from './types';

export const STNK_CYCLE_DAYS = 360;
export const KIR_CYCLE_DAYS = 180;
export const LEGAL_WARNING_DAYS = 14;
export const CORPORATE_TAX_RATE = 0.1; // 10% dari laba operasi bulanan positif

export const INSURANCE_PLAN_META: Record<
  InsurancePlan,
  {
    id: InsurancePlan;
    label: string;
    shortLabel: string;
    monthlyRatePct: number; // persen dari harga sasis per bulan
    minMonthlyPerBus: number;
    incidentCoverage: number; // 0..1 porsi klaim insiden mekanik/cuaca/operan
    description: string;
  }
> = {
  none: {
    id: 'none',
    label: 'Tanpa Asuransi',
    shortLabel: 'Nonaktif',
    monthlyRatePct: 0,
    minMonthlyPerBus: 0,
    incidentCoverage: 0,
    description: 'Rp 0/bln, seluruh biaya insiden ditanggung penuh perusahaan.',
  },
  tlo: {
    id: 'tlo',
    label: 'TLO / Dasar',
    shortLabel: 'TLO (35%)',
    monthlyRatePct: 0.0018,
    minMonthlyPerBus: 1_200_000,
    incidentCoverage: 0.35,
    description: 'Premi ringan bulanan, menanggung 35% biaya insiden teknis & cuaca.',
  },
  all_risk: {
    id: 'all_risk',
    label: 'All-Risk Armada',
    shortLabel: 'All-Risk (70%)',
    monthlyRatePct: 0.0035,
    minMonthlyPerBus: 2_400_000,
    incidentCoverage: 0.7,
    description: 'Proteksi penuh bulanan, menanggung 70% biaya insiden teknis & cuaca.',
  },
};

export const INSURANCE_PLAN_ORDER: InsurancePlan[] = ['none', 'tlo', 'all_risk'];

export function getBusStnkBaseCost(bus: Bus): number {
  const spec = CHASSIS_SPECS[bus.chassisId];
  const raw = spec.purchasePrice * 0.0085;
  const rounded = Math.round(raw / 50_000) * 50_000;
  return Math.max(4_500_000, Math.min(45_000_000, rounded));
}

export function getBusKirBaseCost(bus: Bus): number {
  const spec = CHASSIS_SPECS[bus.chassisId];
  const tierCost =
    spec.tier === 'eksekutif' ? 1_350_000 : spec.tier === 'menengah' ? 950_000 : 650_000;
  const prepCost = bus.condition < 70 ? 250_000 : 0;
  return tierCost + prepCost;
}

export function getBusInsuranceMonthlyCost(bus: Bus, plan: InsurancePlan): number {
  const meta = INSURANCE_PLAN_META[plan];
  if (plan === 'none') return 0;
  const spec = CHASSIS_SPECS[bus.chassisId];
  const raw = spec.purchasePrice * meta.monthlyRatePct;
  const rounded = Math.round(raw / 50_000) * 50_000;
  return Math.max(meta.minMonthlyPerBus, rounded);
}

export function getTotalMonthlyInsuranceCost(buses: Bus[], plan: InsurancePlan): number {
  if (plan === 'none' || buses.length === 0) return 0;
  return buses.reduce((sum, bus) => sum + getBusInsuranceMonthlyCost(bus, plan), 0);
}

export function getCityMonthlyRent(city: City, isHomeCity: boolean): number {
  if (isHomeCity) {
    return 6_500_000 + city.marketSize * 2_500_000;
  }
  return 4_000_000 + city.marketSize * 1_800_000;
}

export function getMonthlyRentBreakdown(
  cities: City[],
  homeCityId: string,
  branchCityIds: string[]
): {
  total: number;
  items: Array<{ cityId: string; cityName: string; isHome: boolean; amount: number }>;
} {
  const uniqueIds = Array.from(new Set([homeCityId, ...branchCityIds]));
  const items: Array<{ cityId: string; cityName: string; isHome: boolean; amount: number }> = [];
  let total = 0;

  for (const id of uniqueIds) {
    const city = cities.find((c) => c.id === id);
    if (!city) continue;
    const isHome = id === homeCityId;
    const amount = getCityMonthlyRent(city, isHome);
    total += amount;
    items.push({ cityId: city.id, cityName: city.name, isHome, amount });
  }

  return { total, items };
}

export function getEstimatedMonthlyTax(currentMonthProfit: number): number {
  if (!Number.isFinite(currentMonthProfit) || currentMonthProfit <= 0) return 0;
  const raw = currentMonthProfit * CORPORATE_TAX_RATE;
  return Math.round(raw / 10_000) * 10_000;
}

export function getBusStnkDueDay(bus: Bus, currentDay: number): number {
  return typeof bus.stnkDueDay === 'number' && Number.isFinite(bus.stnkDueDay)
    ? Math.floor(bus.stnkDueDay)
    : currentDay + 60;
}

export function getBusKirDueDay(bus: Bus, currentDay: number): number {
  return typeof bus.kirDueDay === 'number' && Number.isFinite(bus.kirDueDay)
    ? Math.floor(bus.kirDueDay)
    : currentDay + 45;
}

export function getBusStnkQuote(bus: Bus, currentDay: number): {
  dueDay: number;
  daysRemaining: number;
  baseCost: number;
  penalty: number;
  totalCost: number;
  status: 'ok' | 'due_soon' | 'overdue';
} {
  const dueDay = getBusStnkDueDay(bus, currentDay);
  const daysRemaining = dueDay - currentDay;
  const baseCost = getBusStnkBaseCost(bus);
  const overdueDays = Math.max(0, -daysRemaining);
  const penalty =
    overdueDays > 0
      ? Math.round((baseCost * Math.min(0.5, overdueDays * 0.02)) / 10_000) * 10_000
      : 0;
  const status = daysRemaining < 0 ? 'overdue' : daysRemaining <= LEGAL_WARNING_DAYS ? 'due_soon' : 'ok';
  return {
    dueDay,
    daysRemaining,
    baseCost,
    penalty,
    totalCost: baseCost + penalty,
    status,
  };
}

export function getBusKirQuote(bus: Bus, currentDay: number): {
  dueDay: number;
  daysRemaining: number;
  baseCost: number;
  penalty: number;
  totalCost: number;
  status: 'ok' | 'due_soon' | 'overdue';
} {
  const dueDay = getBusKirDueDay(bus, currentDay);
  const daysRemaining = dueDay - currentDay;
  const baseCost = getBusKirBaseCost(bus);
  const overdueDays = Math.max(0, -daysRemaining);
  const penalty = overdueDays > 0 ? Math.min(1_500_000, overdueDays * 150_000) : 0;
  const status = daysRemaining < 0 ? 'overdue' : daysRemaining <= LEGAL_WARNING_DAYS ? 'due_soon' : 'ok';
  return {
    dueDay,
    daysRemaining,
    baseCost,
    penalty,
    totalCost: baseCost + penalty,
    status,
  };
}

export function getUsedBusInitialLegalDays(listing: UsedBusListing, currentDay: number): {
  stnkDueDay: number;
  kirDueDay: number;
} {
  const note = listing.taxKirNote.toLowerCase();
  let stnkOffset = 150;
  let kirOffset = 95;

  if (note.includes('panjang')) {
    stnkOffset = 220 + Math.floor(Math.random() * 80);
    kirOffset = 110 + Math.floor(Math.random() * 45);
  } else if (note.includes('siap jalan') || note.includes('hidup')) {
    stnkOffset = 100 + Math.floor(Math.random() * 90);
    kirOffset = 65 + Math.floor(Math.random() * 50);
  } else if (note.includes('sebentar') || note.includes('jatuh tempo') || note.includes('off') || note.includes('mati')) {
    stnkOffset = 12 + Math.floor(Math.random() * 32);
    kirOffset = 10 + Math.floor(Math.random() * 25);
  } else if (listing.condition < 55) {
    stnkOffset = 28 + Math.floor(Math.random() * 55);
    kirOffset = 18 + Math.floor(Math.random() * 38);
  }

  return {
    stnkDueDay: currentDay + stnkOffset,
    kirDueDay: currentDay + kirOffset,
  };
}

export function getMonthKey(day: number): string {
  const cal = getCalendarDayInfo(day);
  return `${cal.year}-${cal.month}`;
}

export function getDaysUntilNextBilling(day: number): {
  daysUntil: number;
  nextBillingDay: number;
  label: string;
} {
  const cur = getCalendarDayInfo(day);
  for (let offset = 1; offset <= 32; offset++) {
    const info = getCalendarDayInfo(day + offset);
    if (info.dateOfMonth === 1) {
      return {
        daysUntil: offset,
        nextBillingDay: day + offset,
        label: `1 ${info.monthShort} ${info.year}`,
      };
    }
  }
  return {
    daysUntil: Math.max(1, 30 - cur.dateOfMonth),
    nextBillingDay: day + Math.max(1, 30 - cur.dateOfMonth),
    label: `Bulan depan`,
  };
}

export function getFleetLegalSummary(buses: Bus[], currentDay: number): {
  overdueStnkCount: number;
  overdueKirCount: number;
  dueSoonStnkCount: number;
  dueSoonKirCount: number;
  totalDueCost: number;
  overdueBusIds: Set<string>;
} {
  let overdueStnkCount = 0;
  let overdueKirCount = 0;
  let dueSoonStnkCount = 0;
  let dueSoonKirCount = 0;
  let totalDueCost = 0;
  const overdueBusIds = new Set<string>();

  for (const bus of buses) {
    const stnk = getBusStnkQuote(bus, currentDay);
    const kir = getBusKirQuote(bus, currentDay);

    if (stnk.status === 'overdue') {
      overdueStnkCount += 1;
      totalDueCost += stnk.totalCost;
      overdueBusIds.add(bus.id);
    } else if (stnk.status === 'due_soon') {
      dueSoonStnkCount += 1;
      totalDueCost += stnk.totalCost;
    }

    if (kir.status === 'overdue') {
      overdueKirCount += 1;
      totalDueCost += kir.totalCost;
      overdueBusIds.add(bus.id);
    } else if (kir.status === 'due_soon') {
      dueSoonKirCount += 1;
      totalDueCost += kir.totalCost;
    }
  }

  return {
    overdueStnkCount,
    overdueKirCount,
    dueSoonStnkCount,
    dueSoonKirCount,
    totalDueCost,
    overdueBusIds,
  };
}

export function computeInsuranceClaim(
  category: string,
  grossCost: number,
  plan: InsurancePlan
): { coveredAmount: number; netCost: number } {
  if (grossCost <= 0 || plan === 'none') {
    return { coveredAmount: 0, netCost: grossCost };
  }
  const eligible = category === 'mekanik' || category === 'cuaca' || category === 'operan';
  if (!eligible) {
    return { coveredAmount: 0, netCost: grossCost };
  }
  const coverage = INSURANCE_PLAN_META[plan].incidentCoverage;
  const coveredAmount = Math.round((grossCost * coverage) / 1_000) * 1_000;
  return {
    coveredAmount,
    netCost: Math.max(0, grossCost - coveredAmount),
  };
}

export function createMonthlyBillSummary(params: {
  day: number;
  previousMonthLabel: string;
  insuranceAmount: number;
  rentAmount: number;
  taxAmount: number;
  taxableProfit: number;
}): MonthlyBillSummary {
  return {
    day: params.day,
    monthLabel: params.previousMonthLabel,
    insuranceAmount: params.insuranceAmount,
    rentAmount: params.rentAmount,
    taxAmount: params.taxAmount,
    taxableProfit: Math.max(0, Math.round(params.taxableProfit)),
    totalAmount: params.insuranceAmount + params.rentAmount + params.taxAmount,
  };
}
