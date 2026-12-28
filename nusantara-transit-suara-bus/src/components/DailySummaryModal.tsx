import {
  AlertTriangle,
  Award,
  BarChart3,
  Bus as BusIcon,
  Minus,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  getCalendarDayInfo,
  ledgerOperatingExpense,
} from '../game/engine';
import { DailyLedger } from '../game/types';

interface DailySummaryModalProps {
  ledger: DailyLedger;
  previousNetOperatingProfit?: number;
  autoShowEnabled: boolean;
  onToggleAutoShow: (enabled: boolean) => void;
  onClose: () => void;
  onOpenFinance?: () => void;
}

export function DailySummaryModal({
  ledger,
  previousNetOperatingProfit,
  autoShowEnabled,
  onToggleAutoShow,
  onClose,
  onOpenFinance,
}: DailySummaryModalProps) {
  const cal = getCalendarDayInfo(ledger.day);
  const revenue = ledger.ticketRevenue + ledger.charterRevenue;
  const operatingExpense = ledgerOperatingExpense(ledger);
  const netProfit = revenue - operatingExpense;
  const deltaVsPrev =
    typeof previousNetOperatingProfit === 'number'
      ? netProfit - previousNetOperatingProfit
      : null;

  const status = netProfit > 0 ? 'LABA' : netProfit < 0 ? 'RUGI' : 'IMPAS';
  const statusTheme =
    status === 'LABA'
      ? {
          box: 'bg-emerald-50 border-emerald-200',
          badge: 'bg-[#15803D] text-white',
          value: 'text-[#15803D]',
          Icon: TrendingUp,
        }
      : status === 'RUGI'
      ? {
          box: 'bg-red-50 border-red-200',
          badge: 'bg-[#B91C1C] text-white',
          value: 'text-[#B91C1C]',
          Icon: TrendingDown,
        }
      : {
          box: 'bg-slate-50 border-slate-200',
          badge: 'bg-slate-600 text-white',
          value: 'text-slate-900',
          Icon: Minus,
        };
  const StatusIcon = statusTheme.Icon;

  const overheadExpense =
    (ledger.agentCommissionExpense ?? 0) +
    (ledger.crewAllowanceExpense ?? 0) +
    (ledger.maintenanceExpense ?? 0) +
    (ledger.loanInterestExpense ?? 0);
  const legalRecurringExpense =
    (ledger.legalExpense ?? 0) +
    (ledger.insuranceExpense ?? 0) +
    (ledger.rentExpense ?? 0) +
    (ledger.taxExpense ?? 0);
  const incidentCount = ledger.incidentCount ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-summary-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Navy */}
        <div className="bg-[#0B192C] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 id="daily-summary-title" className="text-sm font-bold tracking-tight">
                Laporan Tutup Hari · H{ledger.day}
              </h2>
              {cal.season !== 'normal' && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30 leading-none">
                  {cal.badgeLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              {cal.weekdayName}, {cal.shortDate} · Rekap operasional 24 jam penuh
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup laporan harian"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4 text-xs tabular-nums">
          {/* Headline Laba/Rugi */}
          <div className={`rounded-xl border p-3.5 ${statusTheme.box}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Laba Operasi Bersih
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold ${statusTheme.badge}`}
              >
                <StatusIcon className="w-3 h-3" />
                {status}
              </span>
            </div>
            <div className={`font-mono text-2xl font-bold tracking-tight mt-1 ${statusTheme.value}`}>
              {netProfit > 0 ? '+' : ''}
              {formatRupiah(netProfit)}
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                Masuk <strong className="font-mono text-[#15803D]">+{formatRupiah(revenue, true)}</strong>
                {' · '}
                Beban <strong className="font-mono text-slate-800">-{formatRupiah(operatingExpense, true)}</strong>
              </span>
              {deltaVsPrev !== null && (
                <span>
                  Vs H{ledger.day - 1}:{' '}
                  <strong
                    className={`font-mono ${
                      deltaVsPrev >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {deltaVsPrev >= 0 ? '+' : ''}
                    {formatRupiah(deltaVsPrev, true)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* 4 Metrik Cepat */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-500">
                <Users className="w-3 h-3 text-[#0369A1]" />
                <span>Trip / Pnp</span>
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 mt-1">
                {ledger.tripsCompleted} trip
              </div>
              <div className="text-[10.5px] text-slate-500">
                {ledger.passengersCarried.toLocaleString('id-ID')} pnp
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-500">
                <AlertTriangle className="w-3 h-3 text-[#B45309]" />
                <span>Insiden</span>
              </div>
              <div
                className={`font-mono text-sm font-bold mt-1 ${
                  incidentCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                }`}
              >
                {incidentCount} kejadian
              </div>
              <div className="text-[10.5px] text-slate-500">
                {ledger.incidentExpense > 0
                  ? `-${formatRupiah(ledger.incidentExpense, true)}`
                  : 'Aman lancar'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-500">
                <Star className="w-3 h-3 text-[#D97706]" />
                <span>Rating Hari</span>
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 mt-1">
                {typeof ledger.avgRating === 'number' ? `${ledger.avgRating.toFixed(1)}★` : '—'}
              </div>
              <div className="text-[10.5px] text-slate-500">
                {(ledger.reviewCount ?? 0) > 0
                  ? `${ledger.reviewCount} ulasan`
                  : 'Belum ada'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[10.5px] text-slate-500">
                <BusIcon className="w-3 h-3 text-[#0369A1]" />
                <span>Armada / Rep</span>
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 mt-1">
                {typeof ledger.fleetCount === 'number' ? `${ledger.fleetCount} bus` : '—'}
              </div>
              <div className="text-[10.5px] text-slate-500">
                {typeof ledger.reputationEnd === 'number'
                  ? `Rep ${Math.round(ledger.reputationEnd)}/100`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Bus Terbaik & Bus Terendah */}
          {(ledger.bestBus || ledger.worstBus) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ledger.bestBus && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#15803D]">
                    <Award className="w-3.5 h-3.5" />
                    <span>Bus Paling Untung</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">
                      {ledger.bestBus.hullNumber}{' '}
                      <span className="font-medium text-slate-600">{ledger.bestBus.name}</span>
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        ledger.bestBus.profit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {ledger.bestBus.profit >= 0 ? '+' : ''}
                      {formatRupiah(ledger.bestBus.profit, true)}
                    </span>
                  </div>
                </div>
              )}
              {ledger.worstBus && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-600">
                    <TrendingDown className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>Performa Terendah</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">
                      {ledger.worstBus.hullNumber}{' '}
                      <span className="font-medium text-slate-600">{ledger.worstBus.name}</span>
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        ledger.worstBus.profit >= 0 ? 'text-slate-800' : 'text-[#B91C1C]'
                      }`}
                    >
                      {ledger.worstBus.profit >= 0 ? '+' : ''}
                      {formatRupiah(ledger.worstBus.profit, true)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Rincian Arus Kas Ringkas */}
          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
            <div className="px-3.5 py-2 flex justify-between">
              <span className="text-slate-600">Tiket reguler</span>
              <span className="font-mono font-semibold text-[#15803D]">
                +{formatRupiah(ledger.ticketRevenue)}
              </span>
            </div>
            {ledger.charterRevenue > 0 && (
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-slate-600">Kontrak carter &amp; bonus</span>
                <span className="font-mono font-semibold text-[#15803D]">
                  +{formatRupiah(ledger.charterRevenue)}
                </span>
              </div>
            )}
            <div className="px-3.5 py-2 flex justify-between">
              <span className="text-slate-600">Solar</span>
              <span className="font-mono text-slate-800">-{formatRupiah(ledger.fuelExpense)}</span>
            </div>
            <div className="px-3.5 py-2 flex justify-between">
              <span className="text-slate-600">Tol &amp; penyeberangan feri</span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(ledger.tollFerryExpense)}
              </span>
            </div>
            <div className="px-3.5 py-2 flex justify-between">
              <span className="text-slate-600">Komisi, uang jalan, gaji &amp; servis</span>
              <span className="font-mono text-slate-800">-{formatRupiah(overheadExpense)}</span>
            </div>
            {legalRecurringExpense > 0 && (
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-slate-600">Legal, asuransi, sewa &amp; pajak</span>
                <span className="font-mono text-[#B91C1C]">
                  -{formatRupiah(legalRecurringExpense)}
                </span>
              </div>
            )}
            {typeof ledger.closingCash === 'number' && (
              <div className="px-3.5 py-2 bg-slate-50 flex justify-between font-semibold text-slate-900">
                <span>Kas akhir malam (setelah gaji &amp; bunga)</span>
                <span
                  className={`font-mono ${
                    ledger.closingCash < 0 ? 'text-[#B91C1C]' : 'text-slate-900'
                  }`}
                >
                  {formatRupiah(ledger.closingCash)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoShowEnabled}
              onChange={(e) => onToggleAutoShow(e.target.checked)}
              className="rounded border-slate-300 text-[#0369A1] focus:ring-[#0369A1]"
            />
            <span>Muncul otomatis tiap tutup hari</span>
          </label>
          <div className="flex items-center gap-2">
            {onOpenFinance && (
              <button
                type="button"
                onClick={onOpenFinance}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#0369A1]" />
                Grafik Tren
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[#0B192C] text-white hover:bg-[#0284C7] text-xs font-semibold transition-colors"
            >
              Lanjut Bermain
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
