import React, { useRef, useState } from 'react';
import {
  Palette,
  Music,
  Image as ImageIcon,
  Upload,
  Trash2,
  Check,
  Sun,
  Moon,
} from 'lucide-react';
import { COLOR_THEMES, WEEKDAY_NAMES } from '../constants/themes';

export default function ThemeAndBrandPanel({
  activeTheme,
  setActiveTheme,
  dailyTheme,
  brandAssets,
  onUploadLogo,
  onUploadAudio,
  onRemoveAudio,
  uploadingBrand,
}) {
  const logoInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const [showPicker, setShowPicker] = useState(false);
  const isDaily = dailyTheme && activeTheme.id === dailyTheme.id;
  const todayName = WEEKDAY_NAMES[new Date().getDay()];

  const darkThemes = COLOR_THEMES.filter((t) => t.mode === 'dark');
  const lightThemes = COLOR_THEMES.filter((t) => t.mode === 'light');

  const renderSwatchBtn = (theme) => {
    const selected = activeTheme.id === theme.id;
    return (
      <button
        key={theme.id}
        type="button"
        onClick={() => {
          setActiveTheme(theme);
          setShowPicker(false);
        }}
        className={`group relative flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
          selected
            ? 'border-gold-400 bg-gold-500/12 ring-1 ring-gold-400/40'
            : 'border-white/10 bg-black/30 hover:border-gold-400/35'
        }`}
      >
        <span
          className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold-300/35 shadow-inner"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${theme.swatch[0]}, ${theme.swatch[1]} 60%, ${theme.swatch[2]})`,
          }}
        >
          {selected && (
            <Check
              className={`h-3.5 w-3.5 stroke-[3] ${
                theme.mode === 'light' ? 'text-[#4A0E17]' : 'text-gold-100'
              }`}
            />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold text-stone-100">{theme.name}</p>
          <p className="font-mono text-[9px] text-stone-400">{theme.primary}</p>
        </div>
      </button>
    );
  };

  return (
    <section className="studio-card rounded-2xl p-4 sm:p-5">
      <div className="mb-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-400">
          Step 2 • Colour &amp; Music
        </span>
        <h2 className="font-serif text-lg font-bold text-stone-100">Today&apos;s Colour</h2>
      </div>

      {/* Today's colour (automatic, changes every day) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-gold-400/25 bg-black/35 p-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="h-11 w-11 shrink-0 rounded-xl border border-gold-300/40 shadow-inner"
            style={{
              background: `radial-gradient(circle at 35% 30%, ${activeTheme.swatch[0]}, ${activeTheme.swatch[1]} 60%, ${activeTheme.swatch[2]})`,
            }}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-stone-100">{activeTheme.name}</p>
            <p className="truncate text-[11px] text-stone-400">
              {isDaily ? `Auto • ${todayName}` : 'Changed by hand'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="button"
            onClick={() => setShowPicker((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-gold-400/30 bg-gold-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-gold-200 hover:bg-gold-500/20"
          >
            <Palette className="h-3 w-3" />
            {showPicker ? 'Close' : 'Change colour'}
          </button>
          {!isDaily && dailyTheme && (
            <button
              type="button"
              onClick={() => setActiveTheme(dailyTheme)}
              className="text-[10px] font-semibold text-stone-400 underline hover:text-stone-200"
            >
              Back to automatic
            </button>
          )}
        </div>
      </div>

      {showPicker && (
        <div className="mt-3 space-y-3">
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-stone-300">
              <Moon className="h-3.5 w-3.5 text-gold-300" />
              <span>Dark colours</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{darkThemes.map(renderSwatchBtn)}</div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-stone-300">
              <Sun className="h-3.5 w-3.5 text-gold-300" />
              <span>Light colours</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{lightThemes.map(renderSwatchBtn)}</div>
          </div>
        </div>
      )}

      {/* Quick Brand Logo & Background MP3 Jingle Controls */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 ">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 p-2.5">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.m4a"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) onUploadAudio(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gold-400/25 bg-black/60 text-gold-300">
              <Music className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-stone-100">Video MP3 Jingle</p>
              <p className="truncate text-[10px] text-stone-400">
                {brandAssets.audioName || 'Optional 10s background audio'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {brandAssets.audioUrl && (
              <button
                type="button"
                onClick={onRemoveAudio}
                title="Remove jingle"
                className="rounded-lg border border-white/10 p-1.5 text-stone-400 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={uploadingBrand}
              onClick={() => audioInputRef.current?.click()}
              className="rounded-lg border border-gold-400/30 bg-gold-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-gold-200 hover:bg-gold-500/20 disabled:opacity-50"
            >
              {brandAssets.audioUrl ? 'Change' : 'Upload MP3'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
