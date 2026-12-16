// One frame of the daily gold rate video, for the story (9:16) and the outdoor TV (16:9).
//
//   0.0 -  3.8 s  the ornament turns, large
//   3.8 - 10.6 s  "Today's Gold Rate", then each rate, beside the ornament
//  10.6 - 15.0 s  the 3D gold Majestic logo spins in and stays
//
// The ornament picture is always a 1080x1920 frame: Gemini's video when there is one,
// otherwise the studio photo prepared by makeStoryFrame().
import { BRAND_INFO } from '../constants/themes';
import { buildMalayalamStatusText, formatINR } from '../utils/formatters';
import { drawItemTag, tagTop } from './itemCaption';
import { drawPhoneIcon, drawPosterDetails, drawRoundedRect, drawTrackedText, hexToRgba } from './posterRenderer';

export const VIDEO_SECONDS = 15;
/** The ornament is on screen this long; a shorter Gemini clip is slowed down to fill it. */
export const ORNAMENT_SECONDS = 10.8;

const clamp = (v) => Math.max(0, Math.min(1, v));
const phase = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;
const easeInOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const mix = (a, b, p) => a + (b - a) * p;

let fontsLoading = null;
export function ensureCanvasFontsLoaded() {
  if (!fontsLoading) {
    fontsLoading = Promise.allSettled([
      document.fonts.load('700 50px "Cinzel"'),
      document.fonts.load('800 64px "Cinzel"'),
      document.fonts.load('500 20px "Plus Jakarta Sans"', '₹0123456789'),
      document.fonts.load('700 30px "Plus Jakarta Sans"', '₹0123456789'),
      document.fonts.load('800 74px "Plus Jakarta Sans"', '₹0123456789'),
      document.fonts.load('700 34px "Noto Sans Malayalam"', 'സ്വർണ്ണ'),
      document.fonts.load('800 40px "Noto Sans Malayalam"', 'സ്വർണ്ണ'),
    ]);
  }
  return fontsLoading;
}

// ---------- small helpers ----------

const scratch = {};
function scratchCanvas(name, w, h) {
  const c = scratch[name] || (scratch[name] = document.createElement('canvas'));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  return [c, ctx];
}

const sizeOf = (img) => [
  img.videoWidth || img.naturalWidth || img.width,
  img.videoHeight || img.naturalHeight || img.height,
];

/** Fills the area with the picture's own colours, fully blurred (works on iPhone too). */
function drawBlurred(ctx, img, x, y, w, h) {
  const [tiny, tctx] = scratchCanvas('tiny', 6, 6);
  // Only the outer edges, so the ornament itself leaves no stain of gold in the background
  const [iw, ih] = sizeOf(img);
  tctx.drawImage(img, 0, 0, iw * 0.08, ih * 0.9, 0, 0, 3, 6);
  tctx.drawImage(img, iw * 0.92, 0, iw * 0.08, ih * 0.9, 3, 0, 3, 6);
  const [soft, sctx] = scratchCanvas('soft', 96, 96);
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(tiny, 0.5, 0.5, 5, 5, 0, 0, 96, 96);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(soft, x, y, w, h);
}

/** The photo as a full 1080x1920 story frame. Also the first and last frame of Gemini's video. */
export function makeStoryFrame(photo, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, 1080, 1920);
  const [w, h] = sizeOf(photo);
  if (h > w * 1.4) {
    const scale = Math.max(1080 / w, 1920 / h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, (1080 - w * scale) / 2, (1920 - h * scale) / 2, w * scale, h * scale);
    return canvas;
  }
  // Photos that are not tall yet: a square, extended above and below
  const side = Math.min(w, h);
  const [sq, sctx] = scratchCanvas('square', 1080, 1080);
  sctx.clearRect(0, 0, 1080, 1080);
  sctx.drawImage(photo, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 1080, 1080);

  // Above and below: the photo's first and last rows, stretched and softened
  const [strip, stctx] = scratchCanvas('strip', 4, 4);
  for (const [sy, y, height] of [[0, 0, 620], [1040, 1300, 620]]) {
    stctx.drawImage(sq, 0, sy, 1080, 40, 0, 0, 4, 4);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(strip, 0.5, 0.5, 3, 3, 0, y, 1080, height);
  }
  const fade = sctx.createLinearGradient(0, 0, 0, 1080);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.14, 'rgba(0,0,0,1)');
  fade.addColorStop(0.86, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.globalCompositeOperation = 'destination-in';
  sctx.fillStyle = fade;
  sctx.fillRect(0, 0, 1080, 1080);
  ctx.drawImage(sq, 0, 420);
  return canvas;
}

