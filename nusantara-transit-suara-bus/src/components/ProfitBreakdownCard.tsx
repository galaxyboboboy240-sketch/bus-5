import { memo, useMemo, useState } from 'react';
import { Bus as BusIcon, Route as RouteIcon } from 'lucide-react';
import { BUS_TIER_LABELS, CHASSIS_SPECS } from '../game/constants';
import { formatRupiah, getRouteById, getRouteLabel } from '../game/engine';
import { GameStateSnapshot } from '../game/types';

interface ProfitBreakdownCardProps {
  state: GameStateSnapshot;
}

type SortKey = 'profit' | 'revenue' | 'margin' | 'trips';

export const ProfitBreakdownCard = memo(function ProfitBreakdownCard({ state }: ProfitBreakdownCardProps) {
  const [mode, setMode] = useState<'armada' | 'rute'>('armada');
  const [sortKey, setSortKey] = useState<SortKey>('profit');

  const busRows = useMemo(() => {
    const rows = state.buses.map((bus) => {
      const spec = CHASSIS_SPECS[bus.chassisId];
      const route = bus.routeId ? getRouteById(bus.routeId, state.customRoutes) : undefined;
      const profit = bus.totalRevenue - bus.totalExpenses;
      const marginPct = bus.totalRevenue > 0 ? Math.round((profit / bus.totalRevenue) * 100) : 0;
      const onTimePct =
        bus.totalTrips > 0 ? Math.round((bus.onTimeTrips / bus.totalTrips) * 100) : 100;
      return {
        id: bus.id,
        primaryLabel: `${bus.hullNumber} · ${bus.name}`,
        subLabel: `${BUS_TIER_LABELS[spec.tier]} · ${
          route ? getRouteLabel(route, 'outbound') : 'Belum ada rute'
        }`,
        isCharter: false,
        trips: bus.totalTrips,
        metricLabel: `${onTimePct}% tepat`,
        revenue: bus.totalRevenue,
        cost: bus.totalExpenses,
        profit,
        marginPct,
      };
    });
    return rows.sort((a, b) => {
      if (sortKey === 'revenue') return b.revenue - a.revenue;
      if (sortKey === 'margin') return b.marginPct - a.marginPct;
      if (sortKey === 'trips') return b.trips - a.trips;
      return b.profit - a.profit;
    });
  }, [state.buses, state.customRoutes, sortKey]);

  const routeRows = useMemo(() => {
    const stats = Object.values(state.routeStats ?? {});
    const rows = stats.map((st) => {
      const profit = st.revenue - st.operatingCost;
      const marginPct = st.revenue > 0 ? Math.round((profit / st.revenue) * 100) : 0;
      const onTimePct = st.trips > 0 ? Math.round((st.onTimeTrips / st.trips) * 100) : 100;
      return {
        id: st.routeId,
        primaryLabel: st.label,
        subLabel: `${st.isCharter ? 'Kontrak Carter' : 'Rute Reguler'} · ${st.passengers.toLocaleString('id-ID')} pnp`,
        isCharter: Boolean(st.isCharter),
        trips: st.trips,
        metricLabel: `${onTimePct}% tepat`,
        revenue: st.revenue,
        cost: st.operatingCost,
        profit,
        marginPct,
      };
    });
    return rows.sort((a, b) => {
      if (sortKey === 'revenue') return b.revenue - a.revenue;
      if (sortKey === 'margin') return b.marginPct - a.marginPct;
      if (sortKey === 'trips') return b.trips - a.trips;
      return b.profit - a.profit;
    });
  }, [state.routeStats]);

  const activeRows = mode === 'armada' ? busRows : routeRows;

  return (
    <section className="surface-card rounded-2xl overflow-hidden tabular-nums">
      <div className="px-4 py-3 border-b border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Laporan Laba / Rugi {mode === 'armada' ? 'per Unit Armada' : 'per Rute & Carter'}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {mode === 'armada'
              ? 'Akumulasi pendapatan vs seluruh biaya operasional (BBM, tol, feri, komisi, uang jalan, servis).'
              : 'Kinerja tercatat dari setiap perjalanan reguler & carter sejak pencatatan rute aktif.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl text-[11px]">
            <button
              type="button"
              onClick={() => setMode('armada')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                mode === 'armada'
                  ? 'bg-white text-[#0B192C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BusIcon className="w-3.5 h-3.5" />
              Per Armada ({busRows.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('rute')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                mode === 'rute'
                  ? 'bg-white text-[#0B192C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" />
              Per Rute ({routeRows.length})
            </button>
          </div>

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Urutkan laporan laba rugi"
            className="px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:border-[#0369A1]"
          >
            <option value="profit">Urut: Laba Bersih</option>
            <option value="revenue">Urut: Pendapatan</option>
            <option value="margin">Urut: Margin %</option>
            <option value="trips">Urut: Jumlah Trip</option>
          </select>
        </div>
      </div>

      {activeRows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          {mode === 'armada'
            ? 'Belum ada armada. Beli bus pertama di tab Armada untuk melihat laporan per unit.'
            : 'Belum ada riwayat trip rute yang tercatat. Jalankan armada atau kontrak carter untuk mulai mengisi laporan per rute.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-[11px] text-slate-500 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-2.5 font-semibold">
                  {mode === 'armada' ? 'Unit Bus' : 'Rute / Carter'}
                </th>
                <th className="px-3 py-2.5 font-semibold text-right">Trip</th>
                <th className="px-3 py-2.5 font-semibold text-right">Pendapatan</th>
                <th className="px-3 py-2.5 font-semibold text-right">Biaya Ops</th>
                <th className="px-3 py-2.5 font-semibold text-right">Laba Bersih</th>
                <th className="px-4 py-2.5 font-semibold text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-2.5 min-w-[200px]">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <span className="truncate max-w-[260px]">{row.primaryLabel}</span>
                      {row.isCharter && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                          Carter
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate max-w-[280px]">
                      {row.subLabel}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <div className="font-mono font-semibold text-slate-800">{row.trips}</div>
                    <div className="text-[10px] text-slate-500">{row.metricLabel}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#15803D] font-medium whitespace-nowrap">
                    +{formatRupiah(row.revenue, true)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700 whitespace-nowrap">
                    -{formatRupiah(row.cost, true)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap ${
                      row.profit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {row.profit >= 0 ? '+' : ''}
                    {formatRupiah(row.profit, true)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <span
                      className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                        row.marginPct >= 30
                          ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                          : row.marginPct >= 0
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-red-50 text-[#B91C1C] border-red-200'
                      }`}
                    >
                      {row.revenue > 0 ? `${row.marginPct}%` : '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});
