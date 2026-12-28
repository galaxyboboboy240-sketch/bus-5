import { memo, useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  formatRupiah,
  getCalendarDayInfo,
  ledgerOperatingExpense,
  ledgerOperatingProfit,
  ledgerProfit,
} from '../game/engine';
import { AGENT_COMMISSION_RATE, EMERGENCY_LOAN_AMOUNT } from '../game/constants';
import { DailyLedger, GameStateSnapshot, InsurancePlan } from '../game/types';
import { LegalObligationsCard } from './LegalObligationsCard';
import { ProfitBreakdownCard } from './ProfitBreakdownCard';
import { TrendChartsCard } from './TrendChartsCard';

interface FinanceViewProps {
  state: GameStateSnapshot;
  onTakeLoan: () => void;
  onRepayLoan: () => void;
  onOpenResetConfirm: () => void;
  onOpenDayReport?: (ledger: DailyLedger, prevNetProfit?: number) => void;
  onRenewStnk: (busId: string) => void;
  onRenewKir: (busId: string) => void;
  onRenewAllDueLegal: () => void;
  onChangeInsurancePlan: (plan: InsurancePlan) => void;
  onToggleAutoPayLegal: (enabled: boolean) => void;
}

const formatAxisCompact = (val: number) => {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return `${val}`;
};

