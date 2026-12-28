import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Bus as BusIcon,
  CheckCircle2,
  Eye,
  Info,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Route as RouteIcon,
  Save,
  Settings,
  Star,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
  Building2,
} from 'lucide-react';
import {
  ACCESSORY_PRICES,
  BUS_WASH_COST,
  CHASSIS_SPECS,
  EMERGENCY_LOAN_AMOUNT,
  ONBOARD_SERVICES,
  ROUTES,
} from './game/constants';
import {
  playBasuriHorn,
  playCashChime,
  playIncidentAlert,
  playUiTick,
  playUpgradeClick,
  playWashSound,
} from './game/audio';
import { useBusSound } from './game/useBusSound';
import {
  addLog,
  autoAssignIdleCleaners,
  autoAssignIdleDrivers,
  autoCleanDirtyBuses,
  buildCustomRoute,
  busMeetsTier,
  clampAutoRepairThreshold,
  clampRouteFare,
  clearSavedState,
  computeBusResaleValue,
  computeBusStats,
  computeComponentCondition,
  computeEstimatedTripPassengers,
  computeInsuranceClaim,
  computePlannedLegMinutes,
  createEmptyLegFacts,
  createInitialState,
  deleteSaveSlot,
  exportSaveCode,
  exportSaveJson,
  formatClock,
  formatHour,
  formatOperatingWindow,
  formatRupiah,
  GAME_MINUTES_PER_TIMER_UNIT,
  getActiveSaveSlot,
  getAllRoutes,
  getBranchOpenCost,
  getBusKirQuote,
  getBusStnkQuote,
  getCalendarDayInfo,
  getCityById,
  getDefaultDepartureTimes,
  getFleetLegalSummary,
  getNextDepartureInfo,
  getRouteById,
  getRouteDirectionFromBranch,
  getRouteLabel,
  getSaveSlotSummaries,
  getServicePartCost,
  getTimeDemandPeriod,
  getUpgradeTier,
  getUsedBusInitialLegalDays,
  importSaveCodeOrJson,
  INSURANCE_PLAN_META,
  isBusAtTerminal,
  isHourWithinOperatingWindow,
  isRouteConnectedToBranches,
  KIR_CYCLE_DAYS,
  ledgerOperatingProfit,
  loadSavedState,
  loadSaveSlot,
  normalizeDepartureTimes,
  SaveSlotIndex,
  SaveSlotSummary,
  saveState,
  saveToSlot,
  setActiveSaveSlot,
  STNK_CYCLE_DAYS,
  tickSimulation,
} from './game/engine';
import type { ReviewReplyOption } from './game/reviews';
import {
  ActiveTab,
  AssistantPlanItem,
  Bus,
  ChassisId,
  Cleaner,
  DailyLedger,
  DrivingStyle,
  GamePhase,
  GameStateSnapshot,
  IncidentOption,
  InsurancePlan,
  OnboardServiceKey,
  ServicePart,
  SimulationSpeed,
} from './game/types';
import { WEATHER_META } from './game/constants';
import { StartScreen } from './components/StartScreen';
import { NusantaraMap } from './components/NusantaraMap';
import type { AccessoryKind } from './components/FleetWorkshopView';
import { LongGoals } from './components/LongGoals';
import { FleetSubTab, getTutorialStatus, StarterTutorial } from './components/StarterTutorial';
import { computeAssistantAlerts } from './components/AssistantDrawer';
import { LoadingScreen } from './components/LoadingScreen';

const loadFleetWorkshopView = () => import('./components/FleetWorkshopView');
const loadWorkshopView = () => import('./components/WorkshopView');
const loadRoutesView = () => import('./components/RoutesView');
const loadFinanceView = () => import('./components/FinanceView');
const loadEmployeesView = () => import('./components/EmployeesView');
const loadReviewsView = () => import('./components/ReviewsView');

