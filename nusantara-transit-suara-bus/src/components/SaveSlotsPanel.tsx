import { useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  FolderOpen,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SAVE_SLOT_LIST,
  SaveSlotIndex,
  SaveSlotSummary,
  formatClock,
  formatRupiah,
} from '../game/engine';

interface SaveSlotsPanelProps {
  slots: SaveSlotSummary[];
  activeSlot: SaveSlotIndex;
  onSaveToSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onLoadSlot: (slot: SaveSlotIndex) => { ok: boolean; message: string };
  onDeleteSlot: (slot: SaveSlotIndex) => void;
  onGetSaveCode: () => string;
  onPasteImportSave: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
  onExportSave?: () => void;
  onImportSaveFile?: (rawText: string, targetSlot: SaveSlotIndex) => { ok: boolean; message: string };
}

function formatSavedTimestamp(iso: string): string {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback di bawah untuk browser/iframe terbatas
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function SaveSlotsPanel({
  slots,
  activeSlot,
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onGetSaveCode,
  onPasteImportSave,
  onExportSave,
  onImportSaveFile,
}: SaveSlotsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const codeBoxRef = useRef<HTMLTextAreaElement | null>(null);

  const [targetSlot, setTargetSlot] = useState<SaveSlotIndex>(activeSlot);
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotIndex | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotIndex | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSaveClick = (summary: SaveSlotSummary) => {
    setConfirmDeleteSlot(null);
    if (summary.exists && summary.slot !== activeSlot && confirmOverwriteSlot !== summary.slot) {
      setConfirmOverwriteSlot(summary.slot);
      return;
    }
    setConfirmOverwriteSlot(null);
    const res = onSaveToSlot(summary.slot);
    setFeedback(res);
  };

  const handleLoadClick = (slot: SaveSlotIndex) => {
    setConfirmOverwriteSlot(null);
    setConfirmDeleteSlot(null);
    const res = onLoadSlot(slot);
    setFeedback(res);
  };

  const handleDeleteClick = (slot: SaveSlotIndex) => {
    setConfirmOverwriteSlot(null);
    if (confirmDeleteSlot !== slot) {
      setConfirmDeleteSlot(slot);
      return;
    }
    setConfirmDeleteSlot(null);
    onDeleteSlot(slot);
    setFeedback({ ok: true, message: `Data simpanan di Slot ${slot} telah dihapus.` });
  };

  const handleCopyCode = async () => {
    const code = onGetSaveCode();
    setGeneratedCode(code);
    const copied = await copyTextToClipboard(code);
    if (copied) {
      setCopiedJustNow(true);
      setFeedback({
        ok: true,
        message: 'Kode progres berhasil disalin. Simpan di catatan atau chat agar bisa ditempel nanti.',
      });
      window.setTimeout(() => setCopiedJustNow(false), 2200);
    } else {
      setShowCodeBox(true);
      setFeedback({
        ok: true,
        message: 'Kode progres siap di kotak bawah. Tekan Ctrl+C untuk menyalin manual.',
      });
      window.setTimeout(() => codeBoxRef.current?.select(), 50);
    }
  };

  const handleReadClipboard = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setPasteText(text.trim());
          setFeedback({
            ok: true,
            message: 'Kode dari clipboard berhasil ditempel. Klik "Muat ke Slot" untuk menerapkan.',
          });
          return;
        }
      }
      setFeedback({
        ok: false,
        message: 'Tempel manual (Ctrl+V / tahan lalu Tempel) ke kolom teks di bawah.',
      });
    } catch {
      setFeedback({
        ok: false,
        message: 'Akses clipboard dibatasi browser. Tempel manual (Ctrl+V) di kolom teks.',
      });
    }
  };

  const handleApplyPaste = () => {
    const res = onPasteImportSave(pasteText, targetSlot);
    setFeedback(res);
    if (res.ok) {
      setPasteText('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportSaveFile) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportSaveFile(text, targetSlot);
      setFeedback(result);
    };
    reader.onerror = () => {
      setFeedback({ ok: false, message: 'Gagal membaca file cadangan.' });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      {/* 3 Slot Simpanan */}
      <div className="space-y-2">
        {slots.map((summary) => {
          const isActive = summary.slot === activeSlot;
          const isConfirmOverwrite = confirmOverwriteSlot === summary.slot;
          const isConfirmDelete = confirmDeleteSlot === summary.slot;
          return (
            <div
              key={summary.slot}
              className={`rounded-xl border p-3 transition-colors ${
                isActive
                  ? 'border-[#0369A1]/50 bg-sky-50/60'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#0B192C] text-white leading-none">
                      Slot {summary.slot}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0369A1] text-white leading-none">
                        Aktif (Auto-Save)
                      </span>
                    )}
                    {summary.exists ? (
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {summary.companyName}
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">Slot kosong</span>
                    )}
                  </div>

                  {summary.exists ? (
                    <div className="text-[11px] text-slate-600 tabular-nums leading-relaxed">
                      <span className="font-semibold text-slate-800">
                        Hari {summary.day} · {formatClock(summary.minutesOfDay)}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span>{formatRupiah(summary.cash, true)}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span>{summary.busCount} bus</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span>{summary.homeCityName}</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        Disimpan {formatSavedTimestamp(summary.savedAt)} · Reputasi {summary.reputation}/100
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      Belum ada data. Simpan progres sekarang atau tempel kode ke slot ini.
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSaveClick(summary)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                      isConfirmOverwrite
                        ? 'bg-[#B45309] text-white hover:bg-[#92400E]'
                        : 'bg-[#0369A1] text-white hover:bg-[#075985]'
                    }`}
                  >
                    <Save className="w-3 h-3" />
                    {isConfirmOverwrite ? 'Timpa?' : 'Simpan'}
                  </button>

                  {summary.exists && (
                    <button
                      type="button"
                      onClick={() => handleLoadClick(summary.slot)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                    >
                      <FolderOpen className="w-3 h-3" />
                      Muat
                    </button>
                  )}

                  {summary.exists && (
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(summary.slot)}
                      title={isConfirmDelete ? 'Klik lagi untuk menghapus slot ini' : `Hapus Slot ${summary.slot}`}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                        isConfirmDelete
                          ? 'bg-[#B91C1C] border-[#B91C1C] text-white hover:bg-[#991B1B]'
                          : 'border-slate-200 bg-white text-slate-500 hover:text-[#B91C1C] hover:border-red-200 hover:bg-red-50'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                      {isConfirmDelete && <span>Hapus?</span>}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Salin & Tempel Kode Progres */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">Salin &amp; Tempel Kode Progres</div>
            <div className="text-[11px] text-slate-500">
              Salin satu teks pendek untuk disimpan ke catatan/chat lalu tempel lagi kapan saja.
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="px-3 py-1.5 rounded-lg bg-[#0B192C] hover:bg-[#0284C7] text-white text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copiedJustNow ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedJustNow ? 'Tersalin!' : 'Salin Kode Progres'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!showCodeBox && !generatedCode) {
                  setGeneratedCode(onGetSaveCode());
                }
                setShowCodeBox((v) => !v);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              {showCodeBox ? 'Sembunyikan' : 'Lihat Kode'}
            </button>
          </div>
        </div>

        {showCodeBox && (
          <textarea
            ref={codeBoxRef}
            readOnly
            value={generatedCode}
            rows={2}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full px-2.5 py-1.5 text-[10px] font-mono rounded-lg border border-slate-300 bg-white text-slate-700 break-all focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25"
          />
        )}

        <div className="pt-2 border-t border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="paste-save-code"
              className="text-[11px] font-semibold text-slate-700"
            >
              Tempel Kode Progres (atau JSON) ke:
            </label>
            <div className="flex items-center gap-1">
              {SAVE_SLOT_LIST.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTargetSlot(s)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                    targetSlot === s
                      ? 'bg-[#0369A1] border-[#0369A1] text-white'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Slot {s}
                </button>
              ))}
            </div>
          </div>

          <textarea
            id="paste-save-code"
            rows={2}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Tempel kode NT1:... atau isi cadangan JSON di sini..."
            className="w-full px-2.5 py-2 text-[11px] font-mono rounded-lg border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/25 focus:border-[#0369A1]"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleApplyPaste}
              disabled={!pasteText.trim()}
              className="px-3 py-1.5 rounded-lg bg-[#0369A1] text-white hover:bg-[#075985] disabled:bg-slate-300 disabled:text-slate-500 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Muat ke Slot {targetSlot}
            </button>
            <button
              type="button"
              onClick={() => void handleReadClipboard()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-semibold transition-colors"
            >
              Tempel dari Clipboard
            </button>
          </div>
        </div>
      </div>

      {/* File Cadangan JSON */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {onExportSave && (
          <button
            type="button"
            onClick={() => {
              onExportSave();
              setFeedback({ ok: true, message: 'File cadangan JSON berhasil diunduh.' });
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#0369A1]" />
            Ekspor File (.json)
          </button>
        )}
        {onImportSaveFile && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#0369A1]" />
              Impor File ke Slot {targetSlot}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </>
        )}
      </div>

      {feedback && (
        <div
          className={`text-[11px] px-3 py-2 rounded-lg border leading-relaxed ${
            feedback.ok
              ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
              : 'bg-red-50 text-[#B91C1C] border-red-200'
          }`}
        >
          {feedback.message}
        </div>
      )}
    </div>
  );
}
