import { memo, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Search,
  Star,
  Wrench,
} from 'lucide-react';
import { DRIVING_STYLE_META, ROAD_TYPE_META, WEATHER_META } from '../game/constants';
import { formatRupiah } from '../game/engine';
import {
  computeReviewSummary,
  getContextualReplyOptions,
  PERSONA_META,
  ReviewReplyOption,
} from '../game/reviews';
import { GameStateSnapshot, PassengerReview, ReviewSentiment } from '../game/types';

interface ReviewsViewProps {
  state: GameStateSnapshot;
  onReplyReview: (reviewId: string, option: ReviewReplyOption) => void;
  onMarkAllRead: () => void;
  onOpenWorkshop: (busId: string) => void;
  onOpenRoutes: () => void;
}

const SUB_LABELS: Array<{
  key: keyof PassengerReview['subScores'];
  label: string;
  shortLabel: string;
  advice: string;
}> = [
  {
    key: 'punctuality',
    label: 'Ketepatan Waktu',
    shortLabel: 'Waktu',
    advice: 'Perhatikan kemacetan, istirahat sopir di perjalanan jauh, atau upgrade mesin.',
  },
  {
    key: 'comfort',
    label: 'Kenyamanan Kabin',
    shortLabel: 'Nyaman',
    advice: 'Upgrade suspensi udara dan jaga kondisi rem, ban, serta oli mesin di atas 65%.',
  },
  {
    key: 'cleanliness',
    label: 'Kebersihan Unit',
    shortLabel: 'Bersih',
    advice: 'Cuci armada secara rutin di tab Bengkel, terutama setelah melewati hujan deras.',
  },
  {
    key: 'driving',
    label: 'Gaya Mengemudi & Aman',
    shortLabel: 'Sopir',
    advice: 'Gunakan gaya Hemat/Normal, rekrut sopir safety tinggi, atau pasang sopir cadangan.',
  },
  {
    key: 'value',
    label: 'Kesepadanan Harga',
    shortLabel: 'Harga',
    advice: 'Sesuaikan tarif tiket di tab Rute agar tidak terlalu jauh di atas harga PO pesaing.',
  },
];

function StarsRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rating ${rating} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            n <= Math.round(rating)
              ? 'fill-[#D97706] text-[#D97706]'
              : 'fill-slate-100 text-slate-300'
          }`}
        />
      ))}
    </div>
  );
}

function getHighlightTone(tag: string): string {
  const low = tag.toLowerCase();
  if (
    low.includes('telat') ||
    low.includes('perlu cuci') ||
    low.includes('kurang pakem') ||
    low.includes('ban aus') ||
    low.includes('perlu servis') ||
    low.includes('lelah') ||
    low.includes('ngebut') ||
    low.startsWith('+')
  ) {
    return 'bg-red-50 text-[#B91C1C] border-red-200';
  }
  if (
    low.includes('molor') ||
    low.includes('macet') ||
    low.includes('kendala') ||
    low.includes('hujan') ||
    low.includes('kabut') ||
    low.includes('gelombang') ||
    low.includes('spbu') ||
    low.includes('rest area')
  ) {
    return 'bg-amber-50 text-[#B45309] border-amber-200';
  }
  if (
    low.includes('tepat') ||
    low.includes('bersih') ||
    low.includes('hemat') ||
    low.includes('nyaman') ||
    low.includes('halus') ||
    low.includes('2 sopir')
  ) {
    return 'bg-emerald-50 text-[#15803D] border-emerald-200';
  }
  return 'bg-slate-50 text-slate-700 border-slate-200';
}

function formatDelayBadge(delayMin: number): string {
  if (delayMin <= 0) return delayMin === 0 ? 'Tepat jadwal' : `${Math.abs(delayMin)} mnt lebih cepat`;
  if (delayMin < 60) return `Telat ${delayMin} mnt`;
  const h = Math.floor(delayMin / 60);
  const m = delayMin % 60;
  return m === 0 ? `Telat ${h} j` : `Telat ${h} j ${m} mnt`;
}

export const ReviewsView = memo(function ReviewsView({
  state,
  onReplyReview,
  onMarkAllRead,
  onOpenWorkshop,
  onOpenRoutes,
}: ReviewsViewProps) {
  const reviews = useMemo(() => state.reviews ?? [], [state.reviews]);
  const summary = useMemo(() => computeReviewSummary(reviews), [reviews]);

  const [sentimentFilter, setSentimentFilter] = useState<'semua' | ReviewSentiment>('semua');
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [busFilter, setBusFilter] = useState<string>('semua');
  const [onlyUnreplied, setOnlyUnreplied] = useState(false);
  const [query, setQuery] = useState('');
  const [expandedFactsId, setExpandedFactsId] = useState<string | null>(null);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [customReplyText, setCustomReplyText] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);

  const busRatings = useMemo(() => {
    const map = new Map<
      string,
      { busId: string; hull: string; name: string; count: number; sum: number }
    >();
    for (const r of reviews) {
      const existing = map.get(r.busId);
      if (existing) {
        existing.count += 1;
        existing.sum += r.rating;
      } else {
        map.set(r.busId, {
          busId: r.busId,
          hull: r.busHullNumber,
          name: r.busName,
          count: 1,
          sum: r.rating,
        });
      }
    }
    return [...map.values()]
      .map((item) => ({ ...item, avg: +(item.sum / item.count).toFixed(2) }))
      .sort((a, b) => b.avg - a.avg);
  }, [reviews]);

  const weakestSub = useMemo(() => {
    if (summary.total === 0) return null;
    return SUB_LABELS.reduce((min, curr) =>
      summary.avgSub[curr.key] < summary.avgSub[min.key] ? curr : min
    );
  }, [summary]);

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((r) => {
      if (sentimentFilter !== 'semua' && r.sentiment !== sentimentFilter) return false;
      if (starFilter !== null && r.rating !== starFilter) return false;
      if (busFilter !== 'semua' && r.busId !== busFilter) return false;
      if (onlyUnreplied && r.replyText) return false;
      if (q) {
        const hay =
          `${r.passengerName} ${r.busHullNumber} ${r.busName} ${r.routeLabel} ${r.driverName} ${r.comment} ${r.highlights.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, sentimentFilter, starFilter, busFilter, onlyUnreplied, query]);

  const visibleReviews = filteredReviews.slice(0, visibleLimit);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl bg-[#0B192C] text-white px-5 py-3.5 border border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight">Ulasan Penumpang</h2>
          <p className="text-[11.5px] text-slate-300 mt-0.5">
            Dibuat dari kondisi nyata perjalanan: ketepatan waktu, kebersihan, kondisi unit, sopir, cuaca, insiden, dan tarif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {summary.unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-400/30 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 whitespace-nowrap transition-colors"
            >
              Tandai {summary.unreadCount} Dibaca
            </button>
          )}
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari rute, unit, sopir, isi…"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/[0.08] border border-white/15 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:bg-white/[0.12]"
            />
          </div>
        </div>
      </div>

      {/* Ringkasan */}
      {reviews.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Rata-rata & Distribusi Bintang */}
          <div className="lg:col-span-4 surface-card rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Rata-rata Kepuasan
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold font-mono text-slate-900 tabular-nums">
                    {summary.avgRating.toFixed(2)}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">/ 5.00</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <StarsRow rating={summary.avgRating} size="md" />
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {summary.total} ulasan
                  </span>
                </div>
              </div>
              <div className="text-right text-[11px] space-y-0.5 tabular-nums">
                <div className="text-[#15803D] font-semibold">
                  Positif: <span className="font-mono">{summary.positiveCount}</span>
                </div>
                <div className="text-slate-600 font-medium">
                  Netral: <span className="font-mono">{summary.neutralCount}</span>
                </div>
                <div className="text-[#B91C1C] font-semibold">
                  Negatif: <span className="font-mono">{summary.negativeCount}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              {summary.distribution.map((row) => {
                const active = starFilter === row.stars;
                return (
                  <button
                    key={row.stars}
                    type="button"
                    onClick={() => setStarFilter((curr) => (curr === row.stars ? null : row.stars))}
                    className={`w-full flex items-center gap-2 text-[11px] rounded-md px-1.5 py-0.5 transition-colors ${
                      active ? 'bg-sky-50 ring-1 ring-[#0369A1]/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-mono font-semibold text-slate-700 w-6 text-left">
                      {row.stars}★
                    </span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          row.stars >= 4
                            ? 'bg-[#15803D]'
                            : row.stars === 3
                            ? 'bg-[#D97706]'
                            : 'bg-[#B91C1C]'
                        }`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-slate-600 w-10 text-right tabular-nums">
                      {row.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 Aspek Nyata */}
          <div className="lg:col-span-5 surface-card rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Rincian 5 Aspek Penilaian</span>
                <span className="text-[10.5px] text-slate-500">Skala nyata 1.0 – 5.0</span>
              </div>
              <div className="space-y-2">
                {SUB_LABELS.map((item) => {
                  const score = summary.avgSub[item.key];
                  const barColor =
                    score >= 4
                      ? 'bg-[#15803D]'
                      : score >= 3
                      ? 'bg-[#0369A1]'
                      : score >= 2.2
                      ? 'bg-[#D97706]'
                      : 'bg-[#B91C1C]';
                  return (
                    <div key={item.key} className="flex items-center gap-2.5 text-xs">
                      <span className="w-36 text-slate-700 font-medium truncate">{item.label}</span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${Math.min(100, Math.max(4, (score / 5) * 100))}%` }}
                        />
                      </div>
                      <span className="font-mono font-semibold text-slate-900 w-9 text-right tabular-nums">
                        {score.toFixed(1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {weakestSub && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Fokus perbaikan utama:</strong>{' '}
                <span className="font-semibold text-[#B45309]">{weakestSub.label}</span> (
                <span className="font-mono">{summary.avgSub[weakestSub.key].toFixed(1)}</span>/5).{' '}
                {weakestSub.advice}
              </div>
            )}
          </div>

          {/* Performa per Unit */}
          <div className="lg:col-span-3 surface-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Rating per Unit</span>
              <span className="text-[10.5px] text-slate-500">{busRatings.length} armada</span>
            </div>
            <div className="space-y-2 max-h-[188px] overflow-y-auto pr-0.5">
              {busRatings.map((b) => {
                const isSelected = busFilter === b.busId;
                return (
                  <button
                    key={b.busId}
                    type="button"
                    onClick={() => setBusFilter((curr) => (curr === b.busId ? 'semua' : b.busId))}
                    className={`w-full text-left rounded-lg border px-2.5 py-1.5 transition-colors flex items-center justify-between gap-2 text-xs ${
                      isSelected
                        ? 'bg-sky-50 border-[#0369A1]/40'
                        : 'bg-slate-50/60 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-slate-900">{b.hull}</div>
                      <div className="text-[10.5px] text-slate-500 truncate">
                        {b.name} · {b.count} ulasan
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold px-1.5 py-0.5 rounded border text-[11px] shrink-0 tabular-nums ${
                        b.avg >= 4
                          ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                          : b.avg >= 3
                          ? 'bg-amber-50 border-amber-200 text-[#B45309]'
                          : 'bg-red-50 border-red-200 text-[#B91C1C]'
                      }`}
                    >
                      {b.avg.toFixed(1)}★
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      {reviews.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'semua', label: `Semua (${reviews.length})` },
                { id: 'positif', label: `Positif (${summary.positiveCount})` },
                { id: 'netral', label: `Netral (${summary.neutralCount})` },
                { id: 'negatif', label: `Negatif (${summary.negativeCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSentimentFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors tabular-nums ${
                  sentimentFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setOnlyUnreplied((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                onlyUnreplied
                  ? 'bg-[#0369A1] text-white border-[#0369A1]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Belum Dibalas
            </button>
          </div>

          <div className="flex items-center gap-2">
            {starFilter !== null && (
              <button
                type="button"
                onClick={() => setStarFilter(null)}
                className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-sky-200 bg-sky-50 text-[#0369A1]"
              >
                Filter: {starFilter}★ ×
              </button>
            )}
            <select
              value={busFilter}
              onChange={(e) => setBusFilter(e.target.value)}
              aria-label="Filter berdasarkan armada"
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
            >
              <option value="semua">Semua Armada</option>
              {busRatings.map((b) => (
                <option key={b.busId} value={b.busId}>
                  {b.hull} · {b.name} ({b.avg.toFixed(1)}★)
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Daftar Ulasan */}
      {reviews.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Belum Ada Ulasan Penumpang</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Ulasan penumpang otomatis masuk setiap kali bus Anda tiba di kota tujuan. Isi komentar
            dan bintangnya 100% mengikuti kejadian nyata selama perjalanan tersebut.
          </p>
          <button
            type="button"
            onClick={onOpenRoutes}
            className="px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#075985]"
          >
            Atur &amp; Berangkatkan Rute
          </button>
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center space-y-2.5 text-xs text-slate-600">
          <div>Tidak ada ulasan yang cocok dengan filter saat ini.</div>
          <button
            type="button"
            onClick={() => {
              setSentimentFilter('semua');
              setStarFilter(null);
              setBusFilter('semua');
              setOnlyUnreplied(false);
              setQuery('');
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleReviews.map((rev) => {
            const persona = PERSONA_META[rev.persona];
            const factsOpen = expandedFactsId === rev.id;
            const replyOpen = replyingId === rev.id;
            const replyOptions = replyOpen ? getContextualReplyOptions(rev) : [];
            const f = rev.facts;

            return (
              <article
                key={rev.id}
                className={`cv-review bg-white rounded-2xl border p-4 space-y-3 ${
                  rev.sentiment === 'negatif'
                    ? 'border-red-200/90'
                    : rev.isNew
                    ? 'border-sky-300/90 ring-1 ring-[#0369A1]/10'
                    : 'border-slate-200/80'
                }`}
              >
                {/* Header Ulasan */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {rev.isNew && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#0369A1] shrink-0"
                          title="Ulasan baru"
                        />
                      )}
                      <span className="text-sm font-bold text-slate-900">{rev.passengerName}</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold leading-none ${persona.badgeClass}`}
                      >
                        {persona.label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {rev.dateText} · {rev.timeText}
                      </span>
                    </div>

                    <div className="text-[11.5px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono font-semibold text-slate-900">
                        {rev.busHullNumber}
                      </span>
                      <span>·</span>
                      <span className="font-medium text-slate-800">{rev.routeLabel}</span>
                      <span>·</span>
                      <span>{rev.chassisName}</span>
                      <span>·</span>
                      <span>Sopir: {rev.driverName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <StarsRow rating={rev.rating} size="md" />
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 rounded border tabular-nums ${
                        rev.rating >= 4
                          ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                          : rev.rating === 3
                          ? 'bg-amber-50 border-amber-200 text-[#B45309]'
                          : 'bg-red-50 border-red-200 text-[#B91C1C]'
                      }`}
                    >
                      {rev.rating}.0
                    </span>
                  </div>
                </div>

                {/* Isi Komentar Nyata */}
                <p className="text-[13px] text-slate-800 leading-relaxed">{rev.comment}</p>

                {/* Sorotan Fakta Ringkas */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {rev.highlights.map((tag) => (
                    <span
                      key={tag}
                      className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${getHighlightTone(
                        tag
                      )}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Mini Bar 5 Aspek */}
                <div className="grid grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-[10.5px] tabular-nums">
                  {SUB_LABELS.map((item) => {
                    const val = rev.subScores[item.key];
                    return (
                      <div key={item.key} className="space-y-0.5">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>{item.shortLabel}</span>
                          <span className="font-mono font-semibold text-slate-900">{val}</span>
                        </div>
                        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              val >= 4
                                ? 'bg-[#15803D]'
                                : val === 3
                                ? 'bg-[#D97706]'
                                : 'bg-[#B91C1C]'
                            }`}
                            style={{ width: `${(val / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Balasan Operator (jika sudah dibalas) */}
                {rev.replyText && (
                  <div className="rounded-lg bg-sky-50/60 border border-sky-200 px-3 py-2 text-xs text-slate-800 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#0369A1]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Balasan {state.companyName}</span>
                    </div>
                    <p className="leading-relaxed">{rev.replyText}</p>
                  </div>
                )}

                {/* Aksi Bawah */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFactsId((curr) => (curr === rev.id ? null : rev.id))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {factsOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    Bukti Data Trip
                  </button>

                  <div className="flex items-center gap-2">
                    {rev.sentiment === 'negatif' &&
                      (f.condition < 60 || f.cleanliness < 55) &&
                      state.buses.some((b) => b.id === rev.busId) && (
                        <button
                          type="button"
                          onClick={() => onOpenWorkshop(rev.busId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Wrench className="w-3 h-3" />
                          Cek di Bengkel
                        </button>
                      )}
                    {!rev.replyText && (
                      <button
                        type="button"
                        onClick={() => setReplyingId((curr) => (curr === rev.id ? null : rev.id))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-sky-200 bg-sky-50 text-[11px] font-semibold text-[#0369A1] hover:bg-sky-100"
                      >
                        <MessageSquare className="w-3 h-3" />
                        {replyOpen ? 'Tutup Balasan' : 'Balas Ulasan'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Panel Pilihan Balasan Kontekstual + Tulis Sendiri */}
                {replyOpen && !rev.replyText && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-700">
                      Pilih balasan yang sesuai atau tulis balasan pribadi Anda:
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {replyOptions.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            onReplyReview(rev.id, opt);
                            setReplyingId(null);
                            setCustomReplyText('');
                          }}
                          className="text-left rounded-lg border border-slate-200 bg-white p-2.5 hover:border-[#0369A1] hover:bg-sky-50/40 transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0369A1]">
                            <span>{opt.label}</span>
                            {opt.reputationBonus > 0 && (
                              <span className="font-mono text-[#15803D]">
                                +{opt.reputationBonus.toFixed(2)} rep
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 leading-relaxed">
                            {opt.text}
                          </div>
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = customReplyText.trim();
                        if (!trimmed) return;
                        onReplyReview(rev.id, {
                          tone: rev.rating >= 4 ? 'apresiasi' : 'tindak_lanjut',
                          label: 'Balasan Pribadi',
                          text: trimmed,
                          reputationBonus: rev.rating <= 3 ? 0.1 : 0,
                        });
                        setCustomReplyText('');
                        setReplyingId(null);
                      }}
                      className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-sky-200/70"
                    >
                      <input
                        type="text"
                        maxLength={220}
                        value={customReplyText}
                        onChange={(e) => setCustomReplyText(e.target.value)}
                        placeholder={`Tulis balasan pribadi untuk ${rev.passengerName.split(' ')[0]}…`}
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0369A1]"
                      />
                      <button
                        type="submit"
                        disabled={!customReplyText.trim()}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0B192C] text-white hover:bg-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
                      >
                        Kirim Balasan{rev.rating <= 3 ? ' (+0.10 rep)' : ''}
                      </button>
                    </form>
                  </div>
                )}

                {/* Panel Bukti Data Trip (Transparansi 100%) */}
                {factsOpen && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px] tabular-nums">
                    <div>
                      <div className="text-slate-500">Waktu Tempuh</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {f.elapsedMinutes} / {f.plannedMinutes} mnt
                      </div>
                      <div
                        className={`text-[10.5px] font-semibold ${
                          f.delayMinutes > 15
                            ? 'text-[#B91C1C]'
                            : f.delayMinutes > 5
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]'
                        }`}
                      >
                        {formatDelayBadge(f.delayMinutes)}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500">Kebersihan</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {f.cleanliness}%
                      </div>
                      <div className="text-[10.5px] text-slate-600">
                        {f.cleanliness >= 85
                          ? 'Bersih mengilap'
                          : f.cleanliness >= 65
                          ? 'Cukup bersih'
                          : f.cleanliness >= 45
                          ? 'Agak berdebu'
                          : 'Kotor'}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500">Kondisi Teknis</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {f.condition}%
                      </div>
                      <div className="text-[10.5px] text-slate-600 font-mono">
                        B:{f.tires} R:{f.brakes} O:{f.oil}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500">Tarif vs Pesaing</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {formatRupiah(f.fare, true).replace('Rp ', '')}
                      </div>
                      <div
                        className={`text-[10.5px] font-mono font-semibold ${
                          f.fareDiffPct > 10
                            ? 'text-[#B91C1C]'
                            : f.fareDiffPct < -5
                            ? 'text-[#15803D]'
                            : 'text-slate-600'
                        }`}
                      >
                        {f.fareDiffPct >= 0 ? `+${f.fareDiffPct}%` : `${f.fareDiffPct}%`} vs{' '}
                        {formatRupiah(f.competitorFare, true).replace('Rp ', '')}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500">Gaya &amp; Stamina</div>
                      <div className="font-semibold text-slate-900">
                        {DRIVING_STYLE_META[f.drivingStyle].label.split(' ')[0]}
                      </div>
                      <div className="text-[10.5px] text-slate-600 font-mono">
                        Min {f.driverStamina}%{f.hadBackupDriver ? ' · 2 sopir' : ''}
                      </div>
                    </div>

                    <div>
                      <div className="text-slate-500">Jalur &amp; Cuaca</div>
                      <div className="font-semibold text-slate-900">
                        {WEATHER_META[f.weather].label}
                      </div>
                      <div className="text-[10.5px] text-slate-600 capitalize">
                        {ROAD_TYPE_META[rev.roadType].label.split(' ')[0]} · {f.traffic}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {filteredReviews.length > visibleReviews.length && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 20)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 tabular-nums"
              >
                Muat Lebih Banyak ({filteredReviews.length - visibleReviews.length} tersisa)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
