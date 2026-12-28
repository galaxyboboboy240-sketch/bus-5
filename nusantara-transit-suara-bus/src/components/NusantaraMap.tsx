import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Compass,
  Eye,
  Fuel,
  Gauge,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Ship,
  Wrench,
  X,
} from 'lucide-react';
import {
  CHASSIS_SPECS,
  DRIVING_STYLE_META,
  ISLAND_PATHS,
  ROAD_TYPE_META,
  WEATHER_META,
} from '../game/constants';
import {
  buildCustomRoute,
  computeBusStats,
  estimateRouteTravelMinutes,
  formatArrivalTime,
  formatDriveDuration,
  formatEta,
  formatRouteTerrainLabel,
  formatRupiah,
  getAllRoutes,
  getBranchOpenCost,
  getBusLiveLocation,
  getCityById,
  getCorridorTraffic,
  getFerrySegments,
  getPointOnPolyline,
  getRouteById,
  getRouteCompetitors,
  getRouteLabel,
  getRouteLandRatio,
  getStaminaStatus,
  isBusAtTerminal,
  splitPolylineAtProgress,
} from '../game/engine';
import { Bus, GameStateSnapshot, IncidentOption, RoadIncident, Route } from '../game/types';
import type { TutorialStepId } from './StarterTutorial';

interface NusantaraMapProps {
  state: GameStateSnapshot;
  selectedBusId: string | null;
  onSelectBus: (busId: string | null) => void;
  onWatchBus: (busId: string) => void;
  onResolveIncident: (incidentId: string, option: IncidentOption) => void;
  onRefuelBusNow: (busId: string) => void;
  onServiceBusNow: (busId: string) => void;
  onOpenWorkshop: (busId: string) => void;
  onOpenRoutes: () => void;
  onCreateCustomRoute?: (fromCityId: string, toCityId: string, assignBusId?: string) => void;
  onAssignBusToRoute?: (busId: string, routeId: string, preferredOriginCityId?: string) => void;
  onOpenBranch?: (cityId: string) => void;
  tutorialStep?: TutorialStepId | null;
  darkMode?: boolean;
  isPaused?: boolean;
}

function pointsToPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

function getBusStatusLabel(status: Bus['status']): string {
  switch (status) {
    case 'berjalan':
      return 'Beroperasi';
    case 'feri':
      return 'Naik Feri';
    case 'isi_bbm':
      return 'Isi BBM';
    case 'istirahat':
      return 'Istirahat Sopir';
    case 'gangguan':
      return 'Butuh Keputusan';
    case 'perbaikan':
      return 'Diservis';
    default:
      return 'Siap di Garasi';
  }
}

interface PrecomputedRoutePath {
  id: string;
  fullPath: string;
  ferryPaths: string[];
  isPureFerry: boolean;
}

const ArchipelagoBaseLayer = React.memo(function ArchipelagoBaseLayer({
  isNightMap,
  isDuskMap,
}: {
  isNightMap: boolean;
  isDuskMap: boolean;
}) {
  return (
    <>
      <defs>
        <linearGradient id="oceanGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isNightMap ? '#0F2238' : isDuskMap ? '#A7C1DC' : '#9EC5E6'} />
          <stop offset="55%" stopColor={isNightMap ? '#16314F' : isDuskMap ? '#C0D4E6' : '#C3DDF2'} />
          <stop offset="100%" stopColor={isNightMap ? '#0B1A2D' : isDuskMap ? '#9BB2CB' : '#8EB8DC'} />
        </linearGradient>
        <linearGradient id="landGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isNightMap ? '#3F5E4C' : isDuskMap ? '#EAECE2' : '#F8FAF3'} />
          <stop offset="100%" stopColor={isNightMap ? '#33503F' : isDuskMap ? '#D6DCD0' : '#DFEBD6'} />
        </linearGradient>
      </defs>

      {/* Latar Laut Nusantara */}
      <rect x="0" y="0" width="1000" height="440" fill="url(#oceanGrad)" />

      {/* Garis koordinat lintang/bujur halus */}
      <g stroke={isNightMap ? '#28405D' : '#BDD3E6'} strokeWidth="0.6" strokeDasharray="3 5" opacity="0.75">
        {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((x) => (
          <line key={`gx-${x}`} x1={x} y1="0" x2={x} y2="440" />
        ))}
        {[80, 160, 240, 320, 400].map((y) => (
          <line key={`gy-${y}`} x1="0" y1={y} x2="1000" y2={y} />
        ))}
      </g>

      {/* Daratan Kepulauan Nusantara dengan kontur pesisir */}
      <g>
        <g fill="none" stroke={isNightMap ? '#2F5D85' : '#E8F3FA'} strokeWidth="8" opacity="0.65">
          <path d={ISLAND_PATHS.sumatera} />
          <path d={ISLAND_PATHS.jawa} />
          <path d={ISLAND_PATHS.bali} />
          <path d={ISLAND_PATHS.lombokNtt} />
          <path d={ISLAND_PATHS.kalimantan} />
          <path d={ISLAND_PATHS.sulawesi} />
          <path d={ISLAND_PATHS.malukuPapuaContext} />
        </g>
        <path d={ISLAND_PATHS.malukuPapuaContext} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.2" />
        <path d={ISLAND_PATHS.lombokNtt} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.15" />
        <path d={ISLAND_PATHS.sumatera} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.25" />
        <path d={ISLAND_PATHS.jawa} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.25" />
        <path d={ISLAND_PATHS.bali} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.25" />
        <path d={ISLAND_PATHS.kalimantan} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.25" />
        <path d={ISLAND_PATHS.sulawesi} fill="url(#landGrad)" stroke={isNightMap ? '#8FBFA0' : '#9EB3A2'} strokeWidth="1.25" />

        <g fill="none" stroke={isNightMap ? '#557A64' : '#C6D5BE'} strokeWidth="3.5" strokeLinecap="round" opacity="0.55">
          <path d="M 118,86 L 154,136 L 194,192 L 246,246" />
          <path d="M 352,340 L 408,348 L 468,346 L 522,348" />
          <path d="M 412,172 L 458,154 L 502,166" />
          <path d="M 622,196 L 626,158 L 680,130" />
          <path d="M 858,218 L 912,232 L 952,248" />
        </g>
      </g>

      {/* Label Perairan & Selat */}
      <g
        fill={isNightMap ? '#A3C4E4' : '#6A8FAD'}
        fontSize="7.4"
        fontStyle="italic"
        fontWeight="600"
        letterSpacing="1.2"
        opacity={isNightMap ? 0.9 : 0.72}
        className="pointer-events-none"
      >
        <text x="415" y="284" textAnchor="middle">LAUT JAWA</text>
        <text x="278" y="318" textAnchor="end" fontSize="6.4">SELAT SUNDA</text>
        <text x="560" y="374" textAnchor="middle" fontSize="6">S. BALI</text>
        <text x="572" y="218" textAnchor="middle" fontSize="6.5">SELAT MAKASSAR</text>
        <text x="642" y="328" textAnchor="middle" fontSize="6.8">LAUT FLORES</text>
        <text x="765" y="246" textAnchor="middle" fontSize="6.5">LAUT BANDA</text>
        <text x="255" y="376" textAnchor="middle">SAMUDERA HINDIA</text>
      </g>

      {/* Nama Pulau Halus */}
      <g
        fill={isNightMap ? '#CDE5D5' : '#6B7E70'}
        fontSize="9.5"
        fontWeight="700"
        letterSpacing="1.8"
        opacity={isNightMap ? 0.9 : 0.75}
        className="pointer-events-none"
      >
        <text x="200" y="162" textAnchor="middle">SUMATERA</text>
        <text x="460" y="158" textAnchor="middle">KALIMANTAN</text>
        <text x="424" y="388" textAnchor="middle">JAWA</text>
        <text x="580" y="385" textAnchor="middle" fontSize="7.8">BALI</text>
        <text x="688" y="168" textAnchor="middle">SULAWESI</text>
        <text x="700" y="392" textAnchor="middle" fontSize="7.4">NUSA TENGGARA</text>
        <text x="902" y="250" textAnchor="middle" fontSize="8.8">PAPUA</text>
      </g>

      {/* Kompas kecil pojok kiri bawah SVG */}
      <g transform="translate(56, 392)" opacity="0.7" className="pointer-events-none">
        <circle r="13" fill={isNightMap ? '#13243B' : '#FFFFFF'} fillOpacity="0.6" stroke={isNightMap ? '#47698E' : '#94A3B8'} strokeWidth="0.9" />
        <path d="M 0,-9 L 3,0 L 0,-2 L -3,0 Z" fill="#0369A1" />
        <path d="M 0,9 L 3,0 L 0,2 L -3,0 Z" fill={isNightMap ? '#64748B' : '#94A3B8'} />
        <text y="-15" textAnchor="middle" fontSize="6.5" fontWeight="700" fill={isNightMap ? '#CBD5E1' : '#334155'}>U</text>
      </g>
    </>
  );
});

