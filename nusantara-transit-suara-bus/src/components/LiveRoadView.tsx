import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Gauge,
  MapPin,
  Ship,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { CHASSIS_SPECS, ROAD_TYPE_META } from '../game/constants';
import { playBusHorn } from '../game/audio';
import {
  computeBusStats,
  formatClock,
  formatDriveDuration,
  formatEta,
  getCityById,
  getRouteById,
  getRouteLabel,
  getRouteLandRoadType,
  getStaminaStatus,
  isBusAtTerminal,
} from '../game/engine';
import { GameStateSnapshot, IncidentOption } from '../game/types';

interface LiveRoadViewProps {
  state: GameStateSnapshot;
  busId: string;
  onSelectBus: (busId: string) => void;
  onClose: () => void;
  onResolveIncident: (incidentId: string, option: IncidentOption) => void;
  onRefuelBusNow: (busId: string) => void;
  onServiceBusNow: (busId: string) => void;
  onOpenWorkshop: (busId: string) => void;
}

export function LiveRoadView({
  state,
  busId,
  onSelectBus,
  onClose,
  onResolveIncident,
  onRefuelBusNow,
  onServiceBusNow,
  onOpenWorkshop,
}: LiveRoadViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const busIdRef = useRef(busId);
  busIdRef.current = busId;
  const hornFlashRef = useRef(0);
  const [hornActive, setHornActive] = useState(false);

  const bus = useMemo(
    () => state.buses.find((b) => b.id === busId) ?? state.buses[0],
    [state.buses, busId]
  );

  const busIndex = state.buses.findIndex((b) => b.id === bus?.id);
  const route = bus ? getRouteById(bus.routeId, state.customRoutes) : undefined;
  const stats = bus ? computeBusStats(bus) : null;
  const activeIncident = bus?.activeIncidentId
    ? state.activeIncidents.find((i) => i.id === bus.activeIncidentId) ?? null
    : null;

  const isRain = activeIncident?.category === 'cuaca' || state.weather === 'hujan';

  const handleHorn = () => {
    playBusHorn(state.soundEnabled);
    hornFlashRef.current = 0.65;
    setHornActive(true);
    window.setTimeout(() => setHornActive(false), 500);
  };

  const handleCycleBus = (dir: -1 | 1) => {
    if (state.buses.length <= 1) return;
    const nextIdx = (busIndex + dir + state.buses.length) % state.buses.length;
    onSelectBus(state.buses[nextIdx].id);
  };

  // Render loop HTML5 Canvas untuk visual bus berjalan real-time
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let scrollDist = 0;
    let wheelAngle = 0;
    let waveTime = 0;

    // Pre-generate cloud & tree seeds
    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i * 190 + (i % 2) * 40,
      y: 42 + (i % 3) * 28,
      scale: 0.75 + (i % 3) * 0.25,
    }));
    const trees = Array.from({ length: 26 }, (_, i) => ({
      x: i * 54 + ((i * 37) % 18),
      kind: i % 3,
      height: 36 + ((i * 19) % 24),
    }));
    const raindrops = Array.from({ length: 85 }, (_, i) => ({
      x: (i * 47) % 1000,
      y: (i * 73) % 420,
      len: 14 + (i % 10),
    }));

    let cachedW = 960;
    let cachedH = 420;
    const syncSize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      cachedW = Math.max(320, Math.round(rect.width * dpr));
      cachedH = Math.max(220, Math.round(rect.height * dpr));
      if (canvas.width !== cachedW || canvas.height !== cachedH) {
        canvas.width = cachedW;
        canvas.height = cachedH;
      }
    };
    syncSize();
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    resizeObs?.observe(canvas);

    let cachedSkyKey = '';
    let cachedSkyGrad: CanvasGradient | null = null;
    let cachedSeaKey = '';
    let cachedSeaGrad: CanvasGradient | null = null;
    let cachedRouteId: string | null | undefined = undefined;
    let cachedCustomRoutesRef: GameStateSnapshot['customRoutes'] | null = null;
    let cachedRoute: ReturnType<typeof getRouteById> = undefined;
    let cachedBusRef: GameStateSnapshot['buses'][number] | null = null;
    let cachedStats: ReturnType<typeof computeBusStats> | null = null;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const w = 960;
      const h = 420;
      ctx.save();
      ctx.scale(cachedW / w, cachedH / h);

      const curState = stateRef.current;
      const curBus = curState.buses.find((b) => b.id === busIdRef.current) ?? curState.buses[0];
      if (!curBus) {
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      if (curBus.routeId !== cachedRouteId || curState.customRoutes !== cachedCustomRoutesRef) {
        cachedRouteId = curBus.routeId;
        cachedCustomRoutesRef = curState.customRoutes;
        cachedRoute = getRouteById(curBus.routeId, curState.customRoutes);
      }
      const curRoute = cachedRoute;
      if (
        !cachedStats ||
        !cachedBusRef ||
        cachedBusRef.id !== curBus.id ||
        cachedBusRef.chassisId !== curBus.chassisId ||
        cachedBusRef.upgrades !== curBus.upgrades
      ) {
        cachedBusRef = curBus;
        cachedStats = computeBusStats(curBus);
      }
      const curStats = cachedStats;
      const curIncident = curBus.activeIncidentId
        ? curState.activeIncidents.find((i) => i.id === curBus.activeIncidentId) ?? null
        : null;
      const isFerry = curBus.status === 'feri';
      const isStopped =
        curBus.status === 'siap' ||
        curBus.status === 'isi_bbm' ||
        curBus.status === 'istirahat' ||
        curBus.status === 'perbaikan' ||
        curBus.status === 'gangguan' ||
        curBus.delaySecondsRemaining > 0;
      const isRaining = curIncident?.category === 'cuaca';

      const roadMeta = curRoute
        ? ROAD_TYPE_META[isFerry ? 'feri' : getRouteLandRoadType(curRoute)]
        : ROAD_TYPE_META.nasional;
      const condFactor = curBus.condition < 35 ? 0.62 : curBus.condition < 60 ? 0.84 : 1;
      const speedKmh = isStopped
        ? 0
        : isFerry
        ? 26
        : Math.round(curStats.maxSpeedKmh * roadMeta.speedFactor * condFactor);

      const pxPerSec = isStopped ? 0 : isFerry ? 35 : speedKmh * 3.1;
      scrollDist += pxPerSec * dt;
      waveTime += dt;
      if (!isStopped && !isFerry) {
        wheelAngle += (pxPerSec / 22) * dt;
      }
      if (hornFlashRef.current > 0) {
        hornFlashRef.current = Math.max(0, hornFlashRef.current - dt);
      }

      // === Pencahayaan Langit Berdasarkan Jam Simulasi ===
      const hour = curState.minutesOfDay / 60;
      const isNight = hour < 5.5 || hour >= 18.6;
      const isSunset = (hour >= 16.7 && hour < 18.6) || (hour >= 5.2 && hour < 6.7);

      const skyKey = isRaining ? 'rain' : isNight ? 'night' : isSunset ? 'sunset' : 'day';
      if (skyKey !== cachedSkyKey || !cachedSkyGrad) {
        cachedSkyKey = skyKey;
        const skyGrad = ctx.createLinearGradient(0, 0, 0, 290);
        if (isRaining) {
          skyGrad.addColorStop(0, '#475569');
          skyGrad.addColorStop(1, '#94A3B8');
        } else if (isNight) {
          skyGrad.addColorStop(0, '#0F172A');
          skyGrad.addColorStop(1, '#1E293B');
        } else if (isSunset) {
          skyGrad.addColorStop(0, '#385A82');
          skyGrad.addColorStop(0.55, '#E09F70');
          skyGrad.addColorStop(1, '#FDE6C4');
        } else {
          skyGrad.addColorStop(0, '#BAE6FD');
          skyGrad.addColorStop(1, '#EFF6FF');
        }
        cachedSkyGrad = skyGrad;
      }
      ctx.fillStyle = cachedSkyGrad;
      ctx.fillRect(0, 0, w, h);

      // Matahari / Bulan & Bintang
      if (!isRaining) {
        if (isNight) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          for (let i = 0; i < 28; i++) {
            const sx = (i * 89 + 40) % w;
            const sy = (i * 41 + 18) % 140;
            ctx.beginPath();
            ctx.arc(sx, sy, (i % 3) * 0.4 + 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(820, 68, 20, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isSunset ? '#FDBA74' : '#FEF08A';
          ctx.beginPath();
          ctx.arc(isSunset ? 760 : 810, isSunset ? 168 : 66, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Awan Bergerak
      ctx.fillStyle = isNight
        ? 'rgba(148,163,184,0.14)'
        : isRaining
        ? 'rgba(71,85,105,0.45)'
        : 'rgba(255,255,255,0.8)';
      for (const c of clouds) {
        const cx = ((c.x - scrollDist * 0.05 - waveTime * 6) % (w + 180) + (w + 180)) % (w + 180) - 90;
        ctx.beginPath();
        ctx.arc(cx, c.y, 18 * c.scale, 0, Math.PI * 2);
        ctx.arc(cx + 18 * c.scale, c.y - 6 * c.scale, 22 * c.scale, 0, Math.PI * 2);
        ctx.arc(cx + 38 * c.scale, c.y, 16 * c.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      const roadY = 300;
      const roadH = 74;

      if (isFerry) {
        // === MODE PENYEBERANGAN FERI RO-RO ===
        // Pulau jauh
        ctx.fillStyle = isNight ? '#1E293B' : '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(0, 232);
        ctx.quadraticCurveTo(180, 178, 360, 220);
        ctx.quadraticCurveTo(590, 170, 820, 218);
        ctx.lineTo(w, 232);
        ctx.lineTo(w, 260);
        ctx.lineTo(0, 260);
        ctx.closePath();
        ctx.fill();

        // Laut biru bergerak
        const seaKey = isNight ? 'night' : 'day';
        if (seaKey !== cachedSeaKey || !cachedSeaGrad) {
          cachedSeaKey = seaKey;
          const seaGrad = ctx.createLinearGradient(0, 240, 0, h);
          seaGrad.addColorStop(0, isNight ? '#0C2B46' : '#0284C7');
          seaGrad.addColorStop(1, isNight ? '#081B2D' : '#0369A1');
          cachedSeaGrad = seaGrad;
        }
        ctx.fillStyle = cachedSeaGrad;
        ctx.fillRect(0, 240, w, h - 240);

        // Gelombang putih
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2;
        for (let row = 0; row < 5; row++) {
          const wy = 258 + row * 34;
          const offset = (waveTime * (28 + row * 6)) % 120;
          ctx.beginPath();
          for (let wx = -120; wx < w + 120; wx += 60) {
            const sx = wx - offset;
            ctx.moveTo(sx, wy);
            ctx.quadraticCurveTo(sx + 15, wy - 4, sx + 30, wy);
          }
          ctx.stroke();
        }

        // Dek Kapal Feri (bobbing halus)
        const bobY = Math.sin(waveTime * 2.1) * 3.5;
        ctx.save();
        ctx.translate(0, bobY);

        // Lambung kapal
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(140, 312);
        ctx.lineTo(830, 312);
        ctx.lineTo(880, 282);
        ctx.lineTo(870, 356);
        ctx.lineTo(175, 356);
        ctx.closePath();
        ctx.fill();

        // Garis lambung kapal
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(168, 336, 704, 14);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(150, 294, 710, 18);

        // Pagar deck
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(155, 274);
        ctx.lineTo(850, 274);
        ctx.stroke();
        for (let rx = 160; rx <= 845; rx += 55) {
          ctx.beginPath();
          ctx.moveTo(rx, 274);
          ctx.lineTo(rx, 294);
          ctx.stroke();
        }

        // Label kapal
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('KMP NUSANTARA EXPRESS', 210, 329);

        drawBus(ctx, 480, 292, curBus, 0, 0, isNight, false, hornFlashRef.current > 0);
        ctx.restore();
      } else {
        // === MODE JALAN RAYA DARAT ===
        const isMountain = curRoute?.roadType === 'pegunungan';
        const isTol = curRoute?.roadType === 'tol';

        // Pegunungan / Bukit Nusantara jauh (parallax lambat)
        ctx.fillStyle = isNight
          ? '#1E293B'
          : isSunset
          ? '#6B7280'
          : isMountain
          ? '#64937D'
          : '#93B5C6';
        ctx.beginPath();
        ctx.moveTo(0, roadY);
        for (let mx = -120; mx <= w + 180; mx += 120) {
          const offsetX = mx - (scrollDist * 0.08) % 240;
          const peakH = isMountain ? 155 : 105;
          ctx.lineTo(offsetX + 60, roadY - peakH - ((mx * 13) % 35));
          ctx.lineTo(offsetX + 120, roadY - 38);
        }
        ctx.lineTo(w, roadY);
        ctx.closePath();
        ctx.fill();

        // Perbukitan hijau tengah
        ctx.fillStyle = isNight
          ? '#16252B'
          : isMountain
          ? '#3F7659'
          : '#6FA37F';
        ctx.beginPath();
        ctx.moveTo(0, roadY);
        for (let hx = -100; hx <= w + 200; hx += 100) {
          const ox = hx - (scrollDist * 0.18) % 200;
          ctx.quadraticCurveTo(ox + 50, roadY - (isMountain ? 72 : 46), ox + 100, roadY - 12);
        }
        ctx.lineTo(w, roadY);
        ctx.closePath();
        ctx.fill();

        // Pohon / Tiang Listrik / Pohon Kelapa Nusantara
        for (const t of trees) {
          const tx = ((t.x - scrollDist * 0.45) % (w + 120) + (w + 120)) % (w + 120) - 60;
          // Batang
          ctx.fillStyle = isNight ? '#1E293B' : '#5C4033';
          ctx.fillRect(tx - 3, roadY - t.height * 0.55, 6, t.height * 0.55);
          // Daun
          ctx.fillStyle = isNight
            ? '#1E3A2F'
            : t.kind === 0
            ? '#2E7D4F'
            : t.kind === 1
            ? '#3B8A56'
            : '#256B45';
          ctx.beginPath();
          ctx.arc(tx, roadY - t.height * 0.65, 16 + (t.kind * 3), 0, Math.PI * 2);
          ctx.fill();
        }

        // Tiang Lampu Jalan Tol / Pagar Pembatas
        if (isTol) {
          for (let lx = 0; lx < w + 180; lx += 180) {
            const px = ((lx - scrollDist * 0.85) % (w + 180) + (w + 180)) % (w + 180) - 60;
            ctx.fillStyle = '#64748B';
            ctx.fillRect(px, roadY - 68, 3, 68);
            ctx.fillRect(px - 2, roadY - 68, 16, 3);
            if (isNight) {
              ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
              ctx.beginPath();
              ctx.moveTo(px + 12, roadY - 65);
              ctx.lineTo(px - 28, roadY + 12);
              ctx.lineTo(px + 52, roadY + 12);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(px + 10, roadY - 66, 6, 3);
            }
          }
        }

        // Bahu jalan rumput / tanah
        ctx.fillStyle = isNight ? '#1E293B' : '#94A3B8';
        ctx.fillRect(0, roadY - 8, w, 10);

        // Aspal Jalan
        ctx.fillStyle = isNight ? '#1E293B' : '#334155';
        ctx.fillRect(0, roadY, w, roadH);

        // Marka Putih Bergerak
        ctx.fillStyle = isTol ? '#F8FAFC' : '#FDE047';
        const dashPeriod = 78;
        const dashOff = scrollDist % dashPeriod;
        for (let dx = -dashPeriod; dx < w + dashPeriod; dx += dashPeriod) {
          ctx.fillRect(dx - dashOff, roadY + 33, 40, 4);
        }

        // Garis tepi jalan
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(0, roadY + 4, w, 2);
        ctx.fillRect(0, roadY + roadH - 6, w, 2);

        // Area depan jalan (rumput / beton)
        ctx.fillStyle = isNight ? '#0F172A' : '#475569';
        ctx.fillRect(0, roadY + roadH, w, h - (roadY + roadH));

        // Guardrail tipis jalan pegunungan / tol
        if (isTol || isMountain) {
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(0, roadY - 12, w, 3);
          const postOff = scrollDist % 48;
          for (let px = -48; px < w + 48; px += 48) {
            ctx.fillRect(px - postOff, roadY - 12, 3, 12);
          }
        }

        // Pantulan suspensi berdasar level upgrade suspensi & jenis jalan!
        const roughness = isMountain ? 3.2 : isTol ? 0.8 : 1.7;
        const suspensionDamp = Math.max(0.22, 1 - (curBus.upgrades.suspension - 1) * 0.19);
        const bounceY = isStopped
          ? Math.sin(waveTime * 3) * 0.35 // getaran idle mesin halus
          : Math.sin(waveTime * 11) * roughness * suspensionDamp +
            Math.cos(waveTime * 19) * roughness * 0.4 * suspensionDamp;

        drawBus(
          ctx,
          470,
          roadY + 36,
          curBus,
          wheelAngle,
          bounceY,
          isNight,
          isStopped,
          hornFlashRef.current > 0
        );
      }

      // === Efek Hujan Real-Time saat Insiden Cuaca (1 batched draw call) ===
      if (isRaining) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const r of raindrops) {
          const rx = ((r.x - waveTime * 220) % w + w) % w;
          const ry = ((r.y + waveTime * 520) % h + h) % h;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 7, ry + r.len);
        }
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
    };
  }, []);

  if (!bus || !stats) return null;

  const fuelPct = Math.round((bus.fuelLiters / stats.tankCapacityLiters) * 100);
  const condPct = Math.round(bus.condition);
  const roadFactor = route ? ROAD_TYPE_META[route.roadType].speedFactor : 1;
  const isStopped =
    bus.status === 'siap' ||
    bus.status === 'isi_bbm' ||
    bus.status === 'istirahat' ||
    bus.status === 'perbaikan' ||
    bus.status === 'gangguan' ||
    bus.delaySecondsRemaining > 0;
  const currentSpeed = isStopped
    ? 0
    : bus.status === 'feri'
    ? 26
    : Math.round(
        stats.maxSpeedKmh * roadFactor * (bus.condition < 35 ? 0.62 : bus.condition < 60 ? 0.84 : 1)
      );
  const remainingKm = route ? Math.max(0, route.distanceKm * (1 - bus.progress)) : 0;
  const etaMin = route && currentSpeed > 0 ? (remainingKm / currentSpeed) * 60 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col max-h-[94vh] shadow-2xl">
        {/* Header Kamera Armada */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200/80 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-sm shrink-0"
              style={{ backgroundColor: bus.liveryColor }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 truncate">
                <span className="font-mono">{bus.hullNumber}</span>
                <span>{bus.name}</span>
              </div>
              <div className="text-xs text-slate-500 truncate">
                {route ? getRouteLabel(route, bus.direction) : 'Berhenti di Garasi'}
                {route ? ` · ${ROAD_TYPE_META[route.roadType].label}` : ''}
                {` · ${formatClock(state.minutesOfDay)}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {state.buses.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleCycleBus(-1)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                  title="Armada sebelumnya"
                  aria-label="Armada sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCycleBus(1)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
                  title="Armada berikutnya"
                  aria-label="Armada berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 ml-1"
              title="Tutup tampilan jalan"
              aria-label="Tutup tampilan jalan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewport Animasi Jalan Raya */}
        <div className="relative w-full aspect-[960/420] bg-slate-900 overflow-hidden">
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Status overlay kiri atas */}
          <div className="surface-float absolute top-3.5 left-3.5 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 tabular-nums">
            {bus.status === 'feri' ? (
              <Ship className="w-3.5 h-3.5 text-[#0369A1]" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-[#0369A1]" />
            )}
            <span className="font-semibold text-slate-900">
              {bus.status === 'feri'
                ? 'Menyeberang Feri'
                : bus.status === 'berjalan'
                ? 'Sedang Melaju'
                : bus.status === 'gangguan'
                ? 'Tertahan Kejadian'
                : bus.status === 'isi_bbm'
                ? 'Isi Solar SPBU'
                : bus.status === 'istirahat'
                ? 'Istirahat Rest Area'
                : bus.status === 'perbaikan'
                ? 'Perbaikan'
                : 'Berhenti di Garasi'}
            </span>
            {route && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-slate-600">{Math.round(bus.progress * 100)}% tempuh</span>
              </>
            )}
          </div>

          {/* Tombol Klakson Bus */}
          <button
            type="button"
            onClick={handleHorn}
            className={`absolute top-3.5 right-3.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all ${
              hornActive
                ? 'bg-[#0369A1] text-white border-[#0369A1] scale-95'
                : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Klakson
          </button>

          {/* Kartu Kejadian Langsung di Dalam Layar Jalan */}
          {activeIncident && (
            <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[360px] bg-white border border-amber-300 rounded-xl p-3.5 shadow-md">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {activeIncident.title}
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {Math.max(1, Math.ceil(activeIncident.remainingSeconds))} dtk
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">{activeIncident.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2.5">
                {activeIncident.options.map((opt) => {
                  const disabled = opt.cost > 0 && state.cash < opt.cost;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onResolveIncident(activeIncident.id, opt)}
                      className="text-left px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#E0F2FE] hover:border-[#0369A1] disabled:opacity-45 text-[11px] leading-snug"
                    >
                      <div className="font-semibold text-slate-900">{opt.label}</div>
                      <div className="text-slate-600 mt-0.5 tabular-nums">{opt.detail}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Dasbor Telemetri Bus & Aksi Cepat */}
        <div className="px-5 py-4 bg-slate-50/90 border-t border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs tabular-nums flex-1">
            <div>
              <div className="text-slate-500">Kecepatan</div>
              <div className="font-mono text-base font-bold text-slate-900">
                {currentSpeed} <span className="text-xs font-medium text-slate-500">km/j</span>
              </div>
            </div>
            <div>
              <div className="text-slate-500 flex items-center gap-1">
                <Fuel className="w-3 h-3" /> Solar
              </div>
              <div className="font-mono text-base font-bold text-slate-900">
                {fuelPct}%{' '}
                <span className="text-[11px] font-medium text-slate-500">
                  ({Math.round(bus.fuelLiters)} L)
                </span>
              </div>
            </div>
            <div>
              <div className="text-slate-500 flex items-center gap-1">
                <Gauge className="w-3 h-3" /> Kondisi
              </div>
              <div className="font-mono text-base font-bold text-slate-900">{condPct}%</div>
            </div>
            {(() => {
              const drv = bus.driverId
                ? state.drivers.find((d) => d.id === bus.driverId)
                : undefined;
              const st = drv ? getStaminaStatus(drv.stamina) : null;
              return (
                <div>
                  <div className="text-slate-500 flex items-center justify-between gap-1">
                    <span>Stamina Sopir</span>
                    {st && (
                      <span className={`text-[10px] font-semibold ${st.textClass}`}>{st.label}</span>
                    )}
                  </div>
                  {drv && st ? (
                    <div className="mt-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${st.barClass}`}
                            style={{ width: `${Math.min(100, Math.round(drv.stamina))}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {Math.round(drv.stamina)}%
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Setir {formatDriveDuration(drv.continuousDriveMinutes ?? 0)}/4j
                      </div>
                    </div>
                  ) : (
                    <div className="font-mono text-sm font-semibold text-slate-400 mt-0.5">—</div>
                  )}
                </div>
              );
            })()}
            <div>
              <div className="text-slate-500">Sisa Perjalanan</div>
              <div className="font-mono text-base font-bold text-slate-900">
                {bus.status === 'istirahat'
                  ? 'Istirahat'
                  : route
                  ? formatEta(etaMin)
                  : '—'}
                {route && (
                  <span className="text-[11px] font-medium text-slate-500 ml-1">
                    ({Math.round(remainingKm)} km)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={fuelPct >= 96}
              onClick={() => onRefuelBusNow(bus.id)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-45"
            >
              Isi Solar
            </button>
            <button
              type="button"
              disabled={
                !isBusAtTerminal(bus) ||
                condPct >= 95 ||
                bus.status === 'perbaikan'
              }
              title={
                !isBusAtTerminal(bus)
                  ? 'Tarik bus ke terminal terlebih dahulu untuk servis'
                  : undefined
              }
              onClick={() => onServiceBusNow(bus.id)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Servis
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkshop(bus.id);
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              Bengkel &amp; Upgrade
            </button>
          </div>
        </div>

        {/* Bar Progres Rute Tipis */}
        {route && (
          <div className="px-4 py-2 bg-white border-t border-slate-200 flex items-center gap-3 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800 whitespace-nowrap">
              {getCityById(bus.direction === 'outbound' ? route.fromCityId : route.toCityId)?.name}
            </span>
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0369A1]"
                style={{ width: `${Math.min(100, Math.round(bus.progress * 100))}%` }}
              />
            </div>
            <span className="font-semibold text-slate-800 whitespace-nowrap">
              {getCityById(bus.direction === 'outbound' ? route.toCityId : route.fromCityId)?.name}
            </span>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline font-mono text-slate-500">
              {CHASSIS_SPECS[bus.chassisId].shortLabel} · Susp. Lv.{bus.upgrades.suspension}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper gambar bodi bus detail di Canvas 2D (menyesuaikan sasis, livery, lampu malam, & suspensi)
function drawBus(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  bus: GameStateSnapshot['buses'][number],
  wheelAngle: number,
  bounceY: number,
  isNight: boolean,
  isBraking: boolean,
  hornActive: boolean
) {
  const spec = CHASSIS_SPECS[bus.chassisId];
  const isDouble = Boolean(spec.isDoubleDeck);
  const isShd = !isDouble && spec.tier === 'eksekutif';
  const isHdd = !isDouble && spec.tier === 'menengah';
  const tripleAxle = isDouble || bus.chassisId.includes('tronton') || bus.chassisId.includes('2445');

  const busW = isDouble ? 344 : 326;
  const busH = isDouble ? 116 : isShd ? 96 : isHdd ? 88 : 80;
  const left = centerX - busW / 2;
  const wheelY = groundY;
  const bodyBottom = groundY - 12 + bounceY;
  const bodyTop = bodyBottom - busH;

  // Bayangan lembut di aspal
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(centerX, groundY + 12, busW * 0.49, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sorot lampu depan saat malam
  if (isNight) {
    const beamGrad = ctx.createLinearGradient(left + busW, bodyBottom - 16, left + busW + 240, bodyBottom + 10);
    beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.52)');
    beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(left + busW - 2, bodyBottom - 18);
    ctx.lineTo(left + busW + 240, bodyBottom - 46);
    ctx.lineTo(left + busW + 240, bodyBottom + 28);
    ctx.lineTo(left + busW - 2, bodyBottom - 6);
    ctx.closePath();
    ctx.fill();
  }

  // Unit AC Atap
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left + busW * 0.3, bodyTop - 7, 94, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Bodi Utama Putih
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(left, bodyBottom);
  ctx.lineTo(left, bodyTop + 10);
  ctx.quadraticCurveTo(left, bodyTop, left + 12, bodyTop);
  ctx.lineTo(left + busW - 22, bodyTop);
  ctx.quadraticCurveTo(left + busW - 4, bodyTop, left + busW, bodyTop + 20);
  ctx.lineTo(left + busW + 3, bodyBottom - 8);
  ctx.quadraticCurveTo(left + busW + 3, bodyBottom, left + busW - 8, bodyBottom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Livery Bawah
  ctx.fillStyle = bus.liveryColor;
  ctx.beginPath();
  ctx.moveTo(left + 1, bodyBottom - 26);
  ctx.lineTo(left + busW + 1, bodyBottom - 26);
  ctx.lineTo(left + busW + 2, bodyBottom - 8);
  ctx.quadraticCurveTo(left + busW + 2, bodyBottom - 1, left + busW - 8, bodyBottom - 1);
  ctx.lineTo(left + 1, bodyBottom - 1);
  ctx.closePath();
  ctx.fill();

  // Garis Aksen Livery Dinamis
  ctx.fillStyle = bus.liveryStripe;
  ctx.beginPath();
  ctx.moveTo(left + 1, bodyBottom - 31);
  ctx.lineTo(left + busW, bodyBottom - 31);
  ctx.lineTo(left + busW + 1, bodyBottom - 22);
  ctx.lineTo(left + 84, bodyBottom - 22);
  ctx.lineTo(left + 56, bodyBottom - 10);
  ctx.lineTo(left + 1, bodyBottom - 10);
  ctx.closePath();
  ctx.fill();

  // Jendela Atas
  const winH = isDouble ? 30 : Math.min(38, busH * 0.42);
  ctx.fillStyle = isNight ? '#334155' : '#0F172A';
  ctx.beginPath();
  ctx.roundRect(left + 12, bodyTop + 9, busW - 42, winH, 3);
  ctx.fill();

  // Cahaya kabin hangat di malam hari
  if (isNight) {
    ctx.fillStyle = 'rgba(253, 230, 138, 0.36)';
    ctx.fillRect(left + 15, bodyTop + 12, busW - 48, winH - 6);
  }

  // Pilar Kaca Atas
  ctx.fillStyle = '#FFFFFF';
  for (let i = 1; i <= 5; i++) {
    ctx.fillRect(left + 12 + i * ((busW - 42) / 6) - 1.5, bodyTop + 8, 3, winH + 2);
  }

  // Jendela Dek Bawah (khusus Double Decker)
  if (isDouble) {
    ctx.fillStyle = isNight ? '#334155' : '#0F172A';
    ctx.beginPath();
    ctx.roundRect(left + 88, bodyTop + 47, busW - 144, 24, 3);
    ctx.fill();
    if (isNight) {
      ctx.fillStyle = 'rgba(253, 230, 138, 0.34)';
      ctx.fillRect(left + 90, bodyTop + 49, busW - 148, 20);
    }
    ctx.fillStyle = '#FFFFFF';
    for (let i = 1; i <= 2; i++) {
      ctx.fillRect(left + 88 + i * ((busW - 144) / 3) - 1.5, bodyTop + 46, 3, 26);
    }
  }

  // Kaca Depan
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(left + busW - 24, bodyTop + 10);
  ctx.lineTo(left + busW - 5, bodyTop + 13);
  ctx.lineTo(left + busW + 2, bodyBottom - 36);
  ctx.lineTo(left + busW - 24, bodyBottom - 36);
  ctx.closePath();
  ctx.fill();

  // Pantulan Kaca Depan
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(left + busW - 20, bodyTop + 13);
  ctx.lineTo(left + busW - 13, bodyTop + 13);
  ctx.lineTo(left + busW - 8, bodyBottom - 38);
  ctx.lineTo(left + busW - 15, bodyBottom - 38);
  ctx.closePath();
  ctx.fill();

  // Kotak Nomor Lambung
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(left + 14, bodyBottom - 23, 52, 16, 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(bus.hullNumber, left + 40, bodyBottom - 11.5);
  ctx.textAlign = 'left';

  // Lampu Depan & Lampu Rem Belakang
  ctx.fillStyle = isNight ? '#FEF9C3' : '#FEF08A';
  ctx.fillRect(left + busW - 4, bodyBottom - 17, 7, 7);
  ctx.fillStyle = isBraking || isNight ? '#EF4444' : '#991B1B';
  ctx.fillRect(left - 2, bodyBottom - 19, 4, 12);

  // Gelombang bunyi klakson visual
  if (hornActive) {
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2;
    for (let ring = 0; ring < 3; ring++) {
      ctx.beginPath();
      ctx.arc(left + busW + 10, bodyBottom - 20, 10 + ring * 10, -0.55, 0.55);
      ctx.stroke();
    }
  }

  // Roda Berputar Real-Time
  const wheelPositions = tripleAxle
    ? [left + 66, left + 106, left + busW - 64]
    : [left + 74, left + busW - 64];

  for (const wx of wheelPositions) {
    // Spakbor gelap
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(wx, wheelY - 3, 21, Math.PI, 0);
    ctx.fill();

    // Ban luar
    ctx.save();
    ctx.translate(wx, wheelY - 2);
    ctx.rotate(wheelAngle);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    // Velg alloy
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Baut / palang velg berputar
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 5; s++) {
      const a = (s * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.stroke();
    }

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
