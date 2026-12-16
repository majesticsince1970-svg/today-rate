import { categoryFromTitle, designNumber, detectWebsiteRate, posterName } from '../utils/shopPricing';

const sized = (url, width) => `${url}${url.includes('?') ? '&' : '?'}width=${width}`;

/** Ornaments listed on majesticjewellers.com, in the same shape as the app's own gallery items. */
export async function fetchShopOrnaments() {
  const r = await fetch('/api/shopify');
  const type = r.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw new Error('Website ornaments are not available here.');
  const body = await r.json();
  if (!r.ok) throw new Error(`Could not load website ornaments: ${body.error || r.status}`);
  const items = body.products.map((p) => ({
    ...p,
    id: `shop-${p.id}`,
    isShop: true,
    name: posterName(p),
    code: designNumber(p),
    category: categoryFromTitle(p.title),
    image_url: sized(p.image, 1600),
    thumb_url: sized(p.image, 300),
  }));
  return { items, websiteRate: detectWebsiteRate(body.products) };
}
