import React from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import { exportSaveCode, loadSavedState } from '../game/engine';

interface ErrorBoundaryState {
  hasError: boolean;
  copiedBackup: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    copiedBackup: false,
    message: '',
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      copiedBackup: false,
      message: error instanceof Error ? error.message : 'Terjadi gangguan tak terduga.',
    };
  }

  componentDidCatch(error: unknown) {
    // Biarkan error tercatat di console untuk debugging tanpa merusak UX pemain
    console.error('Nusantara Transit runtime error:', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleCopyLastSave = async () => {
    try {
      const saved = loadSavedState();
      if (!saved) return;
      const code = exportSaveCode(saved);
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        this.setState({ copiedBackup: true });
      }
    } catch {
      // Abaikan bila clipboard dibatasi
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#071322] text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0B192C] border border-white/15 rounded-2xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">Tampilan Mengalami Gangguan</h1>
              <p className="text-xs text-slate-300">
                Simpanan otomatis Anda tetap aman di browser.
              </p>
            </div>
          </div>

          {this.state.message && (
            <div className="text-[11px] font-mono text-slate-300 bg-slate-950/60 border border-white/10 rounded-lg px-3 py-2 break-words">
              {this.state.message}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Muat Ulang Permainan
            </button>
            <button
              type="button"
              onClick={() => void this.handleCopyLastSave()}
              className="px-4 py-2 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors"
            >
              {this.state.copiedBackup ? 'Kode Tersalin!' : 'Salin Cadangan'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
