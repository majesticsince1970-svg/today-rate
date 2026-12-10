import { GoogleGenAI, Type } from '@google/genai';
import {
  sanitizeSecret,
  getDeviceGeminiKey,
  getBuildGeminiKey,
  isServerGeminiConfigured,
} from './configStore';
import { fileToBase64, shrinkBase64ForAI } from '../utils/imageProcessing';
import { formatDateDDMMMYYYY } from '../utils/formatters';

export function formatGeminiError(err) {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('SERVICE_DISABLED') && raw.includes('aiplatform.googleapis.com')) {
    const urlMatch = raw.match(/https:\/\/console\.developers\.google\.com\/[^\s"']+/);
    const link = urlMatch ? ` Enable it here: ${urlMatch[0]}` : '';
    return `Your Vertex AI Express key (AQ....) needs Vertex AI API enabled in Google Cloud Console.${link} — OR use a free AIza... key from aistudio.google.com/apikey.`;
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return 'API key not valid. Use a Gemini key (AIza...) from aistudio.google.com/apikey or a Vertex AI Express key (AQ....) with Vertex AI API enabled.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'API key permission denied. Ensure Vertex AI API / Generative Language API is enabled and unrestricted for this key.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'Gemini API rate limit or free-tier quota reached. Wait a moment or check billing/quota.';
  }
  return raw || 'Gemini request failed. Please verify your API key in Settings.';
}

/**
 * Automatically supports BOTH:
 *  - Google AI Studio keys ("AIza...") -> Gemini Developer API
 *  - Vertex AI Express keys ("AQ....") -> Vertex AI v1 Express Mode
 */
export function createGoogleGenAIClient(rawKey) {
  const apiKey = sanitizeSecret(rawKey, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  if (!apiKey) {
    throw new Error(
      'Gemini API Key is not configured. Open Settings (top right) and add your VITE_GEMINI_API_KEY.'
    );
  }
  if (apiKey.startsWith('sb_')) {
    throw new Error(
      'That looks like a Supabase key (sb_...). Please paste a Gemini key (AIza...) or Vertex AI Express key (AQ....).'
    );
  }
  if (apiKey.startsWith('AQ.')) {
    return new GoogleGenAI({ vertexai: true, apiVersion: 'v1', apiKey });
  }
  return new GoogleGenAI({ apiKey });
}

function isKeyProblem(err) {
  const m = err instanceof Error ? err.message : String(err || '');
  return /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|SERVICE_DISABLED|UNAUTHENTICATED|API key expired|not configured|\b40[13]\b/i.test(m);
}

function attachText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => p.text || '').join('');
  return { ...data, text };
}

/**
 * Call Gemini through this app's own server (/api/gemini). The server holds the key,
 * so this works the same on every phone and computer.
 */
async function generateViaServer({ model, contents, config }) {
  // Vercel limits a response to ~4.5 MB, so ask for 1K images through the server.
  let cfg = config;
  if (cfg?.imageConfig?.imageSize === '2K') {
    cfg = { ...cfg, imageConfig: { ...cfg.imageConfig, imageSize: '1K' } };
  }
  let r;
  try {
    r = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, contents, config: cfg }),
    });
  } catch (err) {
    throw new Error(`Could not reach the app server for Gemini: ${err?.message || err}`);
  }
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(`Gemini server route not available (HTTP ${r.status}) — not configured`);
  }
  const data = await r.json();
  if (!r.ok) {
    throw new Error(data?.error?.message || `Gemini request failed (HTTP ${r.status})`);
  }
  return attachText(data);
}

async function generateWithKey(key, request) {
  const ai = createGoogleGenAIClient(key);
  return ai.models.generateContent(request);
}

/**
 * One entry point for every Gemini call in the app.
 *  1. A key pasted in Settings on this device (if any) is tried first.
 *  2. Otherwise — or if that key is rejected — the server proxy is used (key kept in Vercel).
 *  3. Local dev without the server falls back to the build-time VITE_GEMINI_API_KEY.
 */
export async function generateGemini(request) {
  const deviceKey = getDeviceGeminiKey();
  const errors = [];

  if (deviceKey) {
    try {
      return await generateWithKey(deviceKey, request);
    } catch (err) {
      if (!isKeyProblem(err)) throw err;
      errors.push(`Key saved on this device: ${formatGeminiError(err)}`);
    }
  }

  try {
    return await generateViaServer(request);
  } catch (err) {
    if (!isKeyProblem(err)) throw err;
    errors.push(`Server key: ${formatGeminiError(err)}`);
  }

  const buildKey = getBuildGeminiKey();
  if (buildKey && buildKey !== deviceKey) {
    try {
      return await generateWithKey(buildKey, request);
    } catch (err) {
      errors.push(`Build key: ${formatGeminiError(err)}`);
    }
  }

  throw new Error(errors.join(' | ') || 'Gemini API Key is not configured.');
}

export function isGeminiConfigured() {
  return Boolean(getDeviceGeminiKey() || isServerGeminiConfigured() || getBuildGeminiKey());
}

/**
 * Quick 1-click key validator used by the Settings drawer.
 */
