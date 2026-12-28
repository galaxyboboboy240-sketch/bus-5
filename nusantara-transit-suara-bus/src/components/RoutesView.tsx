import { Fragment, memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Bus as BusIcon,
  Calendar,
  Clock,
  Minus,
  Plus,
  Route as RouteIcon,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { CharterContractsPanel } from './CharterContractsPanel';
import { AGENT_COMMISSION_RATE, ROAD_TYPE_META } from '../game/constants';
import {
  BRANCH_HUB_IDS,
  buildCustomRoute,
  clampRouteFare,
  computeCrewAllowance,
  computeFareDemandFactor,
  estimateRouteTravelMinutes,
  formatArrivalTime,
  formatEta,
  formatRouteTerrainLabel,
  formatRupiah,
  getAllRoutes,
  getBranchOpenCost,
  getCalendarDayInfo,
  getCityById,
  getCorridorTraffic,
  getFareCompetitiveness,
  getMarketLeaderboard,
  getNextDepartureInfo,
  getRouteCompetitors,
  getRouteDirectionFromBranch,
  getRouteFareLimits,
  getRouteLabel,
  getRouteLandRatio,
  getRouteSeasonMultiplier,
  getTimeDemandPeriod,
  getUpcomingCalendarEvents,
  isRouteConnectedToBranches,
  normalizeDepartureTimes,
  parseTimeToMinutes,
} from '../game/engine';
import { GameStateSnapshot, IslandName, RoadType } from '../game/types';
import type { TutorialStepId } from './StarterTutorial';

interface RoutesViewProps {
  state: GameStateSnapshot;
  onUnlockRoute: (routeId: string) => void;
  onCreateCustomRoute: (fromCityId: string, toCityId: string, assignBusId?: string) => void;
  onChangeFare: (routeId: string, fare: number) => void;
  onAssignBusToRoute: (busId: string, routeId: string, preferredOriginCityId?: string) => void;
  onToggleAutoLoop: (routeId: string) => void;
  onToggleSchedule: (routeId: string) => void;
  onUpdateDepartureTimes: (routeId: string, times: string[]) => void;
  onOpenBranch?: (cityId: string) => void;
  onAcceptCharter?: (contractId: string, busId: string) => void;
  onCancelCharter?: (contractId: string) => void;
  tutorialStep?: TutorialStepId | null;
}

const ISLAND_FILTERS: Array<'Semua' | IslandName> = [
  'Semua',
  'Sumatera',
  'Jawa',
  'Bali',
  'Nusa Tenggara',
  'Kalimantan',
  'Sulawesi',
  'Maluku & Papua',
];

export const RoutesView = memo(function RoutesView({
  state,
  onCreateCustomRoute,
  onChangeFare,
  onAssignBusToRoute,
  onToggleAutoLoop,
  onToggleSchedule,
  onUpdateDepartureTimes,
  onOpenBranch,
  onAcceptCharter,
  onCancelCharter,
  tutorialStep = null,
}: RoutesViewProps) {
  const branchCityIds = useMemo(
    () =>
      state.branchCityIds && state.branchCityIds.length > 0
        ? state.branchCityIds
        : [state.homeCityId || 'jakarta'],
    [state.branchCityIds, state.homeCityId]
  );
  const homeCityId = state.homeCityId || 'jakarta';
  const homeCity = getCityById(homeCityId) ?? getCityById('jakarta')!;

  const [routeSubTab, setRouteSubTab] = useState<'reguler' | 'carter'>('reguler');
  const [islandFilter, setIslandFilter] = useState<'Semua' | IslandName>('Semua');
  const [roadTypeFilter, setRoadTypeFilter] = useState<'semua' | RoadType>('semua');
  const [onlyMyBusRoutes, setOnlyMyBusRoutes] = useState(false);
  const [query, setQuery] = useState('');
  const [assignPick, setAssignPick] = useState<Record<string, string>>({});
  const [editingScheduleRouteId, setEditingScheduleRouteId] = useState<string | null>(null);
  const [newTimeInput, setNewTimeInput] = useState('08:00');
  const [newBranchPick, setNewBranchPick] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);

  // Pembuat rute bebas antar seluruh kota & kabupaten Indonesia (berangkat selalu dari pool cabang aktif)
  const [fromPick, setFromPick] = useState(homeCityId);
  const [toPick, setToPick] = useState(homeCityId === 'surabaya' ? 'malang' : 'surabaya');
  const [customBusPick, setCustomBusPick] = useState('');

  const allRoutes = useMemo(
    () => getAllRoutes(state.customRoutes).filter((r) => !r.id.startsWith('charter-')),
    [state.customRoutes]
  );
  const openCharterCount = useMemo(
    () =>
      (state.charterContracts ?? []).filter(
        (c) => c.status === 'open' && c.expiresDay >= state.day
      ).length,
    [state.charterContracts, state.day]
  );
  const activeCharterCount = useMemo(
    () => (state.charterContracts ?? []).filter((c) => c.status === 'active').length,
    [state.charterContracts]
  );
  const todayCal = useMemo(() => getCalendarDayInfo(state.day), [state.day]);
  const upcomingEvents = useMemo(() => getUpcomingCalendarEvents(state.day, 3, 220), [state.day]);
  const leaderboard = useMemo(
    () =>
      getMarketLeaderboard(
        state.companyName,
        state.buses.length,
        state.reputation,
        state.totalPassengers,
        state.competitors ?? []
      ),
    [state.companyName, state.buses.length, state.reputation, state.totalPassengers, state.competitors]
  );

  const sortedCities = useMemo(
    () =>
      [...state.cities].sort((a, b) =>
        a.island === b.island ? a.name.localeCompare(b.name) : a.island.localeCompare(b.island)
      ),
    [state.cities]
  );

  const citiesByIsland = useMemo(() => {
    const groups = new Map<IslandName, typeof sortedCities>();
    for (const c of sortedCities) {
      const list = groups.get(c.island) ?? [];
      list.push(c);
      groups.set(c.island, list);
    }
    return [...groups.entries()];
  }, [sortedCities]);

  const branchHubCandidates = useMemo(() => {
    const hubSet = new Set<string>(BRANCH_HUB_IDS);
    return sortedCities.filter(
      (c) => !branchCityIds.includes(c.id) && (hubSet.has(c.id) || c.marketSize >= 3)
    );
  }, [sortedCities, branchCityIds]);

  const effectiveFromPick = branchCityIds.includes(fromPick) ? fromPick : homeCityId;

  const previewCustom = useMemo(() => {
    if (!effectiveFromPick || !toPick || effectiveFromPick === toPick) return null;
    const existing = allRoutes.find(
      (r) =>
        (r.fromCityId === effectiveFromPick && r.toCityId === toPick) ||
        (r.fromCityId === toPick && r.toCityId === effectiveFromPick)
    );
    return {
      route: existing ?? buildCustomRoute(effectiveFromPick, toPick),
      exists: Boolean(existing),
    };
  }, [effectiveFromPick, toPick, allRoutes]);

  const islandCounts = useMemo(() => {
    const counts: Record<'Semua' | IslandName, number> = {
      Semua: allRoutes.length,
      Sumatera: 0,
      Jawa: 0,
      Bali: 0,
      'Nusa Tenggara': 0,
      Kalimantan: 0,
      Sulawesi: 0,
      'Maluku & Papua': 0,
    };
    for (const r of allRoutes) {
      const fromIsland = getCityById(r.fromCityId)?.island;
      const toIsland = getCityById(r.toCityId)?.island;
      if (fromIsland) counts[fromIsland] += 1;
      if (toIsland && toIsland !== fromIsland) counts[toIsland] += 1;
    }
    return counts;
  }, [allRoutes]);

  const starterRoute = useMemo(() => {
    return (
      allRoutes.find((r) => r.fromCityId === homeCityId || r.toCityId === homeCityId) ??
      allRoutes.find((r) => isRouteConnectedToBranches(r, branchCityIds)) ??
      null
    );
  }, [allRoutes, homeCityId, branchCityIds]);

  const busesByRouteId = useMemo(() => {
    const map = new Map<string, typeof state.buses>();
    for (const b of state.buses) {
      if (!b.routeId) continue;
      const list = map.get(b.routeId);
      if (list) list.push(b);
      else map.set(b.routeId, [b]);
    }
    return map;
  }, [state.buses]);

  const myBusRouteIds = useMemo(() => new Set(busesByRouteId.keys()), [busesByRouteId]);

  const myBusRoutes = useMemo(() => {
    return allRoutes.filter((r) => myBusRouteIds.has(r.id));
  }, [allRoutes, myBusRouteIds]);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allRoutes.filter((r) => {
      if (onlyMyBusRoutes && !myBusRouteIds.has(r.id)) {
        return false;
      }
      const from = getCityById(r.fromCityId);
      const to = getCityById(r.toCityId);
      if (
        islandFilter !== 'Semua' &&
        from?.island !== islandFilter &&
        to?.island !== islandFilter
      ) {
        return false;
      }
      if (roadTypeFilter !== 'semua' && r.roadType !== roadTypeFilter) {
        return false;
      }
      if (q) {
        const hay = `${from?.name ?? ''} ${to?.name ?? ''} ${from?.island ?? ''} ${to?.island ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Rute yang sedang dipakai bus pemain selalu paling atas, lalu rute pool cabang
    return [...list].sort((a, b) => {
      const aMine = myBusRouteIds.has(a.id) ? 1 : 0;
      const bMine = myBusRouteIds.has(b.id) ? 1 : 0;
      if (aMine !== bMine) return bMine - aMine;
      const aConn = isRouteConnectedToBranches(a, branchCityIds) ? 1 : 0;
      const bConn = isRouteConnectedToBranches(b, branchCityIds) ? 1 : 0;
      if (aConn !== bConn) return bConn - aConn;
      const aHome = a.fromCityId === homeCityId || a.toCityId === homeCityId ? 1 : 0;
      const bHome = b.fromCityId === homeCityId || b.toCityId === homeCityId ? 1 : 0;
      return bHome - aHome;
    });
  }, [allRoutes, onlyMyBusRoutes, myBusRouteIds, islandFilter, roadTypeFilter, query, branchCityIds, homeCityId]);

  const currentTimePeriod = useMemo(
    () => getTimeDemandPeriod(state.day, Math.floor(state.minutesOfDay / 15) * 15),
    [state.day, Math.floor(state.minutesOfDay / 15)] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const visibleRoutes = useMemo(
    () =>
      onlyMyBusRoutes || query.trim()
        ? filteredRoutes
        : filteredRoutes.slice(0, visibleLimit),
    [filteredRoutes, visibleLimit, onlyMyBusRoutes, query]
  );

  const competitorQuotesByRoute = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getRouteCompetitors>>();
    const comps = state.competitors ?? [];
    for (const r of visibleRoutes) {
      map.set(r.id, getRouteCompetitors(r, comps, state.day));
    }
    return map;
  }, [visibleRoutes, state.competitors, state.day]);

  const handleSubmitCustom = () => {
    if (!previewCustom?.route) return;
    if (previewCustom.exists) {
      if (customBusPick) {
        onAssignBusToRoute(customBusPick, previewCustom.route.id, effectiveFromPick);
        setCustomBusPick('');
      }
      return;
    }
    onCreateCustomRoute(effectiveFromPick, toPick, customBusPick || undefined);
    setCustomBusPick('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#0B192C] text-white px-5 py-3.5 border border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight">Rute &amp; Kontrak Carter</h2>
          <p className="text-[11.5px] text-slate-300 mt-0.5 tabular-nums">
            Semua <strong className="text-white">{allRoutes.length} rute</strong> &amp;{' '}
            <strong className="text-white">{state.cities.length} kota</strong> terbuka gratis ·{' '}
            <strong className="text-amber-300">{openCharterCount} tawaran carter</strong> hari ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-white/[0.08] border border-white/10 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setRouteSubTab('reguler')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                routeSubTab === 'reguler'
                  ? 'bg-white text-[#0B192C] shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" />
              Rute Reguler
            </button>
            <button
              type="button"
              onClick={() => setRouteSubTab('carter')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                routeSubTab === 'carter'
                  ? 'bg-white text-[#0B192C] shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Kontrak Carter ({openCharterCount})
              {activeCharterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-emerald-500 text-white text-[10px] font-mono">
                  {activeCharterCount}
                </span>
              )}
            </button>
          </div>
          {routeSubTab === 'reguler' && (
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kota atau rute…"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/[0.08] border border-white/15 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:bg-white/[0.12]"
              />
            </div>
          )}
        </div>
      </div>

      {routeSubTab === 'carter' ? (
        <CharterContractsPanel
          state={state}
          onAcceptCharter={(contractId, busId) => onAcceptCharter?.(contractId, busId)}
          onCancelCharter={(contractId) => onCancelCharter?.(contractId)}
        />
      ) : (
        <>

      {/* Kalender & Musim Ramai Indonesia */}
      <section className="surface-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4 text-[#0369A1] shrink-0" />
            <span className="text-xs font-bold text-slate-900">
              {todayCal.weekdayName}, {todayCal.shortDate}
            </span>
            <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${todayCal.badgeClass}`}>
              {todayCal.badgeLabel}
            </span>
            <span className="text-[11px] font-mono text-slate-600 tabular-nums">
              Penumpang {todayCal.demandMultiplier.toFixed(2)}x
              {todayCal.fareCapMultiplier > 1 && (
                <>
                  {' '}· <strong className="text-[#B45309]">Tuslah +{Math.round((todayCal.fareCapMultiplier - 1) * 100)}%</strong>
                </>
              )}
            </span>
          </div>
          <p className="text-[11.5px] text-slate-600 leading-relaxed">
            <strong className="text-slate-800">{todayCal.eventName}:</strong> {todayCal.description}
          </p>
        </div>

        {upcomingEvents.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide mr-1">
              Berikutnya:
            </span>
            {upcomingEvents.map((ev) => (
              <div
                key={`${ev.startDay}-${ev.season}`}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[10.5px] leading-tight tabular-nums"
                title={`${ev.eventName} · Durasi ${ev.durationDays} hari · Permintaan puncak ${ev.demandMultiplier.toFixed(2)}x`}
              >
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <span>{ev.badgeLabel}</span>
                  <span className="font-mono text-[#0369A1]">{ev.demandMultiplier.toFixed(2)}x</span>
                </div>
                <div className="text-slate-500 mt-0.5">
                  {ev.shortDate} · {ev.daysUntil} hari lagi
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cabang Pool Aktif & Persaingan PO */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cabang Pool & Ekspansi */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Building2 className="w-4 h-4 text-[#15803D]" />
              <span>Cabang Pool Aktif ({branchCityIds.length})</span>
            </div>
            <span className="text-[10.5px] font-medium text-slate-500">
              Semua rute wajib mulai dari cabang
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {branchCityIds.map((cid) => {
              const c = getCityById(cid);
              if (!c) return null;
              const isHome = cid === homeCityId;
              return (
                <span
                  key={cid}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                    isHome
                      ? 'bg-emerald-50 border-emerald-300 text-[#14532D]'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                  {c.name}
                  {isHome && (
                    <span className="text-[9.5px] font-bold text-[#15803D] opacity-80">Utama</span>
                  )}
                </span>
              );
            })}
          </div>

          {onOpenBranch && branchHubCandidates.length > 0 && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <select
                value={newBranchPick}
                onChange={(e) => setNewBranchPick(e.target.value)}
                aria-label="Pilih kota untuk buka cabang baru"
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                <option value="">Ekspansi cabang baru…</option>
                {branchHubCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.island}) — {formatRupiah(getBranchOpenCost(c), true)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={
                  !newBranchPick ||
                  (() => {
                    const c = getCityById(newBranchPick);
                    return !c || state.cash < getBranchOpenCost(c);
                  })()
                }
                onClick={() => {
                  if (newBranchPick) {
                    onOpenBranch(newBranchPick);
                    setNewBranchPick('');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Buka Cabang
              </button>
            </div>
          )}
        </div>

        {/* Peringkat Persaingan PO Nasional */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Trophy className="w-4 h-4 text-[#D97706]" />
              <span>Persaingan PO &amp; Pangsa Pasar</span>
            </div>
            <span className="text-[10.5px] text-slate-500">
              Tarif pesaing berubah tiap hari &amp; musim
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums">
            {leaderboard.map((row, idx) => (
              <div
                key={row.id}
                className={`rounded-lg border px-2.5 py-1.5 space-y-1 ${
                  row.isPlayer
                    ? 'bg-sky-50/75 border-[#0369A1]/40'
                    : 'bg-slate-50/60 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-slate-500 w-4 shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="font-semibold text-slate-900 truncate">{row.name}</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-slate-900 shrink-0">
                    {row.marketSharePct}%
                  </span>
                </div>
                <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(2, row.marketSharePct))}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>
                    {row.strategyLabel} · {row.fleetCount} bus
                  </span>
                  <span className="font-mono">
                    {row.passengersServed.toLocaleString('id-ID')} pnp · Rep {row.reputation}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pembuat Rute Bebas (Berangkat dari Pool Cabang) */}
      <section className="surface-card rounded-2xl border-sky-200/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <RouteIcon className="w-4 h-4 text-[#0369A1]" />
            <span>Buat Rute dari Pool Cabang ke {state.cities.length} Kota &amp; Kabupaten (Gratis)</span>
          </div>
          {previewCustom?.route && (() => {
            const pTraffic = getCorridorTraffic(
              previewCustom.route,
              state.day,
              state.minutesOfDay,
              state.weather
            );
            const pDuration = estimateRouteTravelMinutes(previewCustom.route, pTraffic.speedFactor);
            const pLandPct = Math.round(getRouteLandRatio(previewCustom.route) * 100);
            const pCrossings = previewCustom.route.crossingNames?.join(' + ');
            return (
              <div className="text-[11px] text-slate-600 tabular-nums">
                {previewCustom.route.distanceKm} km · {formatRouteTerrainLabel(previewCustom.route)}
                {previewCustom.route.roadType === 'feri' && pLandPct >= 15
                  ? ` (Darat ${pLandPct}% · Feri ${100 - pLandPct}%${pCrossings ? ` via ${pCrossings}` : ''})`
                  : ''}{' '}
                · Est.{' '}
                <strong className="font-mono text-[#0369A1]">
                  {formatEta(pDuration)}
                </strong>{' '}
                (Tiba{' '}
                <strong className="font-mono text-slate-900">
                  {formatArrivalTime(state.minutesOfDay, pDuration)}
                </strong>
                ) · Tarif acuan{' '}
                <strong className="font-mono text-slate-900">
                  {formatRupiah(previewCustom.route.recommendedFare, true)}
                </strong>
                {previewCustom.route.tollFee + previewCustom.route.ferryFee > 0 && (
                  <>
                    {' '}
                    · Tol/Feri{' '}
                    {formatRupiah(previewCustom.route.tollFee + previewCustom.route.ferryFee, true)}
                  </>
                )}
              </div>
            );
          })()}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Pool Asal (Cabang Anda)
            </label>
            <select
              value={effectiveFromPick}
              onChange={(e) => setFromPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-emerald-50/70 border border-emerald-200 rounded-lg text-slate-900 font-semibold"
            >
              {branchCityIds.map((bid) => {
                const c = getCityById(bid);
                if (!c) return null;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.island}){c.id === homeCityId ? ' · Utama' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="hidden sm:flex sm:col-span-1 justify-center pb-2.5 text-slate-400">
            <ArrowRight className="w-4 h-4" />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Kota / Kabupaten Tujuan
            </label>
            <select
              value={toPick}
              onChange={(e) => setToPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              {citiesByIsland.map(([island, list]) => (
                <optgroup key={island} label={`${island} (${list.length})`}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Langsung Tugaskan Bus (Opsional)
            </label>
            <select
              value={customBusPick}
              onChange={(e) => setCustomBusPick(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="">Simpan dulu ke daftar</option>
              {state.buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.hullNumber} · {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={!previewCustom?.route || (previewCustom.exists && !customBusPick)}
              onClick={handleSubmitCustom}
              className="w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {previewCustom?.exists
                ? customBusPick
                  ? 'Berangkatkan'
                  : 'Sudah Ada'
                : customBusPick
                ? 'Buat & Jalan'
                : 'Buat Rute Gratis'}
            </button>
          </div>
        </div>
      </section>

      {/* Rute Bus Saya (Akses Cepat Rute yang Sedang Dipakai Armada) */}
      <section className="surface-card rounded-2xl border-sky-200/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BusIcon className="w-4 h-4 text-[#0369A1]" />
            <span>Rute Bus Saya ({myBusRoutes.length})</span>
          </div>
          {myBusRoutes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const next = !onlyMyBusRoutes;
                setOnlyMyBusRoutes(next);
                if (next) {
                  setIslandFilter('Semua');
                  setRoadTypeFilter('semua');
                  setQuery('');
                }
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                onlyMyBusRoutes
                  ? 'bg-[#0369A1] text-white border-[#0369A1]'
                  : 'bg-sky-50 text-[#0369A1] border-sky-200 hover:bg-sky-100'
              }`}
            >
              {onlyMyBusRoutes ? 'Menampilkan Hanya Rute Saya' : 'Filter Tabel ke Rute Saya'}
            </button>
          )}
        </div>

        {myBusRoutes.length === 0 ? (
          <div className="text-xs text-slate-600 bg-slate-50 border border-dashed border-slate-200 rounded-lg px-3 py-2.5">
            Belum ada bus yang ditugaskan ke rute. Pilih rute dari cabang <strong>{homeCity.name}</strong> di bawah atau buat rute baru agar muncul di sini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {myBusRoutes.map((route) => {
              const busesOnRoute = busesByRouteId.get(route.id) ?? [];
              const rState = state.routeStates[route.id];
              const limits = getRouteFareLimits(route, state.day);
              const fare = clampRouteFare(route, rState?.fare ?? limits.competitorFare, state.day);
              const branchDir = getRouteDirectionFromBranch(route, branchCityIds, homeCityId);
              const depTimes = normalizeDepartureTimes(rState?.departureTimes);
              const scheduleOn = Boolean(rState?.scheduleEnabled && depTimes.length > 0);
              const nextDep = scheduleOn ? getNextDepartureInfo(state.minutesOfDay, depTimes) : null;
              const trafficNow = getCorridorTraffic(route, state.day, state.minutesOfDay, state.weather);
              const estDur = estimateRouteTravelMinutes(route, trafficNow.speedFactor);
              const movingBus = busesOnRoute.find((b) => b.status === 'berjalan' || b.status === 'feri');
              const remainingMin = movingBus
                ? Math.max(0, Math.round(estDur * (1 - movingBus.progress)))
                : estDur;

              return (
                <div
                  key={route.id}
                  className="rounded-lg border border-sky-200 bg-sky-50/45 px-3 py-2.5 flex flex-col gap-2 text-xs tabular-nums"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {getRouteLabel(route, branchDir)}
                      </div>
                      <div className="text-[10.5px] text-slate-600 mt-0.5">
                        {route.distanceKm} km · {ROAD_TYPE_META[route.roadType].label} · Tarif{' '}
                        <strong className="font-mono text-slate-900">
                          {formatRupiah(fare, true)}
                        </strong>
                      </div>
                      <div className="text-[10.5px] font-mono text-[#0369A1] mt-0.5">
                        {movingBus
                          ? `${movingBus.hullNumber} tiba ~${formatArrivalTime(state.minutesOfDay, remainingMin)} (${formatEta(remainingMin)} lagi)`
                          : `Est. tempuh ${formatEta(estDur)} · Tiba ~${formatArrivalTime(state.minutesOfDay, estDur)}`}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-sky-200 text-[#0369A1] shrink-0">
                      {busesOnRoute.length} bus
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {busesOnRoute.map((b) => (
                      <span
                        key={b.id}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] font-mono font-semibold text-slate-800"
                        title={`${b.name} (${b.status})`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            b.status === 'gangguan'
                              ? 'bg-[#B91C1C]'
                              : b.status === 'siap'
                              ? 'bg-amber-500'
                              : 'bg-[#15803D]'
                          }`}
                        />
                        {b.hullNumber}
                      </span>
                    ))}
                    {nextDep ? (
                      <span className="text-[10px] font-mono text-[#0369A1] ml-auto">
                        Berikutnya {nextDep.timeStr}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 ml-auto">
                        Berangkat langsung
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-sky-100">
                    <button
                      type="button"
                      onClick={() => {
                        setOnlyMyBusRoutes(true);
                        setIslandFilter('Semua');
                        setRoadTypeFilter('semua');
                        setQuery('');
                        setEditingScheduleRouteId(route.id);
                      }}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0369A1] hover:underline"
                    >
                      <Clock className="w-3 h-3" />
                      Atur Jam &amp; Tarif
                    </button>
                    <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rState?.autoLoop !== false}
                        onChange={() => onToggleAutoLoop(route.id)}
                        className="rounded border-slate-300 text-[#0369A1]"
                      />
                      PP otomatis
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter Pulau & Medan */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyMyBusRoutes((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors tabular-nums inline-flex items-center gap-1.5 ${
              onlyMyBusRoutes
                ? 'bg-[#0369A1] text-white border-[#0369A1]'
                : 'bg-sky-50 text-[#0369A1] border-sky-200 hover:bg-sky-100'
            }`}
          >
            <BusIcon className="w-3.5 h-3.5" />
            Rute Bus Saya ({myBusRoutes.length})
          </button>
          {ISLAND_FILTERS.map((island) => (
            <button
              key={island}
              type="button"
              onClick={() => {
                setIslandFilter(island);
                setOnlyMyBusRoutes(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums ${
                islandFilter === island && !onlyMyBusRoutes
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {island} ({islandCounts[island]})
            </button>
          ))}
        </div>

        <select
          value={roadTypeFilter}
          onChange={(e) => setRoadTypeFilter(e.target.value as 'semua' | RoadType)}
          aria-label="Filter jenis medan rute"
          className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
        >
          <option value="semua">Semua Medan</option>
          <option value="tol">Tol Trans</option>
          <option value="nasional">Lintas Nasional</option>
          <option value="pegunungan">Jalur Pegunungan</option>
          <option value="feri">Lintas Feri</option>
        </select>
      </div>

      {tutorialStep === 'assign-route' && state.buses.length > 0 && starterRoute && (() => {
        const dir = getRouteDirectionFromBranch(starterRoute, branchCityIds, homeCityId);
        const destCityId = dir === 'outbound' ? starterRoute.toCityId : starterRoute.fromCityId;
        const destName = getCityById(destCityId)?.name ?? 'Tujuan';
        const target = state.buses.find((b) => !b.routeId) ?? state.buses[0];
        return (
          <div className="bg-[#E0F2FE]/65 border border-[#0369A1]/30 rounded-2xl px-4 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#0369A1]">Langkah Mudah:</strong> Berangkatkan bus Anda
              dari cabang <strong>{homeCity.name}</strong> ke <strong>{destName}</strong>, atau
              buat rute bebas lain langsung di Peta Operasi.
            </span>
            <button
              type="button"
              onClick={() => {
                if (target) onAssignBusToRoute(target.id, starterRoute.id, homeCityId);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] animate-guide-ring whitespace-nowrap"
            >
              Berangkatkan {target.hullNumber} ({homeCity.name} → {destName})
            </button>
          </div>
        );
      })()}

      {/* Tabel Jaringan Rute */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600">
                <th className="py-3 px-4 font-semibold">Koridor</th>
                <th className="py-3 px-3 font-semibold">Medan &amp; Jarak</th>
                <th className="py-3 px-3 font-semibold text-right">Tol / Feri</th>
                <th className="py-3 px-3 font-semibold">Tarif Tiket</th>
                <th className="py-3 px-3 font-semibold text-right">Est. Laba/Trip</th>
                <th className="py-3 px-3 font-semibold">Jadwal &amp; Armada</th>
                <th className="py-3 px-4 font-semibold text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {visibleRoutes.map((route) => {
                const rState = state.routeStates[route.id];
                const limits = getRouteFareLimits(route, state.day);
                const fare = clampRouteFare(route, rState?.fare ?? limits.competitorFare, state.day);
                const comp = getFareCompetitiveness(fare, limits.competitorFare);
                const assignedBuses = busesByRouteId.get(route.id) ?? [];
                const demandFactor = computeFareDemandFactor(
                  fare,
                  limits.competitorFare,
                  72,
                  state.reputation
                );
                const baseDemandFactor = computeFareDemandFactor(
                  limits.competitorFare,
                  limits.competitorFare,
                  72,
                  state.reputation
                );
                const timePeriod = currentTimePeriod;
                const seasonMult = getRouteSeasonMultiplier(route, state.day);
                const traffic = getCorridorTraffic(route, state.day, state.minutesOfDay, state.weather);
                const estPax = Math.min(
                  48,
                  Math.max(
                    2,
                    Math.round(route.dailyDemand * demandFactor * timePeriod.multiplier * seasonMult)
                  )
                );
                const basePax = Math.min(
                  48,
                  Math.max(
                    2,
                    Math.round(
                      route.dailyDemand * baseDemandFactor * timePeriod.multiplier * seasonMult
                    )
                  )
                );
                const paxDelta = estPax - basePax;
                const estFuelCost = Math.round(
                  route.distanceKm *
                    0.31 *
                    ROAD_TYPE_META[route.roadType].fuelFactor *
                    state.dieselPricePerLiter
                );
                const estCommission = Math.round(estPax * fare * AGENT_COMMISSION_RATE);
                const estMargin =
                  estPax * fare -
                  estCommission -
                  computeCrewAllowance(route) -
                  route.tollFee -
                  route.ferryFee -
                  estFuelCost;
                const isConnected = isRouteConnectedToBranches(route, branchCityIds);
                const branchDir = getRouteDirectionFromBranch(route, branchCityIds, homeCityId);
                const rivalQuotes =
                  competitorQuotesByRoute.get(route.id) ??
                  getRouteCompetitors(route, state.competitors ?? [], state.day);
                const pickBusId = assignPick[route.id] ?? '';
                const isStarterRoute =
                  tutorialStep === 'assign-route' && starterRoute?.id === route.id;
                const isCustom = route.id.startsWith('custom-');
                const depTimes = normalizeDepartureTimes(rState?.departureTimes);
                const activeTimes = depTimes;
                const scheduleEnabled = Boolean(rState?.scheduleEnabled && activeTimes.length > 0);
                const nextDep = scheduleEnabled
                  ? getNextDepartureInfo(state.minutesOfDay, activeTimes)
                  : null;
                const isEditingSchedule = editingScheduleRouteId === route.id;
                const expandCandidate = !isConnected ? getCityById(route.fromCityId) : undefined;
                const expandCost = expandCandidate ? getBranchOpenCost(expandCandidate) : 0;

                return (
                  <Fragment key={route.id}>
                  <tr
                    className={
                      isStarterRoute
                        ? 'bg-[#E0F2FE]/55 ring-1 ring-inset ring-[#0369A1]/40'
                        : !isConnected
                        ? 'bg-slate-50/45 text-slate-600'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 text-[13px] flex items-center gap-1.5 flex-wrap">
                        <span>{getRouteLabel(route, branchDir)}</span>
                        {isConnected ? (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-[#15803D] border border-emerald-200">
                            Pool Cabang
                          </span>
                        ) : (
                          <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                            Perlu Cabang
                          </span>
                        )}
                        {isStarterRoute && (
                          <span className="text-[10px] font-bold text-[#0369A1]">
                            · Disarankan Pemula
                          </span>
                        )}
                        {isCustom && (
                          <span className="text-[10px] font-bold text-[#0F766E]">
                            · Rute Peta
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {getCityById(route.fromCityId)?.island}
                        {getCityById(route.fromCityId)?.island !== getCityById(route.toCityId)?.island
                          ? ` – ${getCityById(route.toCityId)?.island}`
                          : ''}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="text-slate-900 font-medium">
                        {formatRouteTerrainLabel(route)}
                        {route.roadType === 'feri' && (() => {
                          const landPct = Math.round(getRouteLandRatio(route) * 100);
                          return landPct >= 15 ? (
                            <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                              Darat {landPct}%
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {route.distanceKm} km ·{' '}
                        <span
                          className={
                            traffic.level === 'macet'
                              ? 'text-[#B91C1C] font-semibold'
                              : traffic.level === 'padat'
                              ? 'text-[#B45309] font-semibold'
                              : 'text-[#15803D]'
                          }
                        >
                          {traffic.label}
                        </span>
                      </div>
                      {(() => {
                        const estMinutes = estimateRouteTravelMinutes(route, traffic.speedFactor);
                        return (
                          <div className="text-[10.5px] font-mono text-[#0369A1] mt-0.5">
                            Est. {formatEta(estMinutes)} · Tiba ~
                            {formatArrivalTime(state.minutesOfDay, estMinutes)}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-slate-700">
                      {route.tollFee + route.ferryFee > 0
                        ? formatRupiah(route.tollFee + route.ferryFee, true)
                        : 'Gratis'}
                    </td>

                    <td className="py-3 px-3 min-w-[205px]">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={fare <= limits.minFare}
                            onClick={() =>
                              onChangeFare(
                                route.id,
                                clampRouteFare(route, fare - limits.step, state.day)
                              )
                            }
                            className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700"
                            aria-label="Turunkan tarif"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono font-semibold text-slate-900 min-w-[78px] text-center">
                            {formatRupiah(fare, true)}
                          </span>
                          <button
                            type="button"
                            disabled={fare >= limits.maxFare}
                            onClick={() =>
                              onChangeFare(
                                route.id,
                                clampRouteFare(route, fare + limits.step, state.day)
                              )
                            }
                            className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700"
                            aria-label="Naikkan tarif"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          {fare !== limits.competitorFare && (
                            <button
                              type="button"
                              onClick={() => onChangeFare(route.id, limits.competitorFare)}
                              className="text-[10px] font-semibold text-[#0369A1] hover:underline whitespace-nowrap"
                              title="Samakan dengan harga rata-rata PO pesaing"
                            >
                              Samakan
                            </button>
                          )}
                        </div>
                        <input
                          type="range"
                          min={limits.minFare}
                          max={limits.maxFare}
                          step={limits.step}
                          value={fare}
                          onChange={(e) =>
                            onChangeFare(
                              route.id,
                              clampRouteFare(route, Number(e.target.value), state.day)
                            )
                          }
                          aria-label={`Atur tarif ${getRouteLabel(route, 'outbound')}`}
                          className="w-full h-1.5 accent-[#0369A1] cursor-pointer"
                        />
                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 font-mono">
                          <span>Min {formatRupiah(limits.minFare, true).replace('Rp ', '')}</span>
                          <span>
                            Pesaing {formatRupiah(limits.competitorFare, true).replace('Rp ', '')}
                            {limits.seasonalSurchargePct > 0 && (
                              <span className="text-[#B45309] font-semibold ml-1">
                                (+{limits.seasonalSurchargePct}%)
                              </span>
                            )}
                          </span>
                          <span>Maks {formatRupiah(limits.maxFare, true).replace('Rp ', '')}</span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
                          <span className={`font-semibold px-1.5 py-0.5 rounded border ${comp.bgClass} ${comp.textClass}`}>
                            {comp.label}
                          </span>
                          <span className="font-mono text-slate-700">
                            ~{estPax} pnp
                            {paxDelta !== 0 && (
                              <span
                                className={
                                  paxDelta > 0
                                    ? 'text-[#15803D] font-semibold ml-1'
                                    : 'text-[#B91C1C] font-semibold ml-1'
                                }
                              >
                                ({paxDelta > 0 ? `+${paxDelta}` : paxDelta})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-slate-500 pt-0.5">
                          {rivalQuotes.slice(0, 2).map((q) => (
                            <span key={q.id} className="inline-flex items-center gap-1">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: q.color }}
                              />
                              <span className="truncate max-w-[92px]">
                                {q.name.replace('PO ', '')}
                              </span>
                              <span className="font-mono text-slate-700">
                                {formatRupiah(q.fare, true).replace('Rp ', '')}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      <span
                        className={
                          estMargin >= 0
                            ? 'text-[#15803D] font-semibold'
                            : 'text-[#B91C1C] font-semibold'
                        }
                      >
                        {formatRupiah(estMargin, true)}
                      </span>
                    </td>

                    <td className="py-3 px-3 min-w-[175px]">
                      <div className="space-y-1.5">
                        <div className="text-slate-800 font-mono text-[11px]">
                          {assignedBuses.length > 0
                            ? assignedBuses.map((b) => b.hullNumber).join(', ')
                            : 'Belum ada armada'}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {scheduleEnabled ? (
                            <>
                              {activeTimes.slice(0, 4).map((t) => (
                                <span
                                  key={t}
                                  className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-[#0369A1] border border-sky-200"
                                >
                                  {t}
                                </span>
                              ))}
                              {activeTimes.length > 4 && (
                                <span className="font-mono text-[10px] text-slate-500">
                                  +{activeTimes.length - 4}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[10.5px] text-slate-500">
                              Berangkat langsung (bebas)
                            </span>
                          )}
                        </div>
                        {nextDep && (
                          <div className="text-[10px] font-medium text-[#0369A1] font-mono">
                            Berikutnya: {nextDep.timeStr} ({formatEta(nextDep.minutesUntil)})
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingScheduleRouteId((curr) =>
                                curr === route.id ? null : route.id
                              )
                            }
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0369A1] hover:underline"
                          >
                            <Clock className="w-3 h-3" />
                            {isEditingSchedule ? 'Tutup Jadwal' : 'Atur Jam'}
                          </button>
                          <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={rState?.autoLoop !== false}
                              onChange={() => onToggleAutoLoop(route.id)}
                              className="rounded border-slate-300 text-[#0369A1]"
                            />
                            PP otomatis
                          </label>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right">
                      {!isConnected ? (
                        onOpenBranch && expandCandidate ? (
                          <button
                            type="button"
                            disabled={state.cash < expandCost}
                            onClick={() => onOpenBranch(expandCandidate.id)}
                            title={`Buka cabang di ${expandCandidate.name} agar rute ini bisa dijalankan`}
                            className="px-2.5 py-1.5 text-[10.5px] font-semibold bg-emerald-50 text-[#15803D] border border-emerald-300 rounded-md hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                          >
                            Buka {expandCandidate.name} ({formatRupiah(expandCost, true)})
                          </button>
                        ) : (
                          <span className="text-[10.5px] text-slate-400 font-medium">
                            Buka cabang dulu
                          </span>
                        )
                      ) : isStarterRoute && state.buses.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const target = state.buses.find((b) => !b.routeId) ?? state.buses[0];
                            if (target) onAssignBusToRoute(target.id, route.id, homeCityId);
                          }}
                          className="px-3 py-1.5 text-[11px] font-semibold bg-[#0369A1] text-white rounded-md hover:bg-[#075985] animate-guide-ring whitespace-nowrap"
                        >
                          Berangkatkan Sekarang
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <select
                            value={pickBusId}
                            onChange={(e) =>
                              setAssignPick((prev) => ({ ...prev, [route.id]: e.target.value }))
                            }
                            className="px-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-md text-slate-800 max-w-[115px]"
                          >
                            <option value="">Pilih unit…</option>
                            {state.buses.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.hullNumber} ({b.routeId === route.id ? 'Aktif' : 'Pindah'})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!pickBusId}
                            onClick={() => {
                              if (pickBusId) {
                                onAssignBusToRoute(
                                  pickBusId,
                                  route.id,
                                  branchDir === 'outbound' ? route.fromCityId : route.toCityId
                                );
                                setAssignPick((prev) => ({ ...prev, [route.id]: '' }));
                              }
                            }}
                            className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#0369A1] text-white rounded-md hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Tugaskan
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>

                  {isEditingSchedule && (
                    <tr className="bg-sky-50/40">
                      <td colSpan={7} className="px-4 py-3.5 border-t border-sky-100">
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Clock className="w-4 h-4 text-[#0369A1]" />
                              <span className="text-xs font-bold text-slate-900">
                                Jadwal Keberangkatan: {getRouteLabel(route, 'outbound')}
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer ml-2 bg-white border border-slate-200 rounded-md px-2.5 py-1">
                                <input
                                  type="checkbox"
                                  checked={scheduleEnabled}
                                  onChange={() => onToggleSchedule(route.id)}
                                  className="rounded border-slate-300 text-[#0369A1]"
                                />
                                {scheduleEnabled
                                  ? 'Aktif (bus berangkat sesuai jam di bawah)'
                                  : 'Nonaktif (bus berangkat langsung tanpa menunggu jam)'}
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingScheduleRouteId(null)}
                              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                            >
                              Selesai
                            </button>
                          </div>

                          {/* Daftar Jam Terjadwal */}
                          <div className="flex flex-wrap items-center gap-2">
                            {activeTimes.length === 0 ? (
                              <span className="text-[11px] text-slate-500">
                                Belum ada jam keberangkatan. Tambahkan jam di bawah.
                              </span>
                            ) : (
                              activeTimes.map((t) => {
                                const mins = parseTimeToMinutes(t) ?? 0;
                                const period = getTimeDemandPeriod(state.day, mins);
                                const isPeak = period.multiplier >= 1.1;
                                const isLow = period.multiplier < 0.8;
                                const schedTraffic = getCorridorTraffic(route, state.day, mins, state.weather);
                                const schedDur = estimateRouteTravelMinutes(route, schedTraffic.speedFactor);
                                const estArr = formatArrivalTime(mins, schedDur);
                                return (
                                  <span
                                    key={t}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono ${
                                      isPeak
                                        ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                                        : isLow
                                        ? 'bg-amber-50 border-amber-200 text-[#B45309]'
                                        : 'bg-white border-slate-200 text-slate-800'
                                    }`}
                                    title={`${period.label} (permintaan ${period.multiplier}x) · Est. tempuh ${formatEta(schedDur)} · Tiba ~${estArr}`}
                                  >
                                    <span className="font-bold">{t}</span>
                                    <span className="text-[10px] opacity-85">→ ~{estArr}</span>
                                    <span className="text-[9.5px] font-sans opacity-75">
                                      {isPeak ? 'Sibuk' : isLow ? 'Sepi' : 'Normal'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = activeTimes.filter((item) => item !== t);
                                        onUpdateDepartureTimes(route.id, next);
                                      }}
                                      aria-label={`Hapus jam ${t}`}
                                      className="hover:text-[#B91C1C]"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                );
                              })
                            )}
                          </div>

                          {/* Input Tambah Jam Bebas + Preset Cepat */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex items-center gap-2">
                              <select
                                value={newTimeInput}
                                onChange={(e) => setNewTimeInput(e.target.value)}
                                aria-label="Pilih jam keberangkatan baru"
                                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
                              >
                                {Array.from({ length: 24 }, (_, h) => {
                                  const label = `${String(h).padStart(2, '0')}:00`;
                                  return (
                                    <option key={label} value={label}>
                                      {label}
                                    </option>
                                  );
                                })}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if (parseTimeToMinutes(newTimeInput) === null) return;
                                  onUpdateDepartureTimes(route.id, [...activeTimes, newTimeInput]);
                                }}
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Tambah Jam
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-slate-500 mr-1">Preset:</span>
                              {(
                                [
                                  { label: '2x (07 & 17)', times: ['07:00', '17:00'] },
                                  { label: '3x (06, 12, 18)', times: ['06:00', '12:00', '18:00'] },
                                  {
                                    label: '4x Jam Sibuk',
                                    times: ['06:00', '08:00', '17:00', '19:00'],
                                  },
                                ] as const
                              ).map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => onUpdateDepartureTimes(route.id, [...preset.times])}
                                  className="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
                                >
                                  {preset.label}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => onUpdateDepartureTimes(route.id, [])}
                                className="px-2 py-1 rounded-md border border-red-200 bg-white text-[#B91C1C] hover:bg-red-50 font-medium"
                              >
                                Kosongkan
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                );
              })}
              {filteredRoutes.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-slate-500">
                    <div>Tidak ada rute yang cocok dengan filter atau pencarian Anda.</div>
                    <button
                      type="button"
                      onClick={() => {
                        setOnlyMyBusRoutes(false);
                        setIslandFilter('Semua');
                        setRoadTypeFilter('semua');
                        setQuery('');
                      }}
                      className="mt-2.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985]"
                    >
                      Tampilkan Semua ({allRoutes.length} Rute)
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!onlyMyBusRoutes && !query.trim() && filteredRoutes.length > visibleRoutes.length && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 tabular-nums">
              Menampilkan <strong>{visibleRoutes.length}</strong> dari{' '}
              <strong>{filteredRoutes.length}</strong> rute (Rute Bus Saya &amp; Pool Cabang
              selalu paling atas)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 24)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-100"
              >
                Muat 24 Lagi
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredRoutes.length)}
                className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white font-semibold hover:bg-[#075985]"
              >
                Tampilkan Semua ({filteredRoutes.length})
              </button>
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
});
