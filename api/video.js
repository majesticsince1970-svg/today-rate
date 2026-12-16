// Gemini Omni: turns the studio photo into a short video of the ornament turning.
// Same server-held key as /api/gemini.
//
//   POST /api/video { image, mimeType, prompt, loop }  (loop: also end on that picture)
//                                           -> { file } once Google has made the video
//   GET  /api/video?file=ID                      -> { state } (ACTIVE when it can be fetched)
//   GET  /api/video?file=ID&start=N              -> bytes N.. (max 3 MB; total in x-total-size)

import { errorMessage, sameSite, serverKey } from './gemini.js';

export const config = { maxDuration: 300 };

const API = 'https://generativelanguage.googleapis.com/v1beta';
const MODELS = ['gemini-omni-1.2-flash', 'gemini-omni-1.1-flash'];
const CHUNK = 3 * 1024 * 1024; // Vercel limits each answer to about 4.5 MB

async function makeVideo(key, { image, mimeType, prompt, loop }) {
  const picture = { type: 'image', data: image, mime_type: mimeType };
  const body = loop
    ? { input: [picture, picture, { type: 'text', text: prompt }] } // first and last frame
    : {
        input: [picture, { type: 'text', text: prompt }],
        generation_config: { video_config: { task: 'image_to_video' } },
      };
  let last;
  for (const model of MODELS) {
    const r = await fetch(`${API}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model,
        ...body,
        background: false,
        stream: false,
        response_format: { type: 'video', aspect_ratio: '9:16', resolution: '1080p', delivery: 'uri' },
      }),
    });
    const text = await r.text();
    if (r.ok) {
      const content = (JSON.parse(text).steps || [])
        .filter((s) => s.type === 'model_output')
        .flatMap((s) => s.content || []);
      const uri = content.find((c) => c.type === 'video')?.uri;
      const file = uri?.match(/files\/([\w-]+)/)?.[1];
      if (file) return { file, model };
      const said = content.map((c) => c.text || '').join(' ').trim();
      throw new Error(`Gemini did not return a video. ${said}`.trim().slice(0, 400));
    }
    last = errorMessage(text).slice(0, 500);
    if (r.status !== 404) break; // only try the older model when the newer one is gone
  }
  throw new Error(last);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sameSite(req)) {
    res.status(403).json({ error: { message: 'Requests are only accepted from this app.' } });
    return;
  }
  const key = serverKey();
  if (!key) {
    res.status(500).json({ error: { message: 'Gemini API Key is not configured on the server.' } });
    return;
  }
  try {
    if (req.method === 'POST') {
      const { image, mimeType, prompt, loop } = req.body || {};
      if (!image || !prompt || !/^image\/(jpeg|png)$/.test(mimeType || '')) {
        res.status(400).json({ error: { message: 'image, mimeType and prompt are required.' } });
        return;
      }
      res.status(200).json(await makeVideo(key, { image, mimeType, prompt, loop }));
      return;
    }

    const file = String(req.query.file || '');
    if (req.method !== 'GET' || !/^[\w-]+$/.test(file)) {
      res.status(400).json({ error: { message: 'Bad request.' } });
      return;
    }
    const headers = { 'x-goog-api-key': key };
    if (req.query.start === undefined) {
      const r = await fetch(`${API}/files/${file}`, { headers });
      const text = await r.text();
      if (!r.ok) throw new Error(errorMessage(text).slice(0, 300));
      const { state } = JSON.parse(text);
      res.status(200).json({ state });
      return;
    }
    const start = Math.max(0, Number(req.query.start) || 0);
    const r = await fetch(`${API}/files/${file}:download?alt=media`, {
      headers: { ...headers, Range: `bytes=${start}-${start + CHUNK - 1}` },
    });
    if (!r.ok) throw new Error(`Video download failed (${r.status})`);
    let bytes = Buffer.from(await r.arrayBuffer());
    let total = Number(r.headers.get('content-range')?.split('/')[1]);
    if (r.status === 200) {
      total = bytes.length; // Google ignored the range and sent everything
      bytes = bytes.subarray(start, start + CHUNK);
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('x-total-size', String(total));
    res.status(200).send(bytes);
  } catch (err) {
    res.status(502).json({ error: { message: String(err?.message || err) } });
  }
}
