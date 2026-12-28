import { memo, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  Bus as BusIcon,
  Check,
  Coffee,
  Droplets,
  Eye,
  Fuel,
  Gauge,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tv,
  Volume2,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  ACCESSORY_PRICES,
  BUS_WASH_COST,
  CHASSIS_SPECS,
  ENGINE_TIERS,
  FUEL_TANK_TIERS,
  LIVERY_PRESETS,
  ONBOARD_SERVICE_ORDER,
  ONBOARD_SERVICES,
  RIM_PRESETS,
  SUSPENSION_TIERS,
} from '../game/constants';
import { playBasuriHorn, playBusHorn } from '../game/audio';
import {
  AUTO_REPAIR_MAX_THRESHOLD,
  AUTO_REPAIR_MIN_THRESHOLD,
  DEFAULT_AUTO_REPAIR_THRESHOLD,
  computeBusStats,
  formatRupiah,
  getBusLiveLocation,
  getRouteById,
  getServicePartCost,
  isBusAtTerminal,
} from '../game/engine';
import { Bus, GameStateSnapshot, OnboardServiceKey, ServicePart } from '../game/types';
import { BusSchematicSvg } from './BusSchematicSvg';
import type { AccessoryKind } from './FleetWorkshopView';

interface WorkshopViewProps {
  state: GameStateSnapshot;
  selectedBusId: string | null;
  onSelectBus: (busId: string) => void;
  onWatchBus: (busId: string) => void;
  onUpgradeBus: (busId: string, kind: 'engine' | 'fuelTank' | 'suspension') => void;
  onServiceBus: (busId: string, part?: ServicePart) => void;
  onRefuelBus: (busId: string) => void;
  onWashBus: (busId: string) => void;
  onUpdateLivery: (busId: string, baseColor: string, stripeColor: string) => void;
  onUpdateRimColor: (busId: string, rimColor: string) => void;
  onBuyAccessory: (busId: string, kind: AccessoryKind) => void;
  onBuyService?: (busId: string, serviceKey: OnboardServiceKey) => void;
  onToggleService?: (busId: string, serviceKey: OnboardServiceKey) => void;
  onRecallToTerminal: (busId: string) => void;
  onUpdateAutoRepair: (enabled: boolean, threshold: number) => void;
  onGoToDealer: () => void;
}

