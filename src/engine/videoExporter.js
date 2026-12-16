import { ORNAMENT_SECONDS, VIDEO_SECONDS, ensureCanvasFontsLoaded, renderVideoFrame } from './videoRenderer';
import { renderStaticPosterFrame } from './posterRenderer';
import { sanitizeDateForFilename } from '../utils/formatters';

/** Poster as a 1080x1920 picture. */
export async function exportStaticPoster({ format = 'png', rateData, ...scene }) {
  await ensureCanvasFontsLoaded();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  renderStaticPosterFrame(canvas.getContext('2d', { alpha: false }), { width: 1080, height: 1920, rateData, ...scene });
  const isJpg = format === 'jpg';
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('The poster picture could not be made.'))),
      isJpg ? 'image/jpeg' : 'image/png',
      0.96
    );
  });
  const extension = isJpg ? 'jpg' : 'png';
  return {
    id: 'poster',
    blob,
    url: URL.createObjectURL(blob),
    extension,
    filename: `Majestic-Today-Rate-${sanitizeDateForFilename(rateData.date)}.${extension}`,
    sizeBytes: blob.size,
  };
}

let logoPromise = null;
/** Loads the 3D logo once; resolves to null on devices without 3D graphics. */
export function loadLogo3D() {
  if (!logoPromise) {
    logoPromise = import('./logo3d')
      .then((m) => m.createLogo3D())
      .catch((err) => {
        console.warn('[3D logo]', err);
        return null;
      });
  }
  return logoPromise;
}

async function decodeJingle(audioUrl) {
  const bytes = await (await fetch(audioUrl)).arrayBuffer();
  const source = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes);
  const offline = new OfflineAudioContext(2, 48000 * VIDEO_SECONDS, 48000);
  const node = offline.createBufferSource();
  node.buffer = source;
  node.loop = source.duration < VIDEO_SECONDS;
  const gain = offline.createGain();
  gain.gain.setValueAtTime(0.01, 0);
  gain.gain.linearRampToValueAtTime(0.85, 0.5);
  gain.gain.setValueAtTime(0.85, VIDEO_SECONDS - 1.2);
  gain.gain.linearRampToValueAtTime(0.001, VIDEO_SECONDS);
  node.connect(gain).connect(offline.destination);
  node.start();
  return offline.startRendering();
}

/**
 * Makes one MP4. Every frame is drawn and encoded in turn, not recorded live, so the video is
 * equally smooth and sharp on a slow phone.
 */
export async function exportVideo({ formatSpec, rateData, clipBlob, fps = 30, audioUrl = '', onProgress, ...scene }) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser cannot make videos. Please update iOS / the browser, or use Chrome on the computer.');
  }
  const mb = await import('mediabunny');
  const { width, height } = formatSpec;
  await ensureCanvasFontsLoaded();
  const logo3d = await loadLogo3D();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new mb.BufferTarget(),
  });
  const video = new mb.CanvasSource(canvas, { codec: 'avc', bitrate: 14_000_000, keyFrameInterval: 1 });
  output.addVideoTrack(video, { frameRate: fps });

  let audio = null;
  let jingle = null;
  if (audioUrl) {
    jingle = await decodeJingle(audioUrl);
    if (!(await mb.canEncodeAudio('aac'))) {
      (await import('@mediabunny/aac-encoder')).registerAacEncoder();
    }
    audio = new mb.AudioBufferSource({ codec: 'aac', bitrate: 192_000 });
    output.addAudioTrack(audio);
  }
  await output.start();
  if (audio) {
    await audio.add(jingle);
    audio.close();
  }

  const total = Math.round(VIDEO_SECONDS * fps);
  let clipFrames = null;
  let input = null;
  if (clipBlob) {
    input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(clipBlob) });
    const track = await input.getPrimaryVideoTrack();
    const start = await track.getFirstTimestamp();
    const length = (await track.computeDuration()) - start;
    const speed = Math.min(1, (length - 0.05) / ORNAMENT_SECONDS);
    const times = Array.from({ length: total }, (_, i) => start + Math.min(i / fps, ORNAMENT_SECONDS) * speed);
    clipFrames = new mb.CanvasSink(track, { poolSize: 2 }).canvasesAtTimestamps(times);
  }

  let frame = scene.frame;
  for (let i = 0; i < total; i += 1) {
    if (clipFrames) {
      const { value } = await clipFrames.next();
      if (value) frame = value.canvas;
    }
    renderVideoFrame(ctx, { ...scene, width, height, rateData, logo3d, frame, time: i / fps });
    await video.add(i / fps, 1 / fps);
    if (i % 5 === 0) {
      onProgress?.(Math.round((i / total) * 100));
      await new Promise((r) => setTimeout(r)); // keep the page responsive
    }
  }
  await clipFrames?.return?.();
  input?.dispose?.();
  video.close();
  await output.finalize();

  const blob = new Blob([output.target.buffer], { type: 'video/mp4' });
  return {
    id: formatSpec.id,
    blob,
    url: URL.createObjectURL(blob),
    extension: 'mp4',
    filename: `${formatSpec.filenamePrefix}-${sanitizeDateForFilename(rateData.date)}.mp4`,
    sizeBytes: blob.size,
    hasAudio: Boolean(audio),
  };
}

export function triggerFileDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
