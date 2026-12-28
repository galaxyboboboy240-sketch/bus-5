import { useState } from 'react';
import { ClipboardPaste, MapPin, Maximize2, Minimize2, Play, Save } from 'lucide-react';
import { CITIES, ISLAND_PATHS, ROUTES } from '../game/constants';
import { BRANCH_HUB_IDS } from '../game/competitors';
import { SaveSlotIndex, SaveSlotSummary, formatClock, formatRupiah } from '../game/engine';

interface StartScreenProps {
  saveSlots: SaveSlotSummary[];
  activeSlot: SaveSlotIndex;
  onStartNew: (companyName: string, homeCityId: string, slot: SaveSlotIndex) => void;
  onContinue: (slot: SaveSlotIndex) => void;
  onPasteImportSave: (
    rawText: string,
    targetSlot: SaveSlotIndex
  ) => { ok: boolean; message: string };
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const HUB_CITIES = BRANCH_HUB_IDS.map((id) => CITIES.find((c) => c.id === id)!).filter(Boolean);

export function StartScreen({
  saveSlots,
  activeSlot,
  onStartNew,
  onContinue,
  onPasteImportSave,
  isFullscreen = false,
  onToggleFullscreen,
}: StartScreenProps) {
  const initialSummary =
    saveSlots.find((s) => s.slot === activeSlot && s.exists) ??
    saveSlots.find((s) => s.exists);
  const [selectedSlot, setSelectedSlot] = useState<SaveSlotIndex>(activeSlot);
  const [name, setName] = useState(initialSummary?.companyName || 'PO Nusantara Jaya');
  const [homeCityId, setHomeCityId] = useState<string>('jakarta');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedCity = HUB_CITIES.find((c) => c.id === homeCityId) ?? HUB_CITIES[0];
  const selectedSlotInfo = saveSlots.find((s) => s.slot === selectedSlot);
  const hasAnySavedGame = saveSlots.some((s) => s.exists);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew(name.trim() || 'PO Nusantara Jaya', selectedCity.id, selectedSlot);
  };

  const handleApplyPaste = () => {
    const res = onPasteImportSave(pasteText, selectedSlot);
    setPasteFeedback(res);
    if (res.ok) {
      setPasteText('');
    }
  };

