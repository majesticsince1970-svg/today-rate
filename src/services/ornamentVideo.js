import { loadImageForCanvas } from '../utils/imageProcessing';
import { makeStoryFrame } from '../engine/videoRenderer';
import { findDesignChange } from './geminiStudioStaging';

const PROMPT = [
  'Animate this photo into one calm luxury jewellery shot. The photo is the first frame.',
  'The jewellery piece and its small velvet stand turn together, slowly and smoothly, like on a display turntable: about 35 degrees to one side, then back through the front to 35 degrees to the other side, then back to the front. The camera stays still. The soft studio light glides over the metal, giving gentle moving highlights and small natural sparkles on the stones.',
  'The piece is a real product. Its design must stay exactly the same in every frame: same shape, number of parts, stones, enamel colours and metal colour. Nothing is added, removed, bent, opened or melted.',
  'The piece stays fully in view, sharp and the same size, in the centre. The background stays the same plain colour.',
  'Single unbroken shot of 8 seconds, no scene cuts, no zoom, no hands, no people, no text, no logos, no music, no dialogue.',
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

/**
 * Gemini video of the ornament turning, made from its studio photo. Throws when the design
 * changed on the way, so a wrong piece never reaches the video.
 */
export async function generateOrnamentClip(photoUrl, theme) {
  const frame = makeStoryFrame(await loadImageForCanvas(photoUrl), theme);
  const first = { mimeType: 'image/jpeg', base64: frame.toDataURL('image/jpeg', 0.93).split(',')[1] };
  const { file } = await (
    await api('/api/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: first.base64, mimeType: first.mimeType, prompt: PROMPT }),
    })
  ).json();
  const blob = await download(file);
  const problems = await Promise.all((await sampleFrames(blob, [0.25, 0.5, 0.75, 0.97])).map((f) => findDesignChange(first, f)));
  const problem = problems.find(Boolean);
  if (problem) throw new Error(`Gemini changed the ornament in the video, so it is not used. ${problem}`);
  return blob;
}
