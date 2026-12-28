import { City, Point, RoadType, Route } from './types';

export type LandmassId =
  | 'sumatera'
  | 'jawa'
  | 'bali'
  | 'lombok'
  | 'sumbawa'
  | 'flores'
  | 'timor'
  | 'kalimantan'
  | 'sulawesi'
  | 'maluku'
  | 'papua';

interface CrossingEdge {
  from: LandmassId;
  to: LandmassId;
  fromPortName: string;
  toPortName: string;
  fromPort: Point;
  toPort: Point;
  straitName: string;
  ferryFee: number;
  seaMultiplier?: number;
}

const PORT_COORDS = {
  // Sumatera <-> Jawa (Selat Sunda)
  bakauheni: { x: 299, y: 296 },
  merak: { x: 309, y: 317 },
  // Jawa <-> Bali (Selat Bali)
  ketapang: { x: 549, y: 350 },
  gilimanuk: { x: 561, y: 354 },
  // Bali <-> Lombok (Selat Lombok)
  padangbai: { x: 590, y: 356 },
  lembar: { x: 606, y: 359 },
  // Lombok <-> Sumbawa (Selat Alas)
  kayangan: { x: 630, y: 357 },
  potoTano: { x: 643, y: 359 },
  // Sumbawa <-> Flores (Selat Sape)
  sape: { x: 688, y: 359 },
  labuanBajoPort: { x: 703, y: 362 },
  // Flores <-> Timor (Laut Sawu)
  larantuka: { x: 747, y: 364 },
  tenau: { x: 766, y: 369 },
  // Jawa <-> Kalimantan (Laut Jawa)
  tanjungPriok: { x: 334, y: 314 },
  tanjungPerak: { x: 496, y: 333 },
  dwikoraPtk: { x: 374, y: 184 },
  trisaktiBjm: { x: 494, y: 244 },
  semayangBpp: { x: 540, y: 202 },
  // Sumatera <-> Kalimantan (Selat Karimata)
  palembangPort: { x: 276, y: 238 },
  pontianakPort: { x: 370, y: 182 },
  // Kalimantan <-> Sulawesi (Selat Makassar)
  kotabaruPort: { x: 526, y: 230 },
  pareparePort: { x: 606, y: 246 },
  pantoloanPalu: { x: 610, y: 182 },
  soettaMks: { x: 606, y: 274 },
  // Sulawesi <-> Maluku <-> Papua
  bitungMnd: { x: 734, y: 112 },
  ternatePort: { x: 782, y: 182 },
  ambonPort: { x: 804, y: 188 },
  sorongPort: { x: 834, y: 206 },
} as const;

// Titik tulang punggung darat agar jalur antar kota di pulau besar tetap melintas daratan
const LAND_SPINE_ANCHORS: Partial<Record<LandmassId, { label: string; pt: Point }[]>> = {
  sumatera: [
    { label: 'Banda Aceh', pt: { x: 100, y: 66 } },
    { label: 'Lintas Medan', pt: { x: 146, y: 104 } },
    { label: 'Lintas Pekanbaru / Riau', pt: { x: 188, y: 152 } },
    { label: 'Lintas Jambi', pt: { x: 236, y: 198 } },
    { label: 'Lintas Palembang', pt: { x: 266, y: 244 } },
    { label: 'Lintas Lampung', pt: { x: 292, y: 294 } },
  ],
  jawa: [
    { label: 'Tol Jakarta / Serang', pt: { x: 332, y: 318 } },
    { label: 'Tol Cipali / Cirebon', pt: { x: 386, y: 326 } },
    { label: 'Tol Semarang', pt: { x: 422, y: 332 } },
    { label: 'Tol Ngawi / Solo', pt: { x: 458, y: 342 } },
    { label: 'Tol Surabaya', pt: { x: 496, y: 338 } },
    { label: 'Jalur Probolinggo / Situbondo', pt: { x: 528, y: 344 } },
  ],
  kalimantan: [
    { label: 'Lintas Pontianak', pt: { x: 374, y: 176 } },
    { label: 'Lintas Kalbar / Sintang', pt: { x: 416, y: 206 } },
    { label: 'Lintas Palangkaraya', pt: { x: 464, y: 214 } },
    { label: 'Lintas Banjarmasin', pt: { x: 494, y: 238 } },
    { label: 'Lintas Balikpapan', pt: { x: 538, y: 196 } },
  ],
  sulawesi: [
    { label: 'Lintas Makassar', pt: { x: 612, y: 274 } },
    { label: 'Lintas Parepare', pt: { x: 612, y: 246 } },
    { label: 'Lintas Mamuju', pt: { x: 614, y: 214 } },
    { label: 'Lintas Palu', pt: { x: 626, y: 178 } },
    { label: 'Lintas Gorontalo', pt: { x: 678, y: 134 } },
    { label: 'Lintas Manado', pt: { x: 726, y: 112 } },
  ],
};