  return (
    <div className="min-h-screen bg-[#071322] text-white relative overflow-hidden flex flex-col justify-between px-6 py-7 lg:px-14 lg:py-9">
      {/* Subtle atmospheric ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 76% 42%, rgba(2, 132, 199, 0.24), transparent 46%), radial-gradient(circle at 18% 82%, rgba(245, 158, 11, 0.10), transparent 42%), linear-gradient(180deg, #071322 0%, #0B192C 55%, #081525 100%)',
        }}
      />

      {/* Header minimalis 1 baris */}
      <header className="relative z-10 flex items-center justify-between max-w-6xl w-full mx-auto pb-5 border-b border-white/10">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.7)] shrink-0" />
          <span className="text-[18px] font-bold tracking-tight text-white">
            Nusantara Transit
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs font-medium text-sky-200/75 whitespace-nowrap hidden sm:block">
            Simulasi Operasional AKAP
          </div>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/[0.08] hover:bg-white/[0.16] text-xs font-semibold text-white transition-colors whitespace-nowrap"
              title={isFullscreen ? 'Keluar dari layar penuh (F)' : 'Mode layar penuh (F)'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span>{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Konten Utama 2 Kolom Seimbang */}
      <main className="relative z-10 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-8">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <h1
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.1]"
              style={{ textWrap: 'balance' }}
            >
              Kelola armada bus antar kota lintas Nusantara.
            </h1>
            <p className="text-[15px] text-slate-300 leading-relaxed max-w-md">
              Pilih kota pool cabang pertama Anda, rancang rute langsung di peta, bersaing melawan
              5 PO rival, dan hadapi siklus Lebaran, Nataru, serta libur sekolah.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 max-w-md bg-white/[0.06] backdrop-blur-md border border-white/15 rounded-2xl p-5 shadow-[0_16px_40px_rgba(2,6,23,0.4)]"
          >
            <div>
              <label
                htmlFor="company-name"
                className="block text-xs font-semibold text-sky-100/90 mb-1.5"
              >
                Nama perusahaan otobus (PO)
              </label>
              <input
                id="company-name"
                type="text"
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: PO Nusantara Jaya"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09182B] border border-white/20 rounded-xl text-white placeholder:text-slate-400 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-sky-100/90 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Pilih Kota Pool Cabang Awal</span>
                </label>
                <span className="text-[11.5px] font-semibold text-[#38BDF8]">
                  {selectedCity.name} · {selectedCity.island}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HUB_CITIES.map((city) => {
                  const active = city.id === selectedCity.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => setHomeCityId(city.id)}
                      className={`px-3 py-1.5 text-[11.5px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0284C7] text-white border-[#38BDF8] shadow-[0_0_16px_rgba(2,132,199,0.45)]'
                          : 'bg-white/[0.06] text-slate-200 border-white/15 hover:bg-white/[0.12] hover:border-white/30'
                      }`}
                    >
                      {city.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11.5px] text-slate-300/85 leading-relaxed">
                Semua bus baru mulai di pool <strong className="text-white">{selectedCity.name}</strong>. Anda tetap bisa
                membuka cabang baru di kota lain saat bermain.
              </p>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-sky-100/90 flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Pilih Slot Simpanan (3 Slot)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox((v) => !v);
                    setPasteFeedback(null);
                  }}
                  className="text-[11px] font-semibold text-[#38BDF8] hover:text-sky-200 flex items-center gap-1 transition-colors"
                >
                  <ClipboardPaste className="w-3 h-3" />
                  <span>{showPasteBox ? 'Tutup Tempel' : 'Tempel Kode'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {saveSlots.map((slot) => {
                  const isPicked = slot.slot === selectedSlot;
                  return (
                    <div
                      key={slot.slot}
                      onClick={() => setSelectedSlot(slot.slot)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSlot(slot.slot);
                        }
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                        isPicked
                          ? 'bg-[#0284C7]/25 border-[#38BDF8]'
                          : 'bg-[#09182B]/80 border-white/15 hover:border-white/30'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-sky-100 leading-none shrink-0">
                            Slot {slot.slot}
                          </span>
                          {slot.exists ? (
                            <span className="text-xs font-bold text-white truncate">
                              {slot.companyName}
                            </span>
                          ) : (
                            <span className="text-[11.5px] text-slate-400">Kosong — siap dipakai</span>
                          )}
                        </div>
                        {slot.exists && (
                          <div className="text-[10.5px] text-sky-100/75 tabular-nums truncate mt-0.5">
                            Hari {slot.day} · {formatClock(slot.minutesOfDay)} ·{' '}
                            {formatRupiah(slot.cash, true)} · {slot.busCount} bus
                          </div>
                        )}
                      </div>
                      {slot.exists && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onContinue(slot.slot);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Lanjut</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {showPasteBox && (
                <div className="pt-1.5 space-y-1.5">
                  <textarea
                    rows={2}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`Tempel kode progres NT1:... atau JSON untuk dimuat ke Slot ${selectedSlot}...`}
                    className="w-full px-2.5 py-2 text-[11px] font-mono bg-[#09182B] border border-white/20 rounded-xl text-white placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApplyPaste}
                      disabled={!pasteText.trim()}
                      className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:bg-slate-600 disabled:text-slate-300 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>Muat ke Slot {selectedSlot}</span>
                    </button>
                    {pasteFeedback && (
                      <span
                        className={`text-[11px] truncate ${
                          pasteFeedback.ok ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {pasteFeedback.message}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 px-5 py-2.5 text-sm font-bold bg-[#F59E0B] text-slate-950 rounded-xl hover:bg-[#FBBF24] shadow-[0_6px_20px_rgba(245,158,11,0.35)] transition-colors whitespace-nowrap"
              >
                {selectedSlotInfo?.exists
                  ? `Timpa Slot ${selectedSlot} & Mulai Baru`
                  : hasAnySavedGame
                  ? `Mulai Baru di Slot ${selectedSlot}`
                  : `Mulai di ${selectedCity.name} (Slot ${selectedSlot})`}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300/80 pt-1 max-w-md tabular-nums">
            <span>{CITIES.length} kota &amp; kabupaten</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>{ROUTES.length} rute + buat bebas di peta</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>5 PO pesaing aktif</span>
          </div>
        </div>

        {/* Visual Peta Nusantara Interaktif (Klik titik untuk memilih cabang awal) */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          <div className="rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 border border-white/15 shadow-[0_16px_40px_rgba(2,6,23,0.45)] bg-[#0E2036]">
            <div className="relative border-b sm:border-b-0 sm:border-r border-white/10 overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/bus_executive_hdd_studio_1798318900920.jpg"
                alt="Bus Eksekutif High Deck Nusantara Transit"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-40 sm:h-44 object-cover block"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071322]/90 via-[#071322]/40 to-transparent px-4 py-3 text-white">
                <div className="text-xs font-bold tracking-wide">Eksekutif HDD</div>
              </div>
            </div>
            <div className="relative overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/bus_double_decker_studio_1798318902173.jpg"
                alt="Bus Double Decker Nusantara Transit"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-40 sm:h-44 object-cover block"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071322]/90 via-[#071322]/40 to-transparent px-4 py-3 text-white">
                <div className="text-xs font-bold tracking-wide">Double Decker</div>
              </div>
            </div>
          </div>

          <div
            className="border border-sky-400/25 rounded-2xl p-4 sm:p-5 space-y-2 shadow-[0_20px_50px_rgba(2,6,23,0.5)]"
            style={{
              background: 'linear-gradient(160deg, #0D2944 0%, #0A2036 60%, #071627 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-sky-100/80">
              <span className="font-medium">Klik salah satu kota hub di peta untuk memilih pool awal</span>
              <span className="font-bold text-[#F59E0B] whitespace-nowrap">{selectedCity.name} terpilih</span>
            </div>
            <svg
              viewBox="60 40 820 365"
              className="w-full h-auto block"
              aria-label="Pilih lokasi cabang awal Nusantara"
            >
              <path d={ISLAND_PATHS.malukuPapuaContext} fill="#1E3A56" stroke="#2D5174" strokeWidth="1" />
              <path d={ISLAND_PATHS.lombokNtt} fill="#21405E" stroke="#31587D" strokeWidth="1" />
              <path d={ISLAND_PATHS.sumatera} fill="#2B5277" stroke="#4D80AE" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.jawa} fill="#2B5277" stroke="#4D80AE" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.bali} fill="#2B5277" stroke="#4D80AE" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.kalimantan} fill="#2B5277" stroke="#4D80AE" strokeWidth="1.2" />
              <path d={ISLAND_PATHS.sulawesi} fill="#2B5277" stroke="#4D80AE" strokeWidth="1.2" />

              {/* Jalur koridor preview */}
              <path
                d="M 146 104 L 184 204 L 266 244 L 292 294 L 332 318 L 422 332 L 496 338 L 544 352 L 582 358"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
              <path
                d="M 332 318 L 374 176 L 538 196 L 612 274 L 626 178 L 726 112"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.6"
                strokeDasharray="4 4"
                opacity="0.72"
              />

              {HUB_CITIES.map((city) => {
                const isSelected = city.id === selectedCity.id;
                const dy = city.id === 'bandung' || city.id === 'banjarmasin' || city.id === 'makassar' ? 14 : -10;
                return (
                  <g
                    key={city.id}
                    className="cursor-pointer"
                    onClick={() => setHomeCityId(city.id)}
                  >
                    <circle cx={city.x} cy={city.y} r="13" fill="transparent" />
                    {isSelected && (
                      <circle
                        cx={city.x}
                        cy={city.y}
                        r="12"
                        fill="#F59E0B"
                        opacity="0.32"
                        className="animate-gps-pulse pointer-events-none"
                      />
                    )}
                    <circle
                      cx={city.x}
                      cy={city.y}
                      r={isSelected ? 6.5 : 4.2}
                      fill={isSelected ? '#F59E0B' : '#E0F2FE'}
                      stroke={isSelected ? '#FFFFFF' : '#0B192C'}
                      strokeWidth={isSelected ? 2 : 1.5}
                    />
                    <text
                      x={city.x}
                      y={city.y + dy}
                      textAnchor="middle"
                      fontSize={isSelected ? '11' : '9'}
                      fontWeight={isSelected ? '700' : '600'}
                      fill={isSelected ? '#FCD34D' : '#E2E8F0'}
                      style={{ paintOrder: 'stroke', stroke: '#081B2E', strokeWidth: 3 }}
                      className="pointer-events-none"
                    >
                      {city.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </main>

      {/* Footer sederhana */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-white/10 pt-4">
        <span>Progres tersimpan otomatis di peramban Anda.</span>
        <span className="tabular-nums">Modal awal Rp 2.750.000.000 · Harga bus realistis OTR</span>
      </footer>
    </div>
  );
}
