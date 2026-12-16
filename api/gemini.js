// Server-side Gemini proxy.
//
// The Gemini key stays on the server (Vercel → Settings → Environment Variables:
// GEMINI_API_KEY, or the existing VITE_GEMINI_API_KEY). Every device — phone, tablet,
// computer — sends its request here, so nobody has to paste the key on each device and
// the key is never sent to the browser.
//
//   POST /api/gemini  { model, contents, config }  -> Gemini generateContent JSON
//   GET  /api/gemini?check=1                      -> { ok, message } (key health check)

export const config = { maxDuration: 120 };

const ALLOWED_MODELS = new Set([
  // text / poster reading
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash',
  // image (AI studio ornament photos)
  'gemini-3-pro-image',
  'gemini-3-pro-image-preview',
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
]);

function clean(raw) {
  return String(raw || '')
    .trim()
    .replace(/^(VITE_)?GEMINI_API_KEY\s*=\s*/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, '');
}

export function serverKey() {
  return clean(process.env.GEMINI_API_KEY) || clean(process.env.VITE_GEMINI_API_KEY);
}

export function sameSite(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const origin = req.headers.origin || req.headers.referer || '';
  if (!origin) return true; // same-origin GET requests may omit it
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const GEMINI_API_URL = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const VERTEX_URL = (model) =>
  `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`;

// Google AI Studio keys can start with "AIza..." or the newer "AQ...." format, and
// Vertex AI Express keys also start with "AQ.". Try the Gemini API first, and only
// fall back to Vertex AI if Google says the key does not belong there.
async function callGemini(key, model, contents, generationConfig) {
  const body = { contents };
  if (generationConfig && Object.keys(generationConfig).length) body.generationConfig = generationConfig;
  const send = (url) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });

  const first = await send(GEMINI_API_URL(model));
  if (first.ok || !key.startsWith('AQ.') || ![400, 401, 403].includes(first.status)) return first;
  const firstText = await first.text();
  const second = await send(VERTEX_URL(model));
  if (second.ok) return second;
  // Both failed: report the Gemini API error (the usual home of AI Studio keys).
  return new Response(firstText, { status: first.status, headers: { 'Content-Type': 'application/json' } });
}

// Image models also send drafts and very large "thought" data. Keep only the finished picture
// and text: a 2K photo is then ~3 MB instead of ~8 MB, inside Vercel's response limit.
export function trimImageResponse(text) {
  const j = JSON.parse(text);
  const candidates = (j.candidates || []).map((c) => {
    const parts = (c.content?.parts || []).filter((p) => !p.thought);
    const image = parts.filter((p) => p.inlineData).pop();
    const words = parts.filter((p) => p.text).map((p) => ({ text: p.text }));
    const kept = image ? [...words, { inlineData: image.inlineData }] : words;
    return { finishReason: c.finishReason, content: { role: 'model', parts: kept } };
  });
  return JSON.stringify({ candidates });
}

export function errorMessage(text) {
  try {
    const j = JSON.parse(text);
    const e = j?.error || {};
    return [e.status, e.message].filter(Boolean).join(': ') || text;
  } catch {
    return text;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (!sameSite(req)) {
    res.status(403).json({ error: { message: 'Requests are only accepted from this app.' } });
    return;
  }

  const key = serverKey();

  if (req.method === 'GET') {
    if (!key) {
      res.status(200).json({ ok: false, configured: false, message: 'No Gemini key is set in Vercel environment variables.' });
      return;
    }
    if (req.query?.models) {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
        headers: { 'x-goog-api-key': key },
      });
      const j = await r.json().catch(() => ({}));
      const names = (j.models || [])
        .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map((m) => m.name.replace('models/', ''));
      res.status(200).json({ ok: r.ok, models: names, error: j.error?.message });
      return;
    }
    if (!req.query?.check) {
      res.status(200).json({ ok: true, configured: true });
      return;
    }
    const r = await callGemini(key, 'gemini-3.5-flash', [{ role: 'user', parts: [{ text: 'Reply with OK' }] }]);
    const text = await r.text();
    res.status(200).json(
      r.ok
        ? { ok: true, configured: true, message: 'Server Gemini key works.' }
        : { ok: false, configured: true, status: r.status, message: errorMessage(text).slice(0, 500) }
    );
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Method not allowed' } });
    return;
  }

  if (!key) {
    res.status(500).json({
      error: { message: 'Gemini API Key is not configured on the server. Add GEMINI_API_KEY in Vercel → Settings → Environment Variables.' },
    });
    return;
  }

  const { model, contents, config: generationConfig } = req.body || {};
  if (!ALLOWED_MODELS.has(model)) {
    res.status(400).json({ error: { message: `Model not allowed: ${model}` } });
    return;
  }

  try {
    const r = await callGemini(key, model, contents, generationConfig);
    const text = await r.text();
    if (!r.ok) {
      res.status(r.status).json({ error: { message: errorMessage(text).slice(0, 800) } });
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(model.includes('image') ? trimImageResponse(text) : text);
  } catch (err) {
    res.status(502).json({ error: { message: String(err?.message || err) } });
  }
}