function drawSparkles(ctx, W, H, t, count, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  for (let i = 0; i < count; i += 1) {
    const a = (i * 0.618034) % 1;
    const b = (i * 0.414214) % 1;
    const x = W * a + Math.sin(t * 0.5 + i) * 18;
    const y = H * ((b - t * (0.012 + (i % 4) * 0.004) + 2) % 1);
    ctx.globalAlpha = 0.1 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.4)) ** 2;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- scenes ----------

function drawStoryRates(ctx, { W, H, t, theme, rateData, frame, logoImage }) {
  const move = easeInOut(phase(t, 3.6, 4.9));
  const enter = mix(0.6, 1, easeOut(phase(t, 0, 0.7))); // never an empty first picture
  const zoom = mix(1.1, 1.02, easeOut(phase(t, 0, 3.6))) + 0.02 * phase(t, 4.9, ORNAMENT_SECONDS);

  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, W, H);
  if (frame) {
    ctx.save();
    ctx.globalAlpha = enter;
    const w = W * zoom;
    const h = H * zoom;
    // The piece is in the middle of the frame; it rises to the poster's photo position
    ctx.drawImage(frame, (W - w) / 2, (H - h) / 2 - 400 * move, w, h);
    ctx.restore();
  }
  // As the picture rises, its lower edge melts into the colour of the day
  if (move > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, move * 12);
    const edge = H - 400 * move;
    const melt = ctx.createLinearGradient(0, edge - 160 - 260 * move, 0, edge - 12);
    melt.addColorStop(0, hexToRgba(theme.primary, 0));
    melt.addColorStop(1, theme.primary);
    ctx.fillStyle = melt;
    ctx.fillRect(0, edge - 160 - 260 * move, W, H);
    ctx.restore();
  }
  // Same fade into the colour of the day as on the poster
  const fade = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.565);
  fade.addColorStop(0, hexToRgba(theme.primary, 0));
  fade.addColorStop(0.5, hexToRgba(theme.primary, 0.62));
  fade.addColorStop(1, hexToRgba(theme.primary, 1));
  ctx.save();
  ctx.globalAlpha = move;
  ctx.fillStyle = fade;
  ctx.fillRect(0, H * 0.42, W, H * 0.58);
  ctx.restore();

  drawSparkles(ctx, W, H, t, 26, theme.mode === 'light' ? '#B8862F' : '#FFE9B0');
  const tagY = tagTop(rateData.item);
  // The lower tag moves up together with the picture
  drawItemTag(ctx, rateData.item, { x: 48, y: tagY > 400 ? tagY + 400 * (1 - move) : tagY, theme, alpha: easeOut(phase(t, 1.4, 2.2)) });

  const starts = [4.4, 4.8, 5.3, 5.9, 6.4, 6.9];
  drawPosterDetails(ctx, {
    W, H, theme, rateData, logoImage,
    reveal: (part) => easeOut(phase(t, starts[part], starts[part] + 0.7)),
  });
}

