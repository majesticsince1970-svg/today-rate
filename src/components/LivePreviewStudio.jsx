import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Monitor, Pause, Play, RotateCcw, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { VIDEO_FORMATS } from '../constants/themes';
import {
  ORNAMENT_SECONDS,
  VIDEO_SECONDS,
  ensureCanvasFontsLoaded,
  makeStoryFrame,
  renderVideoFrame,
} from '../engine/videoRenderer';
import { loadLogo3D } from '../engine/videoExporter';
import PosterCanvas from './PosterCanvas';

const VIEWS = [
  { key: 'poster', label: 'Poster', icon: ImageIcon },
  { key: 'reel', label: 'Story video', icon: Smartphone },
  { key: 'landscape', label: 'TV video', icon: Monitor },
];
const MOMENTS = [
  { t: 2, label: 'Ornament' },
  { t: 8.6, label: 'Rates' },
  { t: 14.4, label: 'Logo' },
];

export default function LivePreviewStudio({ theme, rateData, ornamentImage, logoImage, isAiStaged, stagingStudio, audioUrl, clipUrl }) {
  const [view, setView] = useState('poster');
  const [time, setTime] = useState(8.6);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [logo3d, setLogo3d] = useState(null);
  const [tick, setTick] = useState(0); // redraw when fonts or a video frame arrive
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const clipRef = useRef(null);
  const timeRef = useRef(time);
  timeRef.current = time;

  const format = VIDEO_FORMATS.find((f) => f.id === view);
  const still = useMemo(() => (ornamentImage ? makeStoryFrame(ornamentImage, theme) : null), [ornamentImage, theme]);

  useEffect(() => {
    ensureCanvasFontsLoaded().then(() => setTick((n) => n + 1));
  }, []);
  useEffect(() => {
    if (format && !logo3d) loadLogo3D().then((draw) => draw && setLogo3d(() => draw));
  }, [format, logo3d]);

  // Keep the Gemini clip in step with the preview time
  const clipTime = (clip, t) =>
    Math.min(t, ORNAMENT_SECONDS) * Math.min(1, (clip.duration - 0.05) / ORNAMENT_SECONDS);
  const syncClip = () => {
    const clip = clipRef.current;
    if (clip?.duration && !playing) clip.currentTime = clipTime(clip, timeRef.current);
  };
  useEffect(syncClip, [time, playing, clipUrl, view]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!playing) return undefined;
    const clip = clipRef.current;
    const from = timeRef.current >= VIDEO_SECONDS - 0.05 ? 0 : timeRef.current;
    const began = performance.now();
    if (clip?.duration) {
      clip.currentTime = clipTime(clip, from);
      clip.playbackRate = Math.min(1, clip.duration / ORNAMENT_SECONDS);
      clip.play().catch(() => {});
    }
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
    let raf = requestAnimationFrame(function step(now) {
      const t = from + (now - began) / 1000;
      if (t >= VIDEO_SECONDS) {
        setTime(VIDEO_SECONDS);
        setPlaying(false);
        return;
      }
      setTime(t);
      raf = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(raf);
      clip?.pause();
      audioRef.current?.pause();
    };
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !format) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    const clip = clipRef.current;
    ctx.setTransform(canvas.width / format.width, 0, 0, canvas.height / format.height, 0, 0);
    renderVideoFrame(ctx, {
      width: format.width,
      height: format.height,
      time,
      theme,
      rateData,
      logoImage,
      logo3d,
      frame: clipUrl && clip?.readyState >= 2 ? clip : still,
    });
  }, [format, time, theme, rateData, logoImage, logo3d, still, clipUrl, tick]);

  const jump = (t) => {
    setPlaying(false);
    setTime(t);
  };

  return (
    <section className="studio-card flex flex-col rounded-2xl p-4 sm:p-5">
      {audioUrl && <audio ref={audioRef} src={audioUrl} preload="auto" muted={muted} />}
      {clipUrl && (
        <video
          ref={clipRef}
          src={clipUrl}
          muted
          playsInline
          preload="auto"
          className="pointer-events-none absolute h-px w-px opacity-0"
          onLoadedData={() => {
            syncClip();
            setTick((n) => n + 1);
          }}
          onSeeked={() => setTick((n) => n + 1)}
        />
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-bold text-stone-100">Preview</h2>
        <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/40 p-1 sm:w-auto">
          {VIEWS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => {
                setPlaying(false);
                setView(key);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                view === key ? 'bg-gold-400/20 text-gold-100 ring-1 ring-gold-400/40' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div key={view === 'poster' ? `poster-${tick > 0}` : view} className="relative rounded-2xl border border-white/5 bg-[#07080B] p-3 sm:p-4">
        {stagingStudio && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-black/75 p-6 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold-400/25 border-t-gold-300" />
            <p className="mt-3 font-serif text-base font-bold text-gold-100">Making the studio photo...</p>
            <p className="mt-1 text-xs text-stone-300">Gemini also checks that the design has not changed. About 1 minute.</p>
          </div>
        )}
        {format ? (
          <canvas
            ref={canvasRef}
            width={format.width / 1.5}
            height={format.height / 1.5}
            className={`mx-auto block h-auto w-full rounded-xl ${format.id === 'reel' ? 'max-w-[380px]' : 'max-w-[960px]'}`}
          />
        ) : (
          <div className="mx-auto max-w-[380px]">
            <PosterCanvas theme={theme} rateData={rateData} ornamentImage={ornamentImage} logoImage={logoImage} isAiStaged={isAiStaged} />
          </div>
        )}
      </div>

      {format && (
        <div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setPlaying((p) => !p)} className="gold-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold">
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                jump(0);
                setTimeout(() => setPlaying(true), 60);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-stone-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> From start
            </button>
            {audioUrl && (
              <button type="button" aria-label={muted ? 'Sound on' : 'Sound off'} onClick={() => setMuted((m) => !m)} className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-gold-300">
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            )}
            {MOMENTS.map((m) => (
              <button key={m.label} type="button" onClick={() => jump(m.t)} className="rounded px-1.5 py-1 text-[11px] text-stone-400 hover:text-gold-200">
                {m.label}
              </button>
            ))}
            <span className="ml-auto font-mono text-xs font-bold text-gold-200">{time.toFixed(1)}s / {VIDEO_SECONDS}s</span>
          </div>
          <input type="range" aria-label="Video position" min="0" max={VIDEO_SECONDS} step="0.05" value={time} onChange={(e) => jump(Number(e.target.value))} className="mt-2.5 h-1.5 w-full cursor-pointer accent-gold-400" />
        </div>
      )}
    </section>
  );
}
