import {
  Bot,
  Keyboard,
  RotateCcw,
  Save,
  Settings,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  AUTO_REPAIR_MAX_THRESHOLD,
  AUTO_REPAIR_MIN_THRESHOLD,
  DEFAULT_AUTO_REPAIR_THRESHOLD,
  SaveSlotIndex,
  SaveSlotSummary,
} from '../game/engine';
import { GameStateSnapshot } from '../game/types';
import { SaveSlotsPanel } from './SaveSlotsPanel';

interface SettingsModalProps {
  state: GameStateSnapshot;
  saveSlots: SaveSlotSummary[];
  activeSlot: SaveSlotIndex;
  onClose: () => void;
  onToggleAssistant: (enabled: boolean) => void;
  onToggleAssistantAlerts: (enabled: boolean) => void;
  onChangeAssistantName: (name: string) => void;
  onToggleSound: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onToggleTutorial: () => void;
  onUpdateAutoRepair: (enabled: boolean, threshold: number) => void;
  onToggleAutoAssignDrivers: (enabled: boolean) => void;
  onToggleAutoAssignCleaners: (enabled: boolean) => void;
  onToggleAutoCleanBuses: (enabled: boolean) => void;
  onToggleDailySummaryModal?: (enabled: boolean) => void;
  onSaveToSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onLoadSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onDeleteSlot: (slot: SaveSlotIndex) => void;
  onGetSaveCode: () => string;
  onPasteImportSave: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
  onExportSave?: () => void;
  onImportSaveFile?: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
  onRequestReset: () => void;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-900">{label}</div>
        <div className="text-[11px] text-slate-500 leading-relaxed">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-[#0369A1]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({
  state,
  saveSlots,
  activeSlot,
  onClose,
  onToggleAssistant,
  onToggleAssistantAlerts,
  onChangeAssistantName,
  onToggleSound,
  darkMode = false,
  onToggleDarkMode,
  onToggleTutorial,
  onUpdateAutoRepair,
  onToggleAutoAssignDrivers,
  onToggleAutoAssignCleaners,
  onToggleAutoCleanBuses,
  onToggleDailySummaryModal,
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onGetSaveCode,
  onPasteImportSave,
  onExportSave,
  onImportSaveFile,
  onRequestReset,
}: SettingsModalProps) {
  const assistantEnabled = state.assistantEnabled !== false;
  const assistantProactiveAlerts = state.assistantProactiveAlerts !== false;
  const assistantName = state.assistantName ?? 'Raka — Asisten Operasi';
  const autoRepairEnabled = Boolean(state.autoRepairEnabled);
  const autoRepairThreshold = state.autoRepairThreshold ?? DEFAULT_AUTO_REPAIR_THRESHOLD;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Navy */}
        <div className="bg-[#0B192C] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/10 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="settings-modal-title" className="text-sm font-bold tracking-tight truncate">
                Pengaturan Permainan
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Atur AI Asisten, otomatisasi pool, dan suara simulasi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Bagian AI Asisten */}
          <section className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              <Bot className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>AI Asisten Operasi</span>
            </div>

            <div className="divide-y divide-slate-100">
              <ToggleRow
                label="Aktifkan AI Asisten"
                description="Tampilkan tombol Asisten untuk pengingat otomatis, rencana pribadi, dan saran strategi."
                checked={assistantEnabled}
                onChange={onToggleAssistant}
              />
              <ToggleRow
                label="Pengingat Proaktif"
                description="Tampilkan angka peringatan penting (servis, BBM, sopir lelah, rencana hari ini) di tombol Asisten."
                checked={assistantProactiveAlerts}
                onChange={onToggleAssistantAlerts}
              />
            </div>

            <div className="pt-2 space-y-1">
              <label
                htmlFor="assistant-name-input"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Nama Asisten
              </label>
              <input
                id="assistant-name-input"
                type="text"
                maxLength={32}
                value={assistantName}
                onChange={(e) => onChangeAssistantName(e.target.value)}
                placeholder="Raka — Asisten Operasi"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
              />
            </div>
          </section>

          {/* Bagian Operasi & Suara */}
          <section className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              {state.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#0369A1]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>Umum &amp; Otomatisasi Armada</span>
            </div>

            <div className="divide-y divide-slate-100">
              {onToggleDarkMode && (
                <ToggleRow
                  label="Mode Gelap"
                  description="Tampilan gelap navy-slate yang lebih tenang dan nyaman untuk mata."
                  checked={darkMode}
                  onChange={() => onToggleDarkMode()}
                />
              )}
              <ToggleRow
                label="Efek Suara"
                description="Suara klakson, transaksi tiket, insiden jalan, dan klik antarmuka."
                checked={state.soundEnabled}
                onChange={() => onToggleSound()}
              />
              <ToggleRow
                label="Tampilkan Panduan Awal"
                description="Tampilkan bilah langkah panduan pemula di bagian atas layar."
                checked={!state.tutorialDismissed}
                onChange={() => onToggleTutorial()}
              />
              <ToggleRow
                label="Auto-Assign Sopir"
                description="Otomatis tempatkan sopir nganggur yang segar ke bus tanpa sopir."
                checked={state.autoAssignDrivers !== false}
                onChange={onToggleAutoAssignDrivers}
              />
              <ToggleRow
                label="Auto-Assign Kebersihan"
                description="Otomatis tugaskan petugas kebersihan baru ke armada yang belum punya."
                checked={state.autoAssignCleaners !== false}
                onChange={onToggleAutoAssignCleaners}
              />
              <ToggleRow
                label="Auto-Cuci Armada"
                description="Tim kebersihan otomatis mencuci bus kotor saat tiba di terminal."
                checked={state.autoCleanBuses !== false}
                onChange={onToggleAutoCleanBuses}
              />
              {onToggleDailySummaryModal && (
                <ToggleRow
                  label="Laporan Tutup Hari Otomatis"
                  description="Tampilkan ringkasan laba, bus terbaik, insiden, dan rating setiap pergantian hari."
                  checked={state.showDailySummaryModal !== false}
                  onChange={onToggleDailySummaryModal}
                />
              )}
            </div>
          </section>

          {/* Bagian Auto-Servis Bengkel */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              <Wrench className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>Auto-Servis Bengkel</span>
            </div>

            <ToggleRow
              label="Servis Otomatis di Terminal"
              description="Bus yang kondisinya di bawah ambang otomatis diservis saat berhenti di terminal."
              checked={autoRepairEnabled}
              onChange={(next) => onUpdateAutoRepair(next, autoRepairThreshold)}
            />

            {autoRepairEnabled && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 font-medium">Batas Kondisi Auto-Servis</span>
                  <span className="font-mono font-bold text-[#0369A1]">{autoRepairThreshold}%</span>
                </div>
                <input
                  type="range"
                  min={AUTO_REPAIR_MIN_THRESHOLD}
                  max={AUTO_REPAIR_MAX_THRESHOLD}
                  step={5}
                  value={autoRepairThreshold}
                  onChange={(e) => onUpdateAutoRepair(true, Number(e.target.value))}
                  className="w-full accent-[#0369A1]"
                />
              </div>
            )}
          </section>

          {/* Bagian Simpan, 3 Slot & Salin/Tempel Kode Progres */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              <Save className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>Simpan, 3 Slot &amp; Kode Progres</span>
            </div>
            <SaveSlotsPanel
              slots={saveSlots}
              activeSlot={activeSlot}
              onSaveToSlot={onSaveToSlot}
              onLoadSlot={onLoadSlot}
              onDeleteSlot={onDeleteSlot}
              onGetSaveCode={onGetSaveCode}
              onPasteImportSave={onPasteImportSave}
              onExportSave={onExportSave}
              onImportSaveFile={onImportSaveFile}
            />
          </section>

          {/* Bagian Pintasan Keyboard */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              <Keyboard className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>Pintasan Keyboard</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {[
                { key: 'Space', label: 'Jeda / lanjut simulasi' },
                { key: '1 / 2 / 3', label: 'Kecepatan 1x / 2x / 4x' },
                { key: 'Alt + 1–8', label: 'Pindah tab utama' },
                { key: 'F', label: 'Mode layar penuh' },
                { key: 'Esc', label: 'Tutup modal / keluar' },
              ].map((sc) => (
                <div
                  key={sc.key}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
                >
                  <span className="text-slate-600 truncate">{sc.label}</span>
                  <kbd className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-300 text-slate-800 shrink-0">
                    {sc.key}
                  </kbd>
                </div>
              ))}
            </div>
          </section>

          {/* Reset Perusahaan */}
          <section className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Mulai Perusahaan Baru</div>
              <div className="text-[11px] text-slate-500">
                Ulangi permainan dari Hari ke-1 dengan kas awal baru.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestReset();
              }}
              className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset PO
            </button>
          </section>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Semua pengaturan tersimpan otomatis di browser Anda.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
