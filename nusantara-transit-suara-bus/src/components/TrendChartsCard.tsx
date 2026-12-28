import { memo, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, ChevronRight } from 'lucide-react';
import {
  formatRupiah,
  getCalendarDayInfo,
  ledgerOperatingProfit,
} from '../game/engine';
import { DailyLedger, GameStateSnapshot } from '../game/types';

type TrendRange = 7 | 14 | 30;

interface TrendChartsCardProps {
  state: GameStateSnapshot;
  onSelectDayReport: (ledger: DailyLedger, prevNetProfit?: number) => void;
}

export const TrendChartsCard = memo(function TrendChartsCard({ state, onSelectDayReport }: TrendChartsCardProps) {
  const [range, setRange] = useState<TrendRange>(14);

  const chartData = useMemo(() => {
    const todayReviews = (state.reviews ?? []).filter((r) => r.day === state.day);
    const todayAvgRating =
      todayReviews.length > 0
        ? Math.round((todayReviews.reduce((acc, r) => acc + r.rating, 0) / todayReviews.length) * 100) /
          100
        : undefined;

    const liveToday: DailyLedger = {
      ...state.currentLedger,
      fleetCount: state.buses.length,
      reputationEnd: Math.round(state.reputation * 10) / 10,
      avgRating: todayAvgRating,
      reviewCount: todayReviews.length,
    };

    const allDays: DailyLedger[] = [...state.ledgerHistory, liveToday];
    const visibleDays = allDays.slice(-range);

    let lastKnownFleet = state.buses.length;
    let lastKnownRep = Math.round(state.reputation * 10) / 10;
    for (const d of visibleDays) {
      if (typeof d.fleetCount === 'number') {
        lastKnownFleet = d.fleetCount;
        break;
      }
    }
    for (const d of visibleDays) {
      if (typeof d.reputationEnd === 'number') {
        lastKnownRep = d.reputationEnd;
        break;
      }
    }

    return visibleDays.map((d) => {
      if (typeof d.fleetCount === 'number') lastKnownFleet = d.fleetCount;
      if (typeof d.reputationEnd === 'number') lastKnownRep = d.reputationEnd;
      const cal = getCalendarDayInfo(d.day);
      return {
        label: `H${d.day}`,
        fullDate: `${cal.dateOfMonth} ${cal.monthShort}`,
        armada: lastKnownFleet,
        reputasi: Math.round(lastKnownRep),
        penumpang: d.passengersCarried,
        rating: typeof d.avgRating === 'number' ? d.avgRating : null,
      };
    });
  }, [
    state.reviews,
    state.day,
    state.currentLedger,
    state.buses.length,
    state.reputation,
    state.ledgerHistory,
    range,
  ]);

  const closedReversed = useMemo(
    () => [...state.ledgerHistory].reverse(),
    [state.ledgerHistory]
  );

  return (
    <div className="space-y-4">
      <div className="surface-card rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Grafik Tren Pertumbuhan Armada, Reputasi &amp; Rating
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau perkembangan jangka panjang perusahaan antarhari (menyimpan hingga 30 hari terakhir).
            </p>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            {([7, 14, 30] as TrendRange[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  range === r
                    ? 'bg-[#0B192C] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}H
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Grafik 1: Pertumbuhan Armada & Reputasi */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3">
            <div className="flex items-center justify-between gap-2 mb-2 text-xs">
              <span className="font-semibold text-slate-800">Armada &amp; Reputasi</span>
              <div className="flex items-center gap-3 text-[10.5px] text-slate-600">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0369A1]" /> Bus
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-[#D97706] inline-block" /> Reputasi
                </span>
              </div>
            </div>
            <div className="w-full h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10.5, fill: '#64748B' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fontSize: 10.5, fill: '#0369A1' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    tick={{ fontSize: 10.5, fill: '#D97706' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    labelFormatter={(_, payload) => {
                      const p = payload?.[0]?.payload as { label?: string; fullDate?: string } | undefined;
                      return p ? `${p.label} (${p.fullDate})` : '';
                    }}
                    formatter={(value, name) => {
                      const num = typeof value === 'number' ? value : Number(value ?? 0);
                      return name === 'armada'
                        ? [`${num} unit`, 'Jumlah Armada']
                        : [`${num}/100`, 'Reputasi PO'];
                    }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '0.5rem',
                      fontSize: '11.5px',
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="armada"
                    fill="#0369A1"
                    fillOpacity={0.78}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="reputasi"
                    stroke="#D97706"
                    strokeWidth={2.4}
                    isAnimationActive={false}
                    dot={{ r: 3.2, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Grafik 2: Penumpang & Rating Rata-rata */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3">
            <div className="flex items-center justify-between gap-2 mb-2 text-xs">
              <span className="font-semibold text-slate-800">Penumpang &amp; Rating</span>
              <div className="flex items-center gap-3 text-[10.5px] text-slate-600">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0B192C]" /> Penumpang
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-[#15803D] inline-block" /> Rating (★)
                </span>
              </div>
            </div>
            <div className="w-full h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10.5, fill: '#64748B' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fontSize: 10.5, fill: '#0B192C' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tick={{ fontSize: 10.5, fill: '#15803D' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    labelFormatter={(_, payload) => {
                      const p = payload?.[0]?.payload as { label?: string; fullDate?: string } | undefined;
                      return p ? `${p.label} (${p.fullDate})` : '';
                    }}
                    formatter={(value, name) => {
                      if (value === null || value === undefined) return ['Belum ada ulasan', 'Rating'];
                      const num = typeof value === 'number' ? value : Number(value ?? 0);
                      return name === 'penumpang'
                        ? [`${num.toLocaleString('id-ID')} pnp`, 'Penumpang']
                        : [`${num.toFixed(2)}★`, 'Rating Ulasan'];
                    }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '0.5rem',
                      fontSize: '11.5px',
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="penumpang"
                    fill="#0B192C"
                    fillOpacity={0.82}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="rating"
                    connectNulls
                    stroke="#15803D"
                    strokeWidth={2.4}
                    isAnimationActive={false}
                    dot={{ r: 3.2, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Laporan Tutup Hari */}
      {closedReversed.length > 0 && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#0369A1]" />
              <h3 className="text-sm font-semibold text-slate-900">Riwayat Laporan Tutup Hari</h3>
            </div>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {closedReversed.length} hari tercatat · klik untuk detail
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[240px] overflow-y-auto">
            {closedReversed.map((ledger, idx) => {
              const prevLedger = closedReversed[idx + 1];
              const profit = ledgerOperatingProfit(ledger);
              const cal = getCalendarDayInfo(ledger.day);
              return (
                <button
                  key={ledger.day}
                  type="button"
                  onClick={() =>
                    onSelectDayReport(
                      ledger,
                      prevLedger ? ledgerOperatingProfit(prevLedger) : undefined
                    )
                  }
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-xs hover:bg-sky-50/50 transition-colors tabular-nums"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#0B192C] text-white shrink-0">
                      H{ledger.day}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">
                        {cal.weekdayName}, {cal.shortDate}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {ledger.tripsCompleted} trip · {ledger.passengersCarried} pnp
                        {(ledger.incidentCount ?? 0) > 0
                          ? ` · ${ledger.incidentCount} insiden`
                          : ''}
                        {typeof ledger.avgRating === 'number'
                          ? ` · ${ledger.avgRating.toFixed(1)}★`
                          : ''}
                        {ledger.bestBus ? ` · Terbaik ${ledger.bestBus.hullNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono font-bold ${
                        profit > 0
                          ? 'text-[#15803D]'
                          : profit < 0
                          ? 'text-[#B91C1C]'
                          : 'text-slate-600'
                      }`}
                    >
                      {profit > 0 ? '+' : ''}
                      {formatRupiah(profit, true)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
