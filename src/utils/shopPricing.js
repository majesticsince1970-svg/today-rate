// Approximate price of a website ornament at TODAY's gold rate.
//
// Vibe9 (9K) website price = (gold + making) + 3% GST, where
//   gold   = weight x 9K rate used on the website
//   making = 60% of gold, but never less than Rs 1,200
// The website price may have been set at an older rate, so we work back to the gold weight
// and price it again at today's rate. Diamond pieces (Swa) keep the website price.

export const GST = 0.03;
export const MAKING_RATE = 0.6;
export const MIN_MAKING = 1200;

// Plain-gold pieces whose exact weight (g) is known: they tell us which 9K rate the website
// prices are currently based on.
const RATE_ANCHORS = {
  '9k-gold-celeste-ring': 1.0,
  '9k-gold-persephone-ring': 1.0,
  '9k-gold-isabella-ring': 1.1,
  '9k-gold-aurora-ring': 0.9,
  '9k-gold-ophelia-ring': 1.2,
  '9k-gold-penelope-ring': 0.75,
  '9k-gold-seraphina-anklet': 3.3,
};

const makingFor = (gold) => Math.max(gold * MAKING_RATE, MIN_MAKING);

export function goldValueFromPrice(price) {
  const beforeTax = price / (1 + GST);
  const atPercent = beforeTax / (1 + MAKING_RATE);
  return atPercent * MAKING_RATE >= MIN_MAKING ? atPercent : beforeTax - MIN_MAKING;
}

export function detectWebsiteRate(products) {
  const rates = products
    .filter((p) => RATE_ANCHORS[p.handle])
    .map((p) => goldValueFromPrice(p.price) / RATE_ANCHORS[p.handle])
    .sort((a, b) => a - b);
  return rates.length ? rates[Math.floor(rates.length / 2)] : 0;
}

/** Returns { price, weight } - weight is null when it is not known. */
export function approxPriceToday(item, rate9k, websiteRate) {
  if (item.brand !== 'vibe9') return { price: item.price || null, weight: null };
  const today = Number(rate9k);
  if (!(today > 0) || !(websiteRate > 0)) return { price: null, weight: null };
  const weight = goldValueFromPrice(item.price) / websiteRate;
  if (!(weight > 0)) return { price: null, weight: null };
  const gold = weight * today;
  return { price: (gold + makingFor(gold)) * (1 + GST), weight };
}

export function categoryFromTitle(title) {
  const t = String(title || '').toLowerCase();
  if (/nose\s*pin|nosepin/.test(t)) return 'Nose Pin';
  if (/ear\s*ring|earring|stud|jhumka/.test(t)) return 'Earrings';
  if (/necklace|haar|mala/.test(t)) return 'Necklace';
  if (/pendant|locket/.test(t)) return 'Pendant';
  if (/bracelet/.test(t)) return 'Bracelet';
  if (/bangle|kada/.test(t)) return 'Bangle';
  if (/anklet/.test(t)) return 'Anklet';
  if (/chain/.test(t)) return 'Chain';
  if (/\bring\b/.test(t)) return 'Ring';
  return 'Other';
}

/** Design number at the start of a Swa title: "21286RG Diamond Ring" -> "21286RG" */
export function designNumber(item) {
  return (item.brand === 'swa' && item.title.match(/^\S*\d\S*/)?.[0]) || '';
}

/** "21286RG Diamond Ring" -> "Swa Diamond Ring"; Vibe9 titles are already clean. */
export function posterName(item) {
  if (item.brand !== 'swa') return item.title;
  const clean = item.title.replace(/^\S*\d\S*\s+/, '').trim() || 'Diamond Jewellery';
  return /^swa/i.test(clean) ? clean : `Swa ${clean}`;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A new piece every day, in a fixed mixed order, with no repeats until all have had a turn. */
export function pickShopItemForDay(items, date = new Date(), skip = 0) {
  if (!items.length) return null;
  const mixed = [...items].sort((a, b) => hash(a.id) - hash(b.id) || (a.id < b.id ? -1 : 1));
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return mixed[(day + skip) % mixed.length];
}
