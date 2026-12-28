import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Bus, RouteRuntimeState, WeatherType } from '../game/types';
import { isBusAtTerminal, getNextDepartureInfo } from '../game/engine';
import { busesOverlap, dispose, disposeTextures, label, makeAtmosphere, makeBus, makeWorld, place, skyEnvironment } from './terminalVisuals';
import { DRIVE_MINUTES, drivePosition, stopInfo } from '../game/busPhase';

interface Props { buses: Bus[]; minutes: number; routeStates: Record<string, RouteRuntimeState>;
  weather: WeatherType; companyName: string; selectedId: string | null; onSelect: (id: string) => void }

const STATUS: Record<Bus['status'], string> = { siap: 'siap di terminal', berjalan: 'di perjalanan', feri: 'menyeberang feri',
  isi_bbm: 'isi BBM', istirahat: 'istirahat', gangguan: 'gangguan di jalan', perbaikan: 'diperbaiki di bengkel' };

function nextDeparture(bus: Bus, minutes: number, routeStates: Props['routeStates']) {
  const rs = bus.routeId ? routeStates[bus.routeId] : undefined;
  if (!rs?.scheduleEnabled || !rs.departureTimes?.length) return null;
  return getNextDepartureInfo(minutes, rs.departureTimes);
}

export default function Terminal3D(props: Props) {
  const { buses, minutes, routeStates, selectedId, onSelect } = props;
  const host = useRef<HTMLDivElement>(null);
  const data = useRef(props);
  data.current = props;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' }); }
    catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(1, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // bayangan dihitung ulang seperlunya saja
    el.appendChild(renderer.domElement);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.filter = 'saturate(0.88) contrast(1.04)';
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromEquirectangular(skyEnvironment());
    scene.environment = env.texture;
    pmrem.dispose();
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 900);
    camera.position.set(52, 21, 60);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(8, 2, 12); controls.maxPolarAngle = 1.5; controls.minDistance = 8; controls.maxDistance = 260;
    controls.enablePan = true; controls.screenSpacePanning = false; // geser mengikuti lantai terminal
    controls.enableDamping = true; controls.dampingFactor = 0.12;
    controls.rotateSpeed = 0.9; controls.zoomSpeed = 1.2; controls.panSpeed = 1.2;
    let busyUntil = 0; // selama digeser: gambar penuh, bayangan ditunda
    const onChange = () => { busyUntil = performance.now() + 400; };
    controls.addEventListener('start', onChange);
    controls.addEventListener('end', onChange);
    let held = false;
    controls.addEventListener('start', () => { held = true; });
    controls.addEventListener('end', () => { held = false; });
    const clampView = () => {
      const t = controls.target, x = THREE.MathUtils.clamp(t.x, -80, 80), z = THREE.MathUtils.clamp(t.z, -85, 85);
      camera.position.x += x - t.x; camera.position.z += z - t.z; t.x = x; t.z = z;
    };

    const atmosphere = makeAtmosphere(scene);
    const world = makeWorld();
    scene.add(world.group);

    // canvas dilepas dari layout supaya ukurannya tidak memicu resize berulang
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', touchAction: 'none' });
    let width = 0, height = 0;
    const sign = label(data.current.companyName);
    sign.position.set(-2, 22, 0); sign.scale.set(13, 3.25, 1); scene.add(sign);
    // hujan berupa garis-garis tipis, bukan titik
    const drops = new Float32Array(1600 * 6);
    for (let i = 0; i < drops.length; i += 6) {
      const x = Math.random() * 100 - 55, y = Math.random() * 30, z = Math.random() * 100 - 45;
      drops.set([x, y, z, x + 0.12, y + 1.1, z], i);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#cdd8e0', transparent: true, opacity: 0.35, depthWrite: false }));
    scene.add(rain);

    // ketuk bus untuk memilihnya (geser tetap memutar kamera)
    let downX = 0, downY = 0;
    const down = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; };
    const up = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      let best: { id: string; distance: number } | null = null;
      for (const [id, item] of fleet) {
        const hit = item.g.visible ? ray.intersectObject(item.g, true).find((h) => h.object.name !== 'ring' && h.object.name !== 'fx') : undefined;
        if (hit && (!best || hit.distance < best.distance)) best = { id, distance: hit.distance };
      }
      if (best) data.current.onSelect(best.id);
    };
    renderer.domElement.addEventListener('pointerdown', down);
    renderer.domElement.addEventListener('pointerup', up);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h || (Math.abs(w - width) < 2 && Math.abs(h - height) < 2)) return;
      width = w; height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const fleet = new Map<string, { g: THREE.Group; key: string; t: number; leaving: boolean; from: number; to: number; start: number; placed?: number }>();
    // jeda antar pembaruan jam game (di tab ini sekitar 1,8 detik), diukur langsung
    let seenMinutes = data.current.minutes, updatedAt = performance.now(), span = 1800;
    let last = performance.now(), frame = 0, shown = -1, drawn = 0;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const busy = held || now < busyUntil;
      if (!busy && now - last < 32) return; // diam: cukup 30 fps
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const hour = (((data.current.minutes % 1440) + 1440) % 1440) / 60;
      const goal = THREE.MathUtils.smoothstep(hour, 5, 7) * (1 - THREE.MathUtils.smoothstep(hour, 17, 19));
      shown = shown < 0 ? goal : THREE.MathUtils.damp(shown, goal, 2, dt);
      const weather = data.current.weather;
      const raining = weather === 'hujan' || weather === 'gelombang';
      atmosphere.update(hour, shown, weather);
      const night = 1 - shown;
      world.update(night, raining);
      world.move(dt);
      world.occupy(data.current.buses.length);

      if (data.current.minutes !== seenMinutes) {
        span = THREE.MathUtils.clamp(now - updatedAt, 100, 2500);
        seenMinutes = data.current.minutes; updatedAt = now;
      }

      const seen = new Set<string>();
      const moved: THREE.Group[] = [];
      data.current.buses.forEach((bus, slot) => {
        seen.add(bus.id);
        const goal = drivePosition(bus);
        const key = [bus.chassisId, bus.liveryColor, bus.liveryStripe, bus.rimColor, bus.hullNumber, bus.hasStrobo, bus.hasWingSpoiler, bus.hasUprightExhaust,
          (bus.cleanliness ?? 100) < 50, bus.status === 'perbaikan'].join('|');
        let item = fleet.get(bus.id);
        if (!item || item.key !== key) {
          if (item) { scene.remove(item.g); dispose(item.g); }
          item = { g: makeBus(bus, data.current.companyName), key, t: item?.t ?? goal.t, leaving: item?.leaving ?? goal.leaving,
            from: item?.from ?? goal.t, to: item?.to ?? goal.t, start: item?.start ?? now };
          scene.add(item.g); fleet.set(bus.id, item);
        }
        // bergerak rata dari posisi sekarang ke posisi baru selama satu jeda pembaruan;
        // lompat langsung bila arah berubah
        if (item.leaving !== goal.leaving || Math.abs(item.t - goal.t) >= 0.5) {
          item.t = item.from = item.to = goal.t;
        } else if (goal.t !== item.to) {
          item.from = item.t; item.to = goal.t; item.start = now - dt * 1000;
        }
        item.t = THREE.MathUtils.lerp(item.from, item.to, Math.min(1, (now - item.start) / (span * 1.2)));
        item.leaving = goal.leaving;
        const before = item.placed;
        place(item.g, slot, item.t, item.leaving);
        // antre: tahan posisi bila akan menabrak bus bergerak yang lebih dulu diproses
        if (before !== undefined && item.t > 0 && item.t < 1 && moved.some((o) => busesOverlap(item.g, o))) {
          item.t = item.from = before; item.start = now;
          place(item.g, slot, item.t, item.leaving);
        }
        item.placed = item.t;
        if (item.t > 0 && item.t < 1) moved.push(item.g);
        item.g.userData.night(night);
        item.g.children.forEach((c) => {
          if (c.name === 'ring') c.visible = data.current.selectedId === bus.id;
          if (c.name === 'strobo') c.visible = Math.floor(now / 180) % 2 === (c.position.x < 0 ? 0 : 1);
        });
      });
      world.yieldTo(moved); // kendaraan jalan raya tidak menembus bus
      fleet.forEach((item, id) => {
        if (!seen.has(id)) { scene.remove(item.g); dispose(item.g); fleet.delete(id); }
      });

      rain.visible = raining;
      if (rain.visible) {
        const a = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < a.count; i += 2) {
          const y = (a.getY(i) - 30 * dt + 30) % 30;
          a.setY(i, y); a.setY(i + 1, y + 1.1);
        }
        a.needsUpdate = true;
      }
      controls.update();
      clampView();
      // bayangan: tiap gambar saat ada bus bergerak, selain itu sesekali saja
      let moving = false;
      fleet.forEach((item) => { if (item.t > 0.001 && item.t < 0.999) moving = true; });
      if (!busy && (moving || drawn++ % 15 === 0)) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      dispose(scene);
      disposeTextures();
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  if (failed) return <p className="mb-4 text-sm">Perangkat ini tidak mendukung tampilan 3D.</p>;
  return (
    <div className="mb-4">
      <div style={{ position: 'relative' }}>
        <div ref={host} className="relative w-full overflow-hidden rounded-xl" style={{ position: 'relative', width: '100%', height: '72vh', minHeight: 380, borderRadius: 12, overflow: 'hidden' }} aria-label="Terminal bus 3D" />
        <div aria-live="polite" style={{ position: 'absolute', top: 8, left: 8, right: 8, pointerEvents: 'none' }}>
          {buses.map((bus) => {
            const info = stopInfo(bus);
            return info === null ? null : (
              <p key={bus.id} style={{ margin: '0 0 6px', width: 'fit-content', padding: '6px 10px', borderRadius: 8, background: 'rgba(15,30,50,0.85)', color: '#fff', fontSize: 13 }}>
                🚌 {bus.hullNumber} {bus.name} sedang {info.text}, sisa {info.left} menit
              </p>
            );
          })}
        </div>
      </div>
      <ul className="mt-2 text-sm">
        {buses.map((bus) => {
          const next = nextDeparture(bus, minutes, routeStates);
          return (
            <li key={bus.id}>
              <button type="button" onClick={() => onSelect(bus.id)} style={{ fontWeight: selectedId === bus.id ? 700 : 400, textAlign: 'left' }}>
                {bus.hullNumber} {bus.name}: {stopInfo(bus)?.text ?? STATUS[bus.status]}{next && isBusAtTerminal(bus) ? `, jadwal ${next.timeStr}` : ''}.
                {' '}Kondisi {Math.round(bus.condition)}%, kebersihan {Math.round(bus.cleanliness)}%, solar {Math.round(bus.fuelLiters)} L
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
