import type { GameStateSnapshot } from '../game/types';

export function LongGoals({ state }: { state: GameStateSnapshot }) {
  const goals: [string, number, number[]][] = [
    ['Armada bus', state.buses.length, [3, 10, 25, 50, 100]],
    ['Kota cabang', state.branchCityIds?.length ?? 1, [2, 4, 7, 10, 12]],
    ['Penumpang diangkut', state.totalPassengers, [1000, 10000, 50000, 250000, 1000000]],
    ['Perjalanan selesai', state.totalTrips, [50, 500, 2500, 10000, 50000]],
  ];
  return (
    <section className="surface-card rounded-2xl p-4 mb-4">
      <h2 className="text-sm font-bold mb-3">Target Jangka Panjang</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {goals.map(([label, value, steps]) => {
          const level = steps.filter((s) => value >= s).length;
          const next = steps[Math.min(level, steps.length - 1)];
          return (
            <div key={label} className="text-xs">
              <div className="flex justify-between mb-1">
                <span>{label} · Tingkat {level}/{steps.length}</span>
                <span className="font-mono">
                  {value.toLocaleString('id-ID')} / {next.toLocaleString('id-ID')}
                </span>
              </div>
              <progress className="w-full h-2" value={Math.min(value, next)} max={next} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