const RoutesNetworkLayer = React.memo(function RoutesNetworkLayer({
  routePaths,
  activeRouteIdsKey,
  selectedRouteId,
  hoveredRouteId,
  onHoverRoute,
  onOpenRoutes,
  isNightMap,
}: {
  isNightMap: boolean;
  routePaths: PrecomputedRoutePath[];
  activeRouteIdsKey: string;
  selectedRouteId: string | null;
  hoveredRouteId: string | null;
  onHoverRoute: (id: string | null) => void;
  onOpenRoutes: () => void;
}) {
  const activeSet = useMemo(
    () => new Set(activeRouteIdsKey ? activeRouteIdsKey.split(',') : []),
    [activeRouteIdsKey]
  );

  return (
    <g>
      {routePaths.map((rp) => {
        const active = activeSet.has(rp.id);
        const hovered = hoveredRouteId === rp.id;
        const isSelectedRoute = selectedRouteId === rp.id;

        const strokeColor = isSelectedRoute
          ? '#0284C7'
          : active
          ? isNightMap ? '#38BDF8' : '#0369A1'
          : isNightMap ? '#CBD5E1' : '#64748B';

        const strokeWidth = isSelectedRoute ? 3 : hovered ? 2.6 : active ? 2.1 : 1.05;
        const opacity = active || isSelectedRoute ? 0.95 : hovered ? 0.85 : 0.42;

        return (
          <g
            key={rp.id}
            data-interactive="true"
            className="cursor-pointer"
            onMouseEnter={() => onHoverRoute(rp.id)}
            onMouseLeave={() => onHoverRoute(null)}
            onClick={onOpenRoutes}
          >
            <path
              d={rp.fullPath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={rp.isPureFerry ? '4 4' : undefined}
              opacity={opacity}
              pointerEvents="stroke"
              className={rp.isPureFerry && active ? 'animate-ferry-dash' : undefined}
            />
            {rp.ferryPaths.map((fp, idx) => (
              <path
                key={idx}
                d={fp}
                fill="none"
                stroke={active ? '#0284C7' : '#94A3B8'}
                strokeWidth={active ? 2.4 : 1.3}
                strokeDasharray="3 3"
                strokeLinecap="round"
                className={active ? 'animate-ferry-dash' : undefined}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
});

const CitiesLayer = React.memo(function CitiesLayer({
  cities,
  branchIdsKey,
  homeCityId,
  activeCityIdsKey,
  zoomBucket,
  routeMode,
  draftFrom,
  draftTo,
  hoveredCityId,
  onHoverCity,
  onCityClick,
  isNightMap,
}: {
  isNightMap: boolean;
  cities: GameStateSnapshot['cities'];
  branchIdsKey: string;
  homeCityId: string;
  activeCityIdsKey: string;
  zoomBucket: number;
  routeMode: boolean;
  draftFrom: string;
  draftTo: string | null;
  hoveredCityId: string | null;
  onHoverCity: (id: string | null) => void;
  onCityClick: (id: string) => void;
}) {
  const branchSet = useMemo(
    () => new Set(branchIdsKey ? branchIdsKey.split(',') : []),
    [branchIdsKey]
  );
  const activeCitySet = useMemo(
    () => new Set(activeCityIdsKey ? activeCityIdsKey.split(',') : []),
    [activeCityIdsKey]
  );

  return (
    <g>
      {cities.map((city) => {
        const hovered = hoveredCityId === city.id;
        const isBranch = branchSet.has(city.id);
        const isHomeBranch = city.id === homeCityId;
        const isDraftFrom = routeMode && draftFrom === city.id;
        const isDraftTo = routeMode && draftTo === city.id;
        const isOnActiveBusRoute = activeCitySet.has(city.id);
        const showLabel =
          hovered ||
          isBranch ||
          isDraftFrom ||
          isDraftTo ||
          isOnActiveBusRoute ||
          city.marketSize >= 4 ||
          city.id === 'banda_aceh' ||
          city.id === 'padang' ||
          city.id === 'pontianak' ||
          city.id === 'manado' ||
          city.id === 'kupang' ||
          city.id === 'jayapura' ||
          (zoomBucket >= 1 && city.marketSize >= 3) ||
          zoomBucket >= 2;
        const off = city.labelOffset ?? { dx: 0, dy: -8, anchor: 'middle' };

        return (
          <g
            key={city.id}
            data-interactive={routeMode ? 'true' : undefined}
            className={routeMode ? 'cursor-pointer' : undefined}
            onMouseEnter={() => onHoverCity(city.id)}
            onMouseLeave={() => onHoverCity(null)}
            onClick={(e) => {
              if (!routeMode) return;
              e.stopPropagation();
              onCityClick(city.id);
            }}
          >
            {routeMode && <circle cx={city.x} cy={city.y} r="10" fill="transparent" />}
            {isBranch && (
              <circle
                cx={city.x}
                cy={city.y}
                r={isDraftFrom ? 11.5 : isHomeBranch ? 9.5 : 8}
                fill={isDraftFrom ? '#0369A1' : '#15803D'}
                opacity={isDraftFrom ? 0.24 : 0.18}
                stroke={isDraftFrom ? '#0369A1' : '#15803D'}
                strokeWidth="1.4"
              />
            )}
            {isDraftTo && (
              <circle
                cx={city.x}
                cy={city.y}
                r="11"
                fill="#D97706"
                opacity="0.22"
                stroke="#D97706"
                strokeWidth="1.6"
              />
            )}
            <circle
              cx={city.x}
              cy={city.y}
              r={
                isDraftFrom || isDraftTo
                  ? 5.8
                  : isBranch
                  ? 5.1
                  : hovered
                  ? routeMode
                    ? 5.8
                    : 5
                  : city.marketSize >= 5
                  ? 4.4
                  : city.marketSize >= 4
                  ? 3.6
                  : routeMode
                  ? 3.2
                  : 2.5
              }
              fill={
                isDraftTo
                  ? '#D97706'
                  : isBranch
                  ? '#15803D'
                  : isOnActiveBusRoute
                  ? '#0369A1'
                  : city.marketSize >= 4
                  ? '#FFFFFF'
                  : '#F8FAFC'
              }
              stroke={
                isDraftTo || isBranch || isOnActiveBusRoute
                  ? '#FFFFFF'
                  : city.marketSize >= 4
                  ? '#0F172A'
                  : '#475569'
              }
              strokeWidth={hovered || isBranch || isDraftTo ? 1.8 : 1.3}
            />
            {showLabel && (
              <text
                x={city.x + off.dx}
                y={city.y + off.dy}
                textAnchor={off.anchor}
                fontSize={isBranch || isDraftTo ? 9.2 : city.marketSize >= 4 ? 8.8 : 7.6}
                fontWeight={isBranch || isDraftTo || city.marketSize >= 4 || isOnActiveBusRoute ? '700' : '600'}
                fill={
                  isNightMap
                    ? isDraftTo ? '#FCD34D' : isBranch ? '#86EFAC' : '#F8FAFC'
                    : isDraftTo ? '#B45309' : isBranch ? '#14532D' : '#0F172A'
                }
                className="pointer-events-none"
                style={
                  isNightMap
                    ? { paintOrder: 'stroke', stroke: '#0B1A2D', strokeWidth: 2.5, strokeLinejoin: 'round' }
                    : isBranch || isDraftTo || hovered
                    ? { paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 2.5 }
                    : undefined
                }
              >
                {city.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
});

export const NusantaraMap = React.memo(function NusantaraMap({
  state,
  selectedBusId,
  onSelectBus,
  onWatchBus,
  onResolveIncident,
  onRefuelBusNow,
  onServiceBusNow,
  onOpenWorkshop,
  onOpenRoutes,
  onCreateCustomRoute,
  onAssignBusToRoute,
  onOpenBranch,
  tutorialStep = null,
  darkMode = false,
  isPaused = false,
}: NusantaraMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const viewSyncTimerRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const wheelBusyRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false });
  const [hoveredRouteId, setHoveredRouteId] = useState<string | null>(null);
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);
  const [routeMode, setRouteMode] = useState(false);
  const [draftFrom, setDraftFrom] = useState<string>(state.homeCityId || 'jakarta');
  const [draftTo, setDraftTo] = useState<string | null>(null);
  const [draftBusId, setDraftBusId] = useState<string>('');
  const [departingBuses, setDepartingBuses] = useState<
    Record<string, { originX: number; originY: number; key: number }>
  >({});
  const prevStatusRef = useRef<Map<string, { status: Bus['status']; routeId: string | null }>>(
    new Map()
  );
  const departTimersRef = useRef<Record<string, number>>({});

  const branchCityIds = useMemo(
    () =>
      state.branchCityIds && state.branchCityIds.length > 0
        ? state.branchCityIds
        : [state.homeCityId || 'jakarta'],
    [state.branchCityIds, state.homeCityId]
  );

  const homeCity = useMemo(
    () => getCityById(state.homeCityId || 'jakarta') ?? getCityById('jakarta')!,
    [state.homeCityId]
  );

  useEffect(() => {
    if (!branchCityIds.includes(draftFrom)) {
      setDraftFrom(homeCity.id);
    }
  }, [branchCityIds, draftFrom, homeCity.id]);

  const allRoutesForKeys = useMemo(() => getAllRoutes(state.customRoutes), [state.customRoutes]);
  const routeMap = useMemo(
    () => new Map(allRoutesForKeys.map((r) => [r.id, r])),
    [allRoutesForKeys]
  );
  const driverMap = useMemo(
    () => new Map(state.drivers.map((d) => [d.id, d])),
    [state.drivers]
  );

  const selectedBus = useMemo(
    () => state.buses.find((b) => b.id === selectedBusId) ?? null,
    [state.buses, selectedBusId]
  );

  const busViewModels = useMemo(() => {
    let parkedIdx = 0;
    return state.buses.map((bus) => {
      const route = bus.routeId ? routeMap.get(bus.routeId) : undefined;
      const isParked = !route || bus.status === 'siap';
      let pos: { x: number; y: number; angleDeg: number };
      if (!route || bus.status === 'siap') {
        const offset = parkedIdx * 14;
        parkedIdx += 1;
        const anchorCity = route
          ? getCityById(bus.direction === 'outbound' ? route.fromCityId : route.toCityId) ?? homeCity
          : homeCity;
        pos = {
          x: anchorCity.x + (offset % 28),
          y: anchorCity.y - Math.floor(offset / 28) * 12,
          angleDeg: 0,
        };
      } else {
        const ordered =
          bus.direction === 'outbound' ? route.waypoints : [...route.waypoints].reverse();
        pos = getPointOnPolyline(ordered, bus.progress);
      }
      const stats = computeBusStats(bus);
      const liveLoc = getBusLiveLocation(bus, route);
      const fuelPct = Math.round((bus.fuelLiters / stats.tankCapacityLiters) * 100);
      const condPct = Math.round(bus.condition);
      const driver = bus.driverId ? driverMap.get(bus.driverId) : undefined;
      return { bus, route, isParked, pos, stats, liveLoc, fuelPct, condPct, driver };
    });
  }, [state.buses, routeMap, driverMap, homeCity]);

  useEffect(() => {
    const prevMap = prevStatusRef.current;
    const isInitialMount = prevMap.size === 0;
    const newlyDeparted: Record<string, { originX: number; originY: number; key: number }> = {};
    const currentIds = new Set<string>();

    for (const bus of state.buses) {
      currentIds.add(bus.id);
      const prev = prevMap.get(bus.id);
      const isNowMoving = (bus.status === 'berjalan' || bus.status === 'feri') && Boolean(bus.routeId);
      const wasAtTerminal =
        prev && (prev.status === 'siap' || prev.status === 'perbaikan' || !prev.routeId);

      if (!isInitialMount && isNowMoving && wasAtTerminal) {
        const route = bus.routeId ? routeMap.get(bus.routeId) : undefined;
        const startPt = route
          ? bus.direction === 'outbound'
            ? route.waypoints[0]
            : route.waypoints[route.waypoints.length - 1]
          : { x: homeCity.x, y: homeCity.y };
        newlyDeparted[bus.id] = {
          originX: startPt?.x ?? homeCity.x,
          originY: startPt?.y ?? homeCity.y,
          key: Date.now() + Math.floor(Math.random() * 1000),
        };
      }

      prevMap.set(bus.id, { status: bus.status, routeId: bus.routeId });
    }

    // Bersihkan bus yang sudah tidak ada
    for (const id of prevMap.keys()) {
      if (!currentIds.has(id)) prevMap.delete(id);
    }

    const ids = Object.keys(newlyDeparted);
    if (ids.length > 0) {
      setDepartingBuses((curr) => ({ ...curr, ...newlyDeparted }));
      for (const id of ids) {
        if (departTimersRef.current[id]) {
          window.clearTimeout(departTimersRef.current[id]);
        }
        departTimersRef.current[id] = window.setTimeout(() => {
          setDepartingBuses((curr) => {
            if (!curr[id]) return curr;
            const next = { ...curr };
            delete next[id];
            return next;
          });
          delete departTimersRef.current[id];
        }, 2300);
      }
    }
  }, [state.buses, routeMap, homeCity.x, homeCity.y]);

  useEffect(() => {
    const timers = departTimersRef.current;
    return () => {
      for (const id of Object.keys(timers)) {
        window.clearTimeout(timers[id]);
      }
      if (viewSyncTimerRef.current !== null) {
        window.clearTimeout(viewSyncTimerRef.current);
      }
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

  const activeRouteIdsKey = useMemo(() => {
    const s = new Set<string>();
    for (const b of state.buses) {
      if (b.routeId) s.add(b.routeId);
    }
    return [...s].sort().join(',');
  }, [state.buses]);

  const activeCityIdsKey = useMemo(() => {
    const s = new Set<string>();
    for (const b of state.buses) {
      if (!b.routeId) continue;
      const r = routeMap.get(b.routeId);
      if (r) {
        s.add(r.fromCityId);
        s.add(r.toCityId);
      }
    }
    return [...s].sort().join(',');
  }, [state.buses, routeMap]);

  const routePaths = useMemo<PrecomputedRoutePath[]>(() => {
    return allRoutesForKeys.map((route) => {
      const segs = getFerrySegments(route);
      const isPureFerry =
        segs.length === 1 &&
        segs[0][0] === 0 &&
        segs[0][1] === route.waypoints.length - 1;
      const ferryPaths = isPureFerry
        ? []
        : segs.map(([s, e]) => pointsToPath(route.waypoints.slice(s, e + 1)));
      return {
        id: route.id,
        fullPath: pointsToPath(route.waypoints),
        ferryPaths,
        isPureFerry,
      };
    });
  }, [allRoutesForKeys]);

  const branchIdsKey = useMemo(() => [...branchCityIds].sort().join(','), [branchCityIds]);
  const zoomBucket = zoom >= 1.65 ? 2 : zoom >= 1.3 ? 1 : 0;

  const MAP_W = 1000;
  const MAP_H = 440;
  const BASE_VW = 980;
  const BASE_VH = 432;
  const CENTER_X = 500;
  const CENTER_Y = 220;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3.5;

  const computeViewBoxRect = (z: number, p: { x: number; y: number }) => {
    const w = BASE_VW / z;
    const h = BASE_VH / z;
    const cx = CENTER_X + p.x;
    const cy = CENTER_Y + p.y;
    const x = Math.max(0, Math.min(MAP_W - w, cx - w / 2));
    const y = Math.max(0, Math.min(MAP_H - h, cy - h / 2));
    return { x, y, w, h };
  };

  const clampPanForZoom = (z: number, p: { x: number; y: number }) => {
    const w = BASE_VW / z;
    const h = BASE_VH / z;
    const minCx = w / 2;
    const maxCx = MAP_W - w / 2;
    const minCy = h / 2;
    const maxCy = MAP_H - h / 2;
    const clampedCx = Math.max(minCx, Math.min(maxCx, CENTER_X + p.x));
    const clampedCy = Math.max(minCy, Math.min(maxCy, CENTER_Y + p.y));
    return { x: clampedCx - CENTER_X, y: clampedCy - CENTER_Y };
  };

  const FIXED_VIEWBOX = `${CENTER_X - BASE_VW / 2} ${CENTER_Y - BASE_VH / 2} ${BASE_VW} ${BASE_VH}`;

  const getMapTransformCss = (z: number, p: { x: number; y: number }) => {
    if (z <= 1.001 && Math.abs(p.x) < 0.01 && Math.abs(p.y) < 0.01) return 'none';
    const tx = -(p.x / BASE_VW) * 100;
    const ty = -(p.y / BASE_VH) * 100;
    return `scale(${z}) translate(${tx}%, ${ty}%)`;
  };

  const setSvgGestureActive = (active: boolean) => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    svgEl.style.willChange = active ? 'transform' : '';
  };

  const syncViewBoxDom = (z: number, p: { x: number; y: number }) => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    svgEl.style.transform = getMapTransformCss(z, p);
  };

  const scheduleViewStateSync = (delayMs = 180) => {
    if (viewSyncTimerRef.current !== null) {
      window.clearTimeout(viewSyncTimerRef.current);
    }
    viewSyncTimerRef.current = window.setTimeout(() => {
      viewSyncTimerRef.current = null;
      wheelBusyRef.current = false;
      setSvgGestureActive(false);
      setZoom(zoomRef.current);
      setPan(panRef.current);
    }, delayMs);
  };

  const mapTransformCss = getMapTransformCss(zoom, pan);

  const applyZoomAtClientPoint = (
    targetZoom: number,
    clientX?: number,
    clientY?: number,
    deferReactSync = false
  ) => {
    const curZ = zoomRef.current;
    const curP = panRef.current;
    const nextZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(targetZoom * 100) / 100));
    if (nextZ === curZ) return;

    const containerEl = svgRef.current?.parentElement ?? svgRef.current;
    let clamped: { x: number; y: number };
    if (containerEl && typeof clientX === 'number' && typeof clientY === 'number') {
      const rect = containerEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const curVb = computeViewBoxRect(curZ, curP);
        const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        const worldX = curVb.x + nx * curVb.w;
        const worldY = curVb.y + ny * curVb.h;
        const nextW = BASE_VW / nextZ;
        const nextH = BASE_VH / nextZ;
        const nextVbX = worldX - nx * nextW;
        const nextVbY = worldY - ny * nextH;
        const rawPan = {
          x: nextVbX + nextW / 2 - CENTER_X,
          y: nextVbY + nextH / 2 - CENTER_Y,
        };
        clamped = nextZ <= 1.001 ? { x: 0, y: 0 } : clampPanForZoom(nextZ, rawPan);
      } else {
        clamped = nextZ <= 1.001 ? { x: 0, y: 0 } : clampPanForZoom(nextZ, curP);
      }
    } else {
      clamped = nextZ <= 1.001 ? { x: 0, y: 0 } : clampPanForZoom(nextZ, curP);
    }

    zoomRef.current = nextZ;
    panRef.current = clamped;
    if (deferReactSync) {
      wheelBusyRef.current = true;
      setSvgGestureActive(true);
      if (dragRafRef.current === null) {
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null;
          syncViewBoxDom(zoomRef.current, panRef.current);
        });
      }
      scheduleViewStateSync(180);
    } else {
      syncViewBoxDom(nextZ, clamped);
      setSvgGestureActive(false);
      if (viewSyncTimerRef.current !== null) {
        window.clearTimeout(viewSyncTimerRef.current);
        viewSyncTimerRef.current = null;
      }
      wheelBusyRef.current = false;
      setZoom(nextZ);
      setPan(clamped);
    }
  };

  // Native non-passive wheel listener agar trackpad/scroll laptop mulus tanpa spam re-render
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!wheelBusyRef.current) {
        wheelBusyRef.current = true;
        setHoveredRouteId(null);
        setHoveredCityId(null);
        setSvgGestureActive(true);
      }
      const curZ = zoomRef.current;
      const curP = panRef.current;
      const containerEl = el.parentElement ?? el;
      const rect = containerEl.getBoundingClientRect();
      const curVb = computeViewBoxRect(curZ, curP);

      const isPinch = e.ctrlKey || e.metaKey;
      const isTrackpadPan =
        !isPinch && curZ > 1.01 && (Math.abs(e.deltaX) > 2 || e.shiftKey);

      if (isTrackpadPan) {
        const dxScreen = e.shiftKey && Math.abs(e.deltaX) < 1 ? e.deltaY : e.deltaX;
        const dyScreen = e.shiftKey && Math.abs(e.deltaX) < 1 ? 0 : e.deltaY;
        const scaleX = rect.width > 0 ? curVb.w / rect.width : 1 / curZ;
        const scaleY = rect.height > 0 ? curVb.h / rect.height : 1 / curZ;
        const nextP = clampPanForZoom(curZ, {
          x: curP.x + dxScreen * scaleX,
          y: curP.y + dyScreen * scaleY,
        });
        panRef.current = nextP;
        if (dragRafRef.current === null) {
          dragRafRef.current = requestAnimationFrame(() => {
            dragRafRef.current = null;
            syncViewBoxDom(zoomRef.current, panRef.current);
          });
        }
        scheduleViewStateSync(120);
        return;
      }

      const sensitivity = isPinch ? 0.012 : 0.0022;
      const factor = Math.exp(-e.deltaY * sensitivity);
      const nextZ = curZ * factor;
      applyZoomAtClientPoint(nextZ, e.clientX, e.clientY, true);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return;
    if (e.button !== 1 && (e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    if (zoomRef.current <= 1.001) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    setDragging(true);
    setHoveredRouteId(null);
    setHoveredCityId(null);
    setSvgGestureActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan jika browser tidak mendukung pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragStateRef.current;
    if (!d.active) return;
    const dxPx = e.clientX - d.lastX;
    const dyPx = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4) {
      d.moved = true;
    }

    const containerEl = svgRef.current?.parentElement ?? svgRef.current;
    const rect = containerEl?.getBoundingClientRect();
    const curVb = computeViewBoxRect(zoomRef.current, panRef.current);
    const scaleX = rect && rect.width > 0 ? curVb.w / rect.width : 1 / zoomRef.current;
    const scaleY = rect && rect.height > 0 ? curVb.h / rect.height : 1 / zoomRef.current;
    const nextP = clampPanForZoom(zoomRef.current, {
      x: panRef.current.x - dxPx * scaleX,
      y: panRef.current.y - dyPx * scaleY,
    });
    panRef.current = nextP;
    if (dragRafRef.current === null) {
      dragRafRef.current = requestAnimationFrame(() => {
        dragRafRef.current = null;
        syncViewBoxDom(zoomRef.current, panRef.current);
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragStateRef.current;
    if (!d.active) return;
    d.active = false;
    setDragging(false);
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    syncViewBoxDom(zoomRef.current, panRef.current);
    setSvgGestureActive(false);
    setPan(panRef.current);
    if (d.pointerId !== null) {
      try {
        e.currentTarget.releasePointerCapture(d.pointerId);
      } catch {
        // Abaikan
      }
      d.pointerId = null;
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    if (e.shiftKey || zoomRef.current >= MAX_ZOOM - 0.1) {
      handleResetView();
      return;
    }
    const nextZ = zoomRef.current < 1.5 ? 1.85 : zoomRef.current < 2.4 ? 2.6 : MAX_ZOOM;
    applyZoomAtClientPoint(nextZ, e.clientX, e.clientY);
  };

  const handleMapKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const step = 75 / Math.max(1, zoomRef.current);
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoomAtClientPoint(zoomRef.current * 1.28);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      applyZoomAtClientPoint(zoomRef.current / 1.28);
    } else if (e.key === '0') {
      e.preventDefault();
      handleResetView();
    } else if (e.key === 'Escape') {
      if (routeMode) {
        setRouteMode(false);
        setDraftTo(null);
      } else if (selectedBusId) {
        onSelectBus(null);
      } else if (zoomRef.current > 1) {
        handleResetView();
      }
    } else if (zoomRef.current > 1.01) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const nextP = clampPanForZoom(zoomRef.current, { x: panRef.current.x - step, y: panRef.current.y });
        panRef.current = nextP;
        setPan(nextP);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const nextP = clampPanForZoom(zoomRef.current, { x: panRef.current.x + step, y: panRef.current.y });
        panRef.current = nextP;
        setPan(nextP);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        const nextP = clampPanForZoom(zoomRef.current, { x: panRef.current.x, y: panRef.current.y - step });
        panRef.current = nextP;
        setPan(nextP);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        const nextP = clampPanForZoom(zoomRef.current, { x: panRef.current.x, y: panRef.current.y + step });
        panRef.current = nextP;
        setPan(nextP);
      }
    }
  };

  const handleJumpRegion = (x: number, y: number, z: number) => {
    const nextZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
    const nextP = nextZ <= 1.001 ? { x: 0, y: 0 } : clampPanForZoom(nextZ, { x: x - CENTER_X, y: y - CENTER_Y });
    zoomRef.current = nextZ;
    panRef.current = nextP;
    setZoom(nextZ);
    setPan(nextP);
  };

  const handleResetView = () => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const REGION_PRESETS = [
    { id: 'all', label: 'Semua', x: CENTER_X, y: CENTER_Y, z: 1 },
    { id: 'sum', label: 'Sumatera', x: 210, y: 185, z: 1.85 },
    { id: 'jawa', label: 'Jawa', x: 430, y: 340, z: 2.35 },
    { id: 'bnt', label: 'Bali/NT', x: 665, y: 358, z: 2.35 },
    { id: 'kal', label: 'Kalimantan', x: 462, y: 175, z: 1.9 },
    { id: 'sul', label: 'Sulawesi', x: 665, y: 195, z: 1.95 },
    { id: 'papua', label: 'Maluku/Papua', x: 878, y: 215, z: 2.0 },
  ] as const;

  const allRoutes = allRoutesForKeys;

  const draftPreview = useMemo(() => {
    if (!routeMode || !draftFrom || !draftTo || draftFrom === draftTo) return null;
    const existing = allRoutes.find(
      (r) =>
        (r.fromCityId === draftFrom && r.toCityId === draftTo) ||
        (r.fromCityId === draftTo && r.toCityId === draftFrom)
    );
    const baseRoute = existing ?? buildCustomRoute(draftFrom, draftTo);
    if (!baseRoute) return null;
    const competitors = getRouteCompetitors(baseRoute, state.competitors ?? [], state.day);
    const waypoints =
      baseRoute.fromCityId === draftFrom ? baseRoute.waypoints : [...baseRoute.waypoints].reverse();
    return {
      route: baseRoute,
      waypoints,
      exists: Boolean(existing),
      competitors,
      destCity: getCityById(draftTo),
      originCity: getCityById(draftFrom),
    };
  }, [routeMode, draftFrom, draftTo, allRoutes, state.competitors, state.day]);

  const handleToggleRouteMode = () => {
    setRouteMode((prev) => {
      const next = !prev;
      if (next) {
        setDraftFrom(homeCity.id);
        setDraftTo(null);
        const idleBus = state.buses.find((b) => !b.routeId) ?? state.buses[0];
        setDraftBusId(idleBus?.id ?? '');
        onSelectBus(null);
      }
      return next;
    });
  };

  const routeModeRef = useRef(routeMode);
  routeModeRef.current = routeMode;
  const branchCityIdsRef = useRef(branchCityIds);
  branchCityIdsRef.current = branchCityIds;
  const draftFromRef = useRef(draftFrom);
  draftFromRef.current = draftFrom;
  const draftToRef = useRef(draftTo);
  draftToRef.current = draftTo;

  const handleHoverRouteSafe = useCallback((id: string | null) => {
    if (dragStateRef.current.active || wheelBusyRef.current) return;
    setHoveredRouteId(id);
  }, []);

  const handleHoverCitySafe = useCallback((id: string | null) => {
    if (dragStateRef.current.active || wheelBusyRef.current) return;
    setHoveredCityId(id);
  }, []);

  const handleCityClick = useCallback((cityId: string) => {
    if (!routeModeRef.current) {
      if (branchCityIdsRef.current.includes(cityId)) {
        setDraftFrom(cityId);
      }
      return;
    }
    if (cityId === draftFromRef.current) return;
    if (branchCityIdsRef.current.includes(cityId) && !draftToRef.current) {
      setDraftFrom(cityId);
      return;
    }
    setDraftTo((curr) => (curr === cityId ? null : cityId));
  }, []);

  const handleConfirmDraftRoute = () => {
    if (!draftPreview || !draftTo) return;
    if (draftPreview.exists) {
      if (draftBusId && onAssignBusToRoute) {
        onAssignBusToRoute(draftBusId, draftPreview.route.id, draftFrom);
        setRouteMode(false);
        setDraftTo(null);
      }
      return;
    }
    if (onCreateCustomRoute) {
      onCreateCustomRoute(draftFrom, draftTo, draftBusId || undefined);
      setRouteMode(false);
      setDraftTo(null);
    }
  };

  const getBusMapPoint = (bus: Bus) => {
    const vm = busViewModels.find((m) => m.bus.id === bus.id);
    if (vm) return vm.pos;
    const route = bus.routeId ? routeMap.get(bus.routeId) : undefined;
    if (!route || bus.status === 'siap') {
      return { x: homeCity.x, y: homeCity.y, angleDeg: 0 };
    }
    const ordered =
      bus.direction === 'outbound' ? route.waypoints : [...route.waypoints].reverse();
    return getPointOnPolyline(ordered, bus.progress);
  };

  const handleFocusBus = (bus: Bus) => {
    onSelectBus(bus.id);
    const pt = getBusMapPoint(bus);
    handleJumpRegion(pt.x, pt.y, 2.2);
  };

  const hoveredRoute: Route | undefined = hoveredRouteId
    ? allRoutes.find((r) => r.id === hoveredRouteId)
    : undefined;
  const hoveredCity = hoveredCityId ? state.cities.find((c) => c.id === hoveredCityId) : undefined;

  const operatingCount = state.buses.filter(
    (b) => b.status === 'berjalan' || b.status === 'feri' || b.status === 'isi_bbm' || b.status === 'istirahat'
  ).length;
  const incidentCount = state.activeIncidents.length;
  const hourNow = state.minutesOfDay / 60;
  const isNightMap = darkMode || hourNow < 5.5 || hourNow >= 18.6;
  const isDuskMap = !isNightMap && (hourNow < 6.8 || hourNow >= 16.8);

  return (
    <div className="relative flex flex-col lg:flex-row gap-4 min-h-[580px] lg:h-[calc(100vh-158px)] lg:min-h-[560px]">
      {/* Kolom Kiri: Kanvas Peta + Strip Lokasi Setiap Bus Bertugas */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
      <div
        tabIndex={0}
        onKeyDown={handleMapKeyDown}
        className={`relative flex-1 min-h-[390px] border rounded-2xl overflow-hidden select-none shadow-[0_6px_24px_rgba(11,25,44,0.1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]/50 ${
          isNightMap
            ? 'bg-gradient-to-br from-[#0F2238] via-[#132944] to-[#0B1A2D] border-slate-700/80'
            : 'bg-gradient-to-br from-[#C9E1F2] via-[#B7D4EB] to-[#A4C7E3] border-slate-300/80'
        }`}
      >
        {/* Legend ringkas pojok kiri atas + Tombol Buat Rute di Peta */}
        <div className="absolute top-3.5 left-3.5 right-14 z-10 flex flex-wrap items-center gap-2">
          <div className="surface-float-dark flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200 rounded-xl px-3.5 py-2">
            <span className="font-bold text-white tabular-nums">
              {operatingCount}/{state.buses.length} bertugas
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-white/20" />
            <span className="font-semibold text-[#38BDF8] flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              {branchCityIds.length} Cabang ({homeCity.name})
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-white/20 hidden md:block" />
            <span className="text-slate-200 font-medium hidden md:inline">
              {WEATHER_META[state.weather].label}
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-white/20 hidden xl:block" />
            <span className="hidden xl:flex items-center gap-1.5 text-sky-200">
              <span className="inline-block w-3.5 h-0.5 border-t border-dashed border-[#38BDF8]" /> Feri
            </span>
          </div>

          {onCreateCustomRoute && (
            <button
              type="button"
              onClick={handleToggleRouteMode}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border shadow-md flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                routeMode
                  ? 'bg-[#0284C7] text-white border-[#38BDF8]'
                  : tutorialStep === 'assign-route'
                  ? 'bg-[#F59E0B] text-slate-950 border-[#FCD34D] animate-guide-ring'
                  : 'bg-[#F59E0B] text-slate-950 border-[#FBBF24] hover:bg-[#FBBF24]'
              }`}
            >
              {routeMode ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  Tutup Mode Rute
                </>
              ) : (
                <>
                  <RouteIcon className="w-3.5 h-3.5" />
                  + Buat Rute di Peta
                </>
              )}
            </button>
          )}
        </div>

        {/* Kontrol Zoom Peta */}
        <div className="surface-float absolute top-3.5 right-3.5 z-10 flex flex-col rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => applyZoomAtClientPoint(zoomRef.current * 1.28)}
            disabled={zoom >= MAX_ZOOM - 0.01}
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-white border-b border-slate-200"
            title="Perbesar peta (+)"
            aria-label="Perbesar peta"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="w-8 h-6 flex items-center justify-center text-[9.5px] font-mono font-semibold text-slate-600 hover:bg-slate-50 border-b border-slate-200 tabular-nums"
            title="Klik untuk reset ke 100% (0)"
            aria-label="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => applyZoomAtClientPoint(zoomRef.current / 1.28)}
            disabled={zoom <= MIN_ZOOM + 0.01}
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-white border-b border-slate-200"
            title="Perkecil peta (-)"
            aria-label="Perkecil peta"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-50"
            title="Reset tampilan peta (0)"
            aria-label="Reset tampilan peta"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tombol Lompat Cepat Pulau (memudahkan navigasi di laptop tanpa harus seret jauh) */}
        {!routeMode && (
          <div className="surface-float-dark absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1 rounded-xl p-1 max-w-[calc(100%-24px)]">
            {REGION_PRESETS.map((reg) => {
              const isAll = reg.id === 'all' && zoom <= 1.05;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleJumpRegion(reg.x, reg.y, reg.z)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isAll
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'text-slate-200 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {reg.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Panel Pembuat Rute Interaktif di Peta */}
        {routeMode && (
          <div className="surface-float absolute bottom-3.5 left-3.5 z-20 w-[min(460px,calc(100%-28px))] rounded-2xl p-4 ring-1 ring-[#0369A1]/25 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#0369A1] flex items-center gap-1.5">
                  <RouteIcon className="w-3.5 h-3.5" />
                  <span>Pilih Rute Langsung di Peta</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Asal wajib dari <strong>pool cabang Anda</strong>. Klik salah satu dari{' '}
                  {state.cities.length} kota &amp; kabupaten sebagai tujuan berhenti.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleRouteMode}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Tutup mode buat rute"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {branchCityIds.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-medium">Asal:</span>
                {branchCityIds.map((bid) => {
                  const bCity = getCityById(bid);
                  if (!bCity) return null;
                  const active = draftFrom === bid;
                  return (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => {
                        setDraftFrom(bid);
                        if (draftTo === bid) setDraftTo(null);
                      }}
                      className={`px-2 py-0.5 rounded-md border font-semibold transition-colors ${
                        active
                          ? 'bg-[#0369A1] text-white border-[#0369A1]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {bCity.name}
                    </button>
                  );
                })}
              </div>
            )}

            {!draftPreview ? (
              <div className="text-[11.5px] bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 text-slate-700">
                Pool asal: <strong>{getCityById(draftFrom)?.name ?? homeCity.name}</strong> ·
                Sekarang <strong>klik titik kota tujuan</strong> di peta di atas.
              </div>
            ) : (
              <div className="space-y-2.5 pt-1 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-bold text-slate-900">
                    {draftPreview.originCity?.name} → {draftPreview.destCity?.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                    {draftPreview.route.distanceKm} km ·{' '}
                    {formatRouteTerrainLabel(draftPreview.route)}
                    {draftPreview.route.roadType === 'feri' && (() => {
                      const landPct = Math.round(getRouteLandRatio(draftPreview.route) * 100);
                      return landPct >= 15 ? ` (Darat ${landPct}% · Feri ${100 - landPct}%)` : '';
                    })()}
                    {draftPreview.route.tollFee + draftPreview.route.ferryFee > 0 && (
                      <> · Tol/Feri {formatRupiah(draftPreview.route.tollFee + draftPreview.route.ferryFee, true)}</>
                    )}
                    {(() => {
                      const tr = getCorridorTraffic(
                        draftPreview.route,
                        state.day,
                        state.minutesOfDay,
                        state.weather
                      );
                      const dur = estimateRouteTravelMinutes(draftPreview.route, tr.speedFactor);
                      return (
                        <div className="text-[#0369A1] font-semibold mt-0.5 text-right">
                          Est. {formatEta(dur)} · Tiba ~
                          {formatArrivalTime(state.minutesOfDay, dur)}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Info PO Pesaing di koridor ini */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 space-y-1">
                  <div className="text-[10.5px] font-semibold text-slate-600">
                    Tarif Pesaing di Koridor Ini
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                    {draftPreview.competitors.map((c) => (
                      <span key={c.id} className="inline-flex items-center gap-1.5 text-slate-800">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="truncate max-w-[130px]">{c.name.replace('PO ', '')}</span>
                        <strong className="font-mono text-slate-900">
                          {formatRupiah(c.fare, true)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={draftBusId}
                    onChange={(e) => setDraftBusId(e.target.value)}
                    aria-label="Pilih bus untuk rute ini"
                    className="flex-1 min-w-[150px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  >
                    <option value="">Simpan dulu ke daftar rute</option>
                    {state.buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.hullNumber} · {b.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={draftPreview.exists && !draftBusId}
                    onClick={handleConfirmDraftRoute}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {draftPreview.exists
                      ? draftBusId
                        ? 'Berangkatkan Bus'
                        : 'Rute Sudah Ada'
                      : draftBusId
                      ? 'Buat & Berangkatkan'
                      : 'Simpan Rute Gratis'}
                  </button>
                </div>

                {/* Opsi ekspansi cabang baru langsung dari peta */}
                {onOpenBranch &&
                  draftPreview.destCity &&
                  !branchCityIds.includes(draftPreview.destCity.id) && (() => {
                    const cost = getBranchOpenCost(draftPreview.destCity);
                    const cantAfford = state.cash < cost;
                    return (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-slate-200 text-[11px]">
                        <span className="text-slate-600">
                          Ingin buka pool di <strong>{draftPreview.destCity.name}</strong>?
                        </span>
                        <button
                          type="button"
                          disabled={cantAfford}
                          onClick={() => onOpenBranch(draftPreview.destCity!.id)}
                          className="px-2.5 py-1 rounded-md border border-emerald-300 bg-emerald-50 text-[#15803D] font-semibold hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                        >
                          Buka Cabang ({formatRupiah(cost, true)})
                        </button>
                      </div>
                    );
                  })()}
              </div>
            )}
          </div>
        )}

        {/* Hover Info Rute */}
        {!routeMode && hoveredRoute && (() => {
          const tr = getCorridorTraffic(
            hoveredRoute,
            state.day,
            state.minutesOfDay,
            state.weather
          );
          const dur = estimateRouteTravelMinutes(hoveredRoute, tr.speedFactor);
          return (
            <div className="surface-float absolute bottom-14 left-3 z-10 rounded-xl px-3.5 py-2 text-xs text-slate-700 pointer-events-none">
              <div className="font-semibold text-slate-900">
                {getRouteLabel(hoveredRoute, 'outbound')}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 tabular-nums text-slate-600">
                <span>{hoveredRoute.distanceKm} km</span>
                <span aria-hidden="true">·</span>
                <span>{formatRouteTerrainLabel(hoveredRoute)}</span>
                <span aria-hidden="true">·</span>
                <span>Arus {tr.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-[#0369A1]">
                  Est. {formatEta(dur)} · Tiba ~{formatArrivalTime(state.minutesOfDay, dur)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Tarif {formatRupiah(state.routeStates[hoveredRoute.id]?.fare ?? hoveredRoute.recommendedFare, true)}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Tooltip Hover Kota */}
        {!routeMode && !hoveredRoute && hoveredCity && (
          <div className="surface-float absolute bottom-14 left-3 z-10 rounded-xl px-3 py-2 text-xs pointer-events-none">
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              <span>{hoveredCity.name}</span>
              {branchCityIds.includes(hoveredCity.id) && (
                <span className="text-[10.5px] font-semibold text-[#15803D]">
                  · {hoveredCity.id === homeCity.id ? 'Cabang Utama' : 'Cabang Pool'}
                </span>
              )}
            </div>
            <div className="text-slate-500 mt-0.5">
              {hoveredCity.island}
              {hoveredCity.hasMajorWorkshop ? ' · Bengkel Besar' : ''}
            </div>
          </div>
        )}

        {/* Kartu Kejadian Jalan Raya Aktif (Dock kanan bawah agar tidak menutupi bus di peta tengah) */}
        {incidentCount > 0 && (
          <div className="absolute bottom-3.5 right-3.5 z-20 flex flex-col gap-2.5 w-[min(360px,calc(100%-28px))] max-h-[60%] overflow-y-auto">
            {state.activeIncidents.map((inc: RoadIncident) => (
              <div
                key={inc.id}
                className="surface-float border-amber-300 rounded-2xl p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-amber-800 text-xs font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {inc.busHullNumber} ·{' '}
                      {inc.category === 'charter' || inc.category === 'operan'
                        ? 'Peluang Muatan'
                        : inc.category === 'sopir'
                        ? 'Kelelahan Sopir'
                        : inc.category === 'razia'
                        ? 'Razia Dishub'
                        : inc.category === 'restarea'
                        ? 'Rest Area'
                        : 'Kejadian Jalan'}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    {Math.max(1, Math.ceil(inc.remainingSeconds))} dtk
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 mt-1">{inc.title}</h4>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{inc.description}</p>
                <div className="flex flex-col gap-1.5 mt-2.5">
                  {inc.options.map((opt) => {
                    const cantAfford = opt.cost > 0 && state.cash < opt.cost;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={cantAfford}
                        onClick={() => onResolveIncident(inc.id, opt)}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                          cantAfford
                            ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-slate-50 border-slate-200 hover:bg-[#E0F2FE] hover:border-[#0369A1] text-slate-900'
                        }`}
                      >
                        <div className="font-semibold">{opt.label}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">{opt.detail}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SVG Peta Nusantara (viewBox tetap, zoom/pan pakai GPU transform) */}
        <svg
          ref={svgRef}
          viewBox={FIXED_VIEWBOX}
          style={{
            transform: mapTransformCss,
            transformOrigin: 'center center',
          }}
          className={`w-full h-full block touch-none ${
            dragging ? 'cursor-grabbing' : zoom > 1.01 ? 'cursor-grab' : 'cursor-zoom-in'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          onClick={(e) => {
            if (dragStateRef.current.moved) {
              dragStateRef.current.moved = false;
              return;
            }
            if (!(e.target as HTMLElement).closest('[data-interactive="true"]')) {
              onSelectBus(null);
            }
          }}
        >
          <g pointerEvents={dragging ? 'none' : 'auto'}>
          <ArchipelagoBaseLayer isNightMap={isNightMap} isDuskMap={isDuskMap} />

          {/* Jalur Rute Antar Kota (Di-memo agar tidak render ulang setiap detik) */}
          <RoutesNetworkLayer
            isNightMap={isNightMap}
            routePaths={routePaths}
            activeRouteIdsKey={activeRouteIdsKey}
            selectedRouteId={selectedBus?.routeId ?? null}
            hoveredRouteId={hoveredRouteId}
            onHoverRoute={handleHoverRouteSafe}
            onOpenRoutes={onOpenRoutes}
          />

          {/* Pratinjau Garis Rute Baru di Peta (Darat solid, Feri putus-putus biru) */}
          {routeMode && draftPreview && (() => {
            const draftFerrySegs = getFerrySegments(draftPreview.route);
            const draftLandPaths: string[] = [];
            const draftFerryPaths: string[] = [];
            for (let i = 0; i < draftPreview.waypoints.length - 1; i++) {
              const segD = pointsToPath([draftPreview.waypoints[i], draftPreview.waypoints[i + 1]]);
              if (draftFerrySegs.some(([s, e]) => i >= s && i < e)) {
                draftFerryPaths.push(segD);
              } else {
                draftLandPaths.push(segD);
              }
            }
            return (
              <g className="pointer-events-none">
                <path
                  d={pointsToPath(draftPreview.waypoints)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.82"
                />
                {draftLandPaths.map((d, idx) => (
                  <path
                    key={`dl-${idx}`}
                    d={d}
                    fill="none"
                    stroke={draftPreview.exists ? '#15803D' : '#0369A1'}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {draftFerryPaths.map((d, idx) => (
                  <path
                    key={`df-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="4 4"
                    className="animate-ferry-dash"
                  />
                ))}
              </g>
            );
          })()}

          {/* Titik seluruh Kota & Kabupaten Indonesia (Di-memo per zoomBucket & perubahan cabang) */}
          <CitiesLayer
            isNightMap={isNightMap}
            cities={state.cities}
            branchIdsKey={branchIdsKey}
            homeCityId={homeCity.id}
            activeCityIdsKey={activeCityIdsKey}
            zoomBucket={zoomBucket}
            routeMode={routeMode}
            draftFrom={draftFrom}
            draftTo={draftTo}
            hoveredCityId={hoveredCityId}
            onHoverCity={handleHoverCitySafe}
            onCityClick={handleCityClick}
          />

          {/* Jejak perjalanan aktif untuk bus terpilih (sudah ditempuh vs sisa rute) */}
          {selectedBus && (() => {
            const selRoute = selectedBus.routeId ? routeMap.get(selectedBus.routeId) : undefined;
            if (!selRoute || selectedBus.status === 'siap') return null;
            const ordered =
              selectedBus.direction === 'outbound'
                ? selRoute.waypoints
                : [...selRoute.waypoints].reverse();
            const split = splitPolylineAtProgress(ordered, selectedBus.progress);
            return (
              <g className="pointer-events-none">
                <path
                  d={pointsToPath(split.remaining)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2.8"
                  strokeDasharray="4 4"
                  opacity="0.85"
                />
                <path
                  d={pointsToPath(split.traveled)}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })()}

          {/* Efek gelombang keberangkatan di terminal asal */}
          <g className="pointer-events-none">
            {Object.entries(departingBuses).map(([busId, info]) => (
              <g key={`rip-${busId}-${info.key}`} transform={`translate(${info.originX}, ${info.originY})`}>
                <circle
                  r="10"
                  fill="none"
                  stroke="#15803D"
                  className="animate-depart-ripple"
                />
                <circle
                  r="10"
                  fill="none"
                  stroke="#0284C7"
                  className="animate-depart-ripple-2"
                />
              </g>
            ))}
          </g>

          {/* Armada Bus Bergerak Real-Time (Semua Unit Termasuk Standby) */}
          <g>
            {busViewModels.map(({ bus, isParked, pos, liveLoc, stats }) => {
              const isSelected = bus.id === selectedBusId;
              const departInfo = departingBuses[bus.id];
              const isDeparting = Boolean(departInfo) && !isParked;
              const hasIssue = bus.status === 'gangguan' || bus.condition < 35;
              const isFerry = bus.status === 'feri';
              const lowFuel = bus.fuelLiters / stats.tankCapacityLiters < 0.2;
              const badgeText = isSelected
                ? `${bus.hullNumber} · ${liveLoc.progressPct}%`
                : isParked
                ? `${bus.hullNumber} (Pool)`
                : `${bus.hullNumber} · ${liveLoc.progressPct}%`;
              const badgeW = isSelected ? 64 : isParked ? 56 : 52;

              return (
                <g
                  key={bus.id}
                  data-interactive="true"
                  className="cursor-pointer"
                  style={{
                    transform: `translate(${pos.x}px, ${pos.y}px)`,
                    transition:
                      isPaused || isParked || isDeparting
                        ? 'none'
                        : 'transform 300ms linear',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleFocusBus(bus);
                  }}
                >
                  {/* Pulsa GPS live ringan hanya untuk bus terpilih / gangguan agar CPU enteng */}
                  {!isParked && (isSelected || hasIssue || isDeparting) && (
                    <circle
                      r="11"
                      fill={hasIssue ? '#DC2626' : isFerry ? '#0284C7' : '#15803D'}
                      opacity={isDeparting ? 0.55 : 0.35}
                      className="animate-gps-pulse pointer-events-none"
                    />
                  )}
                  {/* Ring seleksi */}
                  {isSelected && (
                    <circle r="17" fill="#0369A1" opacity="0.18" stroke="#0369A1" strokeWidth="1.4" />
                  )}
                  {/* Ring peringatan */}
                  {(hasIssue || lowFuel) && !isSelected && (
                    <circle
                      r="14"
                      fill={hasIssue ? '#DC2626' : '#D97706'}
                      opacity="0.18"
                      stroke={hasIssue ? '#DC2626' : '#D97706'}
                      strokeWidth="1.2"
                    />
                  )}

                  {/* Penanda bus detail berotasi */}
                  <g transform={`rotate(${pos.angleDeg})`}>
                    <g
                      key={isDeparting && departInfo ? `launch-${departInfo.key}` : 'steady'}
                      className={isDeparting ? 'animate-depart-launch' : undefined}
                    >
                      {isDeparting && (
                        <>
                          {/* Sorotan lampu saat mulai berangkat */}
                          <polygon
                            points="10,-3 30,-9 30,9 10,3"
                            fill="#FDE047"
                            className="animate-depart-headlight pointer-events-none"
                          />
                          {/* Kepulan asap ringan tanda mesin berangkat */}
                          <circle
                            cx="-12"
                            cy="-1.5"
                            r="2.4"
                            fill="#E2E8F0"
                            className="animate-depart-smoke pointer-events-none"
                          />
                          <circle
                            cx="-12"
                            cy="1.5"
                            r="2"
                            fill="#CBD5E1"
                            className="animate-depart-smoke-2 pointer-events-none"
                          />
                        </>
                      )}
                      {isFerry && (
                        <path
                          d="M -14 -7.5 L 11 -7.5 L 16 0 L 11 7.5 L -14 7.5 Z"
                          fill="#475569"
                          stroke="#FFFFFF"
                          strokeWidth="1"
                        />
                      )}
                      {isNightMap && !isParked && !isDeparting && (
                        <polygon
                          points="10,-3.5 28,-8.5 28,8.5 10,3.5"
                          fill="#FDE047"
                          opacity="0.38"
                        />
                      )}
                      <rect
                        x="-11"
                        y="-5.6"
                        width="22"
                        height="11.2"
                        rx="3"
                        fill="#FFFFFF"
                        stroke={isDeparting ? '#15803D' : '#0F172A'}
                        strokeWidth={isDeparting ? '1.3' : '0.9'}
                        opacity={isParked ? 0.72 : 1}
                      />
                      <rect
                        x="-10"
                        y="-4.6"
                        width="20"
                        height="9.2"
                        rx="2.3"
                        fill={isParked ? '#64748B' : bus.liveryColor}
                        style={{ transition: 'fill 420ms ease-out' }}
                      />
                      <rect x="-9" y="-2.2" width="14" height="4.4" rx="1" fill={bus.liveryStripe} opacity="0.45" />
                      <rect x="-4" y="-2.6" width="7.5" height="5.2" rx="1.2" fill="#FFFFFF" opacity="0.92" />
                      <rect x="6.2" y="-4" width="3.2" height="8" rx="1" fill="#0F172A" />
                      <rect x="9.8" y="-3.6" width="1.2" height="2" rx="0.5" fill="#FEF08A" />
                      <rect x="9.8" y="1.6" width="1.2" height="2" rx="0.5" fill="#FEF08A" />
                    </g>
                  </g>

                  {/* Badge melayang saat baru berangkat */}
                  {isDeparting && departInfo && (
                    <g key={`badge-${departInfo.key}`} transform="translate(0, -29)" className="pointer-events-none">
                      <g className="animate-depart-badge">
                        <rect
                          x="-28"
                          y="-8.5"
                          width="56"
                          height="12"
                          rx="6"
                          fill="#15803D"
                        />
                        <text
                          x="0"
                          y="-0.2"
                          textAnchor="middle"
                          fontSize="6.2"
                          fontWeight="700"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fill="#FFFFFF"
                        >
                          BERANGKAT!
                        </text>
                      </g>
                    </g>
                  )}

                  {/* Label nomor lambung + persen lokasi */}
                  <g transform="translate(0, -14)">
                    <rect
                      x={-badgeW / 2}
                      y="-9.5"
                      width={badgeW}
                      height="12.5"
                      rx="3"
                      fill={hasIssue ? '#B91C1C' : isDeparting ? '#15803D' : isSelected ? '#0F172A' : '#FFFFFF'}
                      stroke={hasIssue ? '#B91C1C' : isDeparting ? '#15803D' : isSelected ? '#0F172A' : '#94A3B8'}
                      strokeWidth="0.85"
                    />
                    <text
                      x="0"
                      y="-0.8"
                      textAnchor="middle"
                      fontSize="6.7"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={hasIssue || isDeparting || isSelected ? '#FFFFFF' : '#0F172A'}
                    >
                      {badgeText}
                    </text>
                  </g>

                  {/* Tag nama lokasi saat bus terpilih */}
                  {isSelected && (
                    <g transform="translate(0, 15)">
                      <rect
                        x="-58"
                        y="-1"
                        width="116"
                        height="13"
                        rx="3"
                        fill="#0F172A"
                        fillOpacity="0.9"
                      />
                      <text
                        x="0"
                        y="7.8"
                        textAnchor="middle"
                        fontSize="6.2"
                        fontWeight="600"
                        fill="#F8FAFC"
                      >
                        {liveLoc.landmark.slice(0, 26)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Overlay Cuaca Hujan / Kabut Dinamis */}
          {state.weather === 'hujan' && (
            <g stroke="#3B82F6" strokeWidth="1" opacity="0.22" className="pointer-events-none animate-map-rain">
              {Array.from({ length: 28 }, (_, i) => {
                const rx = (i * 41) % 980;
                const ry = (i * 67) % 420;
                return <line key={`rain-${i}`} x1={rx} y1={ry} x2={rx - 10} y2={ry + 18} />;
              })}
            </g>
          )}
          {state.weather === 'kabut' && (
            <rect x="0" y="0" width="1000" height="440" fill="#E2E8F0" opacity="0.28" className="pointer-events-none" />
          )}
          </g>
        </svg>
      </div>

      {/* Strip GPS Langsung: Lokasi Setiap Bus yang Sedang Bertugas */}
      <div className="surface-card rounded-2xl px-3 py-2">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-900">
            <Navigation className="w-3.5 h-3.5 text-[#0369A1]" />
            <span>Lokasi Setiap Bus Bertugas</span>
            {state.buses.length > 0 && (
              <span className="text-[10.5px] font-mono font-medium text-slate-500">
                ({state.buses.length})
              </span>
            )}
          </div>
          {zoom > 1 && (
            <button
              type="button"
              onClick={handleResetView}
              className="text-[11px] font-semibold text-[#0369A1] hover:underline"
            >
              Lihat Semua Pulau
            </button>
          )}
        </div>
        {state.buses.length === 0 ? (
          <div className="w-full py-2.5 px-3 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>Belum ada bus yang beroperasi. Beli bus pertama di Dealer untuk mulai memantau GPS langsung.</span>
            <button
              type="button"
              onClick={() => onOpenWorkshop('')}
              className="text-xs font-semibold text-[#0369A1] hover:underline whitespace-nowrap"
            >
              Buka Dealer Armada →
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-1.5">
            {busViewModels.map(({ bus, route, liveLoc, stats, driver }) => {
              const isSelected = bus.id === selectedBusId;
              const roadFactor = route ? ROAD_TYPE_META[route.roadType].speedFactor : 1;
              const estSpeed = Math.round(stats.maxSpeedKmh * roadFactor * (bus.condition < 60 ? 0.84 : 1));
              const etaMin = route ? ((liveLoc.kmTotal - liveLoc.kmDone) / Math.max(25, estSpeed)) * 60 : 0;
              const dotColor =
                bus.status === 'gangguan'
                  ? 'bg-[#B91C1C]'
                  : bus.status === 'feri'
                  ? 'bg-[#0284C7]'
                  : bus.status === 'isi_bbm' || bus.status === 'istirahat' || bus.status === 'perbaikan'
                  ? 'bg-[#D97706]'
                  : bus.status === 'siap'
                  ? 'bg-slate-400'
                  : 'bg-[#15803D]';

              return (
                <button
                  key={bus.id}
                  type="button"
                  onClick={() => handleFocusBus(bus)}
                  className={`min-w-0 text-left rounded-lg border px-2 py-1.5 transition-colors ${
                    isSelected
                      ? 'border-[#0369A1] bg-[#E0F2FE]/55'
                      : tutorialStep === 'first-trip' && route
                      ? 'border-[#0369A1] bg-[#E0F2FE]/35 animate-guide-ring'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] leading-tight">
                    <span className="font-mono font-bold text-slate-900 flex items-center gap-1 truncate">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                      {bus.hullNumber}
                    </span>
                    <span className="text-[9.5px] font-medium text-slate-500 truncate">
                      {liveLoc.statusTag}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-800 truncate mt-0.5 flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5 text-[#0369A1] shrink-0" />
                    <span className="truncate">{liveLoc.landmark}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[9.5px] text-slate-500 mt-0.5 tabular-nums leading-tight">
                    <span className="truncate">
                      {route
                        ? `${liveLoc.kmDone}/${liveLoc.kmTotal} km`
                        : `Pool ${homeCity.name}`}
                    </span>
                    <span className="font-mono shrink-0">
                      {route ? `${liveLoc.progressPct}% · ${formatEta(etaMin)}` : 'Siaga'}
                    </span>
                  </div>
                  {route && (
                    <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-[#0369A1]"
                        style={{ width: `${Math.min(100, liveLoc.progressPct)}%` }}
                      />
                    </div>
                  )}
                  {driver && (() => {
                    const st = getStaminaStatus(driver.stamina);
                    return (
                      <div className="flex items-center gap-1 mt-1 text-[9.5px] tabular-nums leading-tight">
                        <span className="text-slate-500 shrink-0">Sopir</span>
                        <div className="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-[width] duration-200 ease-linear ${st.barClass}`}
                            style={{ width: `${Math.min(100, Math.round(driver.stamina))}%` }}
                          />
                        </div>
                        <span className={`font-mono font-semibold shrink-0 ${st.textClass}`}>
                          {Math.round(driver.stamina)}%
                        </span>
                      </div>
                    );
                  })()}
                </button>
              );
            })}
          </div>
        )}
      </div>
      </div>

      {/* Panel Samping Daftar Armada / Detail Bus Terpilih */}
      <aside className="w-full lg:w-[340px] shrink-0 surface-card rounded-2xl flex flex-col overflow-hidden">
        {selectedBus ? (
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between px-4 py-3 bg-[#0B192C] text-white">
              <div>
                <div className="text-[10.5px] font-mono text-[#38BDF8]">{selectedBus.hullNumber}</div>
                <div className="text-sm font-bold text-white">{selectedBus.name}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectBus(null)}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg"
                aria-label="Tutup detail armada"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4 text-sm">
              {/* Status & Rute */}
              {(() => {
                const stats = computeBusStats(selectedBus);
                const route = getRouteById(selectedBus.routeId, state.customRoutes);
                const fuelPct = Math.round((selectedBus.fuelLiters / stats.tankCapacityLiters) * 100);
                const condPct = Math.round(selectedBus.condition);
                const roadFactor = route ? ROAD_TYPE_META[route.roadType].speedFactor : 1;
                const estSpeed = Math.round(
                  stats.maxSpeedKmh * roadFactor * (selectedBus.condition < 35 ? 0.62 : selectedBus.condition < 60 ? 0.84 : 1)
                );
                const remainingKm = route ? Math.max(0, route.distanceKm * (1 - selectedBus.progress)) : 0;
                const etaMin = route && estSpeed > 0 ? (remainingKm / estSpeed) * 60 : 0;

                return (
                  <>
                    {/* Foto Studio Bus Asli + Tombol Tonton Bus di Jalan */}
                    <div className="relative rounded-xl overflow-hidden border border-slate-200/90 bg-slate-100">
                      <img
                        src={CHASSIS_SPECS[selectedBus.chassisId].imageUrl}
                        alt={`${selectedBus.name} - ${CHASSIS_SPECS[selectedBus.chassisId].name}`}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover block"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 h-12 bg-gradient-to-t from-slate-950/60 to-transparent" />
                      <div
                        className="h-1.5 w-full"
                        style={{
                          background: `linear-gradient(90deg, ${selectedBus.liveryColor} 65%, ${selectedBus.liveryStripe} 65%)`,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onWatchBus(selectedBus.id)}
                        className="absolute bottom-3.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-[#0369A1] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat di Jalan
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Status operasi</span>
                        <span
                          className={`font-semibold ${
                            selectedBus.status === 'gangguan'
                              ? 'text-[#B91C1C]'
                              : selectedBus.status === 'isi_bbm' || selectedBus.status === 'istirahat' || selectedBus.status === 'perbaikan'
                              ? 'text-[#B45309]'
                              : 'text-[#15803D]'
                          }`}
                        >
                          {getBusStatusLabel(selectedBus.status)}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {route ? getRouteLabel(route, selectedBus.direction) : 'Belum ada rute aktif'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {CHASSIS_SPECS[selectedBus.chassisId].shortLabel} · {selectedBus.passengersOnBoard}/
                        {stats.seats} penumpang
                      </div>
                      <div className="text-xs font-medium text-[#0369A1] flex items-center gap-1 pt-0.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Lokasi: {getBusLiveLocation(selectedBus, route).landmark}
                        </span>
                      </div>
                    </div>

                    {/* Progress Perjalanan */}
                    {route && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="text-slate-500 flex items-center gap-1">
                            {selectedBus.status === 'feri' ? (
                              <Ship className="w-3.5 h-3.5 text-[#0369A1]" />
                            ) : (
                              <Compass className="w-3.5 h-3.5 text-[#0369A1]" />
                            )}
                            {Math.round(selectedBus.progress * 100)}% tempuh
                          </span>
                          <span className="font-mono text-slate-700">ETA {formatEta(etaMin)}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0369A1] transition-[width] duration-200 ease-linear"
                            style={{ width: `${Math.min(100, Math.round(selectedBus.progress * 100))}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                          <span>{getCityById(selectedBus.direction === 'outbound' ? route.fromCityId : route.toCityId)?.name}</span>
                          <span>{estSpeed} km/j · sisa {Math.round(remainingKm)} km</span>
                          <span>{getCityById(selectedBus.direction === 'outbound' ? route.toCityId : route.fromCityId)?.name}</span>
                        </div>
                      </div>
                    )}

                    {/* Meter BBM & Kondisi */}
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <div className="flex justify-between text-xs mb-1 tabular-nums">
                          <span className="text-slate-600 flex items-center gap-1">
                            <Fuel className="w-3.5 h-3.5" /> Solar
                          </span>
                          <span className={fuelPct < 25 ? 'font-semibold text-[#B45309]' : 'text-slate-900 font-mono'}>
                            {Math.round(selectedBus.fuelLiters)}/{stats.tankCapacityLiters} L ({fuelPct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${fuelPct < 20 ? 'bg-[#B91C1C]' : fuelPct < 40 ? 'bg-[#D97706]' : 'bg-[#0369A1]'}`}
                            style={{ width: `${Math.min(100, fuelPct)}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1 tabular-nums">
                          <span className="text-slate-600 flex items-center gap-1">
                            <Gauge className="w-3.5 h-3.5" /> Kondisi Komponen
                          </span>
                          <span className={condPct < 45 ? 'font-semibold text-[#B91C1C]' : 'text-slate-900 font-mono'}>
                            {condPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${condPct < 35 ? 'bg-[#B91C1C]' : condPct < 60 ? 'bg-[#D97706]' : 'bg-[#15803D]'}`}
                            style={{ width: `${Math.min(100, condPct)}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 mt-1.5 text-[10.5px] font-mono tabular-nums text-slate-600">
                          <span>Ban {Math.round(selectedBus.components.tires)}%</span>
                          <span className="text-center">Rem {Math.round(selectedBus.components.brakes)}%</span>
                          <span className="text-right">Oli {Math.round(selectedBus.components.oil)}%</span>
                        </div>
                      </div>

                      {(() => {
                        const drv = selectedBus.driverId
                          ? state.drivers.find((d) => d.id === selectedBus.driverId)
                          : undefined;
                        const traffic = route
                          ? getCorridorTraffic(route, state.day, state.minutesOfDay, state.weather)
                          : null;
                        return (
                          <div className="text-[11px] text-slate-600 pt-1.5 border-t border-slate-100 space-y-1 tabular-nums">
                            <div className="flex justify-between">
                              <span>Gaya &amp; cuaca</span>
                              <span className="font-medium text-slate-900">
                                {DRIVING_STYLE_META[selectedBus.drivingStyle ?? 'normal'].label.split(' ')[0]} ·{' '}
                                {WEATHER_META[state.weather].label}
                              </span>
                            </div>
                            {traffic && (
                              <div className="flex justify-between">
                                <span>Arus lalu lintas</span>
                                <span
                                  className={`font-semibold ${
                                    traffic.level === 'macet'
                                      ? 'text-[#B91C1C]'
                                      : traffic.level === 'padat'
                                      ? 'text-[#B45309]'
                                      : 'text-[#15803D]'
                                  }`}
                                >
                                  {traffic.label}
                                </span>
                              </div>
                            )}
                            {drv && (() => {
                              const st = getStaminaStatus(drv.stamina);
                              const contMin = drv.continuousDriveMinutes ?? 0;
                              return (
                                <div className="pt-1.5 mt-1 border-t border-slate-100 space-y-1">
                                  <div className="flex justify-between items-center gap-2">
                                    <span>Sopir · {drv.name.split(' ').slice(0, 2).join(' ')}</span>
                                    <span className={`font-mono font-semibold ${st.textClass}`}>
                                      {Math.round(drv.stamina)}% · {st.label}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-300 ${st.barClass}`}
                                      style={{ width: `${Math.min(100, Math.round(drv.stamina))}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-[10px] text-slate-500">
                                    <span>Setir beruntun {formatDriveDuration(contMin)}/4j</span>
                                    {selectedBus.status === 'istirahat' && (
                                      <span className="font-semibold text-[#B45309]">
                                        Delay Rest Area
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Ringkasan Level Upgrade */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                      <div className="bg-slate-50 rounded-lg py-2 px-1">
                        <div className="text-[11px] text-slate-500">Mesin</div>
                        <div className="font-mono text-xs font-semibold text-slate-900 mt-0.5">
                          Lv.{selectedBus.upgrades.engine}
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg py-2 px-1">
                        <div className="text-[11px] text-slate-500">Tangki</div>
                        <div className="font-mono text-xs font-semibold text-slate-900 mt-0.5">
                          Lv.{selectedBus.upgrades.fuelTank}
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg py-2 px-1">
                        <div className="text-[11px] text-slate-500">Suspensi</div>
                        <div className="font-mono text-xs font-semibold text-slate-900 mt-0.5">
                          Lv.{selectedBus.upgrades.suspension}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 space-y-1 tabular-nums">
                      <div className="flex justify-between">
                        <span>Total trip</span>
                        <span className="font-mono text-slate-800">{selectedBus.totalTrips}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Jarak tempuh</span>
                        <span className="font-mono text-slate-800">
                          {Math.round(selectedBus.totalKm).toLocaleString('id-ID')} km
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Laba bersih armada</span>
                        <span className="font-mono text-slate-800">
                          {formatRupiah(selectedBus.totalRevenue - selectedBus.totalExpenses, true)}
                        </span>
                      </div>
                    </div>

                    {/* Aksi Cepat */}
                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => onOpenWorkshop(selectedBus.id)}
                        className="w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Kustomisasi & Upgrade di Bengkel
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={fuelPct >= 96}
                          onClick={() => onRefuelBusNow(selectedBus.id)}
                          className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Isi Penuh Solar
                        </button>
                        <button
                          type="button"
                          disabled={
                            !isBusAtTerminal(selectedBus) ||
                            condPct >= 95 ||
                            selectedBus.status === 'perbaikan'
                          }
                          title={
                            !isBusAtTerminal(selectedBus)
                              ? 'Tarik bus ke terminal terlebih dahulu untuk servis'
                              : undefined
                          }
                          onClick={() => onServiceBusNow(selectedBus.id)}
                          className="py-2 px-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Servis Penuh
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="px-4 py-3 bg-[#0B192C] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Status Armada Langsung</h3>
              <span className="text-[11px] font-mono font-semibold text-[#38BDF8] tabular-nums">
                {state.buses.length} unit
              </span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {state.buses.length === 0 ? (
                <div className="p-5 text-center space-y-2.5">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Pool utama masih kosong. Mulai dengan membeli bus pertama dan merekrut sopir.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenWorkshop('')}
                    className={`w-full py-2 px-3 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985] ${
                      tutorialStep === 'buy-bus' ? 'animate-guide-ring' : ''
                    }`}
                  >
                    Beli Bus Pertama
                  </button>
                </div>
              ) : busViewModels.map(({ bus, route, fuelPct, condPct }) => {
                const isCardDeparting = Boolean(departingBuses[bus.id]);
                return (
                  <div
                    key={bus.id}
                    className={`px-4 py-3 hover:bg-slate-50 transition-colors flex flex-col gap-2 ${
                      isCardDeparting ? 'animate-depart-card' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleFocusBus(bus)}
                      className="w-full text-left flex items-start gap-2.5"
                    >
                      {/* Miniatur siluet bus dengan livery asli */}
                      <svg viewBox="0 0 46 22" className="w-11 h-5.5 shrink-0 mt-0.5" aria-hidden="true">
                        <rect x="1" y="2" width="44" height="15" rx="3" fill="#FFFFFF" stroke="#475569" strokeWidth="1" />
                        <rect x="1.5" y="10.5" width="43" height="6.5" rx="1.5" fill={bus.liveryColor} />
                        <rect x="1.5" y="9" width="43" height="2" fill={bus.liveryStripe} />
                        <rect x="4" y="4" width="32" height="5" rx="1" fill="#1E293B" />
                        <rect x="38" y="4" width="5.5" height="6" rx="1" fill="#0F172A" />
                        <circle cx="11" cy="17.5" r="3" fill="#0F172A" />
                        <circle cx="11" cy="17.5" r="1.2" fill="#CBD5E1" />
                        <circle cx="35" cy="17.5" r="3" fill="#0F172A" />
                        <circle cx="35" cy="17.5" r="1.2" fill="#CBD5E1" />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-900 shrink-0">
                            {bus.hullNumber}
                          </span>
                          <span className="text-xs text-slate-600 truncate">{bus.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-700 mt-0.5 truncate">
                          {route ? getRouteLabel(route, bus.direction) : 'Garasi · Siap ditugaskan'}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] tabular-nums text-slate-500">
                          <span
                            className={
                              isCardDeparting
                                ? 'font-bold text-[#15803D]'
                                : bus.status === 'gangguan'
                                ? 'font-semibold text-[#B91C1C]'
                                : bus.status === 'isi_bbm' || bus.status === 'istirahat' || bus.status === 'perbaikan'
                                ? 'font-semibold text-[#B45309]'
                                : 'text-[#15803D]'
                            }
                          >
                            {isCardDeparting ? 'Mulai Berangkat' : getBusStatusLabel(bus.status)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>BBM {fuelPct}%</span>
                          <span aria-hidden="true">·</span>
                          <span>Kond. {condPct}%</span>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onWatchBus(bus.id)}
                      className="w-full py-1.5 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-[#E0F2FE] hover:border-[#0369A1] text-[11px] font-semibold text-slate-700 hover:text-[#0369A1] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3 h-3" />
                      Tonton Bus di Jalan
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
              <div className="flex justify-between tabular-nums">
                <span>Harga solar hari ini</span>
                <span className="font-mono font-medium text-slate-900">
                  {formatRupiah(state.dieselPricePerLiter)}/L
                </span>
              </div>
              <div className="flex justify-between tabular-nums mt-1">
                <span>Reputasi PO</span>
                <span className="font-mono font-medium text-slate-900">
                  {Math.round(state.reputation)}/100
                </span>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
});
