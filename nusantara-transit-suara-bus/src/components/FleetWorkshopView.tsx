import { memo, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Bus as BusIcon,
  Clock,
  Eye,
  Gauge,
  MapPin,
  Search,
  Wrench,
} from 'lucide-react';
import {
  BUS_TIER_LABELS,
  CHASSIS_ORDER,
  CHASSIS_SPECS,
  DRIVING_STYLE_META,
  LIVERY_PRESETS,
} from '../game/constants';
import {
  computeBusResaleValue,
  computeBusStats,
  estimateRouteTravelMinutes,
  formatArrivalTime,
  formatDriveDuration,
  formatEta,
  formatHour,
  formatOperatingWindow,
  formatRupiah,
  getAllRoutes,
  getBusKirQuote,
  getBusLiveLocation,
  getBusStnkQuote,
  getCorridorTraffic,
  getRouteById,
  getRouteDirectionFromBranch,
  getRouteLabel,
  getStaminaStatus,
  isBusAtTerminal,
  isHourWithinOperatingWindow,
  isRouteConnectedToBranches,
} from '../game/engine';
import { Bus, BusTier, ChassisId, DrivingStyle, GameStateSnapshot } from '../game/types';
import type { FleetSubTab, TutorialStepId } from './StarterTutorial';

export type AccessoryKind = 'strobo' | 'wingSpoiler' | 'uprightExhaust' | 'basuriHorn';

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => h);

interface FleetWorkshopViewProps {
  state: GameStateSnapshot;
  selectedBusId: string | null;
  onSelectBus: (busId: string) => void;
  onWatchBus: (busId: string) => void;
  onOpenWorkshop: (busId: string) => void;
  onChangeDrivingStyle: (busId: string, style: DrivingStyle) => void;
  onRenameBus: (busId: string, name: string, hullNumber: string) => void;
  onAssignRoute: (busId: string, routeId: string | null) => void;
  onAssignDriver: (busId: string, driverId: string | null) => void;
  onAssignBackupDriver: (busId: string, driverId: string | null) => void;
  onAssignCleaner: (busId: string, cleanerId: string | null) => void;
  onSwapBusDrivers: (busId: string) => void;
  onUpdateOperatingSchedule: (
    busId: string,
    enabled: boolean,
    startHour: number,
    endHour: number
  ) => void;
  onBuyBus: (chassisId: ChassisId, liveryColor: string, liveryStripe: string) => void;
  onBuyUsedBus: (usedBusId: string) => void;
  onSellBus: (busId: string) => void;
  subTab?: FleetSubTab;
  onSubTabChange?: (tab: FleetSubTab) => void;
  tutorialStep?: TutorialStepId | null;
}

