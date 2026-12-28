import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileCheck2,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import {
  formatRupiah,
  getBusKirQuote,
  getBusStnkQuote,
  getCalendarDayInfo,
  getDaysUntilNextBilling,
  getEstimatedMonthlyTax,
  getFleetLegalSummary,
  getMonthlyRentBreakdown,
  getTotalMonthlyInsuranceCost,
  INSURANCE_PLAN_META,
  INSURANCE_PLAN_ORDER,
} from '../game/engine';
import { CHASSIS_SPECS } from '../game/constants';
import { GameStateSnapshot, InsurancePlan } from '../game/types';

interface LegalObligationsCardProps {
  state: GameStateSnapshot;
  onRenewStnk: (busId: string) => void;
  onRenewKir: (busId: string) => void;
  onRenewAllDueLegal: () => void;
  onChangeInsurancePlan: (plan: InsurancePlan) => void;
  onToggleAutoPayLegal: (enabled: boolean) => void;
}

export function LegalObligationsCard({
  state,
  onRenewStnk,
  onRenewKir,
  onRenewAllDueLegal,
  onChangeInsurancePlan,
  onToggleAutoPayLegal,
}: LegalObligationsCardProps) {
  const insurancePlan = state.insurancePlan ?? 'tlo';
  const autoPayLegal = Boolean(state.autoPayLegal);
  const nextBilling = getDaysUntilNextBilling(state.day);
  const rentBreakdown = getMonthlyRentBreakdown(
    state.cities,
    state.homeCityId,
    state.branchCityIds
  );
  const monthlyInsurance = getTotalMonthlyInsuranceCost(state.buses, insurancePlan);
  const currentMonthProfit = state.currentMonthProfit ?? 0;
  const estimatedTax = getEstimatedMonthlyTax(currentMonthProfit);
  const projectedMonthlyTotal = monthlyInsurance + rentBreakdown.total + estimatedTax;
  const legalSummary = getFleetLegalSummary(state.buses, state.day);
  const dueCount =
    legalSummary.overdueStnkCount +
    legalSummary.overdueKirCount +
    legalSummary.dueSoonStnkCount +
    legalSummary.dueSoonKirCount;
  const overdueCount = legalSummary.overdueStnkCount + legalSummary.overdueKirCount;

  return (
    <section className="surface-card rounded-2xl overflow-hidden tabular-nums">
      <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0B192C] text-white flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-900">
                Kewajiban Berkala &amp; Legal PO
              </h3>
              {overdueCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[#B91C1C] text-[10.5px] font-bold">
                  <AlertTriangle className="w-3 h-3" />
                  {overdueCount} Kedaluwarsa
                </span>
              ) : dueCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[#B45309] text-[10.5px] font-bold">
                  {dueCount} Segera Jatuh Tempo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#15803D] text-[10.5px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  Semua Tertib
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Perpanjangan STNK tahunan, Uji KIR 6 bulanan, asuransi armada, sewa pool/agen, dan pajak usaha bulanan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="flex items-center gap-2 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoPayLegal}
              onChange={(e) => onToggleAutoPayLegal(e.target.checked)}
              className="rounded border-slate-300 text-[#0369A1] focus:ring-[#0369A1]"
            />
            <span>Auto-bayar STNK/KIR</span>
          </label>
          {dueCount > 0 && (
            <button
              type="button"
              disabled={state.cash < legalSummary.totalDueCost}
              onClick={onRenewAllDueLegal}
              className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white hover:bg-[#0284C7] disabled:bg-slate-200 disabled:text-slate-400 text-[11.5px] font-semibold transition-colors whitespace-nowrap"
            >
              Bayar Jatuh Tempo ({formatRupiah(legalSummary.totalDueCost, true)})
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Ringkasan Tagihan Rutin Tanggal 1 + Paket Asuransi */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <Building2 className="w-3.5 h-3.5 text-[#0369A1]" />
                <span>Sewa Pool &amp; Agen</span>
              </div>
              <div className="font-mono text-base font-bold text-slate-900 mt-1">
                {formatRupiah(rentBreakdown.total, true)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 truncate" title={rentBreakdown.items.map((i) => `${i.cityName}: ${formatRupiah(i.amount, true)}`).join(' · ')}>
                {rentBreakdown.items.length} lokasi pool/cabang · per bln
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>Asuransi Armada</span>
              </div>
              <div className="font-mono text-base font-bold text-slate-900 mt-1">
                {formatRupiah(monthlyInsurance, true)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">
                {INSURANCE_PLAN_META[insurancePlan].shortLabel} · {state.buses.length} bus
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <Receipt className="w-3.5 h-3.5 text-[#B45309]" />
                <span>Estimasi Pajak (10%)</span>
              </div>
              <div className="font-mono text-base font-bold text-slate-900 mt-1">
                {formatRupiah(estimatedTax, true)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">
                Laba bln ini: {formatRupiah(Math.max(0, currentMonthProfit), true)}
              </div>
            </div>

            <div className="sm:col-span-3 rounded-xl border border-sky-200/80 bg-sky-50/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-slate-600">
                  Auto-debet rutin berikutnya ({nextBilling.label} · <strong>{nextBilling.daysUntil} hari lagi</strong>):
                </span>
                {state.lastMonthlyBillSummary && (
                  <div className="text-[10.5px] text-slate-500 mt-0.5">
                    Terakhir dibayar ({state.lastMonthlyBillSummary.monthLabel}):{' '}
                    <span className="font-mono font-medium">
                      {formatRupiah(state.lastMonthlyBillSummary.totalAmount, true)}
                    </span>{' '}
                    (Asuransi {formatRupiah(state.lastMonthlyBillSummary.insuranceAmount, true)}, Sewa{' '}
                    {formatRupiah(state.lastMonthlyBillSummary.rentAmount, true)}, Pajak{' '}
                    {formatRupiah(state.lastMonthlyBillSummary.taxAmount, true)})
                  </div>
                )}
              </div>
              <span className="font-mono text-sm font-bold text-[#0369A1]">
                {formatRupiah(projectedMonthlyTotal)}
              </span>
            </div>
          </div>

          {/* Pilihan Proteksi Asuransi */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2.5">
            <div>
              <div className="text-xs font-semibold text-slate-900">Paket Asuransi Armada</div>
              <p className="text-[10.5px] text-slate-500 mt-0.5">
                Otomatis memotong biaya klaim saat terjadi insiden teknis, cuaca, atau operan armada.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {INSURANCE_PLAN_ORDER.map((planId) => {
                const meta = INSURANCE_PLAN_META[planId];
                const active = insurancePlan === planId;
                const cost = getTotalMonthlyInsuranceCost(state.buses, planId);
                return (
                  <button
                    key={planId}
                    type="button"
                    onClick={() => onChangeInsurancePlan(planId)}
                    className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                      active
                        ? 'bg-[#0B192C] text-white border-[#0B192C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight">{meta.shortLabel}</div>
                    <div
                      className={`font-mono text-[10px] mt-1 ${
                        active ? 'text-sky-200' : 'text-slate-500'
                      }`}
                    >
                      {cost === 0 ? 'Gratis' : `${formatRupiah(cost, true)}/bln`}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-[10.5px] text-slate-600">
              {INSURANCE_PLAN_META[insurancePlan].description}
            </div>
          </div>
        </div>

        {/* Rincian Sewa Pool & Cabang */}
        {rentBreakdown.items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-700">Rincian Sewa Bulanan:</span>
            {rentBreakdown.items.map((item) => (
              <span
                key={item.cityId}
                className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-medium"
              >
                {item.cityName} {item.isHome ? '(Pool Pusat)' : '(Agen)'}:{' '}
                <strong className="font-mono">{formatRupiah(item.amount, true)}</strong>
              </span>
            ))}
          </div>
        )}

        {/* Tabel Legal STNK & Uji KIR Per Bus */}
        {state.buses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
            Belum ada armada terdaftar. Kewajiban STNK dan Uji KIR akan otomatis muncul setelah Anda membeli bus pertama.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Armada</th>
                  <th className="px-3.5 py-2.5 font-semibold">STNK Tahunan</th>
                  <th className="px-3.5 py-2.5 font-semibold">Uji KIR (6 Bln)</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.buses.map((bus) => {
                  const spec = CHASSIS_SPECS[bus.chassisId];
                  const stnk = getBusStnkQuote(bus, state.day);
                  const kir = getBusKirQuote(bus, state.day);
                  const stnkDate = getCalendarDayInfo(stnk.dueDay).shortDate;
                  const kirDate = getCalendarDayInfo(kir.dueDay).shortDate;

                  const badgeClass = (status: 'ok' | 'due_soon' | 'overdue') =>
                    status === 'overdue'
                      ? 'bg-red-50 text-[#B91C1C] border-red-200'
                      : status === 'due_soon'
                      ? 'bg-amber-50 text-[#B45309] border-amber-200'
                      : 'bg-emerald-50 text-[#15803D] border-emerald-200';

                  const statusText = (days: number) =>
                    days < 0 ? `Mati ${Math.abs(days)}h` : days === 0 ? 'Hari ini' : `H-${days}`;

                  return (
                    <tr key={bus.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {bus.hullNumber} · {bus.name}
                        </div>
                        <div className="text-[10.5px] text-slate-500">{spec.shortLabel}</div>
                      </td>

                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeClass(
                              stnk.status
                            )}`}
                          >
                            {statusText(stnk.daysRemaining)}
                          </span>
                          <span className="text-slate-700 font-medium">{stnkDate}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-mono mt-0.5">
                          {formatRupiah(stnk.baseCost, true)}
                          {stnk.penalty > 0 && (
                            <span className="text-[#B91C1C] font-semibold">
                              {' '}
                              + denda {formatRupiah(stnk.penalty, true)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeClass(
                              kir.status
                            )}`}
                          >
                            {statusText(kir.daysRemaining)}
                          </span>
                          <span className="text-slate-700 font-medium">{kirDate}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-mono mt-0.5">
                          {formatRupiah(kir.baseCost, true)}
                          {kir.penalty > 0 && (
                            <span className="text-[#B91C1C] font-semibold">
                              {' '}
                              + denda {formatRupiah(kir.penalty, true)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={state.cash < stnk.totalCost}
                            onClick={() => onRenewStnk(bus.id)}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                              stnk.status === 'overdue'
                                ? 'bg-[#B91C1C] text-white border-[#B91C1C] hover:bg-red-800'
                                : stnk.status === 'due_soon'
                                ? 'bg-amber-500 text-slate-950 border-amber-500 hover:bg-amber-400'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            STNK ({formatRupiah(stnk.totalCost, true)})
                          </button>
                          <button
                            type="button"
                            disabled={state.cash < kir.totalCost}
                            onClick={() => onRenewKir(bus.id)}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                              kir.status === 'overdue'
                                ? 'bg-[#B91C1C] text-white border-[#B91C1C] hover:bg-red-800'
                                : kir.status === 'due_soon'
                                ? 'bg-amber-500 text-slate-950 border-amber-500 hover:bg-amber-400'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            KIR ({formatRupiah(kir.totalCost, true)})
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