function drawTvRates(ctx, { W, H, t, theme, rateData, frame }) {
  const isLight = theme.mode === 'light';
  const move = easeInOut(phase(t, 3.6, 4.9));
  const enter = mix(0.6, 1, easeOut(phase(t, 0, 0.7))); // never an empty first picture

  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, W, H);
  if (frame) {
    ctx.save();
    ctx.globalAlpha = enter * (1 - move);
    drawBlurred(ctx, frame, 0, 0, W, H);
    ctx.restore();

    // The ornament, with both sides melting into the background
    const w = Math.round(mix(1180, 900, move));
    const [piece, pctx] = scratchCanvas('piece', 1200, H);
    const h = (w * 1920) / 1080;
    pctx.clearRect(0, 0, 1200, H);
    pctx.drawImage(frame, 0, (H - h) / 2, w, h);
    const sides = pctx.createLinearGradient(0, 0, w, 0);
    sides.addColorStop(0, `rgba(0,0,0,${move})`);
    sides.addColorStop(0.2, 'rgba(0,0,0,1)');
    sides.addColorStop(0.76, 'rgba(0,0,0,1)');
    sides.addColorStop(1, 'rgba(0,0,0,0)');
    pctx.globalCompositeOperation = 'destination-in';
    pctx.fillStyle = sides;
    pctx.fillRect(0, 0, 1200, H);
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.drawImage(piece, mix((W - w) / 2, -50, move), 0);
    ctx.restore();
  }
  drawSparkles(ctx, W, H, t, 30, isLight ? '#B8862F' : '#FFE9B0');
  drawItemTag(ctx, rateData.item, { x: 56, y: 56, theme, alpha: easeOut(phase(t, 1.4, 2.2)), scale: 1.15 });

  const gold = isLight ? '#7A4F0A' : '#F5D076';
  const text = isLight ? theme.textPrimary : '#FFFFFF';
  const surface = isLight ? 'rgba(255, 252, 245, 0.7)' : 'rgba(0, 0, 0, 0.3)';
  const cx = 1370;
  const show = (start, draw) => {
    const p = easeOut(phase(t, start, start + 0.7));
    if (p <= 0.003) return;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.translate((1 - p) * 60, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    draw();
    ctx.restore();
  };

  show(4.4, () => {
    ctx.font = '800 68px "Cinzel", Georgia, serif';
    ctx.fillStyle = gold;
    drawTrackedText(ctx, "TODAY'S GOLD RATE", cx, 112, 5);
  });
  show(4.8, () => {
    drawRoundedRect(ctx, cx - 200, 164, 400, 62, 31);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 34px "Cinzel", Georgia, serif';
    ctx.fillStyle = text;
    drawTrackedText(ctx, String(rateData.date || '').toUpperCase(), cx, 196, 3.5);
  });
  show(5.3, () => {
    const [x, y, w, h] = [cx - 490, 272, 980, 270];
    drawRoundedRect(ctx, x, y, w, h, 22);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawRoundedRect(ctx, cx - 130, y - 23, 260, 46, 23);
    ctx.fillStyle = isLight ? theme.textPrimary : theme.goldMid;
    ctx.fill();
    ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = isLight ? '#FFF8EB' : '#181004';
    ctx.fillText('22K GOLD • 916', cx, y + 1);
    ctx.beginPath();
    ctx.moveTo(cx, y + 48);
    ctx.lineTo(cx, y + h - 30);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const [label, value, x0] of [
      ['1 GRAM', rateData.rate_22k_1g, cx - 245],
      ['8 GRAM', rateData.rate_22k_8g, cx + 245],
    ]) {
      ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = gold;
      ctx.fillText(label, x0, y + 78);
      ctx.font = '800 104px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = text;
      ctx.fillText(`₹${formatINR(value)}`, x0, y + 180, 455);
    }
  });
  show(5.9, () => {
    ctx.font = '800 46px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = text;
    ctx.fillText(
      `18K - ₹${formatINR(rateData.rate_18k_1g)}/GRAM   ◆   9K - ₹${formatINR(rateData.rate_9k_1g)}/GRAM`,
      cx, 608, 1000
    );
  });
  show(6.4, () => {
    const { trend } = rateData;
    const words =
      (rateData.customMalayalamText || '').trim() || buildMalayalamStatusText(rateData.change_1g, trend);
    const line = `${trend === 'UP' ? '▲' : trend === 'DOWN' ? '▼' : '●'} ${words}`;
    ctx.font = '800 44px "Noto Sans Malayalam", sans-serif';
    const w = Math.min(1000, ctx.measureText(line).width + 84);
    drawRoundedRect(ctx, cx - w / 2, 668, w, 92, 46);
    ctx.fillStyle = trend === 'UP' ? '#065F46' : trend === 'DOWN' ? '#991B1B' : '#7A5616';
    ctx.fill();
    ctx.strokeStyle = trend === 'UP' ? '#6EE7B7' : trend === 'DOWN' ? '#FCA5A5' : '#F5D076';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, cx, 717, w - 48);
  });
  show(6.9, () => {
    ctx.font = '800 27px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(BRAND_INFO.sundayBadge).width + 52;
    drawRoundedRect(ctx, cx - w / 2, 808, w, 54, 27);
    ctx.fillStyle = '#CE1B28';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(BRAND_INFO.sundayBadge, cx, 836);
    const phones = `${BRAND_INFO.phonePrimary}   /   ${BRAND_INFO.phoneSecondary}`;
    ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
    const pw = ctx.measureText(phones).width;
    drawPhoneIcon(ctx, cx - pw / 2 - 34, 895, 38, gold);
    ctx.fillStyle = text;
    ctx.fillText(phones, cx + 24, 916);
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = gold;
    ctx.fillText(BRAND_INFO.website, cx, 982);
  });
}