const FleetWorkshopView = lazy(() =>
  loadFleetWorkshopView().then((m) => ({ default: m.FleetWorkshopView }))
);
const WorkshopView = lazy(() =>
  loadWorkshopView().then((m) => ({ default: m.WorkshopView }))
);
const RoutesView = lazy(() =>
  loadRoutesView().then((m) => ({ default: m.RoutesView }))
);
const FinanceView = lazy(() =>
  loadFinanceView().then((m) => ({ default: m.FinanceView }))
);
const Terminal3D = lazy(() => import('./components/Terminal3D'));
const LiveRoadView = lazy(() =>
  import('./components/LiveRoadView').then((m) => ({ default: m.LiveRoadView }))
);
const EmployeesView = lazy(() =>
  loadEmployeesView().then((m) => ({ default: m.EmployeesView }))
);
const ReviewsView = lazy(() =>
  loadReviewsView().then((m) => ({ default: m.ReviewsView }))
);
const AssistantDrawer = lazy(() =>
  import('./components/AssistantDrawer').then((m) => ({ default: m.AssistantDrawer }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const SaveSlotsModal = lazy(() =>
  import('./components/SaveSlotsModal').then((m) => ({ default: m.SaveSlotsModal }))
);
const DailySummaryModal = lazy(() =>
  import('./components/DailySummaryModal').then((m) => ({ default: m.DailySummaryModal }))
);

interface ToastMessage {
  id: string;
  text: string;
  detail?: string;
  tone: 'info' | 'success' | 'warning' | 'arrival';
}

const DEFAULT_BUS_NAMES = [
  'Surya Selatan',
  'Mutiara Khatulistiwa',
  'Cakrawala Timur',
  'Lentera Minang',
  'Pijar Celebes',
  'Arjuna Ekspres',
  'Bromo Perdana',
  'Sriwijaya Prima',
  'Kencana Borneo',
  'Dewata Sejati',
];

export default function App() {
  const savedOnLoad = useRef<GameStateSnapshot | null>(loadSavedState());
  const [activeSlot, setActiveSlot] = useState<SaveSlotIndex>(() => getActiveSaveSlot());
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() => getSaveSlotSummaries());
  const [phase, setPhase] = useState<GamePhase>('START');
  const [state, setState] = useState<GameStateSnapshot>(
    () => savedOnLoad.current ?? createInitialState()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('peta');
  const [fleetSubTab, setFleetSubTab] = useState<FleetSubTab>('dealer');
  const [speed, setSpeed] = useState<SimulationSpeed>(1);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [watchingBusId, setWatchingBusId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [dailyReportModal, setDailyReportModal] = useState<{
    ledger: DailyLedger;
    prevNetProfit?: number;
  } | null>(null);
  const resumeSpeedAfterReportRef = useRef<SimulationSpeed | null>(null);
  const [showAssistant, setShowAssistant] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isLayoutFullscreen, setIsLayoutFullscreen] = useState(false);
  const isFullscreen = isNativeFullscreen || isLayoutFullscreen;
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nusantara_transit_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('nusantara_transit_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Abaikan jika penyimpanan browser dibatasi
    }
  }, [darkMode]);

  useBusSound(state.buses, state.soundEnabled);
  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const refreshSaveSlots = useCallback(() => {
    setSaveSlots(getSaveSlotSummaries());
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const watchingBusIdRef = useRef(watchingBusId);
  watchingBusIdRef.current = watchingBusId;
  const toastTimersRef = useRef<Set<number>>(new Set());
  const pendingSaveTimerRef = useRef<number | null>(null);
  const hasPendingSaveRef = useRef(false);
  const isScrollingRef = useRef(false);
  const scrollIdleTimerRef = useRef<number | null>(null);
  const pendingSimDtRef = useRef(0);
  const loadingRunIdRef = useRef(0);
  const [loadingOverlay, setLoadingOverlay] = useState<{
    companyName: string;
    progress: number;
    statusText: string;
    fading: boolean;
  } | null>(null);

  const runEnterGameLoading = useCallback(
    (companyName: string, applyGameState: () => void, onReady?: () => void) => {
      const runId = ++loadingRunIdRef.current;
      const isCurrent = () => loadingRunIdRef.current === runId;
      const wait = (ms: number) => new Promise<void>((res) => window.setTimeout(res, ms));
      const nextFrame = () =>
        new Promise<void>((res) => window.requestAnimationFrame(() => res()));
      const withTimeout = <T,>(promise: Promise<T>, ms: number) =>
        Promise.race([promise.catch(() => undefined), wait(ms)]);

      setLoadingOverlay({
        companyName,
        progress: 14,
        statusText: 'Menyiapkan data armada & rute...',
        fading: false,
      });

      void (async () => {
        await nextFrame();
        if (!isCurrent()) return;

        // Mount halaman permainan dalam kondisi jeda agar tidak bertabrakan dengan render awal
        setSpeed(0);
        applyGameState();
        setPhase('PLAYING');
        setLoadingOverlay({
          companyName,
          progress: 38,
          statusText: 'Memuat peta & antarmuka ruang kendali...',
          fading: false,
        });

        await nextFrame();
        await nextFrame();
        if (!isCurrent()) return;

        setLoadingOverlay({
          companyName,
          progress: 62,
          statusText: 'Menyiapkan gambar armada bus...',
          fading: false,
        });

        // Preload & decode 4 gambar studio bus unik agar tab Armada & Bengkel langsung siap
        const uniqueUrls = Array.from(
          new Set(Object.values(CHASSIS_SPECS).map((s) => s.imageUrl))
        );
        await withTimeout(
          Promise.allSettled(
            uniqueUrls.map(
              (url) =>
                new Promise<void>((resolve) => {
                  const img = new Image();
                  img.decoding = 'async';
                  img.onload = () => {
                    if (typeof img.decode === 'function') {
                      img.decode().then(() => resolve(), () => resolve());
                    } else {
                      resolve();
                    }
                  };
                  img.onerror = () => resolve();
                  img.src = url;
                })
            )
          ),
          1200
        );
        if (!isCurrent()) return;

        setLoadingOverlay({
          companyName,
          progress: 82,
          statusText: 'Menyiapkan tab Armada, Rute & Keuangan...',
          fading: false,
        });

        // Hangatkan modul tab sekunder agar perpindahan tab berikutnya mulus tanpa jeda muat
        await withTimeout(
          Promise.allSettled([
            loadFleetWorkshopView(),
            loadRoutesView(),
            loadWorkshopView(),
            loadEmployeesView(),
            loadReviewsView(),
            loadFinanceView(),
          ]),
          1800
        );
        if (!isCurrent()) return;

        setLoadingOverlay({
          companyName,
          progress: 100,
          statusText: 'Siap beroperasi!',
          fading: false,
        });
        await wait(180);
        if (!isCurrent()) return;

        setLoadingOverlay((prev) => (prev ? { ...prev, fading: true } : null));
        setSpeed(1);
        onReady?.();

        await wait(320);
        if (!isCurrent()) return;
        setLoadingOverlay(null);
      })();
    },
    []
  );

  const handleMainScroll = useCallback(() => {
    isScrollingRef.current = true;
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = window.setTimeout(() => {
      scrollIdleTimerRef.current = null;
      isScrollingRef.current = false;
    }, 220);
  }, []);

  const cancelPendingSave = useCallback(() => {
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    hasPendingSaveRef.current = false;
  }, []);

  const flushPendingSave = useCallback(() => {
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    if (hasPendingSaveRef.current) {
      hasPendingSaveRef.current = false;
      saveState(stateRef.current);
    }
  }, []);

  const scheduleSave = useCallback((next: GameStateSnapshot) => {
    stateRef.current = next;
    hasPendingSaveRef.current = true;
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
    }
    pendingSaveTimerRef.current = window.setTimeout(() => {
      pendingSaveTimerRef.current = null;
      hasPendingSaveRef.current = false;
      saveState(stateRef.current);
    }, 650);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
      loadingRunIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onHidden = () => {
      if (document.hidden) {
        hasPendingSaveRef.current = false;
        if (pendingSaveTimerRef.current !== null) {
          window.clearTimeout(pendingSaveTimerRef.current);
          pendingSaveTimerRef.current = null;
        }
        saveState(stateRef.current);
      }
    };
    const onPageHide = () => {
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
        pendingSaveTimerRef.current = null;
      }
      hasPendingSaveRef.current = false;
      saveState(stateRef.current);
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      flushPendingSave();
    };
  }, [phase, flushPendingSave]);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info', detail?: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, text, tone, detail }]);
      const duration = tone === 'arrival' ? 4800 : 3800;
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(timerId);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
      toastTimersRef.current.add(timerId);
    },
    []
  );

  useEffect(() => {
    const syncNativeFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
      setIsNativeFullscreen(active);
      if (active) setIsLayoutFullscreen(false);
    };
    document.addEventListener('fullscreenchange', syncNativeFs);
    document.addEventListener('webkitfullscreenchange', syncNativeFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFs);
      document.removeEventListener('webkitfullscreenchange', syncNativeFs);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const nativeActive = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

    if (nativeActive) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        // Fallback di bawah
      }
      setIsLayoutFullscreen(false);
      return;
    }

    if (isLayoutFullscreen) {
      setIsLayoutFullscreen(false);
      return;
    }

    try {
      if (rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
        return;
      }
      if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Browser atau frame preview membatasi Fullscreen API — pakai mode penuh dalam jendela
    }
    setIsLayoutFullscreen(true);
    pushToast(
      'Mode layar penuh aktif',
      'info',
      'Tekan F atau Esc untuk kembali ke tampilan normal.'
    );
  }, [isLayoutFullscreen, pushToast]);

  // Pintasan keyboard global (hanya saat tidak sedang mengetik di input)
  useEffect(() => {
    const TAB_ORDER: ActiveTab[] = [
      'peta',
      'terminal',
      'armada',
      'bengkel',
      'karyawan',
      'rute',
      'ulasan',
      'keuangan',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (dailyReportModal) {
          setDailyReportModal(null);
          if (resumeSpeedAfterReportRef.current !== null) {
            setSpeed(resumeSpeedAfterReportRef.current);
            resumeSpeedAfterReportRef.current = null;
          }
        } else if (showSaveModal) setShowSaveModal(false);
        else if (showSettings) setShowSettings(false);
        else if (showAssistant) setShowAssistant(false);
        else if (showResetConfirm) setShowResetConfirm(false);
        else if (watchingBusIdRef.current) setWatchingBusId(null);
        else if (isLayoutFullscreen) setIsLayoutFullscreen(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey) return;

      if (!e.altKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (phase !== 'PLAYING') return;

      if (e.altKey && e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        const nextTab = TAB_ORDER[Number(e.key) - 1];
        if (nextTab) setActiveTab(nextTab);
        return;
      }

      if (e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpeed((s) => (s === 0 ? 1 : 0));
      } else if (e.key === '1') {
        setSpeed(1);
      } else if (e.key === '2') {
        setSpeed(2);
      } else if (e.key === '3') {
        setSpeed(4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, dailyReportModal, showSaveModal, showSettings, showAssistant, showResetConfirm, isLayoutFullscreen, toggleFullscreen]);

  // Loop simulasi adaptif: berhenti total saat jeda / tab tersembunyi agar CPU & baterai hemat
  const isSimulationActive = phase === 'PLAYING' && speed > 0;
  useEffect(() => {
    if (!isSimulationActive) return;

    let timerId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    let saveAccumulator = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      // Cek sering, supaya setiap menit game tampil satu per satu
      timerId = window.setTimeout(step, document.hidden ? 1000 : 50);
    };

    const step = () => {
      if (cancelled) return;
      const now = performance.now();
      const rawDt = Math.max(0, Math.min(2.0, (now - lastTime) / 1000));
      lastTime = now;

      if (!document.hidden && speedRef.current > 0) {
        // Satu langkah = tepat 1 menit game. Keterlambatan browser dibuang agar jam tidak melompat.
        const stepSeconds = 1 / speedRef.current;
        pendingSimDtRef.current = Math.min(stepSeconds * 2, pendingSimDtRef.current + rawDt);
        if (pendingSimDtRef.current < stepSeconds) {
          scheduleNext();
          return;
        }
        pendingSimDtRef.current -= stepSeconds;
        let remainingDt = stepSeconds;
        saveAccumulator += remainingDt;

        let next = stateRef.current;
        const arrivals: ReturnType<typeof tickSimulation>['events']['arrivals'] = [];
        const restStops: ReturnType<typeof tickSimulation>['events']['restStops'] = [];
        const reviewsAdded: ReturnType<typeof tickSimulation>['events']['reviewsAdded'] = [];
        let incidentSpawned = false;
        let tripCompletedCount = 0;
        let revenueEarned = 0;
        let daySummary: ReturnType<typeof tickSimulation>['events']['daySummary'];
        let seasonChanged: ReturnType<typeof tickSimulation>['events']['seasonChanged'];
        let toast: string | undefined;

        while (remainingDt > 0.0001) {
          const chunk = remainingDt;
          remainingDt -= chunk;
          const res = tickSimulation(next, chunk, speedRef.current);
          next = res.next;
          if (res.events.incidentSpawned) incidentSpawned = true;
          tripCompletedCount += res.events.tripCompletedCount;
          revenueEarned += res.events.revenueEarned;
          if (res.events.arrivals.length > 0) arrivals.push(...res.events.arrivals);
          if (res.events.restStops.length > 0) restStops.push(...res.events.restStops);
          if (res.events.reviewsAdded.length > 0) reviewsAdded.push(...res.events.reviewsAdded);
          if (res.events.daySummary) daySummary = res.events.daySummary;
          if (res.events.seasonChanged) seasonChanged = res.events.seasonChanged;
          if (res.events.toast) toast = res.events.toast;
        }

        const events = {
          incidentSpawned,
          tripCompletedCount,
          revenueEarned,
          arrivals,
          restStops,
          reviewsAdded,
          daySummary,
          seasonChanged,
          toast,
        };

        stateRef.current = next;
        setState(next);

        if (events.incidentSpawned) {
          playIncidentAlert(next.soundEnabled);
          pushToast('Ada kejadian jalan raya yang memerlukan keputusan Anda.', 'warning');
        } else if (events.tripCompletedCount > 0 && events.revenueEarned > 0) {
          playCashChime(next.soundEnabled);
        }

        if (events.arrivals.length > 0) {
          for (const arrival of events.arrivals) {
            const profitText = `${arrival.netProfit >= 0 ? '+' : ''}${formatRupiah(arrival.netProfit, true)}`;
            const tripRevs = events.reviewsAdded.filter((r) => r.busId === arrival.busId);
            const avgRevText =
              tripRevs.length > 0
                ? ` · ${(
                    tripRevs.reduce((acc, r) => acc + r.rating, 0) / tripRevs.length
                  ).toFixed(1)}★`
                : '';
            pushToast(
              `${arrival.busHullNumber} tiba di ${arrival.destinationName}`,
              'arrival',
              `${arrival.passengers} penumpang · ${arrival.onTime ? 'Tepat waktu' : 'Terlambat'}${avgRevText} · ${profitText}`
            );
          }
        }

        if (events.restStops.length > 0) {
          for (const rs of events.restStops) {
            pushToast(
              `${rs.busHullNumber} istirahat di Rest Area`,
              'warning',
              `${rs.driverName} ${rs.reason === 'kritis' ? 'sangat lelah' : 'wajib istirahat 4 jam'} · delay +${rs.delayMinutes} mnt`
            );
          }
        }

        if (events.daySummary) {
          const ds = events.daySummary;
          const statusText =
            ds.netOperatingProfit > 0
              ? 'LABA'
              : ds.netOperatingProfit < 0
              ? 'RUGI'
              : 'IMPAS';
          pushToast(
            `Ringkasan ${ds.weekday}: ${statusText} ${formatRupiah(ds.netOperatingProfit, true)}`,
            ds.netOperatingProfit >= 0 ? 'success' : 'warning',
            `${ds.tripsCompleted} trip · ${ds.passengersCarried} pnp · Masuk ${formatRupiah(ds.revenue, true)} · Beban ${formatRupiah(ds.operatingExpense, true)}`
          );
          if (stateRef.current.showDailySummaryModal !== false && ds.closedLedger) {
            if (speedRef.current > 0) {
              resumeSpeedAfterReportRef.current = speedRef.current;
              setSpeed(0);
            }
            setDailyReportModal({
              ledger: ds.closedLedger,
              prevNetProfit: ds.previousNetOperatingProfit,
            });
          }
        }

        if (events.seasonChanged) {
          const sc = events.seasonChanged;
          const extra =
            sc.fareCapMultiplier > 1
              ? ` · Tuslah +${Math.round((sc.fareCapMultiplier - 1) * 100)}%`
              : '';
          pushToast(
            `Kalender: ${sc.eventName} (${sc.badgeLabel})`,
            sc.demandMultiplier >= 1.25 ? 'arrival' : 'info',
            `${sc.description}${extra}`
          );
        }

        if (events.toast) {
          pushToast(events.toast, 'info');
        }

        if (saveAccumulator >= 25) {
          saveAccumulator = 0;
          hasPendingSaveRef.current = false;
          if (pendingSaveTimerRef.current !== null) {
            window.clearTimeout(pendingSaveTimerRef.current);
            pendingSaveTimerRef.current = null;
          }
          saveState(stateRef.current);
        }
      }

      scheduleNext();
    };

    const onVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    scheduleNext();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isSimulationActive, pushToast]);

  useEffect(() => {
    const onSaveFailed = () =>
      pushToast('Simpan otomatis gagal. Salin kode simpanan sebagai cadangan.', 'warning');
    window.addEventListener('nt-save-failed', onSaveFailed);
    return () => window.removeEventListener('nt-save-failed', onSaveFailed);
  }, [pushToast]);

  const mutateAndSave = useCallback(
    (updater: (prev: GameStateSnapshot) => GameStateSnapshot) => {
      setState((prev) => {
        const next = updater(prev);
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const handleStartNew = (
    companyName: string,
    homeCityId = 'jakarta',
    targetSlot?: SaveSlotIndex
  ) => {
    cancelPendingSave();
    const slot = targetSlot ?? activeSlot;
    setActiveSaveSlot(slot);
    setActiveSlot(slot);
    clearSavedState(slot);
    const fresh = createInitialState(companyName, homeCityId);
    const branchName = getCityById(fresh.homeCityId)?.name ?? 'Jakarta';
    savedOnLoad.current = fresh;
    stateRef.current = fresh;
    saveState(fresh, slot);
    runEnterGameLoading(
      fresh.companyName,
      () => {
        setState(fresh);
        refreshSaveSlots();
        setSelectedBusId(fresh.buses[0]?.id ?? null);
        setWatchingBusId(null);
        setFleetSubTab(fresh.buses.length === 0 ? 'dealer' : 'garasi');
        setActiveTab('peta');
      },
      () => {
        playUpgradeClick(true);
        pushToast(
          `${fresh.companyName} resmi berdiri di cabang ${branchName} (Slot ${slot}).`,
          'success',
          'Modal awal Rp 2,75 M. Buat rute dari pool cabang langsung di Peta atau tab Rute.'
        );
      }
    );
  };

  const handleOpenBranch = (cityId: string) => {
    const city = getCityById(cityId);
    if (!city) return;
    const currentBranches = stateRef.current.branchCityIds ?? [stateRef.current.homeCityId ?? 'jakarta'];
    if (currentBranches.includes(cityId)) {
      pushToast(`Cabang ${city.name} sudah aktif.`, 'info');
      return;
    }
    const cost = getBranchOpenCost(city);
    if (stateRef.current.cash < cost) {
      pushToast(
        `Saldo belum cukup untuk membuka cabang ${city.name} (${formatRupiah(cost, true)}).`,
        'warning'
      );
      return;
    }
    mutateAndSave((prev) => {
      const branches = prev.branchCityIds ?? [prev.homeCityId ?? 'jakarta'];
      if (branches.includes(cityId)) return prev;
      return {
        ...prev,
        cash: prev.cash - cost,
        branchCityIds: [...branches, cityId],
        currentLedger: {
          ...prev.currentLedger,
          upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + cost,
        },
        logs: addLog(
          prev.logs,
          prev.day,
          prev.minutesOfDay,
          'rute',
          `Cabang pool baru dibuka di ${city.name} (${city.island}).`,
          -cost
        ),
      };
    });
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(
      `Cabang ${city.name} resmi dibuka!`,
      'success',
      'Rute dari/ke kota ini sekarang bisa langsung diberangkatkan.'
    );
  };

  const handleContinue = (slot?: SaveSlotIndex) => {
    const targetSlot = slot ?? activeSlot;
    const loaded = loadSaveSlot(targetSlot) ?? savedOnLoad.current;
    if (!loaded) return;
    setActiveSaveSlot(targetSlot);
    setActiveSlot(targetSlot);
    savedOnLoad.current = loaded;
    stateRef.current = loaded;
    runEnterGameLoading(
      loaded.companyName,
      () => {
        setState(loaded);
        setSelectedBusId(loaded.buses[0]?.id ?? null);
        setWatchingBusId(null);
        setFleetSubTab(loaded.buses.length === 0 ? 'dealer' : 'garasi');
        refreshSaveSlots();
        setActiveTab('peta');
      },
      () => {
        playUiTick(loaded.soundEnabled);
      }
    );
  };

  const handleTutorialNavigate = useCallback((tab: ActiveTab, nextFleetSubTab?: FleetSubTab) => {
    if (nextFleetSubTab) setFleetSubTab(nextFleetSubTab);
    setActiveTab(tab);
  }, []);

  const handleDismissTutorial = useCallback(() => {
    mutateAndSave((prev) => ({ ...prev, tutorialDismissed: true }));
  }, [mutateAndSave]);

  const handleOpenTutorial = useCallback(() => {
    mutateAndSave((prev) => ({ ...prev, tutorialDismissed: false }));
  }, [mutateAndSave]);

  const handleResolveIncident = (incidentId: string, option: IncidentOption) => {
    let toastNote = `Keputusan diterapkan: ${option.label}`;
    let canProceed = true;
    mutateAndSave((prev) => {
      const inc = prev.activeIncidents.find((i) => i.id === incidentId);
      if (!inc) {
        canProceed = false;
        return prev;
      }
      const claim = computeInsuranceClaim(inc.category, option.cost, prev.insurancePlan ?? 'tlo');
      const effectiveCost = option.cost > 0 ? claim.netCost : option.cost;
      if (effectiveCost > 0 && prev.cash < effectiveCost) {
        canProceed = false;
        return prev;
      }

      const currentLedger = { ...prev.currentLedger };
      if (effectiveCost > 0) currentLedger.incidentExpense += effectiveCost;
      else if (effectiveCost < 0) currentLedger.charterRevenue += -effectiveCost;
      if (claim.coveredAmount > 0) {
        toastNote = `${option.label} (asuransi menanggung ${formatRupiah(claim.coveredAmount, true)})`;
      }

      const buses = prev.buses.map((b) => {
        if (b.id !== inc.busId) return b;
        const nextComponents =
          option.conditionDelta !== 0
            ? {
                tires: Math.max(8, Math.min(100, b.components.tires + option.conditionDelta)),
                brakes: Math.max(8, Math.min(100, b.components.brakes + option.conditionDelta)),
                oil: Math.max(8, Math.min(100, b.components.oil + option.conditionDelta * 0.6)),
              }
            : b.components;
        const drvStamina = prev.drivers.find((d) => d.id === b.driverId)?.stamina ?? 85;
        const baseFacts = b.currentLegFacts
          ? {
              ...b.currentLegFacts,
              weathersSeen: [...b.currentLegFacts.weathersSeen],
              incidents: [...b.currentLegFacts.incidents],
            }
          : createEmptyLegFacts(prev.minutesOfDay - b.legElapsedMinutes, prev.weather, drvStamina);
        baseFacts.incidents.push({
          title: inc.title,
          category: inc.category,
          optionLabel: option.label,
          delayMinutes: option.delayMinutes,
          reputationDelta: option.reputationDelta,
        });
        return {
          ...b,
          activeIncidentId: null,
          status: 'berjalan' as const,
          components: nextComponents,
          condition: computeComponentCondition(nextComponents),
          fuelLiters: option.fuelDelta ? Math.max(0, b.fuelLiters + option.fuelDelta) : b.fuelLiters,
          delaySecondsRemaining:
            b.delaySecondsRemaining + option.delayMinutes / GAME_MINUTES_PER_TIMER_UNIT,
          legElapsedMinutes: b.legElapsedMinutes + option.delayMinutes,
          totalExpenses: b.totalExpenses + (effectiveCost > 0 ? effectiveCost : 0),
          totalRevenue: b.totalRevenue + (effectiveCost < 0 ? -effectiveCost : 0),
          lastLegNote: `Keputusan diterapkan: ${option.label}`,
          currentLegFacts: baseFacts,
        };
      });

      const targetBus = prev.buses.find((b) => b.id === inc.busId);
      const drivers =
        targetBus?.driverId && (inc.category === 'sopir' || inc.category === 'restarea')
          ? prev.drivers.map((d) => {
              if (d.id !== targetBus.driverId) return d;
              const boost =
                option.id === 'rest_area' ? 38 : option.id === 'rm_premium' ? 18 : option.id === 'rm_standar' ? 10 : 0;
              return {
                ...d,
                stamina: Math.min(100, d.stamina + boost),
                continuousDriveMinutes:
                  boost > 0 ? 0 : d.continuousDriveMinutes ?? 0,
              };
            })
          : prev.drivers;

      const logs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'insiden',
        `${inc.busHullNumber}: ${option.label} (${inc.title})${
          claim.coveredAmount > 0 ? ` · Klaim asuransi ${formatRupiah(claim.coveredAmount, true)}` : ''
        }.`,
        effectiveCost !== 0 ? -effectiveCost : undefined
      );

      if (effectiveCost < 0) playCashChime(prev.soundEnabled);
      else playUiTick(prev.soundEnabled);

      return {
        ...prev,
        cash: prev.cash - effectiveCost,
        reputation: Math.max(10, Math.min(100, prev.reputation + option.reputationDelta)),
        buses,
        drivers,
        activeIncidents: prev.activeIncidents.filter((i) => i.id !== incidentId),
        currentLedger,
        logs,
      };
    });
    if (canProceed) pushToast(toastNote, 'success');
  };

  const handleUpgradeBus = (busId: string, kind: 'engine' | 'fuelTank' | 'suspension') => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `${target.hullNumber} sedang di luar terminal. Tarik ke terminal dulu untuk upgrade.`,
        'warning'
      );
      return;
    }
    const currentLv = target.upgrades[kind];
    if (currentLv >= 5) return;
    const nextTier = getUpgradeTier(kind, currentLv + 1);
    if (stateRef.current.cash < nextTier.cost) {
      pushToast('Saldo kas belum mencukupi untuk upgrade ini.', 'warning');
      return;
    }

    mutateAndSave((prev) => {
      const buses = prev.buses.map((b) => {
        if (b.id !== busId) return b;
        const upgraded: Bus = {
          ...b,
          upgrades: {
            ...b.upgrades,
            [kind]: b.upgrades[kind] + 1,
          },
          totalExpenses: b.totalExpenses + nextTier.cost,
        };
        if (kind === 'fuelTank') {
          const stats = computeBusStats(upgraded);
          upgraded.fuelLiters = Math.min(stats.tankCapacityLiters, upgraded.fuelLiters + 60);
        }
        return upgraded;
      });
      const currentLedger = {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + nextTier.cost,
      };
      const kindLabel =
        kind === 'engine' ? 'Mesin' : kind === 'fuelTank' ? 'Tangki BBM' : 'Suspensi';
      const logs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} upgrade ${kindLabel} ke Lv.${currentLv + 1} (${nextTier.label}).`,
        -nextTier.cost
      );
      return {
        ...prev,
        cash: prev.cash - nextTier.cost,
        buses,
        currentLedger,
        logs,
      };
    });
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(
      `Upgrade selesai: ${target.hullNumber} sekarang menggunakan ${nextTier.label}.`,
      'success'
    );
  };

  const handleRefuelBus = (busId: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    const stats = computeBusStats(target);
    const needed = Math.max(0, stats.tankCapacityLiters - target.fuelLiters);
    if (needed < 5) return;
    const cost = Math.round(needed * stateRef.current.dieselPricePerLiter);
    if (stateRef.current.cash < cost) {
      pushToast('Saldo kas tidak cukup untuk mengisi solar penuh.', 'warning');
      return;
    }

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              fuelLiters: computeBusStats(b).tankCapacityLiters,
              totalExpenses: b.totalExpenses + cost,
              status: b.status === 'isi_bbm' ? 'berjalan' : b.status,
              delaySecondsRemaining: b.status === 'isi_bbm' ? 0 : b.delaySecondsRemaining,
            }
          : b
      ),
      currentLedger: {
        ...prev.currentLedger,
        fuelExpense: prev.currentLedger.fuelExpense + cost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} diisi solar penuh (+${Math.round(needed)} L).`,
        -cost
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`${target.hullNumber} terisi solar penuh.`, 'success');
  };

  const handleServiceBus = (busId: string, part: ServicePart = 'all') => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `${target.hullNumber} sedang beroperasi di luar terminal. Tarik ke terminal dulu untuk servis bengkel.`,
        'warning'
      );
      return;
    }
    const cost = getServicePartCost(target, part);
    if (stateRef.current.cash < cost) {
      pushToast('Saldo kas tidak cukup untuk biaya servis ini.', 'warning');
      return;
    }
    const partLabel =
      part === 'tires'
        ? 'penggantian ban'
        : part === 'brakes'
        ? 'servis kampas rem'
        : part === 'oil'
        ? 'ganti oli & tune-up mesin'
        : 'servis penuh';

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      buses: prev.buses.map((b) => {
        if (b.id !== busId) return b;
        const nextComponents = {
          tires: part === 'all' || part === 'tires' ? 100 : b.components.tires,
          brakes: part === 'all' || part === 'brakes' ? 100 : b.components.brakes,
          oil: part === 'all' || part === 'oil' ? 100 : b.components.oil,
        };
        const isFull = part === 'all';
        return {
          ...b,
          components: nextComponents,
          condition: computeComponentCondition(nextComponents),
          status: isFull && b.routeId ? 'perbaikan' : b.status,
          repairTimeRemaining: isFull && b.routeId ? 3.5 : b.repairTimeRemaining,
          totalExpenses: b.totalExpenses + cost,
        };
      }),
      currentLedger: {
        ...prev.currentLedger,
        maintenanceExpense: prev.currentLedger.maintenanceExpense + cost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} menjalani ${partLabel}.`,
        -cost
      ),
    }));
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`${target.hullNumber}: ${partLabel} selesai.`, 'success');
  };

  const handleUpdateAutoRepair = (enabled: boolean, threshold: number) => {
    const safeThreshold = clampAutoRepairThreshold(threshold);
    const wasEnabled = Boolean(stateRef.current.autoRepairEnabled);
    mutateAndSave((prev) => ({
      ...prev,
      autoRepairEnabled: enabled,
      autoRepairThreshold: safeThreshold,
    }));
    if (wasEnabled !== enabled) {
      playUiTick(stateRef.current.soundEnabled);
      pushToast(
        enabled
          ? `Auto-perbaiki aktif (servis otomatis di ≤ ${safeThreshold}%).`
          : 'Auto-perbaiki dinonaktifkan.',
        enabled ? 'success' : 'info'
      );
    }
  };

  const handleChangeDrivingStyle = (busId: string, drivingStyle: DrivingStyle) => {
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) => (b.id === busId ? { ...b, drivingStyle } : b)),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleWashBus = (busId: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target || target.cleanliness >= 96) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `${target.hullNumber} sedang di luar terminal. Tarik ke terminal dulu untuk mencuci bus.`,
        'warning'
      );
      return;
    }
    if (stateRef.current.cash < BUS_WASH_COST) {
      pushToast('Saldo kas belum cukup untuk mencuci bus.', 'warning');
      return;
    }

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - BUS_WASH_COST,
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              cleanliness: 100,
              totalExpenses: b.totalExpenses + BUS_WASH_COST,
            }
          : b
      ),
      currentLedger: {
        ...prev.currentLedger,
        maintenanceExpense: prev.currentLedger.maintenanceExpense + BUS_WASH_COST,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} selesai dicuci di Cuci Bus Otomatis.`,
        -BUS_WASH_COST
      ),
    }));
    playWashSound(stateRef.current.soundEnabled);
    pushToast(`${target.hullNumber} dicuci bersih hingga mengilap!`, 'success');
  };

  const handleUpdateLivery = (busId: string, baseColor: string, stripeColor: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target || !isBusAtTerminal(target)) {
      if (target) {
        pushToast(`${target.hullNumber} harus berada di terminal untuk mengganti livery.`, 'warning');
      }
      return;
    }
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) =>
        b.id === busId ? { ...b, liveryColor: baseColor, liveryStripe: stripeColor } : b
      ),
    }));
  };

  const handleUpdateRimColor = (busId: string, rimColor: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target || !isBusAtTerminal(target)) {
      if (target) {
        pushToast(`${target.hullNumber} harus berada di terminal untuk mengganti velg.`, 'warning');
      }
      return;
    }
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) => (b.id === busId ? { ...b, rimColor } : b)),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleBuyAccessory = (busId: string, kind: AccessoryKind) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `${target.hullNumber} sedang di luar terminal. Tarik ke terminal dulu untuk memasang variasi.`,
        'warning'
      );
      return;
    }
    const price = ACCESSORY_PRICES[kind];
    if (
      (kind === 'strobo' && target.hasStrobo) ||
      (kind === 'wingSpoiler' && target.hasWingSpoiler) ||
      (kind === 'uprightExhaust' && target.hasUprightExhaust) ||
      (kind === 'basuriHorn' && target.hornStyle === 'basuri')
    ) {
      return;
    }
    if (stateRef.current.cash < price) {
      pushToast('Saldo kas belum cukup untuk memasang aksesoris ini.', 'warning');
      return;
    }

    const labelMap: Record<AccessoryKind, string> = {
      strobo: 'Lampu Strobo LED',
      wingSpoiler: 'Wing Spoiler',
      uprightExhaust: 'Knalpot Tegak Krom',
      basuriHorn: 'Klakson Basuri',
    };

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - price,
      buses: prev.buses.map((b) => {
        if (b.id !== busId) return b;
        return {
          ...b,
          hasStrobo: kind === 'strobo' ? true : b.hasStrobo,
          hasWingSpoiler: kind === 'wingSpoiler' ? true : b.hasWingSpoiler,
          hasUprightExhaust: kind === 'uprightExhaust' ? true : b.hasUprightExhaust,
          hornStyle: kind === 'basuriHorn' ? 'basuri' : b.hornStyle,
          totalExpenses: b.totalExpenses + price,
        };
      }),
      currentLedger: {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + price,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} memasang aksesoris ${labelMap[kind]}.`,
        -price
      ),
    }));
    if (kind === 'basuriHorn') {
      playBasuriHorn(stateRef.current.soundEnabled);
    } else {
      playUpgradeClick(stateRef.current.soundEnabled);
    }
    pushToast(`${labelMap[kind]} terpasang pada ${target.hullNumber}!`, 'success');
  };

  const handleBuyService = (busId: string, serviceKey: OnboardServiceKey) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `${target.hullNumber} sedang di luar terminal. Tarik ke terminal dulu untuk memasang layanan kabin.`,
        'warning'
      );
      return;
    }
    if (target.services?.[serviceKey] !== undefined) return;
    const svc = ONBOARD_SERVICES[serviceKey];
    if (stateRef.current.cash < svc.installCost) {
      pushToast(`Saldo kas belum cukup untuk memasang ${svc.label}.`, 'warning');
      return;
    }
    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - svc.installCost,
      buses: prev.buses.map((b) =>
        b.id !== busId
          ? b
          : {
              ...b,
              services: {
                ...(b.services ?? {}),
                [serviceKey]: true,
              },
              totalExpenses: b.totalExpenses + svc.installCost,
            }
      ),
      currentLedger: {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + svc.installCost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber} memasang layanan kabin ${svc.label} (+${svc.comfortBonus} nyaman, +${Math.round(svc.appealBonus * 100)}% minat).`,
        -svc.installCost
      ),
    }));
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(
      `${target.hullNumber}: ${svc.shortLabel} terpasang`,
      'success',
      `+${svc.comfortBonus} kenyamanan · +${Math.round(svc.appealBonus * 100)}% minat penumpang`
    );
  };

  const handleToggleService = (busId: string, serviceKey: OnboardServiceKey) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target || target.services?.[serviceKey] === undefined) return;
    const nextEnabled = !target.services[serviceKey];
    const svc = ONBOARD_SERVICES[serviceKey];
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) =>
        b.id !== busId
          ? b
          : {
              ...b,
              services: {
                ...(b.services ?? {}),
                [serviceKey]: nextEnabled,
              },
            }
      ),
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `${target.hullNumber}: Layanan ${svc.label} ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      `${target.hullNumber}: ${svc.shortLabel} ${nextEnabled ? 'aktif' : 'nonaktif'}`,
      'info'
    );
  };

  const handleHireDriver = (driverId: string) => {
    const candidate = stateRef.current.availableDrivers.find((d) => d.id === driverId);
    if (!candidate) return;
    if (stateRef.current.cash < candidate.hireCost) {
      pushToast('Saldo kas belum cukup untuk merekrut sopir ini.', 'warning');
      return;
    }

    mutateAndSave((prev) => {
      let nextDrivers = [...prev.drivers, { ...candidate, assignedBusId: null }];
      let nextBuses = prev.buses;
      let nextLogs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Sopir baru direkrut: ${candidate.name} (${candidate.rank}).`,
        -candidate.hireCost
      );
      if (prev.autoAssignDrivers !== false) {
        const res = autoAssignIdleDrivers(
          nextBuses,
          nextDrivers,
          prev.customRoutes,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = res.buses;
        nextDrivers = res.drivers;
        nextLogs = res.logs;
      }
      return {
        ...prev,
        cash: prev.cash - candidate.hireCost,
        buses: nextBuses,
        drivers: nextDrivers,
        availableDrivers: prev.availableDrivers.filter((d) => d.id !== driverId),
        currentLedger: {
          ...prev.currentLedger,
          maintenanceExpense: prev.currentLedger.maintenanceExpense + candidate.hireCost,
        },
        logs: nextLogs,
      };
    });
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`${candidate.name} resmi bergabung dengan perusahaan Anda.`, 'success');
  };

  const handleToggleAutoAssignDrivers = (enabled: boolean) => {
    let assignedCount = 0;
    mutateAndSave((prev) => {
      let nextBuses = prev.buses;
      let nextDrivers = prev.drivers;
      let nextLogs = prev.logs;
      if (enabled) {
        const res = autoAssignIdleDrivers(
          nextBuses,
          nextDrivers,
          prev.customRoutes,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = res.buses;
        nextDrivers = res.drivers;
        nextLogs = res.logs;
        assignedCount = res.assignedCount;
      }
      return {
        ...prev,
        autoAssignDrivers: enabled,
        buses: nextBuses,
        drivers: nextDrivers,
        logs: nextLogs,
      };
    });
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled
        ? assignedCount > 0
          ? `Penugasan otomatis aktif (${assignedCount} sopir langsung ditugaskan).`
          : 'Penugasan otomatis sopir nganggur diaktifkan.'
        : 'Penugasan otomatis dimatikan. Anda bebas mengatur sopir secara manual.',
      enabled ? 'success' : 'info'
    );
  };

  const handleToggleDailySummaryModal = (enabled: boolean) => {
    mutateAndSave((prev) => ({ ...prev, showDailySummaryModal: enabled }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled
        ? 'Laporan tutup hari otomatis diaktifkan'
        : 'Laporan tutup hari otomatis dimatikan',
      'info',
      enabled
        ? 'Ringkasan laba, bus terbaik, & rating tampil tiap ganti hari.'
        : 'Anda tetap bisa membukanya kapan saja dari tab Keuangan.'
    );
  };

  const handleCloseDailyReport = () => {
    setDailyReportModal(null);
    if (resumeSpeedAfterReportRef.current !== null) {
      setSpeed(resumeSpeedAfterReportRef.current);
      resumeSpeedAfterReportRef.current = null;
    }
  };

  const handleToggleAutoCleanBuses = (enabled: boolean) => {
    let washedCount = 0;
    mutateAndSave((prev) => {
      let nextBuses = prev.buses;
      let nextCleaners = prev.cleaners ?? [];
      let nextLogs = prev.logs;
      if (enabled && nextCleaners.length > 0) {
        const res = autoCleanDirtyBuses(
          nextBuses,
          nextCleaners,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = res.buses;
        nextCleaners = res.cleaners;
        nextLogs = res.logs;
        washedCount = res.washedCount;
      }
      return {
        ...prev,
        autoCleanBuses: enabled,
        buses: nextBuses,
        cleaners: nextCleaners,
        logs: nextLogs,
      };
    });
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled
        ? washedCount > 0
          ? `Auto-cuci aktif (${washedCount} bus langsung dibersihkan).`
          : 'Auto-cuci oleh tim kebersihan diaktifkan.'
        : 'Auto-cuci dimatikan.',
      enabled ? 'success' : 'info'
    );
  };

  const handleToggleAutoAssignCleaners = (enabled: boolean) => {
    let assignedCount = 0;
    mutateAndSave((prev) => {
      let nextBuses = prev.buses;
      let nextCleaners = prev.cleaners ?? [];
      let nextLogs = prev.logs;
      if (enabled && nextCleaners.length > 0) {
        const res = autoAssignIdleCleaners(
          nextBuses,
          nextCleaners,
          prev.customRoutes,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = res.buses;
        nextCleaners = res.cleaners;
        nextLogs = res.logs;
        assignedCount = res.assignedCount;
      }
      return {
        ...prev,
        autoAssignCleaners: enabled,
        buses: nextBuses,
        cleaners: nextCleaners,
        logs: nextLogs,
      };
    });
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled
        ? assignedCount > 0
          ? `Penempatan otomatis aktif (${assignedCount} petugas langsung ditempatkan di bus).`
          : 'Penempatan otomatis petugas kebersihan diaktifkan.'
        : 'Penempatan otomatis petugas kebersihan dimatikan.',
      enabled ? 'success' : 'info'
    );
  };

  const handleAssignCleaner = (busId: string, cleanerId: string | null) => {
    mutateAndSave((prev) => {
      const targetBus = prev.buses.find((b) => b.id === busId);
      if (!targetBus) return prev;
      const nextCleaners = (prev.cleaners ?? []).map((c) => {
        if (cleanerId && c.id === cleanerId) return { ...c, assignedBusId: busId };
        if (c.assignedBusId === busId) return { ...c, assignedBusId: null };
        return c;
      });
      const nextBusesBase = prev.buses.map((b) => {
        if (b.id === busId) return { ...b, cleanerId };
        if (cleanerId && b.cleanerId === cleanerId) return { ...b, cleanerId: null };
        return b;
      });
      const assignedCleaner = cleanerId ? nextCleaners.find((c) => c.id === cleanerId) : null;
      let nextLogs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        assignedCleaner
          ? `${assignedCleaner.name} ditempatkan di ${targetBus.hullNumber}.`
          : `Petugas kebersihan ditarik dari ${targetBus.hullNumber} ke standby pool.`
      );
      let finalBuses = nextBusesBase;
      let finalCleaners = nextCleaners;
      if (prev.autoCleanBuses !== false && assignedCleaner) {
        const res = autoCleanDirtyBuses(
          finalBuses,
          finalCleaners,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        finalBuses = res.buses;
        finalCleaners = res.cleaners;
        nextLogs = res.logs;
      }
      return {
        ...prev,
        buses: finalBuses,
        cleaners: finalCleaners,
        logs: nextLogs,
      };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleHireCleaner = (cleanerId: string) => {
    const cand = (stateRef.current.availableCleaners ?? []).find((c) => c.id === cleanerId);
    if (!cand) return;
    if (stateRef.current.cash < cand.hireCost) {
      pushToast('Saldo kas belum cukup untuk merekrut petugas kebersihan ini.', 'warning');
      return;
    }
    mutateAndSave((prev) => {
      let nextCleaners: Cleaner[] = [
        ...(prev.cleaners ?? []),
        { ...cand, washesDoneToday: 0, assignedBusId: null },
      ];
      let nextBuses = prev.buses;
      let nextLogs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Petugas kebersihan direkrut: ${cand.name} (${cand.rank}).`,
        -cand.hireCost
      );
      if (prev.autoAssignCleaners !== false) {
        const assignRes = autoAssignIdleCleaners(
          nextBuses,
          nextCleaners,
          prev.customRoutes,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = assignRes.buses;
        nextCleaners = assignRes.cleaners;
        nextLogs = assignRes.logs;
      }
      if (prev.autoCleanBuses !== false) {
        const res = autoCleanDirtyBuses(
          nextBuses,
          nextCleaners,
          nextLogs,
          prev.day,
          prev.minutesOfDay
        );
        nextBuses = res.buses;
        nextCleaners = res.cleaners;
        nextLogs = res.logs;
      }
      return {
        ...prev,
        cash: prev.cash - cand.hireCost,
        buses: nextBuses,
        cleaners: nextCleaners,
        availableCleaners: (prev.availableCleaners ?? []).filter((c) => c.id !== cleanerId),
        currentLedger: {
          ...prev.currentLedger,
          maintenanceExpense: prev.currentLedger.maintenanceExpense + cand.hireCost,
        },
        logs: nextLogs,
      };
    });
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`${cand.name} bergabung ke tim kebersihan.`, 'success');
  };

  const handleReleaseCleaner = (cleanerId: string) => {
    const target = (stateRef.current.cleaners ?? []).find((c) => c.id === cleanerId);
    if (!target) return;
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) => (b.cleanerId === cleanerId ? { ...b, cleanerId: null } : b)),
      cleaners: (prev.cleaners ?? []).filter((c) => c.id !== cleanerId),
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Petugas kebersihan diberhentikan: ${target.name}.`
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`${target.name} dilepas dari tim kebersihan.`, 'info');
  };

  const syncDriversAssignedBus = (buses: Bus[], drivers: GameStateSnapshot['drivers']) => {
    const map = new Map<string, string>();
    for (const b of buses) {
      if (b.driverId) map.set(b.driverId, b.id);
      if (b.backupDriverId && b.backupDriverId !== b.driverId) map.set(b.backupDriverId, b.id);
    }
    return drivers.map((d) => ({
      ...d,
      assignedBusId: map.get(d.id) ?? null,
    }));
  };

  const handleAssignDriver = (busId: string, driverId: string | null) => {
    mutateAndSave((prev) => {
      const targetBus = prev.buses.find((b) => b.id === busId);
      if (!targetBus) return prev;

      const buses = prev.buses.map((b) => {
        if (b.id === busId) {
          // Jika sopir ini sebelumnya cadangan di bus yang sama, tukar posisi dengan sopir utama
          if (driverId && b.backupDriverId === driverId) {
            return { ...b, driverId, backupDriverId: b.driverId ?? null };
          }
          return { ...b, driverId };
        }
        let nextPrimary = b.driverId;
        let nextBackup = b.backupDriverId ?? null;
        if (driverId && nextPrimary === driverId) nextPrimary = null;
        if (driverId && nextBackup === driverId) nextBackup = null;
        if (nextPrimary !== b.driverId || nextBackup !== (b.backupDriverId ?? null)) {
          return { ...b, driverId: nextPrimary, backupDriverId: nextBackup };
        }
        return b;
      });

      return { ...prev, buses, drivers: syncDriversAssignedBus(buses, prev.drivers) };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleAssignBackupDriver = (busId: string, driverId: string | null) => {
    mutateAndSave((prev) => {
      const targetBus = prev.buses.find((b) => b.id === busId);
      if (!targetBus) return prev;

      const buses = prev.buses.map((b) => {
        if (b.id === busId) {
          // Jika sopir ini sebelumnya sopir utama di bus yang sama, tukar posisi
          if (driverId && b.driverId === driverId) {
            return { ...b, driverId: b.backupDriverId ?? null, backupDriverId: driverId };
          }
          return { ...b, backupDriverId: driverId };
        }
        let nextPrimary = b.driverId;
        let nextBackup = b.backupDriverId ?? null;
        if (driverId && nextPrimary === driverId) nextPrimary = null;
        if (driverId && nextBackup === driverId) nextBackup = null;
        if (nextPrimary !== b.driverId || nextBackup !== (b.backupDriverId ?? null)) {
          return { ...b, driverId: nextPrimary, backupDriverId: nextBackup };
        }
        return b;
      });

      return { ...prev, buses, drivers: syncDriversAssignedBus(buses, prev.drivers) };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleSwapBusDrivers = (busId: string) => {
    const bus = stateRef.current.buses.find((b) => b.id === busId);
    if (!bus || (!bus.driverId && !bus.backupDriverId)) return;
    mutateAndSave((prev) => {
      const buses = prev.buses.map((b) => {
        if (b.id !== busId) return b;
        return {
          ...b,
          driverId: b.backupDriverId ?? null,
          backupDriverId: b.driverId ?? null,
        };
      });
      const drivers = syncDriversAssignedBus(buses, prev.drivers).map((d) =>
        d.assignedBusId === busId ? { ...d, continuousDriveMinutes: 0 } : d
      );
      return { ...prev, buses, drivers };
    });
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`Posisi sopir ${bus.hullNumber} berhasil ditukar.`, 'success');
  };

  const handleReleaseDriver = (driverId: string) => {
    mutateAndSave((prev) => {
      const buses = prev.buses.map((b) => {
        const nextPrimary = b.driverId === driverId ? null : b.driverId;
        const nextBackup = b.backupDriverId === driverId ? null : b.backupDriverId ?? null;
        if (nextPrimary !== b.driverId || nextBackup !== (b.backupDriverId ?? null)) {
          return { ...b, driverId: nextPrimary, backupDriverId: nextBackup };
        }
        return b;
      });
      return { ...prev, buses, drivers: syncDriversAssignedBus(buses, prev.drivers) };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleRenameBus = (busId: string, name: string, hullNumber: string) => {
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) =>
        b.id === busId ? { ...b, name, hullNumber: hullNumber || b.hullNumber } : b
      ),
    }));
  };

  const handleAssignRoute = (
    busId: string,
    routeId: string | null,
    preferredOriginCityId?: string
  ) => {
    if (routeId) {
      const checkState = stateRef.current;
      const checkRoute = getRouteById(routeId, checkState.customRoutes);
      const branches = checkState.branchCityIds ?? [checkState.homeCityId ?? 'jakarta'];
      if (checkRoute && !isRouteConnectedToBranches(checkRoute, branches)) {
        const fromName = getCityById(checkRoute.fromCityId)?.name ?? checkRoute.fromCityId;
        const toName = getCityById(checkRoute.toCityId)?.name ?? checkRoute.toCityId;
        pushToast(
          `Rute ${fromName} – ${toName} belum terhubung ke cabang Anda.`,
          'warning',
          `Buka cabang di ${fromName} atau ${toName} dulu agar bus selalu berangkat dari pool cabang.`
        );
        return;
      }
    }

    mutateAndSave((prev) => {
      const target = prev.buses.find((b) => b.id === busId);
      if (!target) return prev;
      const route = getRouteById(routeId, prev.customRoutes);
      const branches = prev.branchCityIds ?? [prev.homeCityId ?? 'jakarta'];
      if (route && !isRouteConnectedToBranches(route, branches)) return prev;
      const direction = route
        ? getRouteDirectionFromBranch(route, branches, preferredOriginCityId)
        : ('outbound' as const);
      const rState = routeId ? prev.routeStates[routeId] : undefined;
      const currentHour = Math.floor(((prev.minutesOfDay % 1440) + 1440) % 1440 / 60);
      const opEnabled = Boolean(target.operatingScheduleEnabled);
      const opStart = target.operatingStartHour ?? 6;
      const opEnd = target.operatingEndHour ?? 22;
      const outsideOpWindow = Boolean(
        route && opEnabled && !isHourWithinOperatingWindow(currentHour, opStart, opEnd)
      );

      const times = normalizeDepartureTimes(rState?.departureTimes);
      const isScheduled = Boolean(route && rState?.scheduleEnabled && times.length > 0);
      const nextDep = isScheduled ? getNextDepartureInfo(prev.minutesOfDay, times) : null;
      const waitForSchedule = Boolean(
        outsideOpWindow || (isScheduled && nextDep && nextDep.minutesUntil > 10)
      );

      const pax =
        route && rState && !waitForSchedule
          ? computeEstimatedTripPassengers(
              route,
              rState.fare,
              target,
              prev.reputation,
              prev.day,
              prev.minutesOfDay
            )
          : 0;
      const planned = route ? computePlannedLegMinutes(target, route) : 180;
      const label = route ? getRouteLabel(route, direction) : '';
      const homeName = getCityById(prev.homeCityId)?.name ?? 'Pool';

      const waitNote = outsideOpWindow
        ? `Di luar jam operasi (${formatOperatingWindow(opStart, opEnd)}) · aktif ${formatHour(opStart)}`
        : nextDep
        ? `Di terminal · menunggu jadwal ${nextDep.timeStr}`
        : `Ditugaskan ke ${label}`;

      const buses = prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              routeId,
              status: routeId
                ? waitForSchedule
                  ? ('siap' as const)
                  : ('berjalan' as const)
                : ('siap' as const),
              progress: 0,
              legElapsedMinutes: 0,
              legPlannedMinutes: planned,
              direction,
              passengersOnBoard: pax,
              delaySecondsRemaining: 0,
              activeIncidentId: null,
              currentLegFacts: route
                ? createEmptyLegFacts(
                    prev.minutesOfDay,
                    prev.weather,
                    prev.drivers.find((d) => d.id === b.driverId)?.stamina ?? 90
                  )
                : undefined,
              lastLegNote: route
                ? waitForSchedule
                  ? waitNote
                  : `Ditugaskan ke ${label}`
                : `Pool ${homeName}`,
            }
          : b
      );

      const activeIncidents = prev.activeIncidents.filter((i) => i.busId !== busId);
      const logs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'rute',
        route
          ? waitForSchedule
            ? `${target.hullNumber} disiagakan di ${label} (${
                outsideOpWindow
                  ? `menunggu jam operasi ${formatHour(opStart)}`
                  : `menunggu jadwal ${nextDep?.timeStr}`
              }).`
            : `${target.hullNumber} diberangkatkan melayani ${label}.`
          : `${target.hullNumber} ditarik ke pool cabang ${homeName}.`
      );

      return { ...prev, buses, activeIncidents, logs };
    });
    playUiTick(stateRef.current.soundEnabled);
    if (routeId) {
      const r = getRouteById(routeId, stateRef.current.customRoutes);
      const branches = stateRef.current.branchCityIds ?? [stateRef.current.homeCityId ?? 'jakarta'];
      const dir = r ? getRouteDirectionFromBranch(r, branches, preferredOriginCityId) : 'outbound';
      const target = stateRef.current.buses.find((b) => b.id === busId);
      const currentHour = Math.floor(((stateRef.current.minutesOfDay % 1440) + 1440) % 1440 / 60);
      const opEnabled = Boolean(target?.operatingScheduleEnabled);
      const opStart = target?.operatingStartHour ?? 6;
      const opEnd = target?.operatingEndHour ?? 22;
      const outsideOpWindow = Boolean(
        r && opEnabled && !isHourWithinOperatingWindow(currentHour, opStart, opEnd)
      );
      const rs = stateRef.current.routeStates[routeId];
      const times = normalizeDepartureTimes(rs?.departureTimes);
      const nextDep = rs?.scheduleEnabled && times.length > 0 ? getNextDepartureInfo(stateRef.current.minutesOfDay, times) : null;
      if (outsideOpWindow) {
        pushToast(`Di luar jam operasi bus · mulai berangkat pukul ${formatHour(opStart)}.`, 'info');
      } else if (r && nextDep && nextDep.minutesUntil > 10) {
        pushToast(`Armada disiagakan di terminal · menunggu jadwal ${nextDep.timeStr}.`, 'info');
      } else if (r) {
        pushToast(`Armada berangkat di rute ${getRouteLabel(r, dir)}.`, 'info');
      }
    }
  };

  const handleUpdateBusOperatingSchedule = (
    busId: string,
    enabled: boolean,
    startHour: number,
    endHour: number
  ) => {
    const s = Math.max(0, Math.min(23, Math.floor(startHour)));
    const e = Math.max(0, Math.min(23, Math.floor(endHour)));
    mutateAndSave((prev) => ({
      ...prev,
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              operatingScheduleEnabled: enabled,
              operatingStartHour: s,
              operatingEndHour: e,
            }
          : b
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleCreateCustomRoute = (fromCityId: string, toCityId: string, assignBusId?: string) => {
    const branches = stateRef.current.branchCityIds ?? [stateRef.current.homeCityId ?? 'jakarta'];
    let originId = fromCityId;
    let destId = toCityId;
    const fromIsBranch = branches.includes(originId);
    const toIsBranch = branches.includes(destId);

    if (!fromIsBranch && !toIsBranch) {
      const fromName = getCityById(originId)?.name ?? originId;
      pushToast(
        `Rute harus dimulai dari pool cabang aktif Anda.`,
        'warning',
        `Pilih kota cabang Anda sebagai asal atau buka cabang di ${fromName} terlebih dahulu.`
      );
      return;
    }
    if (!fromIsBranch && toIsBranch) {
      originId = toCityId;
      destId = fromCityId;
    }

    const newRoute = buildCustomRoute(originId, destId);
    if (!newRoute) return;

    const existing = getAllRoutes(stateRef.current.customRoutes).find(
      (r) =>
        (r.fromCityId === originId && r.toCityId === destId) ||
        (r.fromCityId === destId && r.toCityId === originId)
    );
    if (existing) {
      if (assignBusId) handleAssignRoute(assignBusId, existing.id, originId);
      else pushToast(`Rute ${getRouteLabel(existing, 'outbound')} sudah ada di daftar.`, 'info');
      return;
    }

    mutateAndSave((prev) => {
      const customRoutes = [...(prev.customRoutes ?? []), newRoute];
      const routeStates = {
        ...prev.routeStates,
        [newRoute.id]: {
          routeId: newRoute.id,
          unlocked: true,
          fare: newRoute.recommendedFare,
          autoLoop: true,
          scheduleEnabled: false,
          departureTimes: getDefaultDepartureTimes(newRoute),
        },
      };
      const logs = addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'rute',
        `Rute bebas ditambahkan (gratis): ${getRouteLabel(newRoute, 'outbound')} (${newRoute.distanceKm} km).`
      );
      return { ...prev, customRoutes, routeStates, logs };
    });

    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`Rute ${getRouteLabel(newRoute, 'outbound')} berhasil dibuat dari pool cabang!`, 'success');
    if (assignBusId) {
      handleAssignRoute(assignBusId, newRoute.id, originId);
    }
  };

  const handleBuyBus = (chassisId: ChassisId, liveryColor: string, liveryStripe: string) => {
    const spec = CHASSIS_SPECS[chassisId];
    if (stateRef.current.cash < spec.purchasePrice) {
      pushToast('Saldo kas belum mencukupi untuk membeli armada ini.', 'warning');
      return;
    }

    const seq = stateRef.current.nextBusSequence;
    const hullNumber = `NT-${String(seq).padStart(2, '0')}`;
    const name = DEFAULT_BUS_NAMES[(seq - 1) % DEFAULT_BUS_NAMES.length];
    const newId = `bus-${Date.now()}`;

    const newBus: Bus = {
      id: newId,
      hullNumber,
      name,
      chassisId,
      liveryColor,
      liveryStripe,
      rimColor: '#D0D7E2',
      hasStrobo: false,
      hasWingSpoiler: false,
      hasUprightExhaust: false,
      hornStyle: 'standar',
      cleanliness: 100,
      driverId: null,
      routeId: null,
      status: 'siap',
      progress: 0,
      direction: 'outbound',
      fuelLiters: spec.baseTankLiters,
      condition: 100,
      components: { tires: 100, brakes: 100, oil: 100 },
      drivingStyle: 'normal',
      upgrades: { engine: 1, fuelTank: 1, suspension: 1 },
      passengersOnBoard: 0,
      totalTrips: 0,
      onTimeTrips: 0,
      lateTrips: 0,
      totalRevenue: 0,
      totalExpenses: spec.purchasePrice,
      totalKm: 0,
      legElapsedMinutes: 0,
      legPlannedMinutes: 180,
      delaySecondsRemaining: 0,
      repairTimeRemaining: 0,
      activeIncidentId: null,
      lastLegNote: 'Unit baru siap ditugaskan',
      operatingScheduleEnabled: false,
      operatingStartHour: 6,
      operatingEndHour: 22,
      stnkDueDay: stateRef.current.day + STNK_CYCLE_DAYS,
      kirDueDay: stateRef.current.day + KIR_CYCLE_DAYS,
    };

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - spec.purchasePrice,
      buses: [...prev.buses, newBus],
      nextBusSequence: prev.nextBusSequence + 1,
      currentLedger: {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + spec.purchasePrice,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `Pembelian armada baru ${hullNumber} (${spec.shortLabel}).`,
        -spec.purchasePrice
      ),
    }));
    setSelectedBusId(newId);
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`${hullNumber} (${spec.shortLabel}) tiba di garasi Anda.`, 'success');
  };

  const handleBuyUsedBus = (usedBusId: string) => {
    const listing = (stateRef.current.usedBuses ?? []).find((u) => u.id === usedBusId);
    if (!listing) {
      pushToast('Unit bus bekas ini sudah tidak tersedia (mungkin stok sudah berganti hari).', 'warning');
      return;
    }
    const spec = CHASSIS_SPECS[listing.chassisId];
    if (stateRef.current.cash < listing.price) {
      pushToast('Saldo kas belum mencukupi untuk membeli bus bekas ini.', 'warning');
      return;
    }

    const seq = stateRef.current.nextBusSequence;
    const hullNumber = `NT-${String(seq).padStart(2, '0')}`;
    const name = DEFAULT_BUS_NAMES[(seq - 1) % DEFAULT_BUS_NAMES.length];
    const newId = `bus-${Date.now()}`;
    const fuelLiters = Math.max(
      20,
      Math.round((spec.baseTankLiters * listing.fuelPercent) / 100)
    );
    const components = { ...listing.components };
    const condition = computeComponentCondition(components);

    const initialLegal = getUsedBusInitialLegalDays(listing, stateRef.current.day);
    const newBus: Bus = {
      id: newId,
      hullNumber,
      name,
      chassisId: listing.chassisId,
      liveryColor: listing.liveryColor,
      liveryStripe: listing.liveryStripe,
      rimColor: '#D0D7E2',
      hasStrobo: false,
      hasWingSpoiler: false,
      hasUprightExhaust: false,
      hornStyle: 'standar',
      cleanliness: listing.cleanliness,
      driverId: null,
      routeId: null,
      status: 'siap',
      progress: 0,
      direction: 'outbound',
      fuelLiters,
      condition,
      components,
      drivingStyle: 'normal',
      upgrades: { engine: 1, fuelTank: 1, suspension: 1 },
      passengersOnBoard: 0,
      totalTrips: 0,
      onTimeTrips: 0,
      lateTrips: 0,
      totalRevenue: 0,
      totalExpenses: listing.price,
      totalKm: listing.odometerKm,
      legElapsedMinutes: 0,
      legPlannedMinutes: 180,
      delaySecondsRemaining: 0,
      repairTimeRemaining: 0,
      activeIncidentId: null,
      lastLegNote: `Eks-${listing.previousOwner} (${listing.modelYear}) · kondisi awal ${condition}%`,
      operatingScheduleEnabled: false,
      operatingStartHour: 6,
      operatingEndHour: 22,
      stnkDueDay: initialLegal.stnkDueDay,
      kirDueDay: initialLegal.kirDueDay,
    };

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - listing.price,
      buses: [...prev.buses, newBus],
      usedBuses: (prev.usedBuses ?? []).filter((u) => u.id !== usedBusId),
      nextBusSequence: prev.nextBusSequence + 1,
      currentLedger: {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + listing.price,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'bengkel',
        `Pembelian bus bekas ${hullNumber} (${spec.shortLabel} ${listing.modelYear}, kondisi ${condition}%, eks-${listing.previousOwner}).`,
        -listing.price
      ),
    }));
    setSelectedBusId(newId);
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(
      `${hullNumber} (bekas ${listing.modelYear}) masuk garasi`,
      'success',
      `Kondisi ${condition}% · Hemat ${Math.round((1 - listing.price / listing.newPriceRef) * 100)}% dari baru`
    );
  };

  const handleSellBus = (busId: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    if (!isBusAtTerminal(target)) {
      pushToast(
        `Tarik ${target.hullNumber} ke terminal terlebih dahulu sebelum menjualnya.`,
        'warning'
      );
      return;
    }

    const quote = computeBusResaleValue(target);
    const spec = CHASSIS_SPECS[target.chassisId];
    let nextSelected: string | null = null;

    mutateAndSave((prev) => {
      const remainingBuses = prev.buses.filter((b) => b.id !== busId);
      nextSelected = remainingBuses[0]?.id ?? null;
      const drivers = prev.drivers.map((d) =>
        d.assignedBusId === busId ? { ...d, assignedBusId: null } : d
      );
      const cleaners = (prev.cleaners ?? []).map((c) =>
        c.assignedBusId === busId ? { ...c, assignedBusId: null } : c
      );
      return {
        ...prev,
        cash: prev.cash + quote.value,
        buses: remainingBuses,
        drivers,
        cleaners,
        logs: addLog(
          prev.logs,
          prev.day,
          prev.minutesOfDay,
          'keuangan',
          `Penjualan bus ${target.hullNumber} (${spec.shortLabel}, kondisi ${quote.conditionPct}%, ${Math.round(target.totalKm).toLocaleString('id-ID')} km) ke bursa bekas.`,
          quote.value
        ),
      };
    });

    setSelectedBusId(nextSelected);
    playCashChime(stateRef.current.soundEnabled);
    pushToast(
      `${target.hullNumber} terjual ke bursa bekas`,
      'success',
      `Masuk kas +${formatRupiah(quote.value, true)} (${quote.percentOfNew}% harga baru)`
    );
  };

  const handleAcceptCharter = (contractId: string, busId: string) => {
    const snap = stateRef.current;
    const contract = (snap.charterContracts ?? []).find(
      (c) => c.id === contractId && c.status === 'open'
    );
    const bus = snap.buses.find((b) => b.id === busId);
    if (!contract || !bus) return;
    if (!isBusAtTerminal(bus) || bus.activeCharterId) {
      pushToast('Unit harus berada di terminal dan tidak sedang menjalankan carter lain.', 'warning');
      return;
    }
    const busTier = CHASSIS_SPECS[bus.chassisId].tier;
    if (!busMeetsTier(busTier, contract.requiredTier)) {
      pushToast(`Kelas ${bus.hullNumber} belum memenuhi syarat minimal kontrak ini.`, 'warning');
      return;
    }
    if (!bus.driverId) {
      pushToast(`Tugaskan sopir terlebih dahulu ke ${bus.hullNumber}.`, 'warning');
      return;
    }

    const builtRoute = buildCustomRoute(contract.originCityId, contract.destCityId);
    if (!builtRoute) {
      pushToast('Gagal menyusun jalur perjalanan untuk kontrak ini.', 'warning');
      return;
    }
    const charterRouteId = `charter-${contract.id}`;
    const charterRoute = { ...builtRoute, id: charterRouteId };
    const driver = snap.drivers.find((d) => d.id === bus.driverId);

    mutateAndSave((prev) => ({
      ...prev,
      customRoutes: [
        ...(prev.customRoutes ?? []).filter((r) => r.id !== charterRouteId),
        charterRoute,
      ],
      charterContracts: (prev.charterContracts ?? []).map((c) =>
        c.id === contractId
          ? {
              ...c,
              status: 'active',
              assignedBusId: busId,
              startedDay: prev.day,
              startedMinutesOfDay: prev.minutesOfDay,
              charterRouteId,
            }
          : c
      ),
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              preCharterRouteId: b.activeCharterId ? b.preCharterRouteId ?? null : b.routeId,
              activeCharterId: contractId,
              routeId: charterRouteId,
              direction: 'outbound',
              progress: 0,
              status: 'berjalan',
              passengersOnBoard: contract.passengers,
              legElapsedMinutes: 0,
              legPlannedMinutes: computePlannedLegMinutes(b, charterRoute),
              lastLegNote: `Menjalankan ${contract.title}`,
              currentLegFacts: createEmptyLegFacts(
                prev.minutesOfDay,
                prev.weather,
                driver?.stamina ?? 90
              ),
            }
          : b
      ),
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'rute',
        `${bus.hullNumber} berangkat menjalankan ${contract.title} (${contract.passengers} pnp · nilai ${formatRupiah(contract.payout, true)}).`
      ),
    }));

    playBasuriHorn(stateRef.current.soundEnabled);
    pushToast(
      `Kontrak carter diterima: ${bus.hullNumber}`,
      'success',
      `Menuju ${getCityById(contract.destCityId)?.name ?? contract.destCityId} · +${formatRupiah(contract.payout, true)}`
    );
  };

  const handleCancelCharter = (contractId: string) => {
    const snap = stateRef.current;
    const contract = (snap.charterContracts ?? []).find(
      (c) => c.id === contractId && c.status === 'active'
    );
    if (!contract) return;

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - contract.penalty,
      reputation: Math.max(12, prev.reputation - 1.5),
      currentLedger: {
        ...prev.currentLedger,
        incidentExpense: prev.currentLedger.incidentExpense + contract.penalty,
      },
      customRoutes: contract.charterRouteId
        ? (prev.customRoutes ?? []).filter((r) => r.id !== contract.charterRouteId)
        : prev.customRoutes,
      charterContracts: (prev.charterContracts ?? []).map((c) =>
        c.id === contractId ? { ...c, status: 'expired', assignedBusId: null } : c
      ),
      buses: prev.buses.map((b) =>
        b.activeCharterId === contractId
          ? {
              ...b,
              activeCharterId: null,
              routeId: b.preCharterRouteId ?? null,
              preCharterRouteId: null,
              progress: 0,
              direction: 'outbound',
              passengersOnBoard: 0,
              legElapsedMinutes: 0,
              status: 'siap',
              lastLegNote: 'Kontrak carter dibatalkan · kembali siap di terminal',
            }
          : b
      ),
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Pembatalan kontrak ${contract.title} (denda ${formatRupiah(contract.penalty, true)}).`,
        -contract.penalty
      ),
    }));

    playIncidentAlert(stateRef.current.soundEnabled);
    pushToast(
      'Kontrak carter dibatalkan',
      'warning',
      `Denda pembatalan -${formatRupiah(contract.penalty, true)}`
    );
  };

  const handleExportSave = () => {
    const json = exportSaveJson(stateRef.current);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const safeName = stateRef.current.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'nusantara-transit';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}-hari-${stateRef.current.day}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      'Cadangan simpanan diunduh',
      'success',
      `Hari ke-${stateRef.current.day} · ${stateRef.current.buses.length} armada`
    );
  };

  const handleSaveToSlot = (slot: SaveSlotIndex): { ok: boolean; message: string } => {
    cancelPendingSave();
    const saved = saveToSlot(stateRef.current, slot);
    if (!saved) {
      return { ok: false, message: 'Penyimpanan browser penuh. Hapus salah satu slot lama terlebih dahulu.' };
    }
    setActiveSaveSlot(slot);
    setActiveSlot(slot);
    savedOnLoad.current = stateRef.current;
    refreshSaveSlots();
    playCashChime(stateRef.current.soundEnabled);
    pushToast(
      `Progres disimpan ke Slot ${slot}`,
      'success',
      `${saved.companyName} · Hari ke-${saved.day} (${saved.busCount} armada)`
    );
    return {
      ok: true,
      message: `Tersimpan di Slot ${slot}: ${saved.companyName} (Hari ${saved.day}, ${saved.busCount} armada).`,
    };
  };

  const handleLoadSlot = (slot: SaveSlotIndex): { ok: boolean; message: string } => {
    cancelPendingSave();
    const loaded = loadSaveSlot(slot);
    if (!loaded) {
      return { ok: false, message: `Slot ${slot} kosong atau datanya tidak dapat dibaca.` };
    }
    setActiveSaveSlot(slot);
    setActiveSlot(slot);
    savedOnLoad.current = loaded;
    stateRef.current = loaded;
    if (phase === 'START') {
      runEnterGameLoading(
        loaded.companyName,
        () => {
          setState(loaded);
          setSelectedBusId(loaded.buses[0]?.id ?? null);
          setWatchingBusId(null);
          setFleetSubTab(loaded.buses.length === 0 ? 'dealer' : 'garasi');
          setActiveTab('peta');
          refreshSaveSlots();
        },
        () => {
          playCashChime(loaded.soundEnabled);
          pushToast(
            `Slot ${slot} berhasil dimuat`,
            'success',
            `${loaded.companyName} · Hari ke-${loaded.day} (${loaded.buses.length} armada)`
          );
        }
      );
    } else {
      setState(loaded);
      setSelectedBusId(loaded.buses[0]?.id ?? null);
      setWatchingBusId(null);
      setFleetSubTab(loaded.buses.length === 0 ? 'dealer' : 'garasi');
      setSpeed(1);
      setPhase('PLAYING');
      refreshSaveSlots();
      playCashChime(loaded.soundEnabled);
      pushToast(
        `Slot ${slot} berhasil dimuat`,
        'success',
        `${loaded.companyName} · Hari ke-${loaded.day} (${loaded.buses.length} armada)`
      );
    }
    return {
      ok: true,
      message: `Berhasil memuat Slot ${slot}: ${loaded.companyName} (Hari ${loaded.day}).`,
    };
  };

  const handleDeleteSlot = (slot: SaveSlotIndex) => {
    cancelPendingSave();
    deleteSaveSlot(slot);
    refreshSaveSlots();
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`Slot ${slot} dihapus`, 'info');
  };

  const handleGetSaveCode = (): string => exportSaveCode(stateRef.current);

  const handlePasteImportSave = (
    rawText: string,
    targetSlot: SaveSlotIndex
  ): { ok: boolean; message: string } => {
    const result = importSaveCodeOrJson(rawText);
    if (!result.state) {
      return { ok: false, message: result.error ?? 'Kode progres tidak valid.' };
    }
    cancelPendingSave();
    const loaded = result.state;
    const saved = saveToSlot(loaded, targetSlot);
    if (!saved) {
      return { ok: false, message: 'Gagal menyimpan ke browser (memori penyimpanan penuh).' };
    }
    setActiveSaveSlot(targetSlot);
    setActiveSlot(targetSlot);
    savedOnLoad.current = loaded;
    stateRef.current = loaded;
    if (phase === 'START') {
      runEnterGameLoading(
        loaded.companyName,
        () => {
          setState(loaded);
          setSelectedBusId(loaded.buses[0]?.id ?? null);
          setWatchingBusId(null);
          setFleetSubTab(loaded.buses.length === 0 ? 'dealer' : 'garasi');
          setActiveTab('peta');
          refreshSaveSlots();
        },
        () => {
          playCashChime(loaded.soundEnabled);
          pushToast(
            `Kode progres dimuat ke Slot ${targetSlot}`,
            'success',
            `${loaded.companyName} · Hari ke-${loaded.day} (${loaded.buses.length} armada)`
          );
        }
      );
    } else {
      setState(loaded);
      setSelectedBusId(loaded.buses[0]?.id ?? null);
      setWatchingBusId(null);
      setFleetSubTab(loaded.buses.length === 0 ? 'dealer' : 'garasi');
      setSpeed(1);
      setPhase('PLAYING');
      refreshSaveSlots();
      playCashChime(loaded.soundEnabled);
      pushToast(
        `Kode progres dimuat ke Slot ${targetSlot}`,
        'success',
        `${loaded.companyName} · Hari ke-${loaded.day} (${loaded.buses.length} armada)`
      );
    }
    return {
      ok: true,
      message: `Berhasil memuat ${loaded.companyName} (Hari ${loaded.day}, ${loaded.buses.length} armada) ke Slot ${targetSlot}.`,
    };
  };

  const handleUnlockRoute = (routeId: string) => {
    const route = ROUTES.find((r) => r.id === routeId);
    if (!route || stateRef.current.routeStates[routeId]?.unlocked) return;
    if (stateRef.current.cash < route.unlockCost) {
      pushToast('Saldo kas belum cukup untuk membuka izin rute ini.', 'warning');
      return;
    }

    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - route.unlockCost,
      routeStates: {
        ...prev.routeStates,
        [routeId]: { ...prev.routeStates[routeId], unlocked: true },
      },
      currentLedger: {
        ...prev.currentLedger,
        upgradePurchaseExpense: prev.currentLedger.upgradePurchaseExpense + route.unlockCost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'rute',
        `Izin trayek dibuka: ${getRouteLabel(route, 'outbound')}.`,
        -route.unlockCost
      ),
    }));
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast(`Rute ${getRouteLabel(route, 'outbound')} resmi dibuka.`, 'success');
  };

  const handleChangeFare = (routeId: string, fare: number) => {
    mutateAndSave((prev) => {
      const route = getRouteById(routeId, prev.customRoutes);
      const safeFare = route ? clampRouteFare(route, fare, prev.day) : fare;
      return {
        ...prev,
        routeStates: {
          ...prev.routeStates,
          [routeId]: { ...prev.routeStates[routeId], fare: safeFare },
        },
      };
    });
  };

  const handleToggleAutoLoop = (routeId: string) => {
    mutateAndSave((prev) => ({
      ...prev,
      routeStates: {
        ...prev.routeStates,
        [routeId]: {
          ...prev.routeStates[routeId],
          autoLoop: !(prev.routeStates[routeId]?.autoLoop !== false),
        },
      },
    }));
  };

  const handleToggleSchedule = (routeId: string) => {
    mutateAndSave((prev) => {
      const route = getRouteById(routeId, prev.customRoutes);
      const existing = prev.routeStates[routeId];
      const nextEnabled = !existing?.scheduleEnabled;
      const normalized = normalizeDepartureTimes(existing?.departureTimes);
      const departureTimes =
        normalized.length > 0 ? normalized : getDefaultDepartureTimes(route);
      return {
        ...prev,
        routeStates: {
          ...prev.routeStates,
          [routeId]: {
            ...existing,
            routeId,
            unlocked: true,
            fare: existing?.fare ?? route?.recommendedFare ?? 100_000,
            autoLoop: existing?.autoLoop !== false,
            scheduleEnabled: nextEnabled,
            departureTimes,
          },
        },
      };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleUpdateDepartureTimes = (routeId: string, times: string[]) => {
    const clean = normalizeDepartureTimes(times);
    mutateAndSave((prev) => {
      const route = getRouteById(routeId, prev.customRoutes);
      const existing = prev.routeStates[routeId];
      return {
        ...prev,
        routeStates: {
          ...prev.routeStates,
          [routeId]: {
            ...existing,
            routeId,
            unlocked: true,
            fare: existing?.fare ?? route?.recommendedFare ?? 100_000,
            autoLoop: existing?.autoLoop !== false,
            scheduleEnabled: clean.length > 0 ? true : false,
            departureTimes: clean,
          },
        },
      };
    });
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleRenewStnk = (busId: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    const quote = getBusStnkQuote(target, stateRef.current.day);
    if (stateRef.current.cash < quote.totalCost) {
      pushToast(`Kas belum cukup untuk perpanjang STNK ${target.hullNumber}.`, 'warning');
      return;
    }
    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - quote.totalCost,
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              stnkDueDay: Math.max(quote.dueDay, prev.day) + STNK_CYCLE_DAYS,
              totalExpenses: b.totalExpenses + quote.totalCost,
            }
          : b
      ),
      currentLedger: {
        ...prev.currentLedger,
        legalExpense: (prev.currentLedger.legalExpense ?? 0) + quote.totalCost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Perpanjangan STNK ${target.hullNumber} berhasil (berlaku 1 tahun${
          quote.penalty > 0 ? `, termasuk denda ${formatRupiah(quote.penalty, true)}` : ''
        }).`,
        -quote.totalCost
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`STNK ${target.hullNumber} diperpanjang (${formatRupiah(quote.totalCost, true)}).`, 'success');
  };

  const handleRenewKir = (busId: string) => {
    const target = stateRef.current.buses.find((b) => b.id === busId);
    if (!target) return;
    const quote = getBusKirQuote(target, stateRef.current.day);
    if (stateRef.current.cash < quote.totalCost) {
      pushToast(`Kas belum cukup untuk Uji KIR ${target.hullNumber}.`, 'warning');
      return;
    }
    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - quote.totalCost,
      buses: prev.buses.map((b) =>
        b.id === busId
          ? {
              ...b,
              kirDueDay: Math.max(quote.dueDay, prev.day) + KIR_CYCLE_DAYS,
              totalExpenses: b.totalExpenses + quote.totalCost,
            }
          : b
      ),
      currentLedger: {
        ...prev.currentLedger,
        legalExpense: (prev.currentLedger.legalExpense ?? 0) + quote.totalCost,
      },
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Uji KIR ${target.hullNumber} lulus (berlaku 6 bulan${
          quote.penalty > 0 ? `, termasuk denda ${formatRupiah(quote.penalty, true)}` : ''
        }).`,
        -quote.totalCost
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`Uji KIR ${target.hullNumber} selesai (${formatRupiah(quote.totalCost, true)}).`, 'success');
  };

  const handleRenewAllDueLegal = () => {
    const cur = stateRef.current;
    const summary = getFleetLegalSummary(cur.buses, cur.day);
    if (summary.totalDueCost <= 0) return;
    if (cur.cash < summary.totalDueCost) {
      pushToast('Kas belum cukup untuk melunasi semua STNK/KIR jatuh tempo.', 'warning');
      return;
    }
    let count = 0;
    let totalSpent = 0;
    mutateAndSave((prev) => {
      const nextBuses = prev.buses.map((b) => {
        let next = { ...b };
        const stnk = getBusStnkQuote(next, prev.day);
        if (stnk.status === 'overdue' || stnk.status === 'due_soon') {
          next.stnkDueDay = Math.max(stnk.dueDay, prev.day) + STNK_CYCLE_DAYS;
          next.totalExpenses += stnk.totalCost;
          totalSpent += stnk.totalCost;
          count += 1;
        }
        const kir = getBusKirQuote(next, prev.day);
        if (kir.status === 'overdue' || kir.status === 'due_soon') {
          next.kirDueDay = Math.max(kir.dueDay, prev.day) + KIR_CYCLE_DAYS;
          next.totalExpenses += kir.totalCost;
          totalSpent += kir.totalCost;
          count += 1;
        }
        return next;
      });
      return {
        ...prev,
        cash: prev.cash - totalSpent,
        buses: nextBuses,
        currentLedger: {
          ...prev.currentLedger,
          legalExpense: (prev.currentLedger.legalExpense ?? 0) + totalSpent,
        },
        logs: addLog(
          prev.logs,
          prev.day,
          prev.minutesOfDay,
          'keuangan',
          `Pelunasan massal ${count} dokumen STNK/Uji KIR jatuh tempo (-${formatRupiah(totalSpent, true)}).`,
          -totalSpent
        ),
      };
    });
    playCashChime(stateRef.current.soundEnabled);
    pushToast(`${count} dokumen STNK/KIR diperpanjang (${formatRupiah(totalSpent, true)}).`, 'success');
  };

  const handleChangeInsurancePlan = (plan: InsurancePlan) => {
    mutateAndSave((prev) => ({
      ...prev,
      insurancePlan: plan,
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        `Paket asuransi armada diubah ke ${INSURANCE_PLAN_META[plan].label}.`
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(`Asuransi armada: ${INSURANCE_PLAN_META[plan].label}`, 'info');
  };

  const handleToggleAutoPayLegal = (enabled: boolean) => {
    mutateAndSave((prev) => ({ ...prev, autoPayLegal: enabled }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled ? 'Auto-bayar STNK/KIR diaktifkan.' : 'Auto-bayar STNK/KIR dimatikan.',
      'info'
    );
  };

  const handleTakeLoan = () => {
    if (stateRef.current.loanTaken) return;
    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash + EMERGENCY_LOAN_AMOUNT,
      loanTaken: true,
      loanAmountOwed: EMERGENCY_LOAN_AMOUNT,
      logs: addLog(
        prev.logs,
        prev.day,
        prev.minutesOfDay,
        'keuangan',
        'Pinjaman darurat modal kerja dari bank diterima.',
        EMERGENCY_LOAN_AMOUNT
      ),
    }));
    playCashChime(stateRef.current.soundEnabled);
    pushToast(`Pinjaman darurat ${formatRupiah(EMERGENCY_LOAN_AMOUNT, true)} masuk ke kas.`, 'info');
  };

  const handleRepayLoan = () => {
    const owed = stateRef.current.loanAmountOwed;
    if (owed <= 0 || stateRef.current.cash < owed) return;
    mutateAndSave((prev) => ({
      ...prev,
      cash: prev.cash - owed,
      loanAmountOwed: 0,
      logs: addLog(prev.logs, prev.day, prev.minutesOfDay, 'keuangan', 'Pinjaman bank dilunasi penuh.', -owed),
    }));
    playUpgradeClick(stateRef.current.soundEnabled);
    pushToast('Pinjaman bank berhasil dilunasi.', 'success');
  };

  const handleReplyReview = (reviewId: string, option: ReviewReplyOption) => {
    const targetRev = (stateRef.current.reviews ?? []).find((r) => r.id === reviewId);
    if (!targetRev || targetRev.replyText) return;
    mutateAndSave((prev) => {
      const reviews = (prev.reviews ?? []).map((r) =>
        r.id === reviewId
          ? {
              ...r,
              replyText: option.text,
              replyTone: option.tone,
              repliedDay: prev.day,
              isNew: false,
            }
          : r
      );
      const nextRep = Math.max(12, Math.min(100, prev.reputation + option.reputationBonus));
      return {
        ...prev,
        reputation: nextRep,
        reviews,
      };
    });
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      `Balasan terkirim ke ${targetRev.passengerName}`,
      'success',
      option.reputationBonus > 0
        ? `Reputasi +${option.reputationBonus.toFixed(2)} atas respons perbaikan`
        : undefined
    );
  };

  const handleMarkAllReviewsRead = () => {
    mutateAndSave((prev) => ({
      ...prev,
      reviews: (prev.reviews ?? []).map((r) => (r.isNew ? { ...r, isNew: false } : r)),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const toggleSound = () => {
    mutateAndSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleToggleAssistant = (enabled: boolean) => {
    mutateAndSave((prev) => ({ ...prev, assistantEnabled: enabled }));
    if (!enabled) setShowAssistant(false);
    playUiTick(stateRef.current.soundEnabled);
    pushToast(
      enabled ? 'AI Asisten diaktifkan.' : 'AI Asisten disembunyikan (pengaturan tersimpan).',
      'info'
    );
  };

  const handleToggleAssistantAlerts = (enabled: boolean) => {
    mutateAndSave((prev) => ({ ...prev, assistantProactiveAlerts: enabled }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleChangeAssistantName = (name: string) => {
    mutateAndSave((prev) => ({ ...prev, assistantName: name.slice(0, 32) }));
  };

  const handleAddAssistantPlan = (text: string, targetDay?: number) => {
    const cleaned = text.trim().slice(0, 120);
    if (!cleaned) return;
    const item: AssistantPlanItem = {
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: cleaned,
      targetDay,
      done: false,
      createdAtDay: stateRef.current.day,
    };
    mutateAndSave((prev) => ({
      ...prev,
      assistantPlans: [item, ...(prev.assistantPlans ?? [])].slice(0, 30),
    }));
    playUiTick(stateRef.current.soundEnabled);
    pushToast('Rencana disimpan ke pengingat asisten.', 'success');
  };

  const handleToggleAssistantPlan = (planId: string) => {
    mutateAndSave((prev) => ({
      ...prev,
      assistantPlans: (prev.assistantPlans ?? []).map((p) =>
        p.id === planId ? { ...p, done: !p.done } : p
      ),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleDeleteAssistantPlan = (planId: string) => {
    mutateAndSave((prev) => ({
      ...prev,
      assistantPlans: (prev.assistantPlans ?? []).filter((p) => p.id !== planId),
    }));
    playUiTick(stateRef.current.soundEnabled);
  };

  const handleOpenRoutes = useCallback(() => setActiveTab('rute'), []);
  const handleWatchBus = useCallback((id: string) => {
    setSelectedBusId(id);
    setWatchingBusId(id);
  }, []);
  const handleOpenWorkshopFromMap = useCallback((id: string) => {
    if (id) {
      setSelectedBusId(id);
      setActiveTab('bengkel');
    } else {
      setFleetSubTab('dealer');
      setActiveTab('armada');
    }
  }, []);

  const allRoutesMemo = useMemo(() => getAllRoutes(state.customRoutes), [state.customRoutes]);
  const tiredDriverCount = useMemo(
    () => state.drivers.reduce((acc, d) => acc + (d.stamina < 40 ? 1 : 0), 0),
    [state.drivers]
  );
  const unreadReviewCount = useMemo(
    () => (state.reviews ?? []).reduce((acc, r) => acc + (r.isNew ? 1 : 0), 0),
    [state.reviews]
  );
  const legalKey = `${state.day}:${state.buses.map((b) => `${b.id}-${b.stnkDueDay ?? 0}-${b.kirDueDay ?? 0}`).join(',')}`;
  const legalSummary = useMemo(
    () => getFleetLegalSummary(state.buses, state.day),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [legalKey]
  );
  const legalOverdueCount = legalSummary.overdueStnkCount + legalSummary.overdueKirCount;
  const legalAlertCount =
    legalOverdueCount + legalSummary.dueSoonStnkCount + legalSummary.dueSoonKirCount;
  const todayOperatingProfit = ledgerOperatingProfit(state.currentLedger);
  const busInTerminalCount = useMemo(
    () => state.buses.reduce((acc, b) => acc + (isBusAtTerminal(b) ? 1 : 0), 0),
    [state.buses]
  );
  const todayCal = useMemo(() => getCalendarDayInfo(state.day), [state.day]);
  const assistantEnabled = state.assistantEnabled !== false;
  const assistantProactiveAlerts = state.assistantProactiveAlerts !== false;
  const assistantKey = [
    assistantEnabled ? 1 : 0,
    state.day,
    state.activeIncidents.length,
    state.loanAmountOwed > 0 ? 1 : 0,
    state.buses.length,
    legalAlertCount,
    legalOverdueCount,
    tiredDriverCount,
    unreadReviewCount,
    (state.assistantPlans ?? []).filter((p) => !p.done).length,
    state.buses.filter((b) => b.condition < 55).length,
    state.buses.filter((b) => b.fuelLiters < 60).length,
  ].join('|');
  const assistantUrgentCount = useMemo(
    () =>
      assistantEnabled
        ? computeAssistantAlerts(state).filter((a) => a.severity !== 'info').length
        : 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assistantKey]
  );

  const tutorialKey = [
    state.tutorialDismissed ? 1 : 0,
    state.buses.length,
    state.drivers.length,
    state.buses.some((b) => Boolean(b.driverId)) ? 1 : 0,
    state.buses.some((b) => Boolean(b.routeId)) ? 1 : 0,
    state.totalTrips > 0 ? 1 : 0,
    state.homeCityId,
  ].join('|');
  const tutorialStatus = useMemo(
    () => (state.tutorialDismissed ? null : getTutorialStatus(state)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tutorialKey]
  );

  const loadingElement = loadingOverlay ? (
    <LoadingScreen
      companyName={loadingOverlay.companyName}
      progress={loadingOverlay.progress}
      statusText={loadingOverlay.statusText}
      fading={loadingOverlay.fading}
    />
  ) : null;

  if (phase === 'START') {
    return (
      <>
        <StartScreen
          saveSlots={saveSlots}
          activeSlot={activeSlot}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onPasteImportSave={handlePasteImportSave}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
        />
        {loadingElement}
      </>
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'peta', label: 'Peta Operasi' },
    { id: 'terminal', label: 'Terminal' },
    { id: 'armada', label: 'Armada' },
    { id: 'bengkel', label: 'Bengkel' },
    { id: 'karyawan', label: 'Karyawan' },
    { id: 'rute', label: 'Rute' },
    { id: 'ulasan', label: 'Ulasan' },
    { id: 'keuangan', label: 'Keuangan' },
  ];
  const tutorialStep =
    state.tutorialDismissed || !tutorialStatus ? null : tutorialStatus.currentStepId;
  const activeTutorialTargetTab =
    !state.tutorialDismissed && tutorialStatus?.activeStep
      ? tutorialStatus.activeStep.targetTab
      : null;

  let tutorialQuickAction: (() => void) | undefined;
  let tutorialQuickActionLabel: string | undefined;
  if (!state.tutorialDismissed && tutorialStatus?.activeStep) {
    const stepId = tutorialStatus.activeStep.id;
    if (stepId === 'assign-driver' && state.buses[0] && state.drivers[0]) {
      tutorialQuickAction = () => handleAssignDriver(state.buses[0].id, state.drivers[0].id);
      tutorialQuickActionLabel = `Pasang ${state.drivers[0].name.split(' ').slice(0, 2).join(' ')}`;
    } else if (stepId === 'assign-route' && state.buses[0]) {
      const target = state.buses.find((b) => !b.routeId) ?? state.buses[0];
      const branches = state.branchCityIds ?? [state.homeCityId ?? 'jakarta'];
      const starterRoute =
        allRoutesMemo.find(
          (r) => r.fromCityId === state.homeCityId || r.toCityId === state.homeCityId
        ) ??
        allRoutesMemo.find((r) => isRouteConnectedToBranches(r, branches));
      if (starterRoute) {
        const dir = getRouteDirectionFromBranch(starterRoute, branches, state.homeCityId);
        const destCityId = dir === 'outbound' ? starterRoute.toCityId : starterRoute.fromCityId;
        const destName = getCityById(destCityId)?.name ?? 'Tujuan';
        tutorialQuickAction = () => handleAssignRoute(target.id, starterRoute.id, state.homeCityId);
        tutorialQuickActionLabel = `Berangkatkan ${target.hullNumber} → ${destName}`;
      }
    }
  }

  const NAV_ICON_MAP: Record<ActiveTab, typeof MapIcon> = {
    peta: MapIcon,
    terminal: Building2,
    armada: BusIcon,
    bengkel: Wrench,
    karyawan: Users,
    rute: RouteIcon,
    ulasan: Star,
    keuangan: Wallet,
  };

  return (
    <div className="h-screen overflow-hidden text-slate-900 flex flex-col">
      {/* Command Header Deep Maritime Navy */}
      <header className="cmd-bar shrink-0 z-30 px-4 lg:px-6 h-[60px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Zona 1: Brand tunggal */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 max-w-[175px] sm:max-w-[230px]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.65)] shrink-0" />
          <span className="text-[15.5px] font-bold tracking-tight text-white truncate">
            {state.companyName}
          </span>
        </div>

        {/* Zona 2: Navigasi 1 baris bersih dengan ikon */}
        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 overflow-x-auto no-scrollbar h-full py-2"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const isGuidedTab = activeTutorialTargetTab === item.id && !active;
            const Icon = NAV_ICON_MAP[item.id];
            const badgeValue =
              item.id === 'peta' && state.activeIncidents.length > 0
                ? { count: state.activeIncidents.length, tone: 'text-amber-200 bg-amber-500/25 border border-amber-400/35' }
                : item.id === 'karyawan' && tiredDriverCount > 0
                ? { count: tiredDriverCount, tone: 'text-amber-200 bg-amber-500/25 border border-amber-400/35' }
                : item.id === 'bengkel' && busInTerminalCount > 0
                ? { count: busInTerminalCount, tone: 'text-emerald-200 bg-emerald-500/25 border border-emerald-400/35' }
                : item.id === 'ulasan' && unreadReviewCount > 0
                ? { count: unreadReviewCount, tone: 'text-sky-100 bg-sky-500/30 border border-sky-400/35' }
                : item.id === 'keuangan' && legalAlertCount > 0
                ? {
                    count: legalAlertCount,
                    tone:
                      legalOverdueCount > 0
                        ? 'text-red-100 bg-red-500/35 border border-red-400/45'
                        : 'text-amber-200 bg-amber-500/25 border border-amber-400/35',
                  }
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (isGuidedTab && tutorialStatus?.activeStep?.targetFleetSubTab) {
                    setFleetSubTab(tutorialStatus.activeStep.targetFleetSubTab);
                  }
                  setActiveTab(item.id);
                }}
                className={`relative h-full px-2.5 lg:px-3 rounded-lg text-[13px] whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 ${
                  active
                    ? 'bg-white/[0.14] text-white font-semibold shadow-inner'
                    : isGuidedTab
                    ? 'bg-sky-500/25 text-sky-100 font-semibold border border-sky-400/40'
                    : 'text-slate-300 font-medium hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
                {isGuidedTab && tutorialStatus?.activeStep ? (
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#F59E0B] text-slate-950 text-[10px] font-mono font-bold animate-guide-ring">
                    {tutorialStatus.activeStep.number}
                  </span>
                ) : (
                  badgeValue && (
                    <span
                      className={`font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${badgeValue.tone}`}
                    >
                      {badgeValue.count}
                    </span>
                  )
                )}
                {active && (
                  <span className="absolute -bottom-2 left-2 right-2 h-[2.5px] rounded-t-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zona 3: Kontrol Waktu Simulasi */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 0 ? 1 : 0))}
            className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-all shrink-0 ${
              speed === 0
                ? 'bg-[#F59E0B] border-[#FCD34D] text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                : 'bg-white/[0.09] border-white/15 text-slate-100 hover:bg-white/[0.16]'
            }`}
            title={speed === 0 ? 'Lanjutkan simulasi' : 'Jeda simulasi'}
            aria-label={speed === 0 ? 'Lanjutkan simulasi' : 'Jeda simulasi'}
          >
            {speed === 0 ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
          </button>

          <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-white/[0.07] rounded-lg border border-white/15">
            {([1, 2, 4] as const).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setSpeed(mult)}
                className={`px-2.5 py-1 text-[11px] font-mono font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  speed === mult
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Ribbon Metrik Operasional Terstruktur */}
      <div className="bg-white border-b border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-4 lg:px-6 py-2 flex items-center justify-between gap-4 text-[12px] tabular-nums">
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar whitespace-nowrap min-w-0">
          <div className="shrink-0" title={`Hari ke-${state.day} · ${todayCal.eventName}`}>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-0.5">
              Waktu Operasi
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-slate-900">
                {todayCal.formattedDate} · {formatClock(state.minutesOfDay)}
              </span>
              {todayCal.season !== 'normal' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('rute')}
                  title={`${todayCal.eventName} — ${todayCal.description}`}
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold leading-none transition-opacity hover:opacity-85 ${todayCal.badgeClass}`}
                >
                  {todayCal.badgeLabel}
                  {todayCal.fareCapMultiplier > 1
                    ? ` +${Math.round((todayCal.fareCapMultiplier - 1) * 100)}%`
                    : ''}
                </button>
              )}
            </div>
          </div>

          <span aria-hidden="true" className="h-6 w-px bg-slate-200 shrink-0" />

          <div className="shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-0.5">
              Cuaca &amp; Arus
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-semibold ${
                  state.weather === 'cerah'
                    ? 'text-slate-800'
                    : state.weather === 'gelombang'
                    ? 'text-[#B91C1C]'
                    : 'text-[#0284C7]'
                }`}
              >
                {WEATHER_META[state.weather].label}
              </span>
              <span className="text-slate-300 hidden lg:inline">·</span>
              <span className="text-slate-600 hidden lg:inline">
                {getTimeDemandPeriod(state.day, state.minutesOfDay).label}
              </span>
            </div>
          </div>

          <span aria-hidden="true" className="h-6 w-px bg-slate-200 shrink-0" />

          <div className="shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-0.5">
              Kas Perusahaan
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`font-mono font-bold text-[13px] ${
                  state.cash < 0 ? 'text-[#B91C1C]' : 'text-slate-900'
                }`}
              >
                {formatRupiah(state.cash)}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('keuangan')}
                title="Lihat ringkasan laba rugi hari ini"
                className={`font-mono text-[11px] font-bold hover:underline ${
                  todayOperatingProfit > 0
                    ? 'text-[#15803D]'
                    : todayOperatingProfit < 0
                    ? 'text-[#B91C1C]'
                    : 'text-slate-500'
                }`}
              >
                {todayOperatingProfit > 0 ? 'Laba ' : todayOperatingProfit < 0 ? 'Rugi ' : 'Impas '}
                {formatRupiah(todayOperatingProfit, true)}
              </button>
            </div>
          </div>

          <span aria-hidden="true" className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="hidden sm:block shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-0.5">
              Reputasi
            </div>
            <div className="font-mono font-bold text-slate-900">
              {Math.round(state.reputation)}
              <span className="text-slate-400 font-medium">/100</span>
            </div>
          </div>

          <span aria-hidden="true" className="h-6 w-px bg-slate-200 hidden md:block shrink-0" />

          <div className="hidden md:block shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-0.5">
              Solar / Liter
            </div>
            <div className="font-mono font-bold text-slate-900">
              {formatRupiah(state.dieselPricePerLiter)}
              {state.dieselPricePerLiter > state.previousDieselPrice && (
                <span className="text-[#B91C1C] ml-1 text-[10px]">▲</span>
              )}
              {state.dieselPricePerLiter < state.previousDieselPrice && (
                <span className="text-[#15803D] ml-1 text-[10px]">▼</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {state.buses.length > 0 && (
            <button
              type="button"
              onClick={() => setWatchingBusId(selectedBusId ?? state.buses[0].id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] hover:bg-[#0284C7] text-white font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
              title="Buka tampilan animasi bus di jalan raya"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Lihat Bus</span>
            </button>
          )}
          {assistantEnabled && (
            <button
              type="button"
              onClick={() => setShowAssistant(true)}
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#0369A1]/30 bg-sky-50 hover:bg-sky-100 text-[#0369A1] font-semibold transition-colors whitespace-nowrap shrink-0"
              title="Buka AI Asisten Operasi"
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Asisten</span>
              {assistantProactiveAlerts && assistantUrgentCount > 0 && (
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#B45309] text-white leading-none tabular-nums">
                  {assistantUrgentCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={state.tutorialDismissed ? handleOpenTutorial : handleDismissTutorial}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium transition-colors whitespace-nowrap shrink-0 ${
              !state.tutorialDismissed
                ? 'bg-sky-50 border-sky-200 text-[#0369A1] font-semibold'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
            title="Tampilkan atau sembunyikan panduan awal"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Panduan</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            title={darkMode ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            aria-label={darkMode ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{darkMode ? 'Terang' : 'Gelap'}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            title={state.soundEnabled ? 'Bisukan suara' : 'Aktifkan suara'}
            aria-label={state.soundEnabled ? 'Bisukan suara' : 'Aktifkan suara'}
          >
            {state.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{state.soundEnabled ? 'Suara' : 'Bisu'}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'bg-[#0B192C] border-[#0B192C] text-white hover:bg-[#10233B]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
            title={isFullscreen ? 'Keluar dari layar penuh (F)' : 'Mode layar penuh (F)'}
            aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Mode layar penuh'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">{isFullscreen ? 'Normal' : 'Penuh'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              refreshSaveSlots();
              setShowSaveModal(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 font-semibold"
            title={`Simpan progres, pilih 3 slot, atau salin/tempel kode (Slot aktif: ${activeSlot})`}
            aria-label="Simpan dan slot progres"
          >
            <Save className="w-3.5 h-3.5 text-[#0369A1]" />
            <span className="hidden lg:inline">Simpan</span>
            <span className="font-mono text-[10px] font-bold px-1 py-0.5 rounded bg-sky-50 text-[#0369A1] border border-sky-200 leading-none">
              S{activeSlot}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              refreshSaveSlots();
              setShowSettings(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            title="Pengaturan permainan & AI Asisten"
            aria-label="Pengaturan permainan"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Pengaturan</span>
          </button>
        </div>
      </div>

      {/* Area Scroll Utama (terpisah dari header agar scroll enteng tanpa re-komposit sticky) */}
      <div
        onScroll={handleMainScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden"
      >
      {/* Konten Utama */}
      <main
        className={`w-full mx-auto ${
          isFullscreen
            ? 'max-w-none px-2.5 lg:px-4 py-2.5 lg:py-3'
            : 'max-w-[1440px] px-4 lg:px-6 py-4 lg:py-5'
        }`}
      >
        {!state.tutorialDismissed && (
          <StarterTutorial
            state={state}
            activeTab={activeTab}
            fleetSubTab={fleetSubTab}
            onNavigate={handleTutorialNavigate}
            onDismiss={handleDismissTutorial}
            onQuickAction={tutorialQuickAction}
            quickActionLabel={tutorialQuickActionLabel}
          />
        )}

        {activeTab === 'peta' && (
          <NusantaraMap
            state={state}
            selectedBusId={selectedBusId}
            darkMode={darkMode}
            isPaused={speed === 0}
            onSelectBus={setSelectedBusId}
            onWatchBus={handleWatchBus}
            onResolveIncident={handleResolveIncident}
            onRefuelBusNow={handleRefuelBus}
            onServiceBusNow={handleServiceBus}
            onOpenWorkshop={handleOpenWorkshopFromMap}
            onOpenRoutes={handleOpenRoutes}
            onCreateCustomRoute={handleCreateCustomRoute}
            onAssignBusToRoute={handleAssignRoute}
            onOpenBranch={handleOpenBranch}
            tutorialStep={tutorialStep}
          />
        )}

        <Suspense
          fallback={
            <div className="surface-card rounded-2xl p-8 text-center text-xs text-slate-500">
              Memuat panel...
            </div>
          }
        >
        {activeTab === 'terminal' && <Terminal3D buses={state.buses} minutes={state.minutesOfDay} routeStates={state.routeStates} weather={state.weather} companyName={state.companyName} selectedId={selectedBusId} onSelect={setSelectedBusId} />}
        {activeTab === 'armada' && (
          <FleetWorkshopView
            state={state}
            selectedBusId={selectedBusId}
            onSelectBus={setSelectedBusId}
            onWatchBus={(id) => {
              setSelectedBusId(id);
              setWatchingBusId(id);
            }}
            onOpenWorkshop={(id) => {
              setSelectedBusId(id);
              setActiveTab('bengkel');
            }}
            onChangeDrivingStyle={handleChangeDrivingStyle}
            onRenameBus={handleRenameBus}
            onAssignRoute={handleAssignRoute}
            onAssignDriver={handleAssignDriver}
            onAssignBackupDriver={handleAssignBackupDriver}
            onAssignCleaner={handleAssignCleaner}
            onSwapBusDrivers={handleSwapBusDrivers}
            onUpdateOperatingSchedule={handleUpdateBusOperatingSchedule}
            onBuyBus={handleBuyBus}
            onBuyUsedBus={handleBuyUsedBus}
            onSellBus={handleSellBus}
            subTab={fleetSubTab}
            onSubTabChange={setFleetSubTab}
            tutorialStep={tutorialStep}
          />
        )}

        {activeTab === 'bengkel' && (
          <WorkshopView
            state={state}
            selectedBusId={selectedBusId}
            onSelectBus={setSelectedBusId}
            onWatchBus={(id) => {
              setSelectedBusId(id);
              setWatchingBusId(id);
            }}
            onUpgradeBus={handleUpgradeBus}
            onServiceBus={handleServiceBus}
            onRefuelBus={handleRefuelBus}
            onWashBus={handleWashBus}
            onUpdateLivery={handleUpdateLivery}
            onUpdateRimColor={handleUpdateRimColor}
            onBuyAccessory={handleBuyAccessory}
            onBuyService={handleBuyService}
            onToggleService={handleToggleService}
            onRecallToTerminal={(id) => handleAssignRoute(id, null)}
            onUpdateAutoRepair={handleUpdateAutoRepair}
            onGoToDealer={() => {
              setFleetSubTab('dealer');
              setActiveTab('armada');
            }}
          />
        )}

        {activeTab === 'karyawan' && (
          <EmployeesView
            state={state}
            onHireDriver={handleHireDriver}
            onAssignDriver={handleAssignDriver}
            onAssignBackupDriver={handleAssignBackupDriver}
            onReleaseDriver={handleReleaseDriver}
            onToggleAutoAssignDrivers={handleToggleAutoAssignDrivers}
            onHireCleaner={handleHireCleaner}
            onAssignCleaner={handleAssignCleaner}
            onReleaseCleaner={handleReleaseCleaner}
            onToggleAutoAssignCleaners={handleToggleAutoAssignCleaners}
            onToggleAutoCleanBuses={handleToggleAutoCleanBuses}
            onGoToFleetWorkshop={() => {
              setFleetSubTab('garasi');
              setActiveTab('armada');
            }}
            tutorialStep={tutorialStep}
          />
        )}

        {activeTab === 'rute' && (
          <RoutesView
            state={state}
            onUnlockRoute={handleUnlockRoute}
            onCreateCustomRoute={handleCreateCustomRoute}
            onChangeFare={handleChangeFare}
            onAssignBusToRoute={handleAssignRoute}
            onToggleAutoLoop={handleToggleAutoLoop}
            onToggleSchedule={handleToggleSchedule}
            onUpdateDepartureTimes={handleUpdateDepartureTimes}
            onOpenBranch={handleOpenBranch}
            onAcceptCharter={handleAcceptCharter}
            onCancelCharter={handleCancelCharter}
            tutorialStep={tutorialStep}
          />
        )}

        {activeTab === 'ulasan' && (
          <ReviewsView
            state={state}
            onReplyReview={handleReplyReview}
            onMarkAllRead={handleMarkAllReviewsRead}
            onOpenWorkshop={(id) => {
              setSelectedBusId(id);
              setActiveTab('bengkel');
            }}
            onOpenRoutes={() => setActiveTab('rute')}
          />
        )}

        {activeTab === 'keuangan' && (
          <><LongGoals state={state} />
          <FinanceView
            state={state}
            onTakeLoan={handleTakeLoan}
            onRepayLoan={handleRepayLoan}
            onOpenResetConfirm={() => setShowResetConfirm(true)}
            onOpenDayReport={(ledger, prevNetProfit) => {
              resumeSpeedAfterReportRef.current = null;
              setDailyReportModal({ ledger, prevNetProfit });
            }}
            onRenewStnk={handleRenewStnk}
            onRenewKir={handleRenewKir}
            onRenewAllDueLegal={handleRenewAllDueLegal}
            onChangeInsurancePlan={handleChangeInsurancePlan}
            onToggleAutoPayLegal={handleToggleAutoPayLegal}
          /></>
        )}
        </Suspense>
      </main>
      </div>

      {/* Modal Kamera Perjalanan Bus Langsung */}
      {watchingBusId && (
        <Suspense fallback={null}>
        <LiveRoadView
          state={state}
          busId={watchingBusId}
          onSelectBus={(id) => {
            setSelectedBusId(id);
            setWatchingBusId(id);
          }}
          onClose={() => setWatchingBusId(null)}
          onResolveIncident={handleResolveIncident}
          onRefuelBusNow={handleRefuelBus}
          onServiceBusNow={handleServiceBus}
          onOpenWorkshop={(id) => {
            setSelectedBusId(id);
            setActiveTab('bengkel');
          }}
        />
        </Suspense>
      )}

      {/* Notifikasi Toast Ringan & Bisa Diklik untuk Tutup */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 left-5 z-40 flex flex-col gap-2 max-w-[360px] pointer-events-none">
          {toasts.map((t) => {
            const toneStyle =
              t.tone === 'arrival'
                ? 'border-emerald-300/90 text-slate-900'
                : t.tone === 'success'
                ? 'border-emerald-200 text-slate-900'
                : t.tone === 'warning'
                ? 'border-amber-300 text-amber-950'
                : 'border-slate-200/90 text-slate-800';
            const iconBg =
              t.tone === 'arrival' || t.tone === 'success'
                ? 'bg-emerald-50 text-[#15803D]'
                : t.tone === 'warning'
                ? 'bg-amber-50 text-[#B45309]'
                : 'bg-sky-50 text-[#0369A1]';
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                title="Klik untuk menutup notifikasi"
                className={`pointer-events-auto text-left animate-toast-in px-3.5 py-2.5 rounded-xl border bg-white/97 shadow-[0_6px_20px_rgba(15,23,42,0.09)] flex items-start gap-2.5 transition-opacity hover:opacity-90 ${toneStyle}`}
              >
                <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconBg}`}>
                  {t.tone === 'arrival' ? (
                    <MapPin className="w-3.5 h-3.5" />
                  ) : t.tone === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : t.tone === 'warning' ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <Info className="w-3.5 h-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-snug">{t.text}</div>
                  {t.detail && (
                    <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {t.detail}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal Pemulihan Kas Kritis */}
      {state.cash < -100_000_000 && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">Arus Kas Kritis</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Saldo perusahaan turun melewati batas aman ({formatRupiah(state.cash)}). Ambil
                pinjaman darurat untuk melanjutkan operasi atau mulai perusahaan baru.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {!state.loanTaken && (
                <button
                  type="button"
                  onClick={handleTakeLoan}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-[#0369A1] text-white rounded-xl hover:bg-[#075985] transition-colors"
                >
                  Ambil Pinjaman Darurat {formatRupiah(EMERGENCY_LOAN_AMOUNT, true)}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStartNew(state.companyName, state.homeCityId)}
                className="w-full py-2.5 px-4 text-xs font-semibold bg-white text-slate-800 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Mulai Ulang Perusahaan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Reset PO */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">Mulai Perusahaan Baru?</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Seluruh progres armada, rute, upgrade, dan riwayat keuangan saat ini akan direset
                kembali ke Hari 1.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  handleStartNew(state.companyName, state.homeCityId);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] rounded-xl hover:bg-[#991B1B] transition-colors"
              >
                Reset &amp; Mulai Ulang
              </button>
            </div>
          </div>
        </div>
      )}
      <Suspense fallback={null}>
        {/* Drawer AI Asisten Operasi */}
        {assistantEnabled && showAssistant && (
          <AssistantDrawer
            state={state}
            onClose={() => setShowAssistant(false)}
            onOpenSettings={() => {
              setShowAssistant(false);
              setShowSettings(true);
            }}
            onNavigate={(tab, nextFleetSubTab, busId) => {
              if (nextFleetSubTab) setFleetSubTab(nextFleetSubTab);
              if (busId) setSelectedBusId(busId);
              setActiveTab(tab);
            }}
            onAddPlan={handleAddAssistantPlan}
            onTogglePlan={handleToggleAssistantPlan}
            onDeletePlan={handleDeleteAssistantPlan}
          />
        )}

        {/* Modal Simpan & 3 Slot Progres */}
        {showSaveModal && (
          <SaveSlotsModal
            slots={saveSlots}
            activeSlot={activeSlot}
            onClose={() => setShowSaveModal(false)}
            onSaveToSlot={handleSaveToSlot}
            onLoadSlot={handleLoadSlot}
            onDeleteSlot={handleDeleteSlot}
            onGetSaveCode={handleGetSaveCode}
            onPasteImportSave={handlePasteImportSave}
            onExportSave={handleExportSave}
            onImportSaveFile={handlePasteImportSave}
          />
        )}

        {/* Modal Pengaturan Permainan */}
        {showSettings && (
          <SettingsModal
            state={state}
            saveSlots={saveSlots}
            activeSlot={activeSlot}
            onClose={() => setShowSettings(false)}
            onToggleAssistant={handleToggleAssistant}
            onToggleAssistantAlerts={handleToggleAssistantAlerts}
            onChangeAssistantName={handleChangeAssistantName}
            onToggleSound={toggleSound}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkMode}
            onToggleTutorial={state.tutorialDismissed ? handleOpenTutorial : handleDismissTutorial}
            onUpdateAutoRepair={handleUpdateAutoRepair}
            onToggleAutoAssignDrivers={handleToggleAutoAssignDrivers}
            onToggleAutoAssignCleaners={handleToggleAutoAssignCleaners}
            onToggleAutoCleanBuses={handleToggleAutoCleanBuses}
            onToggleDailySummaryModal={handleToggleDailySummaryModal}
            onSaveToSlot={handleSaveToSlot}
            onLoadSlot={handleLoadSlot}
            onDeleteSlot={handleDeleteSlot}
            onGetSaveCode={handleGetSaveCode}
            onPasteImportSave={handlePasteImportSave}
            onExportSave={handleExportSave}
            onImportSaveFile={handlePasteImportSave}
            onRequestReset={() => setShowResetConfirm(true)}
          />
        )}

        {/* Modal Laporan Tutup Hari */}
        {dailyReportModal && (
          <DailySummaryModal
            ledger={dailyReportModal.ledger}
            previousNetOperatingProfit={dailyReportModal.prevNetProfit}
            autoShowEnabled={state.showDailySummaryModal !== false}
            onToggleAutoShow={handleToggleDailySummaryModal}
            onClose={handleCloseDailyReport}
            onOpenFinance={() => {
              handleCloseDailyReport();
              setActiveTab('keuangan');
            }}
          />
        )}
      </Suspense>
      {loadingElement}
    </div>
  );
}