export const WorkshopView = memo(function WorkshopView({
  state,
  selectedBusId,
  onSelectBus,
  onWatchBus,
  onUpgradeBus,
  onServiceBus,
  onRefuelBus,
  onWashBus,
  onUpdateLivery,
  onUpdateRimColor,
  onBuyAccessory,
  onBuyService,
  onToggleService,
  onRecallToTerminal,
  onUpdateAutoRepair,
  onGoToDealer,
}: WorkshopViewProps) {
  const [highlightPart, setHighlightPart] = useState<'engine' | 'fuelTank' | 'suspension' | null>(
    null
  );

  const activeBus: Bus | undefined = useMemo(() => {
    return state.buses.find((b) => b.id === selectedBusId) ?? state.buses[0];
  }, [state.buses, selectedBusId]);

  const terminalCount = state.buses.filter((b) => isBusAtTerminal(b)).length;
  const onRoadCount = state.buses.length - terminalCount;
  const autoRepairEnabled = Boolean(state.autoRepairEnabled);
  const autoRepairThreshold = state.autoRepairThreshold ?? DEFAULT_AUTO_REPAIR_THRESHOLD;
  const busesDueForAutoRepair = state.buses.filter(
    (b) => Math.round(b.condition) <= autoRepairThreshold && b.status !== 'perbaikan'
  ).length;
  const AUTO_REPAIR_PRESETS = [35, 50, 65, 80];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#0B192C] text-white px-5 py-3.5 border border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight">Bengkel &amp; Upgrade</h2>
          <p className="text-[11.5px] text-slate-300 mt-0.5">
            Upgrade mesin, tangki BBM, suspensi, servis komponen, cuci bus, dan variasi khusus untuk unit di terminal.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium tabular-nums shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-200 border border-emerald-400/25">
            {terminalCount} di terminal
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white/[0.08] text-slate-200 border border-white/10">
            {onRoadCount} di jalan
          </span>
        </div>
      </div>

      {/* Panel Pengaturan Auto-Perbaiki */}
      <div
        className={`rounded-2xl border px-4 py-3.5 transition-colors shadow-xs ${
          autoRepairEnabled
            ? 'bg-emerald-50/70 border-emerald-200/90'
            : 'bg-white border-slate-200/80'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                autoRepairEnabled
                  ? 'bg-emerald-100 text-[#15803D] border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-900">Auto-Perbaiki Bengkel</h3>
                <span
                  className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border tabular-nums ${
                    autoRepairEnabled
                      ? 'bg-white text-[#15803D] border-emerald-300'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {autoRepairEnabled ? `Aktif · ≤ ${autoRepairThreshold}%` : 'Nonaktif'}
                </span>
              </div>
              <p className="text-[11.5px] text-slate-600 mt-0.5 leading-relaxed">
                Otomatis melakukan servis penuh saat unit tiba atau standby di terminal dengan
                kondisi di bawah atau sama dengan batas yang diatur (bila kas mencukupi).
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoRepairEnabled}
            onClick={() => onUpdateAutoRepair(!autoRepairEnabled, autoRepairThreshold)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              autoRepairEnabled
                ? 'bg-[#15803D] text-white border-[#15803D] hover:bg-emerald-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoRepairEnabled ? 'bg-white' : 'bg-slate-400'
              }`}
            />
            {autoRepairEnabled ? 'Matikan Auto-Perbaiki' : 'Aktifkan Auto-Perbaiki'}
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <label
              htmlFor="auto-repair-threshold"
              className="text-xs font-medium text-slate-700 whitespace-nowrap"
            >
              Batas Kondisi
            </label>
            <input
              id="auto-repair-threshold"
              type="range"
              min={AUTO_REPAIR_MIN_THRESHOLD}
              max={AUTO_REPAIR_MAX_THRESHOLD}
              step={5}
              value={autoRepairThreshold}
              onChange={(e) => onUpdateAutoRepair(autoRepairEnabled, Number(e.target.value))}
              className="flex-1 accent-[#0369A1] cursor-pointer"
            />
            <span className="font-mono text-xs font-bold text-slate-900 bg-white border border-slate-200 px-2 py-1 rounded-md min-w-[54px] text-center tabular-nums">
              {autoRepairThreshold}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {AUTO_REPAIR_PRESETS.map((preset) => {
              const isSelected = autoRepairThreshold === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateAutoRepair(autoRepairEnabled, preset)}
                  className={`px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md border transition-colors tabular-nums ${
                    isSelected
                      ? 'bg-[#0369A1] text-white border-[#0369A1]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {preset}%
                </button>
              );
            })}
          </div>

          {state.buses.length > 0 && (
            <span
              className={`text-[11px] font-semibold whitespace-nowrap tabular-nums ${
                busesDueForAutoRepair > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
              }`}
            >
              {busesDueForAutoRepair > 0
                ? `${busesDueForAutoRepair} unit ≤ ${autoRepairThreshold}%`
                : `Semua unit > ${autoRepairThreshold}%`}
            </span>
          )}
        </div>
      </div>

      {state.buses.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Belum Ada Unit di Bengkel</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Beli unit bus pertama Anda terlebih dahulu di Dealer Armada Baru untuk mulai melakukan
            upgrade, servis komponen, dan pemasangan aksesoris.
          </p>
          <button
            type="button"
            onClick={onGoToDealer}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#0369A1] text-white hover:bg-[#075985]"
          >
            Buka Dealer Armada Baru
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Daftar Unit Kiri */}
          <div className="lg:col-span-3 surface-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">Pilih Unit</span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {terminalCount}/{state.buses.length} di terminal
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {state.buses.map((bus) => {
                const isSelected = activeBus?.id === bus.id;
                const atTerminal = isBusAtTerminal(bus);
                const cond = Math.round(bus.condition);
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
                          <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                            {bus.hullNumber} · {bus.name}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 mt-1 text-[10.5px] tabular-nums">
                          <span
                            className={`font-semibold px-1.5 py-0.5 rounded border ${
                              atTerminal
                                ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                                : 'bg-amber-50 text-[#B45309] border-amber-200'
                            }`}
                          >
                            {atTerminal
                              ? bus.status === 'perbaikan'
                                ? 'Di Bengkel'
                                : 'Di Terminal'
                              : 'Di Jalan'}
                          </span>
                          <span
                            className={`font-mono font-medium ${
                              cond < 45
                                ? 'text-[#B91C1C]'
                                : cond < 70
                                ? 'text-[#B45309]'
                                : 'text-slate-600'
                            }`}
                          >
                            Kond. {cond}%
                            {autoRepairEnabled &&
                            cond <= autoRepairThreshold &&
                            bus.status !== 'perbaikan'
                              ? ' · Auto'
                              : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel Bengkel Kanan */}
          {activeBus && (
            <div className="lg:col-span-9 space-y-4">
              {(() => {
                const stats = computeBusStats(activeBus);
                const atTerminal = isBusAtTerminal(activeBus);
                const isRepairing = activeBus.status === 'perbaikan';
                const route = getRouteById(activeBus.routeId, state.customRoutes);
                const liveLoc = getBusLiveLocation(activeBus, route);

                const fuelPct = Math.round((activeBus.fuelLiters / stats.tankCapacityLiters) * 100);
                const condPct = Math.round(activeBus.condition);
                const engineNext =
                  activeBus.upgrades.engine < 5 ? ENGINE_TIERS[activeBus.upgrades.engine] : null;
                const tankNext =
                  activeBus.upgrades.fuelTank < 5
                    ? FUEL_TANK_TIERS[activeBus.upgrades.fuelTank]
                    : null;
                const suspNext =
                  activeBus.upgrades.suspension < 5
                    ? SUSPENSION_TIERS[activeBus.upgrades.suspension]
                    : null;

                const serviceCost = getServicePartCost(activeBus, 'all');
                const refuelNeeded = Math.max(0, stats.tankCapacityLiters - activeBus.fuelLiters);
                const refuelCost = Math.round(refuelNeeded * state.dieselPricePerLiter);

                const upgradeCards = [
                  {
                    kind: 'engine' as const,
                    title: 'Mesin & Transmisi',
                    icon: Zap,
                    level: activeBus.upgrades.engine,
                    currentTier: ENGINE_TIERS[activeBus.upgrades.engine - 1],
                    nextTier: engineNext,
                    metricLabel: 'Kecepatan jelajah',
                    metricValue: `${stats.maxSpeedKmh} km/j`,
                    nextPreview: engineNext
                      ? `${computeBusStats({
                          ...activeBus,
                          upgrades: { ...activeBus.upgrades, engine: activeBus.upgrades.engine + 1 },
                        }).maxSpeedKmh} km/j`
                      : null,
                    subNote: 'Meningkatkan akselerasi tanjakan & ketepatan waktu.',
                  },
                  {
                    kind: 'fuelTank' as const,
                    title: 'Tangki BBM & Efisiensi',
                    icon: Fuel,
                    level: activeBus.upgrades.fuelTank,
                    currentTier: FUEL_TANK_TIERS[activeBus.upgrades.fuelTank - 1],
                    nextTier: tankNext,
                    metricLabel: 'Kapasitas · Jarak aman',
                    metricValue: `${stats.tankCapacityLiters} L · ${stats.maxRangeKm} km`,
                    nextPreview: tankNext
                      ? `${
                          computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              fuelTank: activeBus.upgrades.fuelTank + 1,
                            },
                          }).tankCapacityLiters
                        } L · ${
                          computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              fuelTank: activeBus.upgrades.fuelTank + 1,
                            },
                          }).maxRangeKm
                        } km`
                      : null,
                    subNote: `Konsumsi aktual: ${stats.fuelPerKm.toFixed(2)} L/km solar.`,
                  },
                  {
                    kind: 'suspension' as const,
                    title: 'Suspensi & Kaki-Kaki',
                    icon: ShieldCheck,
                    level: activeBus.upgrades.suspension,
                    currentTier: SUSPENSION_TIERS[activeBus.upgrades.suspension - 1],
                    nextTier: suspNext,
                    metricLabel: 'Kenyamanan · Keausan',
                    metricValue: `${stats.comfort}/100 · -${Math.round((1 - stats.wearResistance) * 100)}%`,
                    nextPreview: suspNext
                      ? (() => {
                          const nx = computeBusStats({
                            ...activeBus,
                            upgrades: {
                              ...activeBus.upgrades,
                              suspension: activeBus.upgrades.suspension + 1,
                            },
                          });
                          return `${nx.comfort}/100 · -${Math.round((1 - nx.wearResistance) * 100)}%`;
                        })()
                      : null,
                    subNote: 'Meredam keausan di lintas pegunungan Sumatera & Sulawesi.',
                  },
                ];

                return (
                  <>
                    {/* Peringatan jika bus masih beroperasi di luar terminal */}
                    {!atTerminal && (
                      <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                          <div className="text-xs text-amber-950 leading-relaxed">
                            <strong>{activeBus.hullNumber} sedang beroperasi di luar terminal</strong>{' '}
                            ({liveLoc.statusTag} · {liveLoc.landmark}). Bus harus kembali berada di
                            terminal sebelum dapat di-upgrade, diservis, dicuci, dicat, atau dipasang
                            aksesoris.
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onWatchBus(activeBus.id)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-300 bg-white text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                          >
                            Lihat di Jalan
                          </button>
                          <button
                            type="button"
                            onClick={() => onRecallToTerminal(activeBus.id)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#B45309] text-white hover:bg-amber-800 whitespace-nowrap"
                          >
                            Tarik ke Terminal
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Kartu Skema Bus & Aksi Bengkel */}
                    <div className="surface-card rounded-2xl p-4 space-y-4">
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
                              {atTerminal
                                ? isRepairing
                                  ? 'Sedang Diservis di Bengkel'
                                  : 'Siap di Terminal'
                                : 'Di Luar Terminal'}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">{activeBus.name}</h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onWatchBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Lihat Bus
                          </button>
                          <button
                            type="button"
                            disabled={refuelNeeded < 5 || state.cash < refuelCost}
                            onClick={() => onRefuelBus(activeBus.id)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Isi Solar ({formatRupiah(refuelCost, true)})
                          </button>
                          <button
                            type="button"
                            disabled={
                              !atTerminal ||
                              activeBus.cleanliness >= 96 ||
                              state.cash < BUS_WASH_COST
                            }
                            onClick={() => onWashBus(activeBus.id)}
                            title={!atTerminal ? 'Tarik bus ke terminal terlebih dahulu' : undefined}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-[#E0F2FE] hover:border-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                            Cuci ({formatRupiah(BUS_WASH_COST, true)})
                          </button>
                          <button
                            type="button"
                            disabled={
                              !atTerminal ||
                              condPct >= 97 ||
                              isRepairing ||
                              state.cash < serviceCost
                            }
                            onClick={() => onServiceBus(activeBus.id)}
                            title={!atTerminal ? 'Tarik bus ke terminal terlebih dahulu' : undefined}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            Servis Penuh ({formatRupiah(serviceCost, true)})
                          </button>
                        </div>
                      </div>

                      {/* Foto Studio Bus Asli + Skema Teknis Upgrade */}
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
                        <div className="xl:col-span-5 rounded-lg overflow-hidden border border-slate-200 bg-[#F4F6F9] flex flex-col">
                          <img
                            src={CHASSIS_SPECS[activeBus.chassisId].imageUrl}
                            alt={CHASSIS_SPECS[activeBus.chassisId].name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full min-h-[160px] object-cover block flex-1"
                          />
                          <div
                            className="h-2 w-full"
                            style={{
                              background: `linear-gradient(90deg, ${activeBus.liveryColor} 65%, ${activeBus.liveryStripe} 65%)`,
                            }}
                          />
                        </div>
                        <div className="xl:col-span-7 flex items-center">
                          <BusSchematicSvg
                            chassisId={activeBus.chassisId}
                            liveryColor={activeBus.liveryColor}
                            liveryStripe={activeBus.liveryStripe}
                            hullNumber={activeBus.hullNumber}
                            upgrades={activeBus.upgrades}
                            highlightPart={highlightPart}
                          />
                        </div>
                      </div>

                      {/* Strip Spesifikasi Real-Time */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-100 text-xs tabular-nums">
                        <div>
                          <div className="text-slate-500">Kapasitas &amp; Kelas</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {stats.seats} kursi · {stats.comfort}/100
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kecepatan Maks</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {stats.maxSpeedKmh} km/j
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Sisa BBM</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {Math.round(activeBus.fuelLiters)}/{stats.tankCapacityLiters} L ({fuelPct}%)
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kondisi Fisik</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                            <Gauge className="w-3.5 h-3.5 text-slate-400" />
                            {condPct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Kebersihan</div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                            <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                            {Math.round(activeBus.cleanliness)}%
                          </div>
                        </div>
                      </div>

                      {/* Servis Komponen (Ban, Rem, Oli) */}
                      <div className="pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">Servis Per Komponen</span>
                          {!atTerminal && (
                            <span className="text-[11px] font-medium text-[#B45309]">
                              Tersedia saat unit berada di terminal
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {(
                            [
                              { key: 'tires' as const, label: 'Ban', val: activeBus.components.tires },
                              { key: 'brakes' as const, label: 'Rem', val: activeBus.components.brakes },
                              { key: 'oil' as const, label: 'Oli Mesin', val: activeBus.components.oil },
                            ]
                          ).map((part) => {
                            const pct = Math.round(part.val);
                            const pCost = getServicePartCost(activeBus, part.key);
                            return (
                              <div
                                key={part.key}
                                className="border border-slate-200 rounded-lg p-3 flex flex-col justify-between gap-2 bg-slate-50/50"
                              >
                                <div>
                                  <div className="flex justify-between text-xs tabular-nums">
                                    <span className="font-medium text-slate-700">{part.label}</span>
                                    <span
                                      className={`font-mono font-semibold ${
                                        pct < 35
                                          ? 'text-[#B91C1C]'
                                          : pct < 60
                                          ? 'text-[#B45309]'
                                          : 'text-[#15803D]'
                                      }`}
                                    >
                                      {pct}%
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                                    <div
                                      className={`h-full ${
                                        pct < 35
                                          ? 'bg-[#B91C1C]'
                                          : pct < 60
                                          ? 'bg-[#D97706]'
                                          : 'bg-[#15803D]'
                                      }`}
                                      style={{ width: `${Math.min(100, pct)}%` }}
                                    />
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={!atTerminal || pct >= 96 || state.cash < pCost}
                                  onClick={() => onServiceBus(activeBus.id, part.key)}
                                  className="w-full py-1.5 px-2 text-[11px] font-semibold rounded border border-slate-200 bg-white text-slate-700 hover:bg-[#E0F2FE] hover:border-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                                >
                                  {!atTerminal
                                    ? 'Harus di Terminal'
                                    : pct >= 96
                                    ? 'Prima'
                                    : `Servis ${formatRupiah(pCost, true)}`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 3 Pilar Upgrade Teknis */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {upgradeCards.map((u) => {
                        const Icon = u.icon;
                        const isMax = !u.nextTier;
                        const cantAfford = u.nextTier ? state.cash < u.nextTier.cost : false;

                        return (
                          <div
                            key={u.kind}
                            onMouseEnter={() => setHighlightPart(u.kind)}
                            onMouseLeave={() => setHighlightPart(null)}
                            className={`bg-white border rounded-2xl p-4 flex flex-col justify-between transition-colors ${
                              !atTerminal
                                ? 'border-slate-200/80 opacity-90'
                                : 'border-slate-200/80 hover:border-[#0369A1]/50'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                                  <Icon className="w-4 h-4 text-[#0369A1]" />
                                  {u.title}
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#0369A1] tabular-nums">
                                  Lv.{u.level}/5
                                </span>
                              </div>

                              <div className="grid grid-cols-5 gap-1 mt-2.5">
                                {[1, 2, 3, 4, 5].map((lv) => (
                                  <div
                                    key={lv}
                                    className={`h-1.5 rounded-full ${
                                      lv <= u.level ? 'bg-[#0369A1]' : 'bg-slate-200'
                                    }`}
                                  />
                                ))}
                              </div>

                              <div className="text-xs font-medium text-slate-800 mt-3">
                                {u.currentTier.label}
                              </div>
                              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {u.subNote}
                              </p>

                              <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs tabular-nums">
                                <div className="text-slate-500">{u.metricLabel}</div>
                                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                                  {u.metricValue}
                                  {u.nextPreview && (
                                    <span className="text-[#15803D] font-medium">
                                      {' '}
                                      → {u.nextPreview}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="mt-4">
                              {isMax ? (
                                <div className="w-full py-2 text-center text-xs font-semibold text-[#15803D] bg-slate-50 border border-slate-200 rounded-lg">
                                  Level Maksimal
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!atTerminal || cantAfford}
                                  onClick={() => onUpgradeBus(activeBus.id, u.kind)}
                                  className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors tabular-nums"
                                >
                                  {!atTerminal
                                    ? 'Harus di Terminal untuk Upgrade'
                                    : `Upgrade ke Lv.${u.level + 1} · ${formatRupiah(u.nextTier!.cost, true)}`}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Layanan & Fasilitas Kabin (WiFi, Snack, USB, Hiburan, Selimut, Toilet) */}
                    {(() => {
                      const serviceIcons: Record<OnboardServiceKey, typeof Wifi> = {
                        wifi: Wifi,
                        powerOutlet: Zap,
                        snackWater: Coffee,
                        entertainment: Tv,
                        blanketPillow: BedDouble,
                        toilet: Bath,
                      };
                      const activeComfortTotal = ONBOARD_SERVICE_ORDER.reduce(
                        (sum, k) =>
                          activeBus.services?.[k] === true
                            ? sum + ONBOARD_SERVICES[k].comfortBonus
                            : sum,
                        0
                      );
                      const activeUpkeepTotal = ONBOARD_SERVICE_ORDER.reduce(
                        (sum, k) =>
                          activeBus.services?.[k] === true
                            ? sum + ONBOARD_SERVICES[k].dailyUpkeep
                            : sum,
                        0
                      );
                      return (
                        <div className="surface-card rounded-2xl p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                                <Wifi className="w-4 h-4 text-[#0369A1]" />
                                Layanan &amp; Fasilitas Kabin
                              </h4>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Tambahkan layanan dalam bus seperti WiFi, snack, dan hiburan untuk meningkatkan kenyamanan &amp; minat penumpang.
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums shrink-0">
                              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-[#15803D] border border-emerald-200 font-semibold">
                                +{activeComfortTotal} Nyaman
                              </span>
                              {activeUpkeepTotal > 0 && (
                                <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                                  {formatRupiah(activeUpkeepTotal, true)}/hari
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {ONBOARD_SERVICE_ORDER.map((key) => {
                              const svc = ONBOARD_SERVICES[key];
                              const Icon = serviceIcons[key];
                              const stateVal = activeBus.services?.[key];
                              const installed = stateVal !== undefined;
                              const enabled = stateVal === true;
                              const cantAfford = state.cash < svc.installCost;

                              return (
                                <div
                                  key={key}
                                  className={`border rounded-xl p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                                    enabled
                                      ? 'border-emerald-300/80 bg-emerald-50/40'
                                      : installed
                                      ? 'border-slate-300 bg-slate-50/70'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <div className="space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div
                                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                                            enabled
                                              ? 'bg-emerald-100 text-[#15803D] border-emerald-200'
                                              : 'bg-slate-100 text-slate-600 border-slate-200'
                                          }`}
                                        >
                                          <Icon className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-xs font-semibold text-slate-900 truncate">
                                            {svc.label}
                                          </div>
                                          <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                                            Ops {formatRupiah(svc.dailyUpkeep, true)}/hari
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                    <p className="text-[10.5px] text-slate-600 leading-relaxed">
                                      {svc.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono tabular-nums">
                                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-[#0369A1] border border-sky-200 font-semibold">
                                        +{svc.comfortBonus} Nyaman
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                        +{Math.round(svc.appealBonus * 100)}% Minat
                                      </span>
                                    </div>
                                  </div>

                                  {installed ? (
                                    <button
                                      type="button"
                                      onClick={() => onToggleService?.(activeBus.id, key)}
                                      className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors flex items-center justify-center gap-1.5 ${
                                        enabled
                                          ? 'bg-white border-emerald-300 text-[#15803D] hover:bg-emerald-50'
                                          : 'bg-slate-200/80 border-slate-300 text-slate-700 hover:bg-slate-200'
                                      }`}
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      {enabled ? 'Aktif (Klik Nonaktifkan)' : 'Nonaktif (Klik Aktifkan)'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!atTerminal || cantAfford}
                                      onClick={() => onBuyService?.(activeBus.id, key)}
                                      className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-[#0B192C] text-white hover:bg-[#0369A1] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed tabular-nums transition-colors"
                                    >
                                      {!atTerminal
                                        ? 'Harus di Terminal'
                                        : `Pasang · ${formatRupiah(svc.installCost, true)}`}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Aksesoris Khas Indonesia */}
                    <div className="surface-card rounded-2xl p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-[#0369A1]" />
                            Aksesoris &amp; Variasi Bus Indonesia
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Pasang variasi khas bus Indonesia saat unit berada di terminal.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            activeBus.hornStyle === 'basuri'
                              ? playBasuriHorn(state.soundEnabled)
                              : playBusHorn(state.soundEnabled)
                          }
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#0369A1]" />
                          Tes {activeBus.hornStyle === 'basuri' ? 'Basuri' : 'Klakson'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {(
                          [
                            {
                              kind: 'strobo' as const,
                              title: 'Lampu Strobo LED',
                              desc: 'Strip LED running wave di kaca depan saat siang & malam.',
                              installed: activeBus.hasStrobo,
                              price: ACCESSORY_PRICES.strobo,
                            },
                            {
                              kind: 'wingSpoiler' as const,
                              title: 'Wing Spoiler',
                              desc: 'Sayap atap belakang sporty khas karoseri pariwisata.',
                              installed: activeBus.hasWingSpoiler,
                              price: ACCESSORY_PRICES.wingSpoiler,
                            },
                            {
                              kind: 'uprightExhaust' as const,
                              title: 'Knalpot Tegak Krom',
                              desc: 'Sepasang pipa knalpot tegak mengilap di buritan bus.',
                              installed: activeBus.hasUprightExhaust,
                              price: ACCESSORY_PRICES.uprightExhaust,
                            },
                            {
                              kind: 'basuriHorn' as const,
                              title: 'Klakson Basuri',
                              desc: 'Klakson angin telolet 6 nada yang bisa langsung diuji suaranya di sini.',
                              installed: activeBus.hornStyle === 'basuri',
                              price: ACCESSORY_PRICES.basuriHorn,
                            },
                          ]
                        ).map((acc) => {
                          const cantAfford = state.cash < acc.price;
                          return (
                            <div
                              key={acc.kind}
                              className={`border rounded-lg p-3.5 flex flex-col justify-between gap-3 ${
                                acc.installed
                                  ? 'border-[#0369A1]/40 bg-[#E0F2FE]/25'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div>
                                <div className="text-xs font-semibold text-slate-900">
                                  {acc.title}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                  {acc.desc}
                                </p>
                              </div>
                              {acc.installed ? (
                                <div className="py-1.5 px-2.5 rounded-md bg-white border border-[#0369A1]/30 text-[11px] font-semibold text-[#0369A1] flex items-center justify-center gap-1">
                                  <Check className="w-3.5 h-3.5" /> Terpasang
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!atTerminal || cantAfford}
                                  onClick={() => onBuyAccessory(activeBus.id, acc.kind)}
                                  className="w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed tabular-nums"
                                >
                                  {!atTerminal
                                    ? 'Harus di Terminal'
                                    : `Pasang · ${formatRupiah(acc.price, true)}`}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pengecatan Livery & Warna Velg */}
                    <div className="surface-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-semibold text-slate-900">Cat Livery Bodi</h4>
                          {!atTerminal && (
                            <span className="text-[10.5px] font-medium text-[#B45309]">
                              Harus di terminal
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {LIVERY_PRESETS.map((preset) => {
                            const active = activeBus.liveryColor === preset.base;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={!atTerminal}
                                onClick={() =>
                                  onUpdateLivery(activeBus.id, preset.base, preset.stripe)
                                }
                                title={preset.name}
                                aria-label={`Pilih livery ${preset.name}`}
                                className={`w-8 h-8 rounded-md border transition-transform disabled:opacity-45 disabled:cursor-not-allowed ${
                                  active
                                    ? 'border-slate-900 scale-110 ring-2 ring-[#0369A1]/40'
                                    : 'border-slate-300 hover:scale-105'
                                }`}
                                style={{
                                  background: `linear-gradient(135deg, ${preset.base} 65%, ${preset.stripe} 65%)`,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            Warna Velg Alloy (Gratis)
                          </h4>
                          {!atTerminal && (
                            <span className="text-[10.5px] font-medium text-[#B45309]">
                              Harus di terminal
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {RIM_PRESETS.map((rim) => {
                            const active =
                              activeBus.rimColor.toLowerCase() === rim.hex.toLowerCase();
                            return (
                              <button
                                key={rim.id}
                                type="button"
                                disabled={!atTerminal}
                                onClick={() => onUpdateRimColor(activeBus.id, rim.hex)}
                                className={`px-2.5 py-1.5 text-[11px] rounded-md border flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                                  active
                                    ? 'border-[#0369A1] bg-[#E0F2FE]/60 text-slate-900 font-semibold'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <span
                                  className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                  style={{ backgroundColor: rim.hex }}
                                />
                                {rim.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
