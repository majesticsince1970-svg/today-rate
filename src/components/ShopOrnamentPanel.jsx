import React, { useMemo, useState } from 'react';
import { Camera, Check, Loader2, Search, Shuffle, Sparkles } from 'lucide-react';
import { formatINR } from '../utils/formatters';
import { approxPriceToday } from '../utils/shopPricing';

const BRANDS = [
  { id: 'all', label: 'All' },
  { id: 'vibe9', label: 'Vibe9' },
  { id: 'swa', label: 'Swa Diamonds' },
  { id: 'mine', label: 'My photos' },
];
const PAGE = 24;

const chip = (active) =>
  `shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
    active ? 'bg-gold-400/20 text-gold-100 ring-1 ring-gold-400/40' : 'bg-white/[0.04] text-stone-400 hover:text-stone-200'
  }`;

export default function ShopOrnamentPanel({
  items, loading, error, onRetry, rate9k, websiteRate,
  brand, onBrandChange, selectedOrnament, onSelect, onShuffle,
  showPrice, onToggleShowPrice, autoStage, onToggleAutoStage,
  stagingStudio, hasStudioPhoto, onGenerate,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [visible, setVisible] = useState(PAGE);

  const categories = useMemo(() => ['All', ...new Set(items.map((i) => i.category))], [items]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (i) =>
        (brand === 'all' || i.brand === brand) &&
        (category === 'All' || i.category === category) &&
        (!q || i.title.toLowerCase().includes(q))
    );
  }, [items, brand, category, search]);
  const reset = (fn) => (v) => {
    setVisible(PAGE);
    fn(v);
  };

  return (
    <section className="studio-card rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-stone-100">All Ornaments</h2>
          <p className="text-[11px] text-stone-400">Website pieces and your own photos. A new one is picked every day; website pieces show their approximate price.</p>
        </div>
        <button type="button" onClick={onShuffle} disabled={!items.length} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-semibold text-stone-200 hover:border-gold-400/40 disabled:opacity-50">
          <Shuffle className="h-3.5 w-3.5 text-gold-300" /> Next piece
        </button>
      </div>

      {loading && (
        <p className="flex items-center gap-2 py-6 text-xs text-stone-300"><Loader2 className="h-4 w-4 animate-spin" /> Loading ornaments from the website...</p>
      )}
      {error && !loading && (
        <div className="mb-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-100">
          {error}{' '}
          <button type="button" onClick={onRetry} className="font-bold underline">Try again</button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={showPrice} onClick={() => onToggleShowPrice(!showPrice)} className={chip(showPrice)}>
              Price on poster: {showPrice ? 'ON' : 'OFF'}
            </button>
            <button type="button" aria-pressed={autoStage} onClick={() => onToggleAutoStage(!autoStage)} className={`inline-flex items-center gap-1 ${chip(autoStage)}`}>
              <Camera className="h-3 w-3" /> Auto studio photo: {autoStage ? 'ON' : 'OFF'}
            </button>
            <button type="button" disabled={stagingStudio || !selectedOrnament} onClick={onGenerate} className="gold-btn ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-extrabold disabled:opacity-60">
              {stagingStudio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {stagingStudio ? 'Making photo...' : hasStudioPhoto ? 'Make photo again' : 'Make studio photo'}
            </button>
          </div>

          <div className="mb-2 flex gap-1 overflow-x-auto">
            {BRANDS.map((b) => (
              <button key={b.id} type="button" onClick={() => reset(onBrandChange)(b.id)} className={chip(brand === b.id)}>{b.label}</button>
            ))}
          </div>
          <div className="mb-3 flex gap-1 overflow-x-auto pb-1">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => reset(setCategory)(c)} className={chip(category === c)}>{c}</button>
            ))}
          </div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
            <input type="text" value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder={`Search ${items.length} ornaments...`} aria-label="Search website ornaments" className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-xs text-stone-100 outline-none focus:border-gold-400/50" />
          </div>

          <div className="grid max-h-[460px] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
            {filtered.slice(0, visible).map((item) => {
              const selected = selectedOrnament?.id === item.id;
              const { price } = approxPriceToday(item, rate9k, websiteRate);
              return (
                <button key={item.id} type="button" onClick={() => onSelect(item)} aria-pressed={selected} className={`relative overflow-hidden rounded-xl border text-left ${selected ? 'border-gold-400 ring-2 ring-gold-400/35' : 'border-white/10 hover:border-gold-400/40'}`}>
                  <img src={item.thumb_url} alt={item.title} loading="lazy" className="aspect-square w-full bg-white object-contain" />
                  {selected && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-gold-400 p-0.5 text-black"><Check className="h-3.5 w-3.5" /></span>
                  )}
                  <span className="block bg-black/60 px-2 py-1.5">
                    <span className="block truncate text-[11px] font-semibold text-stone-100">{item.title}</span>
                    <span className="block text-[11px] text-gold-200">{price ? `≈ ₹${formatINR(Math.round(price / 10) * 10)}` : ''}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {!filtered.length && <p className="py-6 text-center text-xs text-stone-400">No ornaments match.</p>}
          {filtered.length > visible && (
            <button type="button" onClick={() => setVisible((v) => v + PAGE)} className="mt-3 w-full rounded-xl border border-white/10 py-2 text-xs font-semibold text-stone-300 hover:border-gold-400/40">
              Show more ({filtered.length - visible} left)
            </button>
          )}
        </>
      )}
    </section>
  );
}