function drawLogoFinale(ctx, { W, H, t, logo3d, logoImage }) {
  const p = easeInOut(phase(t, 10.4, 11.1));
  if (p <= 0.001) return;
  const cx = W / 2;
  const tall = H > W;
  const cy = tall ? H * 0.45 : H * 0.455;
  const size = tall ? W * 1.1 : H * 1.06; // the logo itself fills about 72% of this square

  ctx.save();
  ctx.globalAlpha = p;
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(W, H) * 0.72);
  bg.addColorStop(0, '#1C6A4F');
  bg.addColorStop(0.45, '#0E3B2C');
  bg.addColorStop(1, '#04150F');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawSparkles(ctx, W, H, t, 60, '#FFE3A3');

  // One and a half turns, slowing down to face the front, then a very slight sway
  const turn = 1 - (1 - phase(t, 10.5, 13.0)) ** 3;
  const angle = -(1 - turn) * Math.PI * 3 + Math.sin((t - 13) * 1.2) * 0.1 * phase(t, 13, 13.6);
  const grow = mix(0.35, 1, 1 - (1 - phase(t, 10.5, 12.6)) ** 3);
  const s = size * grow;

  ctx.save();
  ctx.translate(cx, cy + size * 0.4);
  ctx.scale(1, 0.1);
  const shadow = ctx.createRadialGradient(0, 0, 10, 0, 0, size * 0.4);
  shadow.addColorStop(0, 'rgba(0,0,0,0.55)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = p * grow;
  ctx.fillStyle = shadow;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.restore();

  if (logo3d) {
    ctx.drawImage(logo3d(angle, phase(t, 12.9, 14.2)), cx - s / 2, cy - s / 2, s, s);
  } else if (logoImage) {
    // Very old phones without 3D graphics: the flat logo, turning
    const [lw, lh] = sizeOf(logoImage);
    const w = s * 0.74;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.02, Math.abs(Math.cos(angle))), 1);
    ctx.drawImage(logoImage, -w / 2, (-w * lh) / lw / 2, w, (w * lh) / lw);
    ctx.restore();
  }

  const line = easeOut(phase(t, 12.7, 13.4));
  ctx.globalAlpha = p * line;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F6E2A8';
  const y = tall ? cy + size * 0.5 : H - 74;
  ctx.font = `700 ${tall ? 38 : 34}px "Plus Jakarta Sans", sans-serif`;
  if (tall) {
    ctx.fillText(BRAND_INFO.phonePrimary, cx, y);
    ctx.fillText(BRAND_INFO.website, cx, y + 58);
  } else {
    ctx.fillText(`${BRAND_INFO.phonePrimary}   •   ${BRAND_INFO.website}`, cx, y);
  }
  ctx.restore();
}

export function renderVideoFrame(ctx, { width: W, height: H, time: t, ...rest }) {
  const scene = { W, H, t, ...rest };
  if (t < 11.1) (H > W ? drawStoryRates : drawTvRates)(ctx, scene);
  drawLogoFinale(ctx, scene);
}
