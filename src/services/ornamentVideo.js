import { loadImageForCanvas } from '../utils/imageProcessing';
import { makeStoryFrame } from '../engine/videoRenderer';
import { findDesignChange } from './geminiStudioStaging';

const PROMPT = [
  'One continuous luxury jewellery shot, 10 seconds, locked-off camera. The picture is both the first and the last frame.',
  'The jewellery piece and its small round velvet stand rotate together on a hidden motorised turntable, clearly visible and smooth: first about 50 degrees to the left so we see the side, then back through the front to 50 degrees to the right, then back to the front, where it stops.',
  'As it turns, studio light glides over the metal with bright moving highlights and small natural sparkles.',
  'The piece is a real product: its design, number of parts, stones, enamel and metal colour stay exactly the same in every frame. It is always fully in view, sharp, centred and the same size. The plain backdrop does not change.',
  'No zoom, no scene cuts, no hands, no people, no text, no logos, no music, no dialogue.',
].join('\n');

const api = async (url, options) => {
  const r = await fetch(url, options);
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw new Error(body?.error?.message || `Video server error (${r.status})`);
  }
  return r;
};

async function download(file) {
  for (let i = 0; ; i += 1) {
    const { state } = await (await api(`/api/video?file=${file}`)).json();
    if (state === 'ACTIVE') break;
    if (state === 'FAILED' || i > 40) throw new Error('Google could not finish the video.');
    await new Promise((r) => setTimeout(r, 3000));
  }
  const chunks = [];
  let size = 0;
  let total = Infinity;
  while (size < total) {
    const r = await api(`/api/video?file=${file}&start=${size}`);
    total = Number(r.headers.get('x-total-size'));
    const part = await r.arrayBuffer();
    if (!part.byteLength || !(total > 0)) throw new Error('The video download stopped early.');
    chunks.push(part);
    size += part.byteLength;
  }
  return new Blob(chunks, { type: 'video/mp4' });
}

/** A few frames of the clip as pictures, to check the design against the photo. */
async function sampleFrames(blob, fractions) {
  const mb = await import('mediabunny');
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(blob) });
  const track = await input.getPrimaryVideoTrack();
  const start = await track.getFirstTimestamp();
  const length = (await track.computeDuration()) - start;
  const sink = new mb.CanvasSink(track, { width: 720 });
  const out = [];
  for (const f of fractions) {
    const frame = await sink.getCanvas(start + length * f);
    out.push({ mimeType: 'image/jpeg', base64: frame.canvas.toDataURL('image/jpeg', 0.9).split(',')[1] });
  }
  return out;
}

/** How much a frame differs from the first picture (0-255). Near 0: the piece did not turn. */
async function difference(a, b) {
  const pixels = async ({ base64, mimeType }) => {
    const img = await loadImageForCanvas(`data:${mimeType};base64,${base64}`);
    const canvas = document.createElement('canvas');
    canvas.width = 90;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 90, 160);
    return ctx.getImageData(0, 40, 90, 80).data; // the middle, where the piece is
  };
  const [p, q] = await Promise.all([pixels(a), pixels(b)]);
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += Math.abs(p[i] - q[i]);
  return sum / (p.length / 4);
}

async function film(first, loop) {
  const { file } = await (
    await api('/api/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: first.base64, mimeType: first.mimeType, prompt: PROMPT, loop }),
    })
  ).json();
  const blob = await download(file);
  const frames = await sampleFrames(blob, [0.2, 0.4, 0.6, 0.8, 0.97]);
  const moved = Math.max(...(await Promise.all(frames.map((f) => difference(first, f)))));
  return { blob, frames, turns: moved > 4 };
}

/**
 * Gemini video of the ornament turning, made from its studio photo. Throws when the design
 * changed on the way, so a wrong piece never reaches the video.
 */
export async function generateOrnamentClip(photoUrl, theme) {
  const frame = makeStoryFrame(await loadImageForCanvas(photoUrl), theme);
  const first = { mimeType: 'image/jpeg', base64: frame.toDataURL('image/jpeg', 0.93).split(',')[1] };
  let clip = await film(first, true);
  if (!clip.turns) clip = await film(first, false);
  if (!clip.turns) throw new Error('Gemini sent a video in which the ornament does not turn.');
  const problems = await Promise.all(clip.frames.map((f) => findDesignChange(first, f, true)));
  const problem = problems.find(Boolean);
  if (problem) throw new Error(`Gemini changed the ornament in the video, so it is not used. ${problem}`);
  return clip.blob;
}
