import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  MapPin,
  Users,
  XCircle,
} from 'lucide-react';
import { BUS_TIER_LABELS, CHASSIS_SPECS } from '../game/constants';
import {
  busMeetsTier,
  formatEta,
  formatRupiah,
  getCityById,
  isBusAtTerminal,
} from '../game/engine';
import { CharterCategory, CharterContract, GameStateSnapshot } from '../game/types';

interface CharterContractsPanelProps {
  state: GameStateSnapshot;
  onAcceptCharter: (contractId: string, busId: string) => void;
  onCancelCharter: (contractId: string) => void;
}

const CATEGORY_LABEL: Record<CharterCategory, string> = {
  study_tour: 'Study Tour',
  ziarah: 'Ziarah',
  wisata: 'Wisata',
  pernikahan: 'Pernikahan',
  korporat: 'Korporat',
  konferensi: 'Konferensi',
};

const TIER_BADGE: Record<'ekonomi' | 'menengah' | 'eksekutif', string> = {
  ekonomi: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  menengah: 'bg-sky-50 text-sky-700 border-sky-200',
  eksekutif: 'bg-amber-50 text-amber-800 border-amber-200',
};

export function CharterContractsPanel({
  state,
  onAcceptCharter,
  onCancelCharter,
}: CharterContractsPanelProps) {
  const [selectedBusByContract, setSelectedBusByContract] = useState<Record<string, string>>({});
  const [tierFilter, setTierFilter] = useState<'semua' | 'ekonomi' | 'menengah' | 'eksekutif'>(
    'semua'
  );

  const contracts: CharterContract[] = useMemo(
    () => state.charterContracts ?? [],
    [state.charterContracts]
  );

  const activeContracts = useMemo(
    () => contracts.filter((c) => c.status === 'active'),
    [contracts]
  );
  const openContracts = useMemo(
    () =>
      contracts
        .filter((c) => c.status === 'open' && c.expiresDay >= state.day)
        .filter((c) => tierFilter === 'semua' || c.requiredTier === tierFilter),
    [contracts, state.day, tierFilter]
  );
  const completedContracts = useMemo(
    () => contracts.filter((c) => c.status === 'completed').slice(-6).reverse(),
    [contracts]
  );

  const availableBuses = useMemo(
    () => state.buses.filter((b) => isBusAtTerminal(b) && !b.activeCharterId),
    [state.buses]
  );

  const activePayoutTotal = activeContracts.reduce((sum, c) => sum + c.payout, 0);

  return (
    <div className="space-y-4">
      {/* Ringkasan KPI Carter */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
        <div className="surface-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Tawaran Terbuka</div>
          <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
            {contracts.filter((c) => c.status === 'open' && c.expiresDay >= state.day).length}
          </div>
          <div className="text-[10.5px] text-slate-500">Reset tiap pukul 00:00</div>
        </div>
        <div className="surface-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Sedang Berjalan</div>
          <div className="text-xl font-bold font-mono text-[#0369A1] mt-0.5">
            {activeContracts.length}
          </div>
          <div className="text-[10.5px] text-slate-500">
            Potensi +{formatRupiah(activePayoutTotal, true)}
          </div>
        </div>
        <div className="surface-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Selesai</div>
          <div className="text-xl font-bold font-mono text-[#15803D] mt-0.5">
            {contracts.filter((c) => c.status === 'completed').length}
          </div>
          <div className="text-[10.5px] text-slate-500">Kontrak tuntas</div>
        </div>
        <div className="surface-card rounded-2xl p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Unit Siap Terminal</div>
          <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
            {availableBuses.length}
          </div>
          <div className="text-[10.5px] text-slate-500">Siap ambil carter</div>
        </div>
      </div>

      {/* Kontrak Aktif */}
      {activeContracts.length > 0 && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-sky-50/70 border-b border-sky-200/70 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0369A1]" />
              Carter Sedang Berjalan ({activeContracts.length})
            </h3>
            <span className="text-[11px] text-slate-600">
              Bus otomatis kembali ke jadwal reguler setelah tiba
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {activeContracts.map((contract) => {
              const bus = state.buses.find((b) => b.id === contract.assignedBusId);
              const origin = getCityById(contract.originCityId)?.name ?? contract.originCityId;
              const dest = getCityById(contract.destCityId)?.name ?? contract.destCityId;
              const pct = Math.max(0, Math.min(100, Math.round((bus?.progress ?? 0) * 100)));
              return (
                <div key={contract.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-sky-100 text-[#0369A1] border border-sky-200">
                        {CATEGORY_LABEL[contract.category]}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {contract.title}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 tabular-nums">
                      <span className="font-semibold text-slate-800">
                        {bus ? `${bus.hullNumber} · ${bus.name}` : 'Unit dilepas'}
                      </span>
                      <span>
                        {origin} → {dest} ({contract.distanceKm} km)
                      </span>
                      <span>{contract.passengers} pnp</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden max-w-md">
                        <div
                          className="h-full bg-[#0369A1] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-[#0369A1] tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <div className="text-right">
                      <div className="text-[10.5px] text-slate-500">Bayaran Kontrak</div>
                      <div className="text-sm font-bold font-mono text-[#15803D]">
                        +{formatRupiah(contract.payout, true)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelCharter(contract.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-100 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                      title={`Denda pembatalan ${formatRupiah(contract.penalty)}`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Batal (-{formatRupiah(contract.penalty, true)})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Daftar Tawaran Carter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-600">
          Kontrak carter <strong>tanpa komisi agen (0%)</strong> — bayaran jauh lebih tinggi dibanding tiket reguler untuk jarak yang sama.
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl text-[11px]">
          {(['semua', 'ekonomi', 'menengah', 'eksekutif'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap ${
                tierFilter === tier
                  ? 'bg-white text-[#0B192C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tier === 'semua' ? 'Semua Kelas' : BUS_TIER_LABELS[tier]}
            </button>
          ))}
        </div>
      </div>

      {openContracts.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-xs text-slate-500">
          Tidak ada tawaran kontrak carter untuk filter kelas ini hari ini. Penawaran baru akan muncul saat pergantian hari pukul 00:00.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {openContracts.map((contract) => {
            const origin = getCityById(contract.originCityId)?.name ?? contract.originCityId;
            const dest = getCityById(contract.destCityId)?.name ?? contract.destCityId;
            const eligibleBuses = availableBuses.filter((b) =>
              busMeetsTier(CHASSIS_SPECS[b.chassisId].tier, contract.requiredTier)
            );
            const pickedId =
              selectedBusByContract[contract.id] &&
              eligibleBuses.some((b) => b.id === selectedBusByContract[contract.id])
                ? selectedBusByContract[contract.id]
                : eligibleBuses[0]?.id ?? '';
            const pickedBus = eligibleBuses.find((b) => b.id === pickedId);
            const hasDriver = Boolean(pickedBus?.driverId);
            const daysLeft = Math.max(0, contract.expiresDay - state.day);

            return (
              <div
                key={contract.id}
                className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3 border border-slate-200/80"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {CATEGORY_LABEL[contract.category]}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${TIER_BADGE[contract.requiredTier]}`}
                        >
                          Min. {BUS_TIER_LABELS[contract.requiredTier]}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          {daysLeft === 0 ? 'Hari terakhir' : `Batas H${contract.expiresDay}`}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 leading-snug">
                        {contract.title}
                      </h4>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Briefcase className="w-3 h-3 shrink-0" />
                        <span>{contract.clientName}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-[10px] text-slate-500">Nilai Kontrak</div>
                      <div className="text-sm font-bold font-mono text-[#15803D]">
                        {formatRupiah(contract.payout, true)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2 tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> Rute
                      </div>
                      <div className="font-semibold text-slate-800 truncate">
                        {contract.distanceKm} km
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Durasi
                      </div>
                      <div className="font-semibold text-slate-800">
                        {formatEta(contract.durationMinutes)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Users className="w-3 h-3" /> Rombongan
                      </div>
                      <div className="font-semibold text-slate-800">
                        {contract.passengers} orang
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                    <span className="font-medium text-slate-800">{origin}</span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className="font-medium text-slate-800">{dest}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-[10.5px] text-slate-500 tabular-nums">
                      Denda batal {formatRupiah(contract.penalty, true)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  {eligibleBuses.length > 0 ? (
                    <>
                      <select
                        value={pickedId}
                        onChange={(e) =>
                          setSelectedBusByContract((prev) => ({
                            ...prev,
                            [contract.id]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-lg text-slate-800 focus:border-[#0369A1]"
                      >
                        {eligibleBuses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.hullNumber} · {b.name} ({BUS_TIER_LABELS[CHASSIS_SPECS[b.chassisId].tier]}
                            {b.driverId ? '' : ' — tanpa sopir'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!pickedId || !hasDriver}
                        onClick={() => pickedId && onAcceptCharter(contract.id, pickedId)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0B192C] text-white hover:bg-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        title={!hasDriver ? 'Tugaskan sopir terlebih dahulu ke bus ini' : undefined}
                      >
                        {hasDriver ? 'Terima & Berangkat' : 'Perlu Sopir'}
                      </button>
                    </>
                  ) : (
                    <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 w-full">
                      Butuh unit kelas {BUS_TIER_LABELS[contract.requiredTier]} (atau lebih tinggi) yang siap di terminal.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat Carter Selesai */}
      {completedContracts.length > 0 && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
            Kontrak Carter Selesai Terbaru
          </div>
          <div className="divide-y divide-slate-100 text-[11.5px] tabular-nums">
            {completedContracts.map((c) => (
              <div key={c.id} className="px-4 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-slate-800">{c.title}</span>
                  <span className="text-slate-500"> · {c.clientName}</span>
                </div>
                <span className="font-mono font-bold text-[#15803D] shrink-0">
                  +{formatRupiah(c.payout, true)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
