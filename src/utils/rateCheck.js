/**
 * Catches a misread association poster before it becomes a public post.
 * Returns a sentence saying what looks wrong, or ''.
 */
export function rateProblem(rates, lastSaved) {
  const g22 = Number(rates.rate_22k_1g);
  const g18 = Number(rates.rate_18k_1g);
  const g9 = Number(rates.rate_9k_1g);
  if (!(g22 > 0 && g18 > 0 && g9 > 0)) return 'A rate is missing.';
  if (Math.abs(Number(rates.rate_22k_8g) - g22 * 8) > 8) return '8 gram is not 8 times 1 gram.';
  // Usual ratios: 18K is about 82% and 9K about 41% of 22K
  if (g18 / g22 < 0.78 || g18 / g22 > 0.86 || g9 / g22 < 0.38 || g9 / g22 > 0.45) {
    return '22K, 18K and 9K do not fit together.';
  }
  const before = Number(lastSaved?.rate_22k_1g);
  if (before > 0 && Math.abs(g22 - before) / before > 0.08) {
    return `22K differs a lot from the last saved rate (₹${before}).`;
  }
  return '';
}
