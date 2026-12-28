import { useEffect, useRef } from 'react';
import type { Bus } from './types';
import { phaseOf } from './busPhase';
import { createTerminalSound, type Phase } from './terminalSound';

/** suara terminal dan bus, aktif di semua tab */
export function useBusSound(buses: Bus[], enabled: boolean) {
  const sound = useRef<ReturnType<typeof createTerminalSound> | null>(null);
  const phases = useRef(new Map<string, Phase>());

  useEffect(() => {
    const s = (sound.current = createTerminalSound());
    const events = ['pointerdown', 'pointerup', 'keydown', 'touchend'] as const;
    events.forEach((e) => window.addEventListener(e, s.unlock, true));
    return () => {
      events.forEach((e) => window.removeEventListener(e, s.unlock, true));
      s.close(); sound.current = null; phases.current.clear();
    };
  }, []);

  useEffect(() => {
    let engines = 0;
    for (const bus of buses) {
      const next = phaseOf(bus), prev = phases.current.get(bus.id);
      phases.current.set(bus.id, next);
      if (next !== 'parkir' && next !== 'jalan') engines++;
      if (prev && prev !== next && enabled) sound.current?.change(prev, next);
    }
    sound.current?.update(enabled, engines);
  }, [buses, enabled]);
}