function makeBidirectionalEdges(): CrossingEdge[] {
  const base: CrossingEdge[] = [
    {
      from: 'sumatera',
      to: 'jawa',
      fromPortName: 'Pelabuhan Bakauheni',
      toPortName: 'Pelabuhan Merak',
      fromPort: PORT_COORDS.bakauheni,
      toPort: PORT_COORDS.merak,
      straitName: 'Selat Sunda',
      ferryFee: 290_000,
    },
    {
      from: 'jawa',
      to: 'bali',
      fromPortName: 'Pelabuhan Ketapang',
      toPortName: 'Pelabuhan Gilimanuk',
      fromPort: PORT_COORDS.ketapang,
      toPort: PORT_COORDS.gilimanuk,
      straitName: 'Selat Bali',
      ferryFee: 260_000,
    },
    {
      from: 'bali',
      to: 'lombok',
      fromPortName: 'Pelabuhan Padangbai',
      toPortName: 'Pelabuhan Lembar',
      fromPort: PORT_COORDS.padangbai,
      toPort: PORT_COORDS.lembar,
      straitName: 'Selat Lombok',
      ferryFee: 320_000,
    },
    {
      from: 'lombok',
      to: 'sumbawa',
      fromPortName: 'Pelabuhan Kayangan',
      toPortName: 'Pelabuhan Poto Tano',
      fromPort: PORT_COORDS.kayangan,
      toPort: PORT_COORDS.potoTano,
      straitName: 'Selat Alas',
      ferryFee: 240_000,
    },
    {
      from: 'sumbawa',
      to: 'flores',
      fromPortName: 'Pelabuhan Sape',
      toPortName: 'Pelabuhan Labuan Bajo',
      fromPort: PORT_COORDS.sape,
      toPort: PORT_COORDS.labuanBajoPort,
      straitName: 'Selat Sape',
      ferryFee: 300_000,
    },
    {
      from: 'flores',
      to: 'timor',
      fromPortName: 'Pelabuhan Larantuka',
      toPortName: 'Pelabuhan Tenau Kupang',
      fromPort: PORT_COORDS.larantuka,
      toPort: PORT_COORDS.tenau,
      straitName: 'Laut Sawu',
      ferryFee: 440_000,
    },
    // Jawa <-> Kalimantan (3 pilihan pelabuhan agar rute Barat/Selatan/Timur akurat)
    {
      from: 'jawa',
      to: 'kalimantan',
      fromPortName: 'Pelabuhan Tanjung Priok',
      toPortName: 'Pelabuhan Dwikora Pontianak',
      fromPort: PORT_COORDS.tanjungPriok,
      toPort: PORT_COORDS.dwikoraPtk,
      straitName: 'Laut Jawa',
      ferryFee: 560_000,
      seaMultiplier: 1.55,
    },
    {
      from: 'jawa',
      to: 'kalimantan',
      fromPortName: 'Pelabuhan Tanjung Perak',
      toPortName: 'Pelabuhan Trisakti Banjarmasin',
      fromPort: PORT_COORDS.tanjungPerak,
      toPort: PORT_COORDS.trisaktiBjm,
      straitName: 'Laut Jawa',
      ferryFee: 540_000,
      seaMultiplier: 1.5,
    },
    {
      from: 'jawa',
      to: 'kalimantan',
      fromPortName: 'Pelabuhan Tanjung Perak',
      toPortName: 'Pelabuhan Semayang Balikpapan',
      fromPort: PORT_COORDS.tanjungPerak,
      toPort: PORT_COORDS.semayangBpp,
      straitName: 'Laut Jawa',
      ferryFee: 620_000,
      seaMultiplier: 1.55,
    },
    // Sumatera <-> Kalimantan (Selat Karimata)
    {
      from: 'sumatera',
      to: 'kalimantan',
      fromPortName: 'Pelabuhan Palembang',
      toPortName: 'Pelabuhan Dwikora Pontianak',
      fromPort: PORT_COORDS.palembangPort,
      toPort: PORT_COORDS.pontianakPort,
      straitName: 'Selat Karimata',
      ferryFee: 540_000,
      seaMultiplier: 1.5,
    },
    // Jawa <-> Sulawesi
    {
      from: 'jawa',
      to: 'sulawesi',
      fromPortName: 'Pelabuhan Tanjung Perak',
      toPortName: 'Pelabuhan Soekarno-Hatta Makassar',
      fromPort: PORT_COORDS.tanjungPerak,
      toPort: PORT_COORDS.soettaMks,
      straitName: 'Laut Flores',
      ferryFee: 690_000,
      seaMultiplier: 1.65,
    },
    // Kalimantan <-> Sulawesi (Selat Makassar)
    {
      from: 'kalimantan',
      to: 'sulawesi',
      fromPortName: 'Pelabuhan Semayang Balikpapan',
      toPortName: 'Pelabuhan Pantoloan Palu',
      fromPort: PORT_COORDS.semayangBpp,
      toPort: PORT_COORDS.pantoloanPalu,
      straitName: 'Selat Makassar',
      ferryFee: 460_000,
      seaMultiplier: 1.35,
    },
    {
      from: 'kalimantan',
      to: 'sulawesi',
      fromPortName: 'Pelabuhan Semayang Balikpapan',
      toPortName: 'Pelabuhan Parepare',
      fromPort: PORT_COORDS.semayangBpp,
      toPort: PORT_COORDS.pareparePort,
      straitName: 'Selat Makassar',
      ferryFee: 490_000,
      seaMultiplier: 1.35,
    },
    {
      from: 'kalimantan',
      to: 'sulawesi',
      fromPortName: 'Pelabuhan Kotabaru',
      toPortName: 'Pelabuhan Soekarno-Hatta Makassar',
      fromPort: PORT_COORDS.kotabaruPort,
      toPort: PORT_COORDS.soettaMks,
      straitName: 'Selat Makassar',
      ferryFee: 480_000,
      seaMultiplier: 1.4,
    },
    // Sulawesi <-> Maluku <-> Papua
    {
      from: 'sulawesi',
      to: 'maluku',
      fromPortName: 'Pelabuhan Bitung',
      toPortName: 'Pelabuhan Ahmad Yani Ternate',
      fromPort: PORT_COORDS.bitungMnd,
      toPort: PORT_COORDS.ternatePort,
      straitName: 'Laut Maluku',
      ferryFee: 540_000,
      seaMultiplier: 1.45,
    },
    {
      from: 'maluku',
      to: 'papua',
      fromPortName: 'Pelabuhan Yos Sudarso Ambon',
      toPortName: 'Pelabuhan Sorong',
      fromPort: PORT_COORDS.ambonPort,
      toPort: PORT_COORDS.sorongPort,
      straitName: 'Laut Seram',
      ferryFee: 620_000,
      seaMultiplier: 1.45,
    },
  ];

  const all: CrossingEdge[] = [];
  for (const e of base) {
    all.push(e);
    all.push({
      from: e.to,
      to: e.from,
      fromPortName: e.toPortName,
      toPortName: e.fromPortName,
      fromPort: e.toPort,
      toPort: e.fromPort,
      straitName: e.straitName,
      ferryFee: e.ferryFee,
      seaMultiplier: e.seaMultiplier,
    });
  }
  return all;
}