export async function testGeminiApiKey(candidateKey) {
  const key = sanitizeSecret(candidateKey, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  if (!key) {
    // No key on this device: test the key stored on the server instead.
    let j;
    try {
      const r = await fetch('/api/gemini?check=1', { cache: 'no-store' });
      j = await r.json();
    } catch {
      throw new Error('Paste a Gemini key here, or add GEMINI_API_KEY in Vercel so every device can use it.');
    }
    if (j.ok) return { ok: true, message: 'Server key works — AI is ready on every device (no key needed on this phone).' };
    throw new Error(j.configured ? `Server key problem: ${formatGeminiError(new Error(j.message))}` : j.message);
  }
  if (key.startsWith('sb_')) {
    throw new Error('That is a Supabase Publishable key (sb_...), not a Gemini/Vertex key.');
  }

  try {
    const ai = createGoogleGenAIClient(key);
    await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Reply with OK',
    });
    const modeLabel = key.startsWith('AQ.') ? 'Vertex AI Express' : 'Google AI Studio';
    return { ok: true, message: `Key verified (${modeLabel})! Connected to Gemini 2.5 Flash.` };
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

/**
 * Module B: Extract structured gold rate data from an association poster (e.g., KGSMA board rate image)
 * using gemini-2.5-flash with Structured JSON Output.
 */
export async function extractGoldRatesFromPoster(file) {
  const original = await fileToBase64(file);
  const { base64, mimeType } = await shrinkBase64ForAI(original.base64, original.mimeType, 1600);

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      date: {
        type: Type.STRING,
        description:
          'Date shown on the gold rate poster formatted strictly as DD-MMM-YYYY in uppercase English (e.g. 26-NOV-2026). If missing, use today.',
      },
      rate_22k_1g: {
        type: Type.NUMBER,
        description:
          '22K (916) gold rate per 1 gram in INR as a pure number without currency symbol or commas.',
      },
      rate_22k_8g: {
        type: Type.NUMBER,
        description:
          '22K (916) gold rate per 8 grams (1 pavan/sovereign) in INR as a pure number. If not explicitly printed, multiply rate_22k_1g by 8.',
      },
      rate_18k_1g: {
        type: Type.NUMBER,
        description: '18K gold rate per 1 gram in INR as a pure number.',
      },
      rate_9k_1g: {
        type: Type.NUMBER,
        description:
          '9K gold rate per 1 gram in INR as a pure number. If not shown on the poster, estimate proportionally as Math.round(rate_22k_1g * (9 / 22)).',
      },
      change_1g: {
        type: Type.NUMBER,
        description:
          'Absolute daily price difference per 1 gram of 22K gold (non-negative number). If the poster only states pavan (8g) change, divide by 8. If unchanged, return 0.',
      },
      trend: {
        type: Type.STRING,
        enum: ['UP', 'DOWN', 'UNCHANGED'],
        description:
          'Direction of 22K gold price movement compared to previous rate: UP (increased / green arrow / + / കൂടി), DOWN (decreased / red arrow / - / കുറഞ്ഞു), or UNCHANGED (no change / മാറ്റമില്ല).',
      },
    },
    required: [
      'date',
      'rate_22k_1g',
      'rate_22k_8g',
      'rate_18k_1g',
      'rate_9k_1g',
      'change_1g',
      'trend',
    ],
  };

  const prompt = `
You are an expert OCR and financial rate parser for Kerala Gold & Silver Merchants Association (KGSMA / All Kerala Gold & Silver Merchants Association) daily board rate posters.

Carefully read this gold rate image (which may contain English and/or Malayalam text, arrows, + or - signs, and rate tables).
Extract:
1. "date": Convert the poster date strictly to DD-MMM-YYYY uppercase (for example: 26-NOV-2026).
2. "rate_22k_1g": 22K (916) gold price for 1 gram (number only).
3. "rate_22k_8g": 22K (916) gold price for 8 grams / 1 Pavan (number only). Verify it equals rate_22k_1g * 8 if not printed explicitly.
4. "rate_18k_1g": 18K gold price for 1 gram (number only).
5. "rate_9k_1g": 9K gold price for 1 gram (number only). If 9K is not listed on the image, compute Math.round(rate_22k_1g * (9 / 22)).
6. "change_1g": Daily change for 1 gram of 22K gold as a positive number (no + or - sign). If only 8g/pavan change is shown (e.g. +480 or -320), divide by 8.
7. "trend": Strictly "UP", "DOWN", or "UNCHANGED". Look carefully at up/down arrows, green/red indicators, +/- symbols, or Malayalam words ("കൂടി" = UP, "കുറഞ്ഞു" = DOWN, "മാറ്റമില്ല" = UNCHANGED).

Return strictly valid JSON matching the schema.
`.trim();

  let response;
  try {
    response = await generateGemini({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.1,
      },
    });
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }

  const text = response?.text;
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try a clearer image.');
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Could not parse structured JSON from Gemini response.');
  }

  const rate22k1g = Math.round(Number(parsed.rate_22k_1g) || 0);
  const rate22k8g = Math.round(Number(parsed.rate_22k_8g) || rate22k1g * 8);
  const rate18k1g = Math.round(Number(parsed.rate_18k_1g) || Math.round(rate22k1g * (18 / 22)));
  const rate9k1g = Math.round(Number(parsed.rate_9k_1g) || Math.round(rate22k1g * (9 / 22)));
  const change1g = Math.abs(Number(parsed.change_1g) || 0);
  const trend = ['UP', 'DOWN', 'UNCHANGED'].includes(String(parsed.trend || '').toUpperCase())
    ? String(parsed.trend).toUpperCase()
    : change1g === 0
      ? 'UNCHANGED'
      : 'UP';

  const date =
    parsed.date && /^\d{1,2}-[A-Z]{3}-\d{4}$/i.test(String(parsed.date).trim())
      ? String(parsed.date).trim().toUpperCase().padStart(11, '0')
      : formatDateDDMMMYYYY();

  return {
    date,
    rate_22k_1g: rate22k1g,
    rate_22k_8g: rate22k8g,
    rate_18k_1g: rate18k1g,
    rate_9k_1g: rate9k1g,
    change_1g: change1g,
    trend,
  };
}

