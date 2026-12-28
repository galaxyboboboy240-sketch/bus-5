import { Save, X } from 'lucide-react';
import { SaveSlotIndex, SaveSlotSummary } from '../game/engine';
import { SaveSlotsPanel } from './SaveSlotsPanel';

interface SaveSlotsModalProps {
  slots: SaveSlotSummary[];
  activeSlot: SaveSlotIndex;
  onClose: () => void;
  onSaveToSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onLoadSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onDeleteSlot: (slot: SaveSlotIndex) => void;
  onGetSaveCode: () => string;
  onPasteImportSave: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
  onExportSave: () => void;
  onImportSaveFile: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
}

export function SaveSlotsModal({
  slots,
  activeSlot,
  onClose,
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onGetSaveCode,
  onPasteImportSave,
  onExportSave,
  onImportSaveFile,
}: SaveSlotsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-slots-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0B192C] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/10 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Save className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="save-slots-modal-title" className="text-sm font-bold tracking-tight truncate">
                Simpan &amp; Slot Progres
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                3 slot simpanan lokal + salin &amp; tempel kode progres
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel simpanan"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4">
          <SaveSlotsPanel
            slots={slots}
            activeSlot={activeSlot}
            onSaveToSlot={onSaveToSlot}
            onLoadSlot={onLoadSlot}
            onDeleteSlot={onDeleteSlot}
            onGetSaveCode={onGetSaveCode}
            onPasteImportSave={onPasteImportSave}
            onExportSave={onExportSave}
            onImportSaveFile={onImportSaveFile}
          />
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Auto-save aktif berjalan di <strong className="text-slate-700">Slot {activeSlot}</strong>.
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
