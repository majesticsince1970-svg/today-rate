const STORAGE_KEY = 'majestic_today_rate_config_v1';

/**
 * Strip accidental quotes, env-var prefixes (e.g. "VITE_GEMINI_API_KEY="),
 * and internal spaces/newlines that frequently happen when copy-pasting keys.
 */
export function sanitizeSecret(raw, prefixHints = []) {
  let s = String(raw ?? '').trim();
  for (const prefix of prefixHints) {
    const re = new RegExp(`^${prefix}\\s*=\\s*`, 'i');
    s = s.replace(re, '');
  }
  s = s.replace(/^["'`]+|["'`]+$/g, '');
  s = s.replace(/\s+/g, '');
  return s;
}

export function getAppConfig() {
  let saved = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }

  return {
    // Only the key pasted on THIS device. Leave empty to use the key stored on the server.
    geminiApiKey: sanitizeSecret(saved.geminiApiKey, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']) || '',
    supabaseUrl:
      sanitizeSecret(saved.supabaseUrl, ['VITE_SUPABASE_URL', 'SUPABASE_URL']) ||
      sanitizeSecret(import.meta.env.VITE_SUPABASE_URL, ['VITE_SUPABASE_URL', 'SUPABASE_URL']) ||
      '',
    supabaseAnonKey:
      sanitizeSecret(saved.supabaseAnonKey, ['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']) ||
      sanitizeSecret(import.meta.env.VITE_SUPABASE_ANON_KEY, ['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']) ||
      '',
    exportFps: Number(saved.exportFps) === 60 ? 60 : 30,
    autoPickRandom: Boolean(saved.autoPickRandom),
    ornamentSource: saved.ornamentSource === 'mine' ? 'mine' : 'shop',
    shopBrand: ['vibe9', 'swa', 'mine'].includes(saved.shopBrand) ? saved.shopBrand : 'all',
    aiOrnamentVideo: saved.aiOrnamentVideo === true, // costs about $1 per new piece
    showItemPrice: saved.showItemPrice !== false,
  };
}

export function saveAppConfig(partial) {
  let existing = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch {
    existing = {};
  }

  const cleaned = { ...partial };
  if ('geminiApiKey' in cleaned) {
    cleaned.geminiApiKey = sanitizeSecret(cleaned.geminiApiKey, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  }
  if ('supabaseUrl' in cleaned) {
    cleaned.supabaseUrl = sanitizeSecret(cleaned.supabaseUrl, ['VITE_SUPABASE_URL', 'SUPABASE_URL']);
  }
  if ('supabaseAnonKey' in cleaned) {
    cleaned.supabaseAnonKey = sanitizeSecret(cleaned.supabaseAnonKey, ['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']);
  }

  const next = { ...existing, ...cleaned };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return getAppConfig();
}

/** Gemini key saved by hand in Settings on THIS device only (not the build-time env key). */
export function getDeviceGeminiKey() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const k = sanitizeSecret(saved.geminiApiKey, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
    return k && !k.includes('your_gemini_api_key') ? k : '';
  } catch {
    return '';
  }
}

/** Gemini key baked in at build time (only used when the server proxy is unreachable, e.g. local dev). */
export function getBuildGeminiKey() {
  const k = sanitizeSecret(import.meta.env.VITE_GEMINI_API_KEY, ['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  return k && !k.includes('your_gemini_api_key') ? k : '';
}

let serverGeminiConfigured = null; // null = unknown yet

/** Ask the app's own server whether it holds a Gemini key (the key itself never leaves the server). */
export async function refreshServerGeminiStatus() {
  try {
    const r = await fetch('/api/gemini', { cache: 'no-store' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !ct.includes('application/json')) {
      serverGeminiConfigured = false;
    } else {
      const j = await r.json();
      serverGeminiConfigured = Boolean(j.configured);
    }
  } catch {
    serverGeminiConfigured = false;
  }
  return serverGeminiConfigured;
}

export function isServerGeminiConfigured() {
  return serverGeminiConfigured === true;
}

export function clearAppConfigOverrides() {
  localStorage.removeItem(STORAGE_KEY);
  return getAppConfig();
}
