// Public product list of the Majestic website (Shopify), trimmed for the poster app.
//
//   GET /api/shopify  -> { products: [{ id, handle, title, brand, price, image }] }
//
// Uses the website's public products.json, so no Shopify key is needed. Cached for an hour
// so opening the app on many phones does not hit the website again and again.

export const config = { maxDuration: 60 };

const STORE = 'https://majesticjewellers.com';
const PAGE_SIZE = 250;
const MAX_PAGES = 20;

export function slimProduct(p) {
  const prices = (p.variants || []).map((v) => Number(v.price)).filter((n) => n > 0);
  const image = p.images?.[0]?.src;
  if (!prices.length || !image) return null;
  return {
    id: String(p.id),
    handle: p.handle,
    title: p.title,
    brand: /vibe\s*9/i.test(p.vendor) ? 'vibe9' : /swa/i.test(p.vendor) ? 'swa' : 'other',
    price: Math.min(...prices),
    image,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const products = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const r = await fetch(`${STORE}/products.json?limit=${PAGE_SIZE}&page=${page}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'MajesticTodayRate/1.0' },
      });
      // Never return (and cache) half a list.
      if (!r.ok) throw new Error(`Website answered ${r.status} on page ${page}`);
      const batch = (await r.json()).products || [];
      products.push(...batch.map(slimProduct).filter(Boolean));
      if (batch.length < PAGE_SIZE) break;
    }
    if (!products.length) throw new Error('Website returned no products');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ products });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(err?.message || err) });
  }
}
