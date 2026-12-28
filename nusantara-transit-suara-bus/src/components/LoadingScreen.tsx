import { Bus } from 'lucide-react';

interface LoadingScreenProps {
  companyName: string;
  progress: number;
  statusText: string;
  fading: boolean;
}

export function LoadingScreen({
  companyName,
  progress,
  statusText,
  fading,
}: LoadingScreenProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat permainan Nusantara Transit"
      className={`fixed inset-0 z-[100] bg-[#07111F] text-white flex flex-col items-center justify-center px-6 select-none transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-sm flex flex-col items-center text-center">
        {/* Emblem */}
        <div className="w-12 h-12 rounded-xl bg-[#0284C7] border border-sky-300/30 flex items-center justify-center mb-5">
          <Bus className="w-6 h-6 text-white" strokeWidth={2.2} />
        </div>

        {/* Brand */}
        <div className="text-[11px] font-semibold tracking-[0.22em] uppercase text-sky-400">
          Nusantara Transit
        </div>
        <h1 className="mt-1.5 text-xl font-bold tracking-tight text-white truncate max-w-full">
          {companyName || 'PO Nusantara'}
        </h1>

        {/* Progress Bar */}
        <div className="w-full mt-7">
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#38BDF8] transition-[width] duration-200 ease-out"
              style={{ width: `${clamped}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-300 truncate">{statusText}</span>
            <span className="font-mono font-semibold text-sky-300 tabular-nums shrink-0">
              {clamped}%
            </span>
          </div>
        </div>

        <p className="mt-8 text-[11px] text-slate-500">
          Menyiapkan jaringan armada &amp; terminal lintas Nusantara
        </p>
      </div>
    </div>
  );
}