export const FinanceView = memo(function FinanceView({
  state,
  onTakeLoan,
  onRepayLoan,
  onOpenResetConfirm,
  onOpenDayReport,
  onRenewStnk,
  onRenewKir,
  onRenewAllDueLegal,
  onChangeInsurancePlan,
  onToggleAutoPayLegal,
}: FinanceViewProps) {
  const days: DailyLedger[] = useMemo(
    () => [...state.ledgerHistory.slice(-6), state.currentLedger],
    [state.ledgerHistory, state.currentLedger]
  );
  const current = state.currentLedger;
  const totalRevenueToday = current.ticketRevenue + current.charterRevenue;
  const totalExpenseToday = ledgerOperatingExpense(current);
  const netOperatingToday = totalRevenueToday - totalExpenseToday;
  const netTotalToday = ledgerProfit(current);
  const marginPct =
    totalRevenueToday > 0 ? Math.round((netOperatingToday / totalRevenueToday) * 100) : 0;

  const yesterday =
    state.ledgerHistory.length > 0 ? state.ledgerHistory[state.ledgerHistory.length - 1] : null;
  const yesterdayNet = yesterday ? ledgerOperatingProfit(yesterday) : null;
  const deltaVsYesterday = yesterdayNet !== null ? netOperatingToday - yesterdayNet : null;

  const dailyStatus =
    netOperatingToday > 0 ? 'LABA' : netOperatingToday < 0 ? 'RUGI' : 'IMPAS';
  const dailyStatusTheme =
    dailyStatus === 'LABA'
      ? {
          card: 'bg-emerald-50/70 border-emerald-200',
          badge: 'bg-[#15803D] text-white',
          value: 'text-[#15803D]',
          Icon: TrendingUp,
          desc: 'Pendapatan operasional hari ini melampaui beban jalan.',
        }
      : dailyStatus === 'RUGI'
      ? {
          card: 'bg-red-50/70 border-red-200',
          badge: 'bg-[#B91C1C] text-white',
          value: 'text-[#B91C1C]',
          Icon: TrendingDown,
          desc: 'Beban operasional hari ini lebih besar dari pendapatan tiket.',
        }
      : {
          card: 'bg-white border-slate-200',
          badge: 'bg-slate-600 text-white',
          value: 'text-slate-900',
          Icon: Minus,
          desc: 'Arus kas operasional hari ini seimbang (belum ada selisih laba/rugi).',
        };
  const StatusIcon = dailyStatusTheme.Icon;

  const { maxAbsValue, fuelVsTicketData, totalTicket7d, totalFuel7d, fuelRatioPct } = useMemo(() => {
    const maxVal = Math.max(
      1_000_000,
      ...days.map((d) => Math.max(d.ticketRevenue + d.charterRevenue, ledgerOperatingExpense(d)))
    );
    const chart = days.map((d) => {
      const cal = getCalendarDayInfo(d.day);
      return {
        label: `${cal.dateOfMonth} ${cal.monthShort}`,
        day: d.day,
        pemasukanTiket: d.ticketRevenue,
        pengeluaranSolar: d.fuelExpense,
      };
    });
    const ticketSum = days.reduce((acc, d) => acc + d.ticketRevenue, 0);
    const fuelSum = days.reduce((acc, d) => acc + d.fuelExpense, 0);
    const ratio = ticketSum > 0 ? Math.round((fuelSum / ticketSum) * 100) : 0;
    return {
      maxAbsValue: maxVal,
      fuelVsTicketData: chart,
      totalTicket7d: ticketSum,
      totalFuel7d: fuelSum,
      fuelRatioPct: ratio,
    };
  }, [days]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#0B192C] text-white px-5 py-3.5 border border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight">Keuangan &amp; Riwayat</h2>
          <p className="text-[11.5px] text-slate-300 mt-0.5">
            Pantau arus kas harian, efisiensi BBM/tol, dan catatan operasional armada Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenDayReport && state.ledgerHistory.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const last = state.ledgerHistory[state.ledgerHistory.length - 1];
                const prev =
                  state.ledgerHistory.length >= 2
                    ? state.ledgerHistory[state.ledgerHistory.length - 2]
                    : undefined;
                onOpenDayReport(last, prev ? ledgerOperatingProfit(prev) : undefined);
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-[#0284C7] text-white rounded-lg hover:bg-[#0369A1] transition-colors flex items-center gap-1.5"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Laporan H{state.ledgerHistory[state.ledgerHistory.length - 1].day}
            </button>
          )}
          {!state.loanTaken && state.cash < 250_000_000 && (
            <button
              type="button"
              onClick={onTakeLoan}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400 transition-colors"
            >
              Pinjaman Darurat {formatRupiah(EMERGENCY_LOAN_AMOUNT, true)}
            </button>
          )}
          {state.loanAmountOwed > 0 && state.cash >= state.loanAmountOwed && (
            <button
              type="button"
              onClick={onRepayLoan}
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors"
            >
              Lunasi Pinjaman ({formatRupiah(state.loanAmountOwed, true)})
            </button>
          )}
          <button
            type="button"
            onClick={onOpenResetConfirm}
            className="px-3 py-1.5 text-xs font-semibold bg-white/10 text-white border border-white/20 rounded-lg hover:bg-white/20 transition-colors"
          >
            Mulai PO Baru
          </button>
        </div>
      </div>

      {/* Ringkasan Harian: Hari Ini Laba atau Rugi */}
      <section className={`border rounded-2xl p-4 shadow-xs tabular-nums ${dailyStatusTheme.card}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {(() => {
                const cal = getCalendarDayInfo(state.day);
                return (
                  <>
                    <span className="text-xs font-semibold text-slate-700">
                      Ringkasan Hari Ini · {cal.weekdayName}, {cal.shortDate}
                    </span>
                    {cal.season !== 'normal' && (
                      <span className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${cal.badgeClass}`}>
                        {cal.badgeLabel}
                      </span>
                    )}
                  </>
                );
              })()}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide ${dailyStatusTheme.badge}`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                {dailyStatus}
              </span>
            </div>
            <div className={`font-mono text-2xl sm:text-3xl font-bold tracking-tight ${dailyStatusTheme.value}`}>
              {netOperatingToday > 0 ? '+' : ''}
              {formatRupiah(netOperatingToday)}
            </div>
            <p className="text-xs text-slate-600">{dailyStatusTheme.desc}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 text-xs bg-white/80 border border-slate-200/80 rounded-lg px-4 py-3">
            <div>
              <div className="text-[11px] text-slate-500">Pendapatan</div>
              <div className="font-mono font-bold text-[#15803D] mt-0.5">
                +{formatRupiah(totalRevenueToday, true)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Beban Operasi</div>
              <div className="font-mono font-bold text-slate-800 mt-0.5">
                -{formatRupiah(totalExpenseToday, true)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Margin / Trip</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {totalRevenueToday > 0 ? `${marginPct}%` : '—'} · {current.tripsCompleted} trip
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Penumpang</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {current.passengersCarried.toLocaleString('id-ID')} pnp
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span>
            Arus kas total (termasuk beli bus/upgrade):{' '}
            <strong
              className={`font-mono ${
                netTotalToday >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {netTotalToday > 0 ? '+' : ''}
              {formatRupiah(netTotalToday, true)}
            </strong>
            {current.upgradePurchaseExpense > 0 && (
              <span className="text-slate-500">
                {' '}
                (investasi/upgrade -{formatRupiah(current.upgradePurchaseExpense, true)})
              </span>
            )}
          </span>
          {deltaVsYesterday !== null && yesterday && (
            <span>
              Vs Kemarin (H{yesterday.day}:{' '}
              <strong className="font-mono">{formatRupiah(yesterdayNet!, true)}</strong>):{' '}
              <strong
                className={`font-mono ${
                  deltaVsYesterday >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {deltaVsYesterday >= 0 ? '+' : ''}
                {formatRupiah(deltaVsYesterday, true)}
              </strong>
            </span>
          )}
        </div>
      </section>

      {/* Ringkasan KPI 4 Kolom */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="surface-card rounded-2xl p-4">
          <div className="text-xs text-slate-500">Kas Perusahaan</div>
          <div
            className={`font-mono text-xl font-bold mt-1 ${
              state.cash < 0 ? 'text-[#B91C1C]' : 'text-slate-900'
            }`}
          >
            {formatRupiah(state.cash, true)}
          </div>
          {state.loanAmountOwed > 0 && (
            <div className="text-[11px] text-[#B45309] mt-0.5">
              Hutang bank {formatRupiah(state.loanAmountOwed, true)}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="text-xs text-slate-500">Status Harian H{state.day}</div>
          <div
            className={`font-mono text-xl font-bold mt-1 ${
              netOperatingToday >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {dailyStatus} {formatRupiah(Math.abs(netOperatingToday), true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {current.tripsCompleted} trip · {current.passengersCarried} pnp hari ini
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="text-xs text-slate-500">Total Penumpang</div>
          <div className="font-mono text-xl font-bold text-slate-900 mt-1">
            {state.totalPassengers.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Dari {state.totalTrips} perjalanan
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="text-xs text-slate-500">Reputasi Layanan</div>
          <div className="font-mono text-xl font-bold text-slate-900 mt-1">
            {Math.round(state.reputation)}/100
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {state.buses.length} unit armada aktif
          </div>
        </div>
      </div>

      {/* Kewajiban Berkala & Legal PO */}
      <LegalObligationsCard
        state={state}
        onRenewStnk={onRenewStnk}
        onRenewKir={onRenewKir}
        onRenewAllDueLegal={onRenewAllDueLegal}
        onChangeInsurancePlan={onChangeInsurancePlan}
        onToggleAutoPayLegal={onToggleAutoPayLegal}
      />

      {/* Grafik Recharts: Tren Pemasukan Tiket vs Pengeluaran Solar (7 Hari Terakhir) */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tren Pemasukan Tiket &amp; Pengeluaran Solar (7 Hari Terakhir)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan harian pendapatan tiket reguler dengan biaya pengisian solar armada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <div>
              <div className="flex items-center gap-1.5 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0369A1]" />
                <span>Total Tiket ({days.length}h)</span>
              </div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {formatRupiah(totalTicket7d, true)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" />
                <span>Total Solar ({days.length}h)</span>
              </div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {formatRupiah(totalFuel7d, true)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Rasio Solar / Tiket</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">{fuelRatioPct}%</div>
            </div>
          </div>
        </div>

        <div className="w-full h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={fuelVsTicketData}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="ticketRevFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0369A1" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0369A1" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fuelExpFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D97706" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#D97706" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatAxisCompact}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                formatter={(value, name) => {
                  const num = typeof value === 'number' ? value : Number(value ?? 0);
                  const label =
                    name === 'pemasukanTiket' ? 'Pemasukan Tiket' : 'Pengeluaran Solar';
                  return [formatRupiah(num), label];
                }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#CBD5E1',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                }}
                labelStyle={{ fontWeight: 600, color: '#0F172A', marginBottom: 4 }}
              />
              <Area
                type="monotone"
                dataKey="pemasukanTiket"
                stroke="#0369A1"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#ticketRevFill)"
                isAnimationActive={false}
                dot={{ r: 4, fill: '#0369A1', strokeWidth: 2, stroke: '#FFFFFF' }}
                activeDot={{ r: 6 }}
              />
              <Area
                type="monotone"
                dataKey="pengeluaranSolar"
                stroke="#D97706"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#fuelExpFill)"
                isAnimationActive={false}
                dot={{ r: 4, fill: '#D97706', strokeWidth: 2, stroke: '#FFFFFF' }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {days.length < 7 && (
          <p className="text-[11px] text-slate-500 mt-2">
            Menampilkan {days.length} hari tercatat sejauh ini. Grafik otomatis menyimpan riwayat
            hingga 7 hari terakhir.
          </p>
        )}
      </div>

      {/* Grafik Arus Kas 7 Hari + Rincian Hari Ini */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-2xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Pendapatan vs Beban Operasional</h3>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0369A1]" /> Pendapatan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Beban
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[220px] flex items-end gap-4 pt-4 pb-2 border-b border-slate-200">
            {days.map((d) => {
              const rev = d.ticketRevenue + d.charterRevenue;
              const exp = ledgerOperatingExpense(d);
              const revH = Math.max(4, Math.round((rev / maxAbsValue) * 165));
              const expH = Math.max(4, Math.round((exp / maxAbsValue) * 165));
              const opProfit = ledgerOperatingProfit(d);

              return (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5">
                  <div
                    className={`font-mono text-[10px] tabular-nums ${
                      opProfit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {opProfit === 0 ? '0' : formatRupiah(opProfit, true).replace('Rp ', '')}
                  </div>
                  <div className="w-full flex items-end justify-center gap-1.5 h-[170px]">
                    <div
                      className="w-full max-w-[26px] bg-[#0369A1] rounded-t-sm"
                      style={{ height: `${revH}px` }}
                      title={`Pendapatan Hari ${d.day}: ${formatRupiah(rev)}`}
                    />
                    <div
                      className="w-full max-w-[26px] bg-slate-300 rounded-t-sm"
                      style={{ height: `${expH}px` }}
                      title={`Beban Hari ${d.day}: ${formatRupiah(exp)}`}
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 font-medium">
                    {(() => {
                      const cal = getCalendarDayInfo(d.day);
                      return `${cal.dateOfMonth} ${cal.monthShort}`;
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rincian Hari Berjalan */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-4 space-y-3 text-xs tabular-nums">
          <h3 className="text-sm font-semibold text-slate-900">
            Rincian Buku Kas ({getCalendarDayInfo(state.day).shortDate})
          </h3>
          <div className="divide-y divide-slate-100">
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Pendapatan tiket reguler</span>
              <span className="font-mono font-medium text-[#15803D]">
                +{formatRupiah(current.ticketRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Bonus rombongan &amp; paket</span>
              <span className="font-mono font-medium text-[#15803D]">
                +{formatRupiah(current.charterRevenue)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Belanja solar</span>
              <span className="font-mono text-slate-800">-{formatRupiah(current.fuelExpense)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Biaya tol &amp; penyeberangan feri</span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(current.tollFerryExpense)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">
                Komisi agen &amp; tiket ({Math.round(AGENT_COMMISSION_RATE * 100)}%)
              </span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(current.agentCommissionExpense ?? 0)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Uang jalan &amp; makan kru</span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(current.crewAllowanceExpense ?? 0)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Perawatan rutin &amp; gaji sopir</span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(current.maintenanceExpense)}
              </span>
            </div>
            {(current.loanInterestExpense ?? 0) > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Bunga pinjaman bank</span>
                <span className="font-mono text-[#B91C1C]">
                  -{formatRupiah(current.loanInterestExpense)}
                </span>
              </div>
            )}
            {(current.legalExpense ?? 0) > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-slate-600">STNK &amp; Uji KIR</span>
                <span className="font-mono text-slate-800">
                  -{formatRupiah(current.legalExpense ?? 0)}
                </span>
              </div>
            )}
            {(current.insuranceExpense ?? 0) > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Asuransi armada (bulanan)</span>
                <span className="font-mono text-slate-800">
                  -{formatRupiah(current.insuranceExpense ?? 0)}
                </span>
              </div>
            )}
            {(current.rentExpense ?? 0) > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Sewa pool &amp; agen (bulanan)</span>
                <span className="font-mono text-slate-800">
                  -{formatRupiah(current.rentExpense ?? 0)}
                </span>
              </div>
            )}
            {(current.taxExpense ?? 0) > 0 && (
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Pajak usaha (bulanan)</span>
                <span className="font-mono text-slate-800">
                  -{formatRupiah(current.taxExpense ?? 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Penanganan kejadian jalan</span>
              <span className="font-mono text-slate-800">
                -{formatRupiah(current.incidentExpense)}
              </span>
            </div>
            <div className="flex justify-between py-2 font-semibold text-slate-900 border-t border-slate-200">
              <span>Laba operasional bersih</span>
              <span
                className={`font-mono ${
                  netOperatingToday >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {formatRupiah(netOperatingToday)}
              </span>
            </div>
            <div className="flex justify-between py-2 text-slate-500">
              <span>Investasi armada &amp; upgrade</span>
              <span className="font-mono">-{formatRupiah(current.upgradePurchaseExpense)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grafik Tren Pertumbuhan Armada, Reputasi, Rating & Riwayat Tutup Hari */}
      <TrendChartsCard
        state={state}
        onSelectDayReport={(ledger, prevNet) => onOpenDayReport?.(ledger, prevNet)}
      />

      {/* Laporan Laba / Rugi per Armada & per Rute */}
      <ProfitBreakdownCard state={state} />

      {/* Log Operasional Terkini */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Catatan Operasional Terkini</h3>
          <span className="text-xs text-slate-500 tabular-nums">{state.logs.length} entri</span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto text-xs">
          {state.logs.map((log) => (
            <div key={log.id} className="px-5 py-2.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                  H{log.day} · {log.timeText}
                </span>
                <span className="text-slate-700 truncate">{log.message}</span>
              </div>
              {typeof log.amountDelta === 'number' && (
                <span
                  className={`font-mono text-[11px] font-medium whitespace-nowrap tabular-nums ${
                    log.amountDelta >= 0 ? 'text-[#15803D]' : 'text-slate-600'
                  }`}
                >
                  {log.amountDelta >= 0 ? '+' : ''}
                  {formatRupiah(log.amountDelta, true)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