export const FleetWorkshopView = memo(function FleetWorkshopView({
  state,
  selectedBusId,
  onSelectBus,
  onWatchBus,
  onOpenWorkshop,
  onChangeDrivingStyle,
  onRenameBus,
  onAssignRoute,
  onAssignDriver,
  onAssignBackupDriver,
  onAssignCleaner,
  onSwapBusDrivers,
  onUpdateOperatingSchedule,
  onBuyBus,
  onBuyUsedBus,
  onSellBus,
  subTab: controlledSubTab,
  onSubTabChange,
  tutorialStep = null,
}: FleetWorkshopViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<FleetSubTab>(
    state.buses.length === 0 ? 'dealer' : 'garasi'
  );
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: FleetSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setInternalSubTab(next);
  };

  const [dealerLiveryIdx, setDealerLiveryIdx] = useState(0);
  const [dealerTier, setDealerTier] = useState<'semua' | BusTier>('semua');
  const [dealerQuery, setDealerQuery] = useState('');
  const [dealerSort, setDealerSort] = useState<'harga_asc' | 'harga_desc' | 'kursi' | 'nyaman'>(
    'harga_asc'
  );
  const [dealerVisibleLimit, setDealerVisibleLimit] = useState(12);
  const [usedQuery, setUsedQuery] = useState('');
  const [usedBodyFilter, setUsedBodyFilter] = useState<'semua' | 'medium' | 'big'>('semua');
  const [usedConditionFilter, setUsedConditionFilter] = useState<
    'semua' | 'siap' | 'cukup' | 'servis'
  >('semua');
  const [usedSort, setUsedSort] = useState<
    'harga_asc' | 'harga_desc' | 'kondisi_desc' | 'tahun_desc' | 'hemat_desc'
  >('harga_asc');
  const [confirmSellBusId, setConfirmSellBusId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const usedBuses = state.usedBuses ?? [];

  const isMediumEconomyChassis = (chassisId: ChassisId) =>
    chassisId === 'eko_canter_espacio' ||
    chassisId === 'eko_of917_medium' ||
    chassisId === 'eko_gb150_laksana';

  const usedPriceStats = useMemo(() => {
    if (usedBuses.length === 0) return { min: 0, max: 0 };
    let min = usedBuses[0].price;
    let max = usedBuses[0].price;
    for (const u of usedBuses) {
      if (u.price < min) min = u.price;
      if (u.price > max) max = u.price;
    }
    return { min, max };
  }, [usedBuses]);

  const filteredUsedBuses = useMemo(() => {
    const q = usedQuery.trim().toLowerCase();
    const list = usedBuses.filter((u) => {
      const spec = CHASSIS_SPECS[u.chassisId];
      const isMedium = isMediumEconomyChassis(u.chassisId);
      if (usedBodyFilter === 'medium' && !isMedium) return false;
      if (usedBodyFilter === 'big' && isMedium) return false;
      if (usedConditionFilter === 'siap' && u.condition < 75) return false;
      if (usedConditionFilter === 'cukup' && (u.condition < 55 || u.condition >= 75)) return false;
      if (usedConditionFilter === 'servis' && u.condition >= 55) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.shortLabel.toLowerCase().includes(q) ||
        u.originCity.toLowerCase().includes(q) ||
        u.previousOwner.toLowerCase().includes(q) ||
        String(u.modelYear).includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (usedSort === 'harga_asc') return a.price - b.price;
      if (usedSort === 'harga_desc') return b.price - a.price;
      if (usedSort === 'kondisi_desc') return b.condition - a.condition;
      if (usedSort === 'tahun_desc') return b.modelYear - a.modelYear || b.condition - a.condition;
      const saveA = 1 - a.price / a.newPriceRef;
      const saveB = 1 - b.price / b.newPriceRef;
      return saveB - saveA;
    });
  }, [usedBuses, usedQuery, usedBodyFilter, usedConditionFilter, usedSort]);

  const minutesUntilReset = Math.max(0, 1440 - (state.minutesOfDay % 1440));
  const resetHoursLeft = Math.floor(minutesUntilReset / 60);
  const resetMinsLeft = Math.floor(minutesUntilReset % 60);

  const tierCounts = useMemo(() => {
    const counts: Record<'semua' | BusTier, number> = {
      semua: CHASSIS_ORDER.length,
      ekonomi: 0,
      menengah: 0,
      eksekutif: 0,
    };
    for (const id of CHASSIS_ORDER) {
      counts[CHASSIS_SPECS[id].tier] += 1;
    }
    return counts;
  }, []);

  const filteredDealerChassis = useMemo(() => {
    const q = dealerQuery.trim().toLowerCase();
    const list = CHASSIS_ORDER.filter((id) => {
      const spec = CHASSIS_SPECS[id];
      if (dealerTier !== 'semua' && spec.tier !== dealerTier) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.shortLabel.toLowerCase().includes(q) ||
        spec.description.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const sa = CHASSIS_SPECS[a];
      const sb = CHASSIS_SPECS[b];
      if (dealerSort === 'harga_asc') return sa.purchasePrice - sb.purchasePrice;
      if (dealerSort === 'harga_desc') return sb.purchasePrice - sa.purchasePrice;
      if (dealerSort === 'kursi') return sb.seats - sa.seats;
      return sb.baseComfort - sa.baseComfort;
    });
  }, [dealerTier, dealerQuery, dealerSort]);

  const activeBus: Bus | undefined = useMemo(() => {
    return state.buses.find((b) => b.id === selectedBusId) ?? state.buses[0];
  }, [state.buses, selectedBusId]);

  const branchCityIds = useMemo(
    () =>
      state.branchCityIds && state.branchCityIds.length > 0
        ? state.branchCityIds
        : [state.homeCityId || 'jakarta'],
    [state.branchCityIds, state.homeCityId]
  );

  const unlockedRoutes = useMemo(
    () =>
      getAllRoutes(state.customRoutes).filter((r) =>
        isRouteConnectedToBranches(r, branchCityIds)
      ),
    [state.customRoutes, branchCityIds]
  );

  const selectedDealerLivery = LIVERY_PRESETS[dealerLiveryIdx] ?? LIVERY_PRESETS[0];

  const sellTargetBus = confirmSellBusId
    ? state.buses.find((b) => b.id === confirmSellBusId) ?? null
    : null;
  const sellQuote = sellTargetBus ? computeBusResaleValue(sellTargetBus) : null;

  return (
    <div className="space-y-4">
      {/* Unified Deep Maritime Navy Header */}
      <div className="rounded-2xl bg-[#0B192C] text-white px-5 py-3.5 border border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight">Armada &amp; Dealer</h2>
          <p className="text-[11.5px] text-slate-300 mt-0.5">
            Kelola unit garasi, jual unit lama ke bursa bekas, atau beli bus baru &amp; seken.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white/[0.08] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('garasi')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              subTab === 'garasi'
                ? 'bg-white text-[#0B192C] shadow-xs'
                : tutorialStep === 'assign-driver'
                ? 'bg-[#F59E0B] text-slate-950 animate-guide-ring'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <span>Garasi ({state.buses.length})</span>
            {tutorialStep === 'assign-driver' && subTab !== 'garasi' && (
              <span className="text-[10px] font-bold">← Klik</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('dealer')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              subTab === 'dealer'
                ? 'bg-white text-[#0B192C] shadow-xs'
                : tutorialStep === 'buy-bus'
                ? 'bg-[#F59E0B] text-slate-950 animate-guide-ring'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <span>Dealer Baru</span>
            {tutorialStep === 'buy-bus' && subTab !== 'dealer' && subTab !== 'bekas' && (
              <span className="text-[10px] font-bold">← Klik</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bekas')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums ${
              subTab === 'bekas'
                ? 'bg-[#0284C7] text-white shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <span>Bus Bekas ({usedBuses.length})</span>
          </button>
        </div>
      </div>

      {subTab === 'garasi' ? (
        state.buses.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center mx-auto">
              <BusIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Garasi Masih Kosong</h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Anda memiliki modal awal{' '}
              <strong className="font-mono text-slate-900">{formatRupiah(state.cash)}</strong>. Beli
              unit bus pertama Anda di Dealer Armada Baru, lalu rekrut sopir di tab Karyawan.
            </p>
            <button
              type="button"
              onClick={() => setSubTab('dealer')}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#0369A1] text-white hover:bg-[#075985] transition-colors"
            >
              Buka Dealer Armada Baru
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Daftar Armada (Kiri) */}
            <div className="lg:col-span-4 surface-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">Daftar Unit</span>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {state.buses.length} unit
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {state.buses.map((bus) => {
                  const isSelected = activeBus?.id === bus.id;
                  const atTerminal = isBusAtTerminal(bus);
                  const route = getRouteById(bus.routeId, state.customRoutes);
                  const drv = bus.driverId
                    ? state.drivers.find((d) => d.id === bus.driverId)
                    : undefined;
                  const st = drv ? getStaminaStatus(drv.stamina) : null;
                  return (
                    <button
                      key={bus.id}
                      type="button"
                      onClick={() => onSelectBus(bus.id)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        isSelected ? 'bg-[#E0F2FE]/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <svg viewBox="0 0 46 22" className="w-10 h-5 shrink-0" aria-hidden="true">
                          <rect
                            x="1"
                            y="2"
                            width="44"
                            height="15"
                            rx="3"
                            fill="#FFFFFF"
                            stroke="#475569"
                            strokeWidth="1"
                          />
                          <rect
                            x="1.5"
                            y="10.5"
                            width="43"
                            height="6.5"
                            rx="1.5"
                            fill={bus.liveryColor}
                          />
                          <rect x="1.5" y="9" width="43" height="2" fill={bus.liveryStripe} />
                          <rect x="4" y="4" width="32" height="5" rx="1" fill="#1E293B" />
                          <rect x="38" y="4" width="5.5" height="6" rx="1" fill="#0F172A" />
                          <circle cx="11" cy="17.5" r="3" fill="#0F172A" />
                          <circle cx="35" cy="17.5" r="3" fill="#0F172A" />
                        </svg>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-xs font-semibold text-slate-900">
                                {bus.hullNumber}
                              </span>
                              <span className="text-xs text-slate-700 truncate">{bus.name}</span>
                            </span>
                            {(() => {
                              const stnkQ = getBusStnkQuote(bus, state.day);
                              const kirQ = getBusKirQuote(bus, state.day);
                              const isOverdue = stnkQ.status === 'overdue' || kirQ.status === 'overdue';
                              const isDueSoon = stnkQ.status === 'due_soon' || kirQ.status === 'due_soon';
                              return (
                                <span className="flex items-center gap-1 shrink-0">
                                  {(isOverdue || isDueSoon) && (
                                    <span
                                      className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border ${
                                        isOverdue
                                          ? 'bg-red-50 text-[#B91C1C] border-red-200'
                                          : 'bg-amber-50 text-[#B45309] border-amber-200'
                                      }`}
                                    >
                                      {isOverdue ? 'STNK/KIR!' : 'STNK/KIR'}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                                      atTerminal
                                        ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                                        : 'bg-amber-50 text-[#B45309] border-amber-200'
                                    }`}
                                  >
                                    {atTerminal ? 'Terminal' : 'Jalan'}
                                  </span>
                                </span>
                              );
                            })()}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-500 tabular-nums truncate">
                            <span>{CHASSIS_SPECS[bus.chassisId].shortLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {bus.operatingScheduleEnabled
                                ? formatOperatingWindow(
                                    bus.operatingStartHour ?? 6,
                                    bus.operatingEndHour ?? 22
                                  )
                                : '24 Jam'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {route ? getRouteLabel(route, bus.direction) : 'Garasi'}
                            </span>
                          </div>
                          {drv && st && (
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[10px] text-slate-500 shrink-0">Stamina</span>
                              <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all ${st.barClass}`}
                                  style={{ width: `${Math.min(100, Math.round(drv.stamina))}%` }}
                                />
                              </div>
                              <span
                                className={`font-mono text-[10px] font-semibold tabular-nums shrink-0 ${st.textClass}`}
                              >
                                {Math.round(drv.stamina)}%
                                {bus.backupDriverId ? ' · +1 Cad.' : ''}
                              </span>
                            </div>
                          )}
                          {!drv && bus.backupDriverId && (
                            <div className="mt-1 text-[10px] font-semibold text-indigo-700">
                              1 Sopir Cadangan terpasang
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel Penugasan & Identitas (Kanan) */}
            {activeBus && (
              <div className="lg:col-span-8 space-y-5">
                {(() => {
                  const stats = computeBusStats(activeBus);
                  const atTerminal = isBusAtTerminal(activeBus);
                  const route = getRouteById(activeBus.routeId, state.customRoutes);
                  const liveLoc = getBusLiveLocation(activeBus, route);
                  const fuelPct = Math.round(
                    (activeBus.fuelLiters / stats.tankCapacityLiters) * 100
                  );
                  const condPct = Math.round(activeBus.condition);

                  return (
                    <>
                      <div className="surface-card rounded-2xl p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-mono text-slate-500">
                                {activeBus.hullNumber} · {CHASSIS_SPECS[activeBus.chassisId].name}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded border ${
                                  atTerminal
                                    ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                                    : 'bg-amber-50 text-[#B45309] border-amber-200'
                                }`}
                              >
                                <MapPin className="w-3 h-3" />
                                {atTerminal ? 'Di Terminal' : `${liveLoc.statusTag} · ${liveLoc.landmark}`}
                              </span>
                            </div>
                            <h3 className="text-lg font-bold text-slate-900">{activeBus.name}</h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onWatchBus(activeBus.id)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] whitespace-nowrap flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Lihat di Jalan
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenWorkshop(activeBus.id)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0B192C] text-white hover:bg-slate-800 whitespace-nowrap flex items-center gap-1.5"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                              Bengkel
                            </button>
                            <button
                              type="button"
                              disabled={!atTerminal}
                              onClick={() => setConfirmSellBusId(activeBus.id)}
                              title={
                                atTerminal
                                  ? 'Jual bus ini kembali ke bursa bekas'
                                  : 'Tarik bus ke terminal terlebih dahulu untuk menjual'
                              }
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              Jual Unit
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs tabular-nums">
                          <div>
                            <div className="text-slate-500">Kapasitas &amp; Nyaman</div>
                            <div className="font-mono font-semibold text-slate-900 mt-0.5">
                              {stats.seats} kursi · {stats.comfort}/100
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Sisa Solar</div>
                            <div className="font-mono font-semibold text-slate-900 mt-0.5">
                              {Math.round(activeBus.fuelLiters)}/{stats.tankCapacityLiters} L (
                              {fuelPct}%)
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Kondisi Unit</div>
                            <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                              <Gauge className="w-3.5 h-3.5 text-slate-400" />
                              {condPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Laba Bersih Unit</div>
                            <div
                              className={`font-mono font-semibold mt-0.5 ${
                                activeBus.totalRevenue - activeBus.totalExpenses >= 0
                                  ? 'text-[#15803D]'
                                  : 'text-slate-800'
                              }`}
                            >
                              {activeBus.totalTrips} trip · {Math.round(activeBus.totalKm)} km
                            </div>
                          </div>
                        </div>

                        {/* Foto Unit */}
                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-[#F4F6F9]">
                          <img
                            src={CHASSIS_SPECS[activeBus.chassisId].imageUrl}
                            alt={CHASSIS_SPECS[activeBus.chassisId].name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-44 object-cover block"
                          />
                          <div
                            className="h-2 w-full"
                            style={{
                              background: `linear-gradient(90deg, ${activeBus.liveryColor} 65%, ${activeBus.liveryStripe} 65%)`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Identitas, Gaya Mengemudi, Penugasan Rute & Sopir */}
                      <div className="surface-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <h4 className="text-sm font-semibold text-slate-900">Identitas Armada</h4>
                          <div className="grid grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-slate-500 mb-1">
                                No. Lambung
                              </label>
                              <input
                                type="text"
                                maxLength={8}
                                value={activeBus.hullNumber}
                                onChange={(e) =>
                                  onRenameBus(
                                    activeBus.id,
                                    activeBus.name,
                                    e.target.value.toUpperCase()
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                              />
                            </div>
                            <div className="col-span-2">
                              <label className="block text-[11px] text-slate-500 mb-1">
                                Nama Julukan
                              </label>
                              <input
                                type="text"
                                maxLength={24}
                                value={activeBus.name}
                                onChange={(e) =>
                                  onRenameBus(activeBus.id, e.target.value, activeBus.hullNumber)
                                }
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-900">
                                Gaya Mengemudi Kru
                              </span>
                              <span className="text-[11px] text-slate-500 tabular-nums">
                                Tepat {activeBus.onTimeTrips} · Telat {activeBus.lateTrips}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['hemat', 'normal', 'cepat'] as const).map((style) => {
                                const active = (activeBus.drivingStyle ?? 'normal') === style;
                                return (
                                  <button
                                    key={style}
                                    type="button"
                                    onClick={() => onChangeDrivingStyle(activeBus.id, style)}
                                    className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                                      active
                                        ? style === 'cepat'
                                          ? 'border-amber-500 bg-amber-50 text-amber-900'
                                          : 'border-[#0369A1] bg-[#E0F2FE] text-[#0369A1]'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                    }`}
                                  >
                                    {DRIVING_STYLE_META[style].label.split(' ')[0]}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {DRIVING_STYLE_META[activeBus.drivingStyle ?? 'normal'].desc}
                            </p>
                          </div>

                          {(() => {
                            const opEnabled = Boolean(activeBus.operatingScheduleEnabled);
                            const opStart = activeBus.operatingStartHour ?? 6;
                            const opEnd = activeBus.operatingEndHour ?? 22;
                            const currentHour = Math.floor(state.minutesOfDay / 60) % 24;
                            const isActiveNow =
                              !opEnabled || isHourWithinOperatingWindow(currentHour, opStart, opEnd);
                            return (
                              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                                    <Clock className="w-3.5 h-3.5 text-[#0369A1]" />
                                    Jam Operasi Bus
                                  </span>
                                  <span
                                    className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border ${
                                      isActiveNow
                                        ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                                        : 'bg-amber-50 text-[#B45309] border-amber-200'
                                    }`}
                                  >
                                    {isActiveNow ? 'Sedang Aktif' : 'Jam Istirahat'}
                                  </span>
                                </div>

                                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={opEnabled}
                                    onChange={(e) =>
                                      onUpdateOperatingSchedule(
                                        activeBus.id,
                                        e.target.checked,
                                        opStart,
                                        opEnd
                                      )
                                    }
                                    className="rounded border-slate-300 text-[#0369A1] focus:ring-[#0369A1]"
                                  />
                                  <span>
                                    {opEnabled
                                      ? `Batasi jam operasi (${formatOperatingWindow(opStart, opEnd)})`
                                      : 'Beroperasi 24 jam penuh'}
                                  </span>
                                </label>

                                {opEnabled && (
                                  <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                                    <div className="grid grid-cols-2 gap-2.5">
                                      <div>
                                        <label className="block text-[11px] text-slate-500 mb-1">
                                          Mulai Jam
                                        </label>
                                        <select
                                          value={opStart}
                                          onChange={(e) =>
                                            onUpdateOperatingSchedule(
                                              activeBus.id,
                                              true,
                                              Number(e.target.value),
                                              opEnd
                                            )
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900"
                                        >
                                          {HOUR_OPTIONS.map((h) => (
                                            <option key={h} value={h}>
                                              {formatHour(h)}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[11px] text-slate-500 mb-1">
                                          Selesai Jam
                                        </label>
                                        <select
                                          value={opEnd}
                                          onChange={(e) =>
                                            onUpdateOperatingSchedule(
                                              activeBus.id,
                                              true,
                                              opStart,
                                              Number(e.target.value)
                                            )
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900"
                                        >
                                          {HOUR_OPTIONS.map((h) => (
                                            <option key={h} value={h}>
                                              {formatHour(h)}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                      {[
                                        { label: 'Pagi–Sore (06–18)', start: 6, end: 18 },
                                        { label: 'Normal (06–22)', start: 6, end: 22 },
                                        { label: 'Malam (18–06)', start: 18, end: 6 },
                                      ].map((preset) => {
                                        const isPresetActive =
                                          opStart === preset.start && opEnd === preset.end;
                                        return (
                                          <button
                                            key={preset.label}
                                            type="button"
                                            onClick={() =>
                                              onUpdateOperatingSchedule(
                                                activeBus.id,
                                                true,
                                                preset.start,
                                                preset.end
                                              )
                                            }
                                            className={`px-2 py-1 text-[10.5px] font-medium rounded-md border transition-colors ${
                                              isPresetActive
                                                ? 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1]/40'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                            }`}
                                          >
                                            {preset.label}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                                      Pilihan jam penuh saja. Saat di luar jam operasi, bus tetap
                                      menyelesaikan trip terakhir lalu istirahat di terminal.
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-2">
                            <h4 className="text-sm font-semibold text-slate-900">Penugasan Rute</h4>
                            <label className="block text-[11px] text-slate-500">
                              Tarik ke terminal jika ingin melakukan upgrade atau servis di Bengkel.
                            </label>
                            <select
                              value={activeBus.routeId ?? ''}
                              onChange={(e) => onAssignRoute(activeBus.id, e.target.value || null)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                            >
                              <option value="">Tarik / Istirahatkan di Terminal</option>
                              {unlockedRoutes.map((r) => {
                                const dir = getRouteDirectionFromBranch(
                                  r,
                                  branchCityIds,
                                  state.homeCityId
                                );
                                const traffic = getCorridorTraffic(
                                  r,
                                  state.day,
                                  state.minutesOfDay,
                                  state.weather
                                );
                                const estMin = estimateRouteTravelMinutes(
                                  r,
                                  traffic.speedFactor,
                                  stats.maxSpeedKmh
                                );
                                const arrival = formatArrivalTime(state.minutesOfDay, estMin);
                                return (
                                  <option key={r.id} value={r.id}>
                                    {getRouteLabel(r, dir)} ({r.distanceKm} km · {formatEta(estMin)}{' '}
                                    · Tiba ~{arrival})
                                  </option>
                                );
                              })}
                            </select>
                            {route && (() => {
                              const activeTraffic = getCorridorTraffic(
                                route,
                                state.day,
                                state.minutesOfDay,
                                state.weather
                              );
                              const fullEstMin = estimateRouteTravelMinutes(
                                route,
                                activeTraffic.speedFactor,
                                stats.maxSpeedKmh
                              );
                              const remMin = atTerminal
                                ? fullEstMin
                                : Math.max(1, Math.round(fullEstMin * (1 - activeBus.progress)));
                              const etaClock = formatArrivalTime(state.minutesOfDay, remMin);
                              return (
                                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 tabular-nums">
                                  <span className="flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#0369A1] shrink-0" />
                                    <span>
                                      {atTerminal ? 'Est. tempuh' : 'Sisa estimasi'}:{' '}
                                      <strong className="font-mono text-slate-900">
                                        {formatEta(remMin)}
                                      </strong>
                                    </span>
                                  </span>
                                  <span className="font-mono font-semibold text-[#0369A1] whitespace-nowrap">
                                    Tiba ~{etaClock}
                                  </span>
                                </div>
                              );
                            })()}
                            {!atTerminal && (
                              <button
                                type="button"
                                onClick={() => onAssignRoute(activeBus.id, null)}
                                className="px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              >
                                Tarik Unit ke Terminal Sekarang
                              </button>
                            )}
                          </div>

                          <div
                            className={`space-y-2 pt-3 border-t ${
                              tutorialStep === 'assign-driver' && !activeBus.driverId
                                ? 'border-[#0369A1] bg-[#E0F2FE]/50 p-3 rounded-lg ring-2 ring-[#0369A1]/40'
                                : 'border-slate-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <h4 className="text-sm font-semibold text-slate-900">
                                Sopir Ditugaskan
                              </h4>
                              {tutorialStep === 'assign-driver' && !activeBus.driverId && (
                                <span className="text-[11px] font-bold text-[#0369A1]">
                                  Pilih sopir di sini
                                </span>
                              )}
                            </div>
                            {tutorialStep === 'assign-driver' &&
                              !activeBus.driverId &&
                              state.drivers.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onAssignDriver(activeBus.id, state.drivers[0].id)}
                                  className="w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] animate-guide-ring"
                                >
                                  Pasang Otomatis: {state.drivers[0].name}
                                </button>
                              )}
                            <select
                              value={activeBus.driverId ?? ''}
                              onChange={(e) =>
                                onAssignDriver(activeBus.id, e.target.value || null)
                              }
                              className={`w-full px-3 py-2 text-xs rounded-lg text-slate-900 ${
                                tutorialStep === 'assign-driver' && !activeBus.driverId
                                  ? 'bg-white border border-[#0369A1] ring-1 ring-[#0369A1]/30'
                                  : 'bg-slate-50 border border-slate-200'
                              }`}
                            >
                              <option value="">Belum Ada Sopir (Cadangan)</option>
                              {state.drivers.map((d) => {
                                const otherBus =
                                  d.assignedBusId && d.assignedBusId !== activeBus.id
                                    ? state.buses.find((b) => b.id === d.assignedBusId)
                                    : null;
                                return (
                                  <option key={d.id} value={d.id}>
                                    {d.name} ({d.rank} · Skill {d.skill} · Stamina{' '}
                                    {Math.round(d.stamina)}%)
                                    {otherBus ? ` — pindah dari ${otherBus.hullNumber}` : ''}
                                  </option>
                                );
                              })}
                            </select>
                            {(() => {
                              const assignedDrv = activeBus.driverId
                                ? state.drivers.find((d) => d.id === activeBus.driverId)
                                : undefined;
                              if (!assignedDrv) return null;
                              const st = getStaminaStatus(assignedDrv.stamina);
                              const contMin = assignedDrv.continuousDriveMinutes ?? 0;
                              const dayMin = assignedDrv.dailyDriveMinutes ?? 0;
                              return (
                                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5 text-[11px] tabular-nums">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-slate-600 font-medium">
                                      Stamina {assignedDrv.name.split(' ').slice(0, 2).join(' ')}
                                    </span>
                                    <span className={`font-mono font-semibold ${st.textClass}`}>
                                      {Math.round(assignedDrv.stamina)}% · {st.label}
                                    </span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-300 ${st.barClass}`}
                                      style={{
                                        width: `${Math.min(100, Math.round(assignedDrv.stamina))}%`,
                                      }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                                    <span>
                                      Setir beruntun:{' '}
                                      <strong className="font-mono text-slate-700">
                                        {formatDriveDuration(contMin)}
                                      </strong>{' '}
                                      / 4j
                                    </span>
                                    <span>
                                      Hari ini:{' '}
                                      <strong className="font-mono text-slate-700">
                                        {formatDriveDuration(dayMin)}
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Slot Sopir Cadangan (Opsional) */}
                            <div className="pt-3 mt-1 border-t border-dashed border-slate-200 space-y-2">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-slate-900">
                                  Sopir Cadangan{' '}
                                  <span className="font-normal text-slate-500">(Opsional)</span>
                                </span>
                                {(activeBus.driverId || activeBus.backupDriverId) &&
                                  activeBus.backupDriverId && (
                                    <button
                                      type="button"
                                      onClick={() => onSwapBusDrivers(activeBus.id)}
                                      className="px-2 py-1 text-[10.5px] font-semibold rounded-md border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 flex items-center gap-1 transition-colors"
                                    >
                                      <ArrowLeftRight className="w-3 h-3" />
                                      Tukar Posisi
                                    </button>
                                  )}
                              </div>

                              <select
                                value={activeBus.backupDriverId ?? ''}
                                onChange={(e) =>
                                  onAssignBackupDriver(activeBus.id, e.target.value || null)
                                }
                                aria-label="Sopir cadangan"
                                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                              >
                                <option value="">Tidak Pakai Cadangan (1 Sopir Saja)</option>
                                {state.drivers.map((d) => {
                                  const isSamePrimary = activeBus.driverId === d.id;
                                  const otherBus =
                                    d.assignedBusId && d.assignedBusId !== activeBus.id
                                      ? state.buses.find((b) => b.id === d.assignedBusId)
                                      : null;
                                  return (
                                    <option key={d.id} value={d.id}>
                                      {d.name} ({d.rank} · Skill {d.skill} · Stamina{' '}
                                      {Math.round(d.stamina)}%)
                                      {isSamePrimary
                                        ? ' — tukar dari utama'
                                        : otherBus
                                        ? ` — pindah dari ${otherBus.hullNumber}`
                                        : ''}
                                    </option>
                                  );
                                })}
                              </select>

                              {(() => {
                                const backupDrv = activeBus.backupDriverId
                                  ? state.drivers.find((d) => d.id === activeBus.backupDriverId)
                                  : undefined;
                                if (!backupDrv) {
                                  return (
                                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                                      Tambahkan sopir ke-2 agar otomatis bertukar posisi saat bus
                                      tiba di lokasi tujuan dan sopir yang lelah bisa istirahat.
                                    </p>
                                  );
                                }
                                const bst = getStaminaStatus(backupDrv.stamina);
                                return (
                                  <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-lg p-2.5 space-y-1.5 text-[11px] tabular-nums">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-indigo-900 font-medium">
                                        {backupDrv.name.split(' ').slice(0, 2).join(' ')} · Istirahat
                                        di kabin
                                      </span>
                                      <span className={`font-mono font-semibold ${bst.textClass}`}>
                                        {Math.round(backupDrv.stamina)}% · {bst.label}
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 bg-indigo-100 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full transition-all duration-300 ${bst.barClass}`}
                                        style={{
                                          width: `${Math.min(100, Math.round(backupDrv.stamina))}%`,
                                        }}
                                      />
                                    </div>
                                    <div className="text-[10px] text-indigo-800/80">
                                      Otomatis bertukar mengambil kemudi saat tiba di kota tujuan.
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Slot Petugas Kebersihan */}
                            <div className="pt-3 mt-1 border-t border-dashed border-slate-200 space-y-2">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-slate-900">
                                  Petugas Kebersihan{' '}
                                  <span className="font-normal text-slate-500">(Otomatis)</span>
                                </span>
                                <span className="text-[10.5px] font-mono text-slate-500 tabular-nums">
                                  Kebersihan {Math.round(activeBus.cleanliness)}%
                                </span>
                              </div>

                              <select
                                value={activeBus.cleanerId ?? ''}
                                onChange={(e) =>
                                  onAssignCleaner(activeBus.id, e.target.value || null)
                                }
                                aria-label="Petugas kebersihan bus"
                                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                              >
                                <option value="">Belum Ada Petugas Tetap (Cuci dari Pool)</option>
                                {(state.cleaners ?? []).map((c) => {
                                  const otherBus =
                                    c.assignedBusId && c.assignedBusId !== activeBus.id
                                      ? state.buses.find((b) => b.id === c.assignedBusId)
                                      : null;
                                  const rem = Math.max(0, c.maxWashesPerDay - c.washesDoneToday);
                                  return (
                                    <option key={c.id} value={c.id}>
                                      {c.name} ({c.rank} · Efisiensi {c.efficiency}% · Sisa {rem} cuci)
                                      {otherBus ? ` — pindah dari ${otherBus.hullNumber}` : ''}
                                    </option>
                                  );
                                })}
                              </select>

                              {(() => {
                                const assignedCln = activeBus.cleanerId
                                  ? (state.cleaners ?? []).find((c) => c.id === activeBus.cleanerId)
                                  : undefined;
                                if (!assignedCln) {
                                  return (
                                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                                      {(state.cleaners ?? []).length === 0
                                        ? 'Rekrut petugas di tab Karyawan → Kebersihan agar otomatis ditempatkan di bus.'
                                        : 'Petugas tetap memperlambat kotornya kabin saat di jalan & memprioritaskan cuci bus ini di pool.'}
                                    </p>
                                  );
                                }
                                const rem = Math.max(
                                  0,
                                  assignedCln.maxWashesPerDay - assignedCln.washesDoneToday
                                );
                                return (
                                  <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-lg p-2.5 text-[11px] flex items-center justify-between gap-2 tabular-nums">
                                    <span className="text-emerald-900 font-medium truncate">
                                      {assignedCln.name} · {assignedCln.rank}
                                    </span>
                                    <span className="font-mono font-semibold text-[#15803D] shrink-0">
                                      {assignedCln.efficiency}% · {rem}/{assignedCln.maxWashesPerDay} cuci
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )
      ) : subTab === 'bekas' ? (
        /* Bursa Bus Bekas Ekonomi (Reset Harian 20 Unit) */
        <div className="space-y-4">
          {/* Header Ringkasan Bursa */}
          <div className="rounded-2xl bg-[#0B192C] text-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border border-white/10 shadow-sm">
            <div className="space-y-1 max-w-2xl">
              <div className="text-[11px] font-medium text-[#38BDF8] tracking-wide">
                Kelas Ekonomi · Pasar Seken Indonesia
              </div>
              <h3 className="text-lg font-bold tracking-tight text-white">
                Bursa Bus Bekas Harian
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                20 unit eks-PO ekonomi dipilih setiap pergantian hari pukul 00:00. Harga disesuaikan
                dengan tahun rakit, kilometer tempuh, dan kondisi Ban/Rem/Oli aktual — lebih hemat
                dari beli baru, siap diremajakan di Bengkel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 lg:gap-7 shrink-0 text-xs tabular-nums border-t border-white/10 pt-3 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-7">
              <div>
                <div className="text-[11px] text-slate-400">Stok Hari Ini</div>
                <div className="font-mono text-base font-semibold text-white mt-0.5">
                  {usedBuses.length}
                  <span className="text-slate-400 text-xs font-normal"> / 20 unit</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Reset Berikutnya</div>
                <div className="font-mono text-base font-semibold text-[#F59E0B] mt-0.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {resetHoursLeft}j {String(resetMinsLeft).padStart(2, '0')}m
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Rentang Harga</div>
                <div className="font-mono text-sm font-semibold text-white mt-0.5">
                  {usedBuses.length > 0
                    ? `${formatRupiah(usedPriceStats.min, true)} – ${formatRupiah(usedPriceStats.max, true)}`
                    : 'Habis terjual'}
                </div>
              </div>
            </div>
          </div>

          {/* Filter, Pencarian & Urutan */}
          {usedBuses.length > 0 && (
            <div className="surface-card rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'semua', label: 'Semua Kondisi' },
                      { key: 'siap', label: 'Siap Jalan ≥75%' },
                      { key: 'cukup', label: 'Cukup 55–74%' },
                      { key: 'servis', label: 'Butuh Servis <55%' },
                    ] as const
                  ).map((item) => {
                    const active = usedConditionFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setUsedConditionFilter(item.key)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#0369A1] text-white border-[#0369A1]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { key: 'semua', label: 'Semua Bodi' },
                      { key: 'medium', label: 'Mikro/Medium' },
                      { key: 'big', label: 'Big Bus' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setUsedBodyFilter(b.key)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        usedBodyFilter === b.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
                <div className="relative flex-1 min-w-[210px] max-w-md">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={usedQuery}
                    onChange={(e) => setUsedQuery(e.target.value)}
                    placeholder="Cari model, tahun, kota, atau eks-PO..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                  />
                </div>

                <div className="flex items-center gap-2.5 text-xs">
                  <span className="text-slate-500 tabular-nums hidden sm:inline">
                    Menampilkan {filteredUsedBuses.length} unit
                  </span>
                  <select
                    value={usedSort}
                    onChange={(e) =>
                      setUsedSort(
                        e.target.value as
                          | 'harga_asc'
                          | 'harga_desc'
                          | 'kondisi_desc'
                          | 'tahun_desc'
                          | 'hemat_desc'
                      )
                    }
                    aria-label="Urutkan bus bekas"
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                  >
                    <option value="harga_asc">Termurah</option>
                    <option value="harga_desc">Termahal</option>
                    <option value="kondisi_desc">Kondisi Terbaik</option>
                    <option value="tahun_desc">Tahun Termuda</option>
                    <option value="hemat_desc">Diskon Terbesar</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {usedBuses.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
                <BusIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Stok Bus Bekas Hari Ini Sudah Habis
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                Seluruh 20 unit hari ini telah dibeli. Daftar 20 bus bekas baru akan otomatis
                muncul pukul 00:00 (sekitar {resetHoursLeft} jam {resetMinsLeft} menit lagi).
              </p>
              <button
                type="button"
                onClick={() => setSubTab('dealer')}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#0369A1] text-white hover:bg-[#075985] transition-colors"
              >
                Lihat Dealer Armada Baru
              </button>
            </div>
          ) : filteredUsedBuses.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center space-y-2.5">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada unit bus bekas yang cocok dengan filter Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setUsedQuery('');
                  setUsedBodyFilter('semua');
                  setUsedConditionFilter('semua');
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#0369A1] text-white hover:bg-[#075985]"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredUsedBuses.map((unit) => {
                const spec = CHASSIS_SPECS[unit.chassisId];
                const cantAfford = state.cash < unit.price;
                const imgBroken = Boolean(brokenImages[`used-${unit.id}`]);
                const discountPct = Math.round((1 - unit.price / unit.newPriceRef) * 100);
                const fuelLiters = Math.max(
                  20,
                  Math.round((spec.baseTankLiters * unit.fuelPercent) / 100)
                );

                const condLabel =
                  unit.condition >= 75
                    ? 'Siap Jalan'
                    : unit.condition >= 55
                    ? 'Layak Pakai'
                    : 'Butuh Servis';
                const condTextClass =
                  unit.condition >= 75
                    ? 'text-[#15803D]'
                    : unit.condition >= 55
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]';
                const barColor = (val: number) =>
                  val >= 75 ? 'bg-[#15803D]' : val >= 55 ? 'bg-[#D97706]' : 'bg-[#B91C1C]';

                return (
                  <div
                    key={unit.id}
                    className="cv-card bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col hover:border-[#0369A1]/40"
                  >
                    {/* Pratinjau Foto + Strip Livery Eks-PO */}
                    <div className="bg-[#F1F5F9] overflow-hidden">
                      <div className="relative aspect-[16/9] flex items-center justify-center overflow-hidden">
                        {imgBroken ? (
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <BusIcon className="w-10 h-10" />
                            <span className="text-xs font-medium">{spec.name}</span>
                          </div>
                        ) : (
                          <img
                            src={spec.imageUrl}
                            alt={`${spec.name} bekas ${unit.modelYear}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [`used-${unit.id}`]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div
                        className="h-1.5 w-full"
                        style={{
                          background: `linear-gradient(90deg, ${unit.liveryColor} 65%, ${unit.liveryStripe} 65%)`,
                        }}
                      />
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      <div className="space-y-3">
                        {/* Judul & Harga */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              Tahun {unit.modelYear} · {unit.odometerKm.toLocaleString('id-ID')} km
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                              {spec.name}
                            </h3>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="font-mono text-sm font-bold text-slate-900 whitespace-nowrap">
                              {formatRupiah(unit.price, true)}
                            </div>
                            <div className="text-[10.5px] text-slate-400 line-through whitespace-nowrap">
                              {formatRupiah(unit.newPriceRef, true)}
                            </div>
                            <div className="text-[10.5px] font-semibold text-[#15803D] whitespace-nowrap">
                              Hemat {discountPct}%
                            </div>
                          </div>
                        </div>

                        {/* Metadata Eks-PO & Surat */}
                        <div className="text-[11px] text-slate-600 leading-relaxed">
                          Eks-{unit.previousOwner} · {unit.originCity} · {unit.taxKirNote}
                        </div>

                        {/* Kondisi Komponen Aktual */}
                        <div className="pt-2.5 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="font-semibold text-slate-700">Kondisi Inspeksi</span>
                            <span className={`font-mono font-semibold ${condTextClass}`}>
                              {condLabel} ({unit.condition}%)
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10.5px] tabular-nums">
                            {[
                              { label: 'Ban', val: unit.components.tires },
                              { label: 'Rem', val: unit.components.brakes },
                              { label: 'Oli', val: unit.components.oil },
                              { label: 'Kabin', val: unit.cleanliness },
                            ].map((m) => (
                              <div key={m.label} className="space-y-0.5">
                                <div className="flex items-center justify-between text-slate-600">
                                  <span>{m.label}</span>
                                  <span className="font-mono font-semibold text-slate-800">
                                    {m.val}%
                                  </span>
                                </div>
                                <div className="h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${barColor(m.val)}`}
                                    style={{ width: `${m.val}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Ringkasan Teknis & Estimasi Servis */}
                        <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-slate-100 text-[10.5px] tabular-nums">
                          <div>
                            <div className="text-slate-500">Kursi</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.seats}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Solar</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {fuelLiters} L
                            </div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-slate-500">Est. Servis Penuh</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {formatRupiah(unit.estimatedRepairCost, true)}
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {unit.sellerNote}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={cantAfford}
                        onClick={() => {
                          onBuyUsedBus(unit.id);
                          setSubTab('garasi');
                        }}
                        className="w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
                      >
                        {cantAfford
                          ? 'Saldo Belum Mencukupi'
                          : `Beli Unit Bekas (${formatRupiah(unit.price, true)})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Dealer Armada Baru */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 surface-card rounded-2xl px-4 py-3">
            <div className="text-xs text-slate-600">
              Pilih warna identitas untuk unit baru yang akan dibeli:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {LIVERY_PRESETS.map((preset, idx) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDealerLiveryIdx(idx)}
                  className={`px-2.5 py-1 text-xs rounded-lg border flex items-center gap-1.5 transition-colors ${
                    dealerLiveryIdx === idx
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: preset.base }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {tutorialStep === 'buy-bus' && (
            <div className="bg-[#E0F2FE]/65 border border-[#0369A1]/30 rounded-2xl px-4 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-[#0369A1]">Rekomendasi Pemula:</strong> Pilih{' '}
                <strong>Nusa Runner Ekonomi (Rp 1,25 M)</strong> atau{' '}
                <strong>Bus Bekas Ekonomi</strong> agar modal Rp 2,75 M Anda masih
                menyisakan kas untuk sopir, solar, dan biaya jalan.
              </span>
              <span className="font-semibold text-[#0369A1] whitespace-nowrap">
                Klik &ldquo;Beli Unit&rdquo; di bawah
              </span>
            </div>
          )}

          {/* Filter Kelas, Pencarian & Urutan */}
          <div className="surface-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['semua', 'ekonomi', 'menengah', 'eksekutif'] as const).map((tierKey) => {
                const label = tierKey === 'semua' ? 'Semua' : BUS_TIER_LABELS[tierKey];
                const isActive = dealerTier === tierKey;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => {
                      setDealerTier(tierKey);
                      setDealerVisibleLimit(12);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors tabular-nums ${
                      isActive
                        ? 'bg-[#0369A1] text-white border-[#0369A1]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label} ({tierCounts[tierKey]})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={dealerQuery}
                  onChange={(e) => {
                    setDealerQuery(e.target.value);
                    setDealerVisibleLimit(12);
                  }}
                  placeholder="Cari model / sasis bus..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                />
              </div>

              <select
                value={dealerSort}
                onChange={(e) => {
                  setDealerSort(
                    e.target.value as 'harga_asc' | 'harga_desc' | 'kursi' | 'nyaman'
                  );
                  setDealerVisibleLimit(12);
                }}
                aria-label="Urutkan bus dealer"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
              >
                <option value="harga_asc">Termurah</option>
                <option value="harga_desc">Termahal</option>
                <option value="kursi">Kursi Terbanyak</option>
                <option value="nyaman">Paling Nyaman</option>
              </select>
            </div>
          </div>

          {filteredDealerChassis.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada model bus yang cocok dengan pencarian Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDealerQuery('');
                  setDealerTier('semua');
                }}
                className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#0369A1] text-white hover:bg-[#075985]"
              >
                Tampilkan Semua Bus ({CHASSIS_ORDER.length})
              </button>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDealerChassis.slice(0, dealerVisibleLimit).map((id) => {
                const spec = CHASSIS_SPECS[id];
                const cantAfford = state.cash < spec.purchasePrice;
                const imgBroken = Boolean(brokenImages[id]);
                const isStarterPick =
                  tutorialStep === 'buy-bus' && (id === 'ekonomi' || id === 'hdd');
                const tierColorClass =
                  spec.tier === 'ekonomi'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : spec.tier === 'menengah'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200';

                return (
                  <div
                    key={id}
                    className={`cv-card bg-white rounded-2xl overflow-hidden flex flex-col hover:border-[#0369A1]/40 ${
                      isStarterPick
                        ? 'border border-[#0369A1] ring-2 ring-[#0369A1]/20'
                        : 'border border-slate-200/90'
                    }`}
                  >
                    <div className="relative aspect-[16/9] bg-[#F1F5F9] border-b border-slate-200/80 overflow-hidden flex items-center justify-center">
                      {isStarterPick && (
                        <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-md bg-[#0369A1] text-white text-[10.5px] font-bold shadow-xs">
                          Disarankan Pemula
                        </div>
                      )}
                      <div
                        className={`absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${tierColorClass}`}
                      >
                        {BUS_TIER_LABELS[spec.tier]}
                      </div>
                      {imgBroken ? (
                        <div className="flex flex-col items-center gap-2 text-slate-500">
                          <BusIcon className="w-10 h-10" />
                          <span className="text-xs font-medium">{spec.name}</span>
                        </div>
                      ) : (
                        <img
                          src={spec.imageUrl}
                          alt={spec.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-slate-500">{spec.shortLabel}</div>
                            <h3 className="text-sm font-bold text-slate-900 leading-snug">
                              {spec.name}
                            </h3>
                          </div>
                          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(spec.purchasePrice, true)}
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {spec.description}
                        </p>

                        <div className="grid grid-cols-4 gap-2 mt-3.5 pt-3 border-t border-slate-100 text-[11px] tabular-nums">
                          <div>
                            <div className="text-slate-500">Kursi</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.seats}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Laju</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseSpeedKmh} km/j
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Tangki</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseTankLiters} L
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Nyaman</div>
                            <div className="font-mono font-semibold text-slate-900">
                              {spec.baseComfort}
                            </div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={cantAfford}
                        onClick={() => {
                          onBuyBus(id, selectedDealerLivery.base, selectedDealerLivery.stripe);
                          setSubTab('garasi');
                        }}
                        className={`w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors ${
                          isStarterPick ? 'animate-guide-ring' : ''
                        }`}
                      >
                        {cantAfford
                          ? 'Saldo Belum Mencukupi'
                          : isStarterPick
                          ? `Beli Unit Ini (${formatRupiah(spec.purchasePrice, true)})`
                          : `Beli Unit (${formatRupiah(spec.purchasePrice, true)})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredDealerChassis.length > dealerVisibleLimit && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDealerVisibleLimit((n) => n + 12)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors tabular-nums"
                >
                  Tampilkan {Math.min(12, filteredDealerChassis.length - dealerVisibleLimit)} Model Lainnya
                </button>
                <button
                  type="button"
                  onClick={() => setDealerVisibleLimit(filteredDealerChassis.length)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-sky-200 bg-sky-50 text-[#0369A1] hover:bg-sky-100 transition-colors tabular-nums"
                >
                  Tampilkan Semua ({filteredDealerChassis.length})
                </button>
              </div>
            )}
            </>
          )}
        </div>
      )}

      {/* Modal Konfirmasi Jual Bus ke Bursa Bekas */}
      {sellTargetBus && sellQuote && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmSellBusId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0B192C] text-white px-5 py-3.5">
              <h3 className="text-sm font-bold">Jual Unit ke Bursa Bekas</h3>
              <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                {sellTargetBus.hullNumber} · {CHASSIS_SPECS[sellTargetBus.chassisId].name}
              </p>
            </div>
            <div className="p-5 space-y-4 text-xs tabular-nums">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 flex items-center justify-between">
                <span className="text-emerald-900 font-semibold">Taksiran Harga Beli Dealer</span>
                <span className="font-mono text-base font-bold text-[#15803D]">
                  {formatRupiah(sellQuote.value, true)}
                </span>
              </div>

              <div className="divide-y divide-slate-100 text-[11.5px]">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Harga OTR Baru</span>
                  <span className="font-mono text-slate-800">{formatRupiah(sellQuote.baseRef, true)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Nilai Tambah Upgrade &amp; Variasi</span>
                  <span className="font-mono text-[#15803D]">+{formatRupiah(sellQuote.upgradeBonus, true)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Kilometer &amp; Depresiasi</span>
                  <span className="font-mono text-slate-800">
                    {Math.round(sellTargetBus.totalKm).toLocaleString('id-ID')} km (-{sellQuote.mileagePenaltyPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Kondisi Komponen Saat Ini</span>
                  <span className="font-mono font-semibold text-slate-900">{sellQuote.conditionPct}%</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Rasio terhadap Harga Baru</span>
                  <span className="font-mono font-semibold text-[#0369A1]">{sellQuote.percentOfNew}%</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Sopir dan petugas kebersihan yang terpasang pada unit ini akan otomatis dilepas
                menjadi standby.
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmSellBusId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSellBus(sellTargetBus.id);
                    setConfirmSellBusId(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold hover:bg-[#991B1B]"
                >
                  Jual Sekarang ({formatRupiah(sellQuote.value, true)})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
