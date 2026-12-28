import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquareText,
  Plus,
  Send,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { CHASSIS_SPECS, WEATHER_META } from '../game/constants';
import {
  computeBusStats,
  formatClock,
  formatRupiah,
  getCalendarDayInfo,
  getDaysUntilNextBilling,
  getEstimatedMonthlyTax,
  getFleetLegalSummary,
  getMonthlyRentBreakdown,
  getTotalMonthlyInsuranceCost,
  getUpcomingCalendarEvents,
  ledgerOperatingProfit,
} from '../game/engine';
import { ActiveTab, AssistantPlanItem, GameStateSnapshot } from '../game/types';
import type { FleetSubTab } from './StarterTutorial';

export interface AssistantAlert {
  id: string;
  severity: 'urgent' | 'warning' | 'info';
  title: string;
  detail: string;
  actionLabel?: string;
  targetTab?: ActiveTab;
  targetFleetSubTab?: FleetSubTab;
  targetBusId?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

interface AssistantDrawerProps {
  state: GameStateSnapshot;
  onClose: () => void;
  onOpenSettings: () => void;
  onNavigate: (tab: ActiveTab, fleetSubTab?: FleetSubTab, busId?: string) => void;
  onAddPlan: (text: string, targetDay?: number) => void;
  onTogglePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
}

export function computeAssistantAlerts(state: GameStateSnapshot): AssistantAlert[] {
  const alerts: AssistantAlert[] = [];
  const plans: AssistantPlanItem[] = state.assistantPlans ?? [];

  // 1. Rencana pribadi pemain yang jatuh tempo hari ini atau terlewat
  const duePlans = plans.filter((p) => !p.done && typeof p.targetDay === 'number' && p.targetDay <= state.day);
  for (const plan of duePlans.slice(0, 3)) {
    const overdue = (plan.targetDay ?? state.day) < state.day;
    alerts.push({
      id: `plan-${plan.id}`,
      severity: overdue ? 'urgent' : 'warning',
      title: overdue ? `Rencana Terlewat (Hari ${plan.targetDay})` : `Target Hari Ini (Hari ${state.day})`,
      detail: plan.text,
    });
  }

  // 2. Insiden aktif di jalan raya
  if (state.activeIncidents.length > 0) {
    alerts.push({
      id: 'incidents',
      severity: 'urgent',
      title: `${state.activeIncidents.length} insiden jalan butuh keputusan`,
      detail: `Tangani ${state.activeIncidents.map((i) => i.busHullNumber).join(', ')} agar jadwal tidak terlambat.`,
      actionLabel: 'Buka Peta',
      targetTab: 'peta',
    });
  }

  // 3. Pinjaman darurat aktif
  if (state.loanAmountOwed > 0) {
    alerts.push({
      id: 'loan',
      severity: 'warning',
      title: `Pinjaman aktif ${formatRupiah(state.loanAmountOwed, true)}`,
      detail: 'Sisihkan laba operasi untuk melunasi pinjaman agar bunga harian tidak menggerus kas.',
      actionLabel: 'Ke Keuangan',
      targetTab: 'keuangan',
    });
  }

  // 3b. Kewajiban legal STNK & Uji KIR
  const legal = getFleetLegalSummary(state.buses, state.day);
  const overdueLegal = legal.overdueStnkCount + legal.overdueKirCount;
  const dueSoonLegal = legal.dueSoonStnkCount + legal.dueSoonKirCount;
  if (overdueLegal > 0) {
    alerts.push({
      id: 'legal-overdue',
      severity: 'urgent',
      title: `${overdueLegal} dokumen STNK/KIR kedaluwarsa`,
      detail: `Rawan tilang Dishub & denda harian. Siapkan ${formatRupiah(legal.totalDueCost, true)} untuk segera perpanjang.`,
      actionLabel: 'Urus Legal',
      targetTab: 'keuangan',
    });
  } else if (dueSoonLegal > 0) {
    alerts.push({
      id: 'legal-due-soon',
      severity: 'warning',
      title: `${dueSoonLegal} STNK/KIR segera jatuh tempo`,
      detail: `Perpanjang sebelum tanggal jatuh tempo agar terhindar dari denda & razia (estimasi ${formatRupiah(legal.totalDueCost, true)}).`,
      actionLabel: 'Cek Keuangan',
      targetTab: 'keuangan',
    });
  }

  // 3c. Pengingat tagihan rutin bulanan (H-3 menuju tanggal 1)
  const nextBill = getDaysUntilNextBilling(state.day);
  if (state.buses.length > 0 && nextBill.daysUntil <= 3) {
    const insCost = getTotalMonthlyInsuranceCost(state.buses, state.insurancePlan ?? 'tlo');
    const rentCost = getMonthlyRentBreakdown(
      state.cities,
      state.homeCityId,
      state.branchCityIds
    ).total;
    const taxCost = getEstimatedMonthlyTax(state.currentMonthProfit ?? 0);
    const totalEst = insCost + rentCost + taxCost;
    if (totalEst > 0) {
      alerts.push({
        id: 'monthly-billing-soon',
        severity: 'info',
        title: `Tagihan bulanan ${nextBill.label} (${nextBill.daysUntil}h lagi)`,
        detail: `Estimasi auto-debet ${formatRupiah(totalEst, true)} (Asuransi, sewa pool/agen & pajak usaha).`,
        actionLabel: 'Lihat Rincian',
        targetTab: 'keuangan',
      });
    }
  }

  // 4. Bus kondisi rendah (< 55%)
  const lowCondBuses = state.buses.filter((b) => b.condition < 55);
  if (lowCondBuses.length > 0) {
    alerts.push({
      id: 'low-cond',
      severity: lowCondBuses.some((b) => b.condition < 40) ? 'urgent' : 'warning',
      title: `${lowCondBuses.length} bus perlu servis segera`,
      detail: lowCondBuses
        .slice(0, 3)
        .map((b) => `${b.hullNumber} (${Math.round(b.condition)}%)`)
        .join(', '),
      actionLabel: 'Buka Bengkel',
      targetTab: 'bengkel',
      targetBusId: lowCondBuses[0].id,
    });
  }

  // 5. Bus BBM menipis (< 28%)
  const lowFuelBuses = state.buses.filter((b) => {
    const cap = computeBusStats(b).tankCapacityLiters;
    return cap > 0 && b.fuelLiters / cap < 0.28;
  });
  if (lowFuelBuses.length > 0) {
    alerts.push({
      id: 'low-fuel',
      severity: 'warning',
      title: `${lowFuelBuses.length} bus solar hampir habis`,
      detail: lowFuelBuses
        .slice(0, 3)
        .map((b) => {
          const cap = computeBusStats(b).tankCapacityLiters;
          return `${b.hullNumber} (${Math.round((b.fuelLiters / cap) * 100)}%)`;
        })
        .join(', '),
      actionLabel: 'Cek Peta',
      targetTab: 'peta',
      targetBusId: lowFuelBuses[0].id,
    });
  }

  // 6. Sopir lelah (stamina < 45)
  const tiredDrivers = state.drivers.filter((d) => d.stamina < 45);
  if (tiredDrivers.length > 0) {
    alerts.push({
      id: 'tired-drivers',
      severity: 'warning',
      title: `${tiredDrivers.length} sopir mulai lelah`,
      detail: `${tiredDrivers
        .slice(0, 3)
        .map((d) => `${d.name.split(' ').slice(0, 2).join(' ')} (${Math.round(d.stamina)}%)`)
        .join(', ')}. Pertimbangkan sopir cadangan.`,
      actionLabel: 'Ke Karyawan',
      targetTab: 'karyawan',
    });
  }

  // 7. Armada idle belum punya sopir / rute
  const unassignedBuses = state.buses.filter((b) => !b.driverId || !b.routeId);
  if (unassignedBuses.length > 0) {
    alerts.push({
      id: 'unassigned',
      severity: 'info',
      title: `${unassignedBuses.length} bus belum jalan optimal`,
      detail: 'Pastikan setiap unit sudah memiliki sopir dan rute aktif supaya pemasukan terus jalan.',
      actionLabel: 'Ke Garasi',
      targetTab: 'armada',
      targetFleetSubTab: 'garasi',
      targetBusId: unassignedBuses[0].id,
    });
  }

  // 8. Belum punya bus / sopir sama sekali
  if (state.buses.length === 0) {
    alerts.push({
      id: 'no-bus',
      severity: 'info',
      title: 'Mulai armada pertamamu',
      detail: `Kas awal ${formatRupiah(state.cash, true)} cukup untuk 1 bus baru atau 2–3 bus bekas Ekonomi layak jalan.`,
      actionLabel: 'Cek Bus Bekas',
      targetTab: 'armada',
      targetFleetSubTab: 'bekas',
    });
  }

  // 9. Ulasan penumpang belum dibaca
  const unreadReviews = (state.reviews ?? []).filter((r) => r.isNew).length;
  if (unreadReviews > 0) {
    alerts.push({
      id: 'reviews',
      severity: 'info',
      title: `${unreadReviews} ulasan penumpang baru`,
      detail: 'Membalas ulasan dapat menjaga reputasi PO tetap tinggi.',
      actionLabel: 'Baca Ulasan',
      targetTab: 'ulasan',
    });
  }

  // 10. Event musiman mendatang (<= 4 hari lagi)
  const upcoming = getUpcomingCalendarEvents(state.day, 2).filter((e) => e.daysUntil <= 4);
  if (upcoming.length > 0) {
    const ev = upcoming[0];
    alerts.push({
      id: `event-${ev.startDay}`,
      severity: 'info',
      title: `${ev.eventName} dalam ${ev.daysUntil} hari`,
      detail: 'Siapkan armada prima, servis komponen, dan pertimbangkan penyesuaian tarif musiman.',
      actionLabel: 'Atur Rute',
      targetTab: 'rute',
    });
  }

  // 11. Rekomendasi bus bekas terbaik hari ini
  const readyUsed = (state.usedBuses ?? [])
    .filter((u) => u.condition >= 72)
    .sort((a, b) => a.price - b.price);
  if (readyUsed.length > 0 && state.cash >= readyUsed[0].price) {
    const u = readyUsed[0];
    const spec = CHASSIS_SPECS[u.chassisId];
    const savePct = Math.round((1 - u.price / u.newPriceRef) * 100);
    alerts.push({
      id: `used-deal-${u.id}`,
      severity: 'info',
      title: 'Peluang bus bekas siap jalan',
      detail: `${spec.shortLabel} (${u.modelYear}) kondisi ${u.condition}% seharga ${formatRupiah(
        u.price,
        true
      )} — hemat ${savePct}% dari baru.`,
      actionLabel: 'Lihat Bursa',
      targetTab: 'armada',
      targetFleetSubTab: 'bekas',
    });
  }

  return alerts;
}

const PLAN_TEMPLATES = [
  { label: 'Beli bus bekas siap jalan', offset: 1 },
  { label: 'Servis armada sebelum ramai', offset: 2 },
  { label: 'Rekrut sopir cadangan', offset: 1 },
  { label: 'Buka cabang kota baru', offset: 4 },
];

const QUICK_PROMPTS = [
  'Evaluasi kondisi PO-ku sekarang',
  'Ingatkan rencanaku & prioritas hari ini',
  'Saran bus bekas & ekspansi terbaik',
];

export function AssistantDrawer({
  state,
  onClose,
  onOpenSettings,
  onNavigate,
  onAddPlan,
  onTogglePlan,
  onDeletePlan,
}: AssistantDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<'pengingat' | 'rencana' | 'chat'>('pengingat');
  const [planText, setPlanText] = useState('');
  const [planDayInput, setPlanDayInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const assistantName = state.assistantName?.trim() || 'Raka — Asisten Operasi';
  const plans = state.assistantPlans ?? [];
  const alerts = useMemo(() => computeAssistantAlerts(state), [state]);
  const urgentCount = alerts.filter((a) => a.severity !== 'info').length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (drawerTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatLoading, drawerTab]);

  const buildApiContext = () => {
    const cal = getCalendarDayInfo(state.day);
    const activeBusCount = state.buses.filter(
      (b) => b.status === 'berjalan' || b.status === 'feri'
    ).length;
    const lowConditionBuses = state.buses
      .filter((b) => b.condition < 60)
      .slice(0, 6)
      .map((b) => `${b.hullNumber} ${Math.round(b.condition)}%`);
    const lowFuelBuses = state.buses
      .filter((b) => {
        const cap = computeBusStats(b).tankCapacityLiters;
        return cap > 0 && b.fuelLiters / cap < 0.35;
      })
      .slice(0, 6)
      .map((b) => {
        const cap = computeBusStats(b).tankCapacityLiters;
        return `${b.hullNumber} ${Math.round((b.fuelLiters / cap) * 100)}%`;
      });
    const tiredDriverNames = state.drivers
      .filter((d) => d.stamina < 50)
      .slice(0, 6)
      .map((d) => `${d.name} (${Math.round(d.stamina)}%)`);
    const upcomingEvents = getUpcomingCalendarEvents(state.day, 3).map(
      (e) => `${e.eventName} dalam ${e.daysUntil} hari`
    );

    const bestUsed = [...(state.usedBuses ?? [])]
      .filter((u) => u.condition >= 65)
      .sort((a, b) => a.price / b.condition - b.price / a.condition)[0];
    const bestUsedBusDeal = bestUsed
      ? `${CHASSIS_SPECS[bestUsed.chassisId].name} (${bestUsed.modelYear}), kondisi ${bestUsed.condition}%, ${bestUsed.odometerKm.toLocaleString('id-ID')} km, harga ${formatRupiah(bestUsed.price, true)} vs baru ${formatRupiah(bestUsed.newPriceRef, true)}`
      : '';

    const savedPlans = plans
      .filter((p) => !p.done)
      .slice(0, 10)
      .map((p) => (p.targetDay ? `[Hari ${p.targetDay}] ${p.text}` : p.text));

    return {
      companyName: state.companyName,
      assistantName,
      day: state.day,
      dateText: cal.formattedDate,
      clockText: formatClock(state.minutesOfDay),
      seasonLabel: `${cal.eventName} (${cal.badgeLabel})`,
      weatherLabel: WEATHER_META[state.weather].label,
      cashText: formatRupiah(state.cash),
      operatingProfitText: formatRupiah(ledgerOperatingProfit(state.currentLedger), true),
      reputation: Math.round(state.reputation),
      dieselPrice: state.dieselPricePerLiter,
      loanAmountOwed: state.loanAmountOwed,
      busCount: state.buses.length,
      activeBusCount,
      idleBusCount: state.buses.length - activeBusCount,
      lowConditionBuses,
      lowFuelBuses,
      driverCount: state.drivers.length,
      tiredDriverNames,
      cleanerCount: (state.cleaners ?? []).length,
      activeIncidentCount: state.activeIncidents.length,
      unreadReviewCount: (state.reviews ?? []).filter((r) => r.isNew).length,
      upcomingEvents,
      bestUsedBusDeal,
      savedPlans,
    };
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          context: buildApiContext(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'Gagal mendapatkan jawaban dari asisten AI.',
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply as string,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Koneksi ke server asisten terputus. Coba kirim ulang beberapa saat lagi.',
          isError: true,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handlePlanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = planText.trim();
    if (!cleaned) return;
    const parsedDay = planDayInput.trim() ? Number(planDayInput.trim()) : undefined;
    const targetDay =
      typeof parsedDay === 'number' && Number.isFinite(parsedDay) && parsedDay >= 1
        ? Math.floor(parsedDay)
        : undefined;
    onAddPlan(cleaned, targetDay);
    setPlanText('');
    setPlanDayInput('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/40"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Panel AI Asisten Operasi"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Header Deep Maritime Navy */}
        <div className="bg-[#0B192C] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/35 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-tight truncate">{assistantName}</h2>
              <p className="text-[11px] text-slate-300 tabular-nums truncate">
                Hari ke-{state.day} · {formatClock(state.minutesOfDay)} · {state.companyName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              title="Pengaturan Asisten"
              aria-label="Pengaturan Asisten"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Tutup Asisten"
              aria-label="Tutup Asisten"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Kontrol */}
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1 shrink-0">
          {(
            [
              {
                key: 'pengingat',
                label: 'Pengingat',
                icon: Bell,
                badge: urgentCount > 0 ? urgentCount : null,
              },
              {
                key: 'rencana',
                label: 'Rencana',
                icon: ClipboardList,
                badge: plans.filter((p) => !p.done).length || null,
              },
              {
                key: 'chat',
                label: 'Tanya AI',
                icon: MessageSquareText,
                badge: null,
              },
            ] as const
          ).map((t) => {
            const active = drawerTab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setDrawerTab(t.key)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0B192C] shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#0369A1]' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {t.badge !== null && (
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded leading-none tabular-nums ${
                      t.key === 'pengingat'
                        ? 'bg-amber-100 text-[#B45309]'
                        : 'bg-sky-100 text-[#0369A1]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Isi Panel */}
        {drawerTab === 'pengingat' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {alerts.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#15803D] mx-auto" />
                <p className="text-sm font-semibold text-slate-800">Semua operasi berjalan rapi</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tidak ada peringatan darurat saat ini. Kamu bisa menulis target ekspansi di tab{' '}
                  <strong>Rencana</strong> atau diskusi strategi di <strong>Tanya AI</strong>.
                </p>
              </div>
            ) : (
              alerts.map((al) => {
                const styleMap =
                  al.severity === 'urgent'
                    ? 'bg-red-50/70 border-red-200/90 text-red-950'
                    : al.severity === 'warning'
                    ? 'bg-amber-50/70 border-amber-200/90 text-amber-950'
                    : 'bg-slate-50 border-slate-200/90 text-slate-900';
                const labelText =
                  al.severity === 'urgent'
                    ? 'Prioritas'
                    : al.severity === 'warning'
                    ? 'Perhatian'
                    : 'Saran';
                const labelColor =
                  al.severity === 'urgent'
                    ? 'text-[#B91C1C]'
                    : al.severity === 'warning'
                    ? 'text-[#B45309]'
                    : 'text-[#0369A1]';

                return (
                  <div key={al.id} className={`rounded-xl border p-3 space-y-1.5 ${styleMap}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className={`text-[10.5px] font-bold ${labelColor}`}>{labelText}</div>
                        <div className="text-xs font-bold text-slate-900 leading-snug">
                          {al.title}
                        </div>
                      </div>
                      {al.severity === 'urgent' && (
                        <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-[11.5px] text-slate-700 leading-relaxed">{al.detail}</p>
                    {al.targetTab && al.actionLabel && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(al.targetTab!, al.targetFleetSubTab, al.targetBusId);
                          onClose();
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0369A1] hover:text-[#075985]"
                      >
                        {al.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {drawerTab === 'rencana' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <form onSubmit={handlePlanSubmit} className="p-4 border-b border-slate-200 space-y-2.5 shrink-0">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Tambah target / pengingat rencana
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={planText}
                  onChange={(e) => setPlanText(e.target.value)}
                  placeholder="Misal: Beli bus bekas kondisi >75% untuk rute Bandung"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={planDayInput}
                    onChange={(e) => setPlanDayInput(e.target.value)}
                    placeholder={`Target hari (opsional, kini H${state.day})`}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!planText.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1 shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Simpan
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {PLAN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setPlanText(tpl.label);
                      setPlanDayInput(String(state.day + tpl.offset));
                    }}
                    className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[10.5px] font-medium text-slate-600 transition-colors"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </form>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {plans.length === 0 ? (
                <div className="text-center py-8 space-y-1.5">
                  <ClipboardList className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">Belum ada rencana tersimpan</p>
                  <p className="text-[11px] text-slate-500">
                    Catat target jangka pendek atau panjangmu — asisten akan mengingatkan otomatis
                    saat harinya tiba dan saat kamu bertanya ke AI.
                  </p>
                </div>
              ) : (
                plans.map((p) => {
                  const isDue = !p.done && typeof p.targetDay === 'number' && p.targetDay <= state.day;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border px-3 py-2.5 flex items-start gap-2.5 transition-colors ${
                        p.done
                          ? 'bg-slate-50/70 border-slate-200/70'
                          : isDue
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onTogglePlan(p.id)}
                        aria-label={p.done ? 'Tandai belum selesai' : 'Tandai selesai'}
                        className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          p.done
                            ? 'bg-[#15803D] border-[#15803D] text-white'
                            : 'bg-white border-slate-300 hover:border-[#0369A1]'
                        }`}
                      >
                        {p.done && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs leading-snug ${
                            p.done ? 'line-through text-slate-400' : 'text-slate-900 font-medium'
                          }`}
                        >
                          {p.text}
                        </div>
                        <div className="text-[10.5px] text-slate-500 tabular-nums mt-0.5">
                          {typeof p.targetDay === 'number' ? (
                            <span className={isDue ? 'font-semibold text-[#B45309]' : ''}>
                              Target Hari {p.targetDay}
                              {isDue
                                ? p.targetDay < state.day
                                  ? ' · Terlewat'
                                  : ' · Hari ini'
                                : ''}
                            </span>
                          ) : (
                            <span>Tanpa batas hari</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePlan(p.id)}
                        aria-label="Hapus rencana"
                        className="text-slate-400 hover:text-[#B91C1C] p-1 rounded shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {drawerTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="space-y-3 py-4">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900">
                      Halo, aku {assistantName.split('—')[0].trim()}!
                    </div>
                    <p className="text-[11.5px] text-slate-600 leading-relaxed">
                      Tanyakan apa saja soal arus kas, strategi rute, rekomendasi bus bekas hari ini,
                      atau minta aku mengingatkan rencana yang sudah kamu simpan.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">Pertanyaan cepat:</div>
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => void sendMessage(qp)}
                        className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0369A1]/40 text-xs font-medium text-slate-800 transition-colors"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#0369A1] text-white'
                          : m.isError
                          ? 'bg-red-50 border border-red-200 text-[#B91C1C]'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-slate-100 text-slate-600 px-3.5 py-2.5 text-xs flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0369A1]" />
                    <span>Menganalisis kondisi PO kamu...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(chatInput);
              }}
              className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                maxLength={800}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tulis pertanyaan atau rencana..."
                disabled={chatLoading}
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1] disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || chatLoading}
                aria-label="Kirim pesan"
                className="w-9 h-9 rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-400 flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
}