const CROSSING_EDGES = makeBidirectionalEdges();

export function getCityLandmass(city: City): LandmassId {
  if (city.island === 'Sumatera') return 'sumatera';
  if (city.island === 'Jawa') return 'jawa';
  if (city.island === 'Bali') return 'bali';
  if (city.island === 'Kalimantan') return 'kalimantan';
  if (city.island === 'Sulawesi') return 'sulawesi';
  if (city.island === 'Nusa Tenggara') {
    if (city.x < 638) return 'lombok';
    if (city.x < 696) return 'sumbawa';
    if (city.x < 756) return 'flores';
    return 'timor';
  }
  // Maluku & Papua
  if (city.x < 818) return 'maluku';
  return 'papua';
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function roundPt(p: Point): Point {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

function buildLandSegment(
  landmass: LandmassId,
  start: Point,
  end: Point
): { points: Point[]; labels: string[] } {
  const totalDist = dist(start, end);
  if (totalDist < 12) return { points: [], labels: [] };

  const spine = LAND_SPINE_ANCHORS[landmass];
  if (!spine || totalDist < 55) {
    return { points: [], labels: [] };
  }

  // Ambil titik spine yang berada di antara start dan end (berdasarkan proyeksi vektor)
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lenSq = dx * dx + dy * dy;
  const picked: { t: number; pt: Point; label: string }[] = [];

  for (const node of spine) {
    const t = ((node.pt.x - start.x) * dx + (node.pt.y - start.y) * dy) / lenSq;
    if (t <= 0.16 || t >= 0.84) continue;
    // Hanya ambil jika cukup dekat dari garis antar kedua titik (agar tidak memutar jauh)
    const projX = start.x + t * dx;
    const projY = start.y + t * dy;
    const perp = Math.hypot(node.pt.x - projX, node.pt.y - projY);
    const maxPerp = landmass === 'sulawesi' ? 38 : 26;
    if (perp <= maxPerp) {
      picked.push({ t, pt: roundPt(node.pt), label: node.label });
    }
  }

  picked.sort((a, b) => a.t - b.t);
  // Batasi agar polyline tetap ringkas & rapi
  const filtered: { pt: Point; label: string }[] = [];
  let prevPt = start;
  for (const p of picked) {
    if (dist(prevPt, p.pt) >= 26 && dist(p.pt, end) >= 22) {
      filtered.push({ pt: p.pt, label: p.label });
      prevPt = p.pt;
    }
    if (filtered.length >= 4) break;
  }

  return {
    points: filtered.map((f) => f.pt),
    labels: filtered.map((f) => f.label),
  };
}

interface SearchState {
  landmass: LandmassId;
  pos: Point;
  cost: number;
  edges: CrossingEdge[];
}

function findBestCrossingChain(
  fromMass: LandmassId,
  fromPt: Point,
  toMass: LandmassId,
  toPt: Point
): CrossingEdge[] {
  if (fromMass === toMass) return [];

  // Dijkstra sederhana (maksimal 5 penyeberangan antar pulau)
  const queue: SearchState[] = [{ landmass: fromMass, pos: fromPt, cost: 0, edges: [] }];
  let bestCost = Infinity;
  let bestEdges: CrossingEdge[] = [];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift()!;
    if (cur.cost >= bestCost) continue;
    if (cur.edges.length > 5) continue;

    if (cur.landmass === toMass) {
      const total = cur.cost + dist(cur.pos, toPt);
      if (total < bestCost) {
        bestCost = total;
        bestEdges = cur.edges;
      }
      continue;
    }

    const visitedMasses = new Set<LandmassId>([fromMass, ...cur.edges.map((e) => e.to)]);
    for (const edge of CROSSING_EDGES) {
      if (edge.from !== cur.landmass) continue;
      if (visitedMasses.has(edge.to)) continue;
      const landDist = dist(cur.pos, edge.fromPort);
      const seaDist = dist(edge.fromPort, edge.toPort);
      // Penalti feri ringan (biar rute mengutamakan jalan darat & selat pendek bila jaraknya seimbang)
      const seaPenalty = seaDist * (edge.seaMultiplier ?? 1.25) + 14;
      const nextCost = cur.cost + landDist + seaPenalty;
      if (nextCost < bestCost) {
        queue.push({
          landmass: edge.to,
          pos: edge.toPort,
          cost: nextCost,
          edges: [...cur.edges, edge],
        });
      }
    }
  }

  return bestEdges;
}

export interface InterIslandRoutePlan {
  waypoints: Point[];
  ferrySegments: [number, number][];
  ferrySegmentIndices?: [number, number];
  checkpoints: string[];
  ferryFee: number;
  totalPixelDist: number;
  landPixelDist: number;
  seaPixelDist: number;
  landRatio: number; // 0..1
  crossingNames: string[];
  isInterIsland: boolean;
}

export function planCityToCityRoute(from: City, to: City): InterIslandRoutePlan {
  const fromMass = getCityLandmass(from);
  const toMass = getCityLandmass(to);
  const startPt = roundPt({ x: from.x, y: from.y });
  const endPt = roundPt({ x: to.x, y: to.y });

  const crossings = findBestCrossingChain(fromMass, startPt, toMass, endPt);
  const waypoints: Point[] = [startPt];
  const checkpoints: string[] = [from.name];
  const ferrySegments: [number, number][] = [];
  const crossingNames: string[] = [];
  let ferryFee = 0;

  if (crossings.length === 0) {
    // Rute satu pulau — ikuti tulang punggung darat agar tetap di daratan
    const land = buildLandSegment(fromMass, startPt, endPt);
    if (land.points.length > 0) {
      waypoints.push(...land.points);
      checkpoints.push(...land.labels);
    } else {
      const dx = endPt.x - startPt.x;
      const dy = endPt.y - startPt.y;
      waypoints.push(roundPt({ x: startPt.x + dx * 0.5, y: startPt.y + dy * 0.5 }));
    }
    waypoints.push(endPt);
    checkpoints.push(to.name);
  } else {
    let curMass: LandmassId = fromMass;
    let curPt: Point = startPt;

    for (const edge of crossings) {
      const fromPort = roundPt(edge.fromPort);
      const toPort = roundPt(edge.toPort);

      // 1. Segmen darat menuju pelabuhan keberangkatan
      if (dist(curPt, fromPort) >= 6) {
        const landToPort = buildLandSegment(curMass, curPt, fromPort);
        waypoints.push(...landToPort.points);
        checkpoints.push(...landToPort.labels);
        waypoints.push(fromPort);
        checkpoints.push(edge.fromPortName);
      } else {
        // Kota sudah tepat di pelabuhan — tambahkan label pelabuhan pada titik terakhir
        const lastIdx = checkpoints.length - 1;
        if (lastIdx >= 0 && !checkpoints[lastIdx].includes('Pelabuhan')) {
          checkpoints[lastIdx] = `${checkpoints[lastIdx]} (${edge.fromPortName.replace('Pelabuhan ', '')})`;
        }
      }

      // 2. Segmen feri menyeberang selat / laut
      const ferryStartIdx = waypoints.length - 1;
      const seaDist = dist(waypoints[ferryStartIdx], toPort);
      if (seaDist >= 48) {
        // Tambah 1 titik lengkung halus di tengah laut untuk rute laut jauh
        const mx = (waypoints[ferryStartIdx].x + toPort.x) / 2;
        const my = (waypoints[ferryStartIdx].y + toPort.y) / 2;
        const dx = toPort.x - waypoints[ferryStartIdx].x;
        const dy = toPort.y - waypoints[ferryStartIdx].y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const shift = Math.min(10, seaDist * 0.06);
        waypoints.push(roundPt({ x: mx + (-dy / len) * shift, y: my + (dx / len) * shift }));
        checkpoints.push(`${edge.straitName} (Feri)`);
      }

      waypoints.push(toPort);
      checkpoints.push(edge.toPortName);
      const ferryEndIdx = waypoints.length - 1;
      ferrySegments.push([ferryStartIdx, ferryEndIdx]);
      crossingNames.push(edge.straitName);
      ferryFee += edge.ferryFee;

      curMass = edge.to;
      curPt = toPort;
    }

    // 3. Segmen darat terakhir dari pelabuhan kedatangan ke kota tujuan
    if (dist(curPt, endPt) >= 6) {
      const finalLand = buildLandSegment(curMass, curPt, endPt);
      waypoints.push(...finalLand.points);
      checkpoints.push(...finalLand.labels);
      waypoints.push(endPt);
      checkpoints.push(to.name);
    } else if (checkpoints.length > 0) {
      checkpoints[checkpoints.length - 1] = to.name;
    }
  }

  // Hitung panjang total, darat, dan laut
  let totalPixelDist = 0;
  let seaPixelDist = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const segLen = dist(waypoints[i], waypoints[i + 1]);
    totalPixelDist += segLen;
    if (ferrySegments.some(([s, e]) => i >= s && i < e)) {
      seaPixelDist += segLen;
    }
  }
  const landPixelDist = Math.max(0, totalPixelDist - seaPixelDist);
  const landRatio = totalPixelDist > 0 ? Math.max(0, Math.min(1, landPixelDist / totalPixelDist)) : 1;

  return {
    waypoints,
    ferrySegments,
    ferrySegmentIndices: ferrySegments[0],
    checkpoints,
    ferryFee: crossings.length > 0 ? Math.round(ferryFee / 10_000) * 10_000 : 0,
    totalPixelDist,
    landPixelDist,
    seaPixelDist,
    landRatio,
    crossingNames,
    isInterIsland: crossings.length > 0,
  };
}

