import { formatINR } from '../utils/formatters';

const FONT = '"Plus Jakarta Sans", sans-serif';

/**
 * Where the tag goes on the poster photo: necklaces and pendants reach the upper left corner,
 * so there it sits lower down, beside the neck; every other piece leaves the top corner free.
 */
export const tagTop = (item) => (/necklace|pendant|chain|bridal/i.test(item?.category || '') ? 800 : 190);

/**
 * Small tag about the ornament, at the side of the photo and well away from the gold rates:
 * name, design number / weight, approximate price. `x`,`y` is its top-left corner.
 */
export function drawItemTag(ctx, item, { x, y, theme, alpha = 1, scale = 1 }) {
  if (!item || !(item.price > 0) || alpha <= 0.01) return;
  const isLight = theme.mode === 'light';
  const s = (n) => n * scale;
  const details = [item.code && `No. ${item.code}`, item.weight && `${item.weight.toFixed(2)} g`]
    .filter(Boolean)
    .join('  •  ');
  const lines = [
    { text: item.name, font: `700 ${s(23)}px ${FONT}`, h: s(32), strong: true },
    details && { text: details, font: `500 ${s(20)}px ${FONT}`, h: s(30) },
    { text: 'Approx. price', font: `500 ${s(18)}px ${FONT}`, h: s(30) },
    { text: `₹${formatINR(Math.round(item.price / 10) * 10)}`, font: `800 ${s(32)}px ${FONT}`, h: s(38), price: true },
  ].filter(Boolean);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const pad = s(18);
  const width = Math.max(...lines.map((l) => {
    ctx.font = l.font;
    return ctx.measureText(l.text).width;
  })) + pad * 2 + s(4);
  const height = lines.reduce((sum, l) => sum + l.h, 0) + s(20);

  ctx.fillStyle = isLight ? 'rgba(255, 252, 246, 0.82)' : 'rgba(0, 0, 0, 0.46)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = isLight ? theme.textPrimary : theme.goldMid;
  ctx.fillRect(x, y, s(4), height);

  let top = y + s(10);
  for (const line of lines) {
    ctx.font = line.font;
    ctx.fillStyle = isLight
      ? line.strong || line.price ? theme.textPrimary : theme.textSecondary
      : line.price ? theme.goldLight : line.strong ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)';
    ctx.fillText(line.text, x + pad + s(4), top + line.h / 2);
    top += line.h;
  }
  ctx.restore();
}