export function getFerrySegments(route: Route): [number, number][] {
  if (route.ferrySegments && route.ferrySegments.length > 0) {
    return route.ferrySegments;
  }
  if (route.ferrySegmentIndices) {
    return [route.ferrySegmentIndices];
  }
  return [];
}

function getCumulativeSegmentLengths(points: Point[]): { segLengths: number[]; totalLen: number } {
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(len);
    totalLen += len;
  }
  return { segLengths, totalLen };
}

export function isPointOnFerrySegment(route: Route, t: number): boolean {
  const segments = getFerrySegments(route);
  if (segments.length === 0) return false;
  const pts = route.waypoints;
  if (pts.length < 2) return false;
  const { segLengths, totalLen } = getCumulativeSegmentLengths(pts);
  if (totalLen === 0) return false;

  for (const [startIdx, endIdx] of segments) {
    let accStart = 0;
    let accEnd = 0;
    for (let i = 0; i < segLengths.length; i++) {
      if (i < startIdx) accStart += segLengths[i];
      if (i < endIdx) accEnd += segLengths[i];
    }
    if (t >= accStart / totalLen && t <= accEnd / totalLen) {
      return true;
    }
  }
  return false;
}

export function isNearFerrySegment(route: Route, t: number, margin = 0.08): boolean {
  const segments = getFerrySegments(route);
  if (segments.length === 0) return false;
  const pts = route.waypoints;
  if (pts.length < 2) return false;
  const { segLengths, totalLen } = getCumulativeSegmentLengths(pts);
  if (totalLen === 0) return false;

  for (const [startIdx, endIdx] of segments) {
    let accStart = 0;
    let accEnd = 0;
    for (let i = 0; i < segLengths.length; i++) {
      if (i < startIdx) accStart += segLengths[i];
      if (i < endIdx) accEnd += segLengths[i];
    }
    if (t >= accStart / totalLen - margin && t <= accEnd / totalLen + margin) {
      return true;
    }
  }
  return false;
}

export function getRouteLandRatio(route: Route): number {
  const segments = getFerrySegments(route);
  if (segments.length === 0) return 1;
  const pts = route.waypoints;
  if (pts.length < 2) return 1;
  let total = 0;
  let sea = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = dist(pts[i], pts[i + 1]);
    total += len;
    if (segments.some(([s, e]) => i >= s && i < e)) {
      sea += len;
    }
  }
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, (total - sea) / total));
}

export function getRouteLandRoadType(route: Route): Exclude<RoadType, 'feri'> {
  if (route.roadType !== 'feri') return route.roadType;
  if (route.tollFee >= 60_000) return 'tol';
  return 'nasional';
}

export function formatRouteTerrainLabel(route: Route): string {
  if (route.roadType !== 'feri') {
    return route.roadType === 'tol'
      ? 'Tol Trans'
      : route.roadType === 'pegunungan'
      ? 'Jalur Pegunungan'
      : 'Lintas Nasional';
  }
  const landRatio = getRouteLandRatio(route);
  if (landRatio >= 0.2) {
    return 'Darat + Feri';
  }
  return 'Lintas Feri';
}
