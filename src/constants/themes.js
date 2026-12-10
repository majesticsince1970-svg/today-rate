import { formatDateDDMMMYYYY } from '../utils/formatters';

export const COLOR_THEMES = [
  // ---- DARK MODE LUXURY VELVET PALETTES ----
  {
    id: 'emerald',
    name: 'Emerald Green',
    velvetColorName: 'deep emerald green',
    mode: 'dark',
    primary: '#0E3B2C',
    centerGlow: '#175B43',
    edgeDark: '#061D15',
    cardBg: 'rgba(8, 36, 26, 0.72)',
    glassBg: 'rgba(12, 48, 36, 0.44)',
    velvetTint: 'rgba(22, 92, 68, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#F8EAC0',
    textMuted: '#D6E8DC',
    borderColor: '#D4A359',
    goldLight: '#FBF0C4',
    goldMid: '#D4A359',
    goldDark: '#A57822',
    swatch: ['#175B43', '#0E3B2C', '#061D15'],
  },
  {
    id: 'maroon',
    name: 'Royal Maroon',
    velvetColorName: 'deep royal maroon',
    mode: 'dark',
    primary: '#4A0E17',
    centerGlow: '#781A29',
    edgeDark: '#23050A',
    cardBg: 'rgba(42, 7, 13, 0.74)',
    glassBg: 'rgba(68, 12, 22, 0.44)',
    velvetTint: 'rgba(130, 26, 44, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#FCEFC7',
    textMuted: '#F5D6DC',
    borderColor: '#E3B753',
    goldLight: '#FCEFC7',
    goldMid: '#E3B753',
    goldDark: '#A97920',
    swatch: ['#781A29', '#4A0E17', '#23050A'],
  },
  {
    id: 'sapphire',
    name: 'Midnight Navy',
    velvetColorName: 'deep midnight navy sapphire',
    mode: 'dark',
    primary: '#0D1B3E',
    centerGlow: '#1B3675',
    edgeDark: '#060D21',
    cardBg: 'rgba(8, 17, 41, 0.76)',
    glassBg: 'rgba(15, 32, 72, 0.46)',
    velvetTint: 'rgba(32, 65, 140, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#FDF1C8',
    textMuted: '#D6E4F8',
    borderColor: '#E5BC5B',
    goldLight: '#FDF1C8',
    goldMid: '#E5BC5B',
    goldDark: '#A87D24',
    swatch: ['#1B3675', '#0D1B3E', '#060D21'],
  },
  {
    id: 'plum',
    name: 'Deep Plum',
    velvetColorName: 'deep imperial plum',
    mode: 'dark',
    primary: '#2E0F29',
    centerGlow: '#541E4B',
    edgeDark: '#160614',
    cardBg: 'rgba(29, 8, 26, 0.76)',
    glassBg: 'rgba(46, 15, 42, 0.46)',
    velvetTint: 'rgba(94, 34, 85, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#FDF0C6',
    textMuted: '#EBD9EE',
    borderColor: '#E2B654',
    goldLight: '#FDF0C6',
    goldMid: '#E2B654',
    goldDark: '#A67821',
    swatch: ['#541E4B', '#2E0F29', '#160614'],
  },
  {
    id: 'charcoal',
    name: 'Charcoal Gold',
    velvetColorName: 'obsidian charcoal black',
    mode: 'dark',
    primary: '#1A1A1A',
    centerGlow: '#332E26',
    edgeDark: '#090909',
    cardBg: 'rgba(18, 18, 18, 0.78)',
    glassBg: 'rgba(28, 26, 22, 0.48)',
    velvetTint: 'rgba(190, 148, 60, 0.18)',
    textPrimary: '#FFFFFF',
    textSecondary: '#FFF3CC',
    textMuted: '#E4DFD3',
    borderColor: '#E5BA54',
    goldLight: '#FFF3CC',
    goldMid: '#E5BA54',
    goldDark: '#AA7D1F',
    swatch: ['#38342C', '#1A1A1A', '#090909'],
  },
  {
    id: 'ruby',
    name: 'Ruby Velvet',
    velvetColorName: 'rich ruby crimson',
    mode: 'dark',
    primary: '#5C0A1E',
    centerGlow: '#8E1432',
    edgeDark: '#2C040E',
    cardBg: 'rgba(54, 6, 18, 0.74)',
    glassBg: 'rgba(84, 10, 28, 0.45)',
    velvetTint: 'rgba(158, 24, 56, 0.36)',
    textPrimary: '#FFFFFF',
    textSecondary: '#FDF0C8',
    textMuted: '#FADBD8',
    borderColor: '#E4B854',
    goldLight: '#FDF0C8',
    goldMid: '#E4B854',
    goldDark: '#A87920',
    swatch: ['#8E1432', '#5C0A1E', '#2C040E'],
  },

  // ---- LIGHT MODE LUXURY CREAM & SILK PALETTES (Maroon/Charcoal Adaptive Typography) ----
  {
    id: 'champagne',
    name: 'Champagne Cream',
    velvetColorName: 'warm champagne cream silk and ivory',
    mode: 'light',
    primary: '#E6D3BE',
    centerGlow: '#F6EBDC',
    edgeDark: '#C8B093',
    cardBg: 'rgba(255, 250, 242, 0.72)',
    glassBg: 'rgba(255, 252, 246, 0.58)',
    velvetTint: 'rgba(201, 179, 147, 0.45)',
    textPrimary: '#4A0E17',
    textSecondary: '#2A1D17',
    textMuted: '#5C4538',
    borderColor: '#9E7428',
    goldLight: '#F3D88B',
    goldMid: '#C5922E',
    goldDark: '#8A5E14',
    swatch: ['#F6EBDC', '#E6D3BE', '#C8B093'],
  },
  {
    id: 'matte-beige',
    name: 'Matte Beige',
    velvetColorName: 'matte warm ivory beige',
    mode: 'light',
    primary: '#EFE4D6',
    centerGlow: '#FDF9F2',
    edgeDark: '#D5C5B0',
    cardBg: 'rgba(255, 253, 248, 0.76)',
    glassBg: 'rgba(255, 253, 248, 0.62)',
    velvetTint: 'rgba(214, 198, 175, 0.42)',
    textPrimary: '#241B17',
    textSecondary: '#58131E',
    textMuted: '#5A4D44',
    borderColor: '#A67A28',
    goldLight: '#F2D586',
    goldMid: '#C28F2C',
    goldDark: '#875C12',
    swatch: ['#FDF9F2', '#EFE4D6', '#D5C5B0'],
  },
  {
    id: 'pastel-rose',
    name: 'Pastel Rose',
    velvetColorName: 'soft pastel blush rose',
    mode: 'light',
    primary: '#F2DCE0',
    centerGlow: '#FDF2F4',
    edgeDark: '#DBBAC1',
    cardBg: 'rgba(255, 247, 248, 0.74)',
    glassBg: 'rgba(255, 248, 250, 0.58)',
    velvetTint: 'rgba(220, 175, 184, 0.42)',
    textPrimary: '#520E1D',
    textSecondary: '#2D1A1F',
    textMuted: '#6A404B',
    borderColor: '#A6742A',
    goldLight: '#F6DCA0',
    goldMid: '#C69130',
    goldDark: '#8A5B14',
    swatch: ['#FDF2F4', '#F2DCE0', '#DBBAC1'],
  },
];

export const ORNAMENT_CATEGORIES = [
  'Necklace',
  'Bangle',
  'Bracelet',
  'Ring',
  'Pendant',
  'Earrings',
  'Bridal Set',
  'Chain',
  'Other',
];

export const VIDEO_FORMATS = [
  {
    id: 'reel',
    key: '9:16',
    name: 'Instagram Reel / Story',
    shortName: '9:16 Reel',
    width: 1080,
    height: 1920,
    aspectLabel: '9:16 • 1080×1920',
    styleLabel: 'Glassmorphism & Sparkle • 10s',
    filenamePrefix: 'Majestic-Reel-9x16',
  },
  {
    id: 'feed',
    key: '4:5',
    name: 'Portrait Feed Post',
    shortName: '4:5 Feed',
    width: 1080,
    height: 1350,
    aspectLabel: '4:5 • 1080×1350',
    styleLabel: 'Glassmorphism & Sparkle • 10s',
    filenamePrefix: 'Majestic-Feed-4x5',
  },
  {
    id: 'landscape',
    key: '16:9',
    name: 'Landscape LED Wall / YouTube',
    shortName: '16:9 LED Wall',
    width: 1920,
    height: 1080,
    aspectLabel: '16:9 • 1920×1080',
    styleLabel: 'High-Contrast LED Wall • 10s',
    filenamePrefix: 'Majestic-LED-16x9',
  },
];

export const DEFAULT_BRAND_LOGO_URL = '/majestic-logo.png';
export const DEFAULT_BRAND_BADGE_URL = '/majestic-logo-badge.png';

export const BRAND_INFO = {
  name: 'MAJESTIC JEWELLERS',
  since: 'SINCE 1970',
  sundayBadge: 'WE ARE OPEN ON ALL SUNDAYS',
  phonePrimary: '9961 3000 31',
  phoneSecondary: '0494 242 5750',
  website: 'www.majestictirur.com',
  squareBoxHex: '#0E3B2C',
  squareBorderHex: '#D4A359',
};

export const ANIMATION_DURATION = 10.0; // Upgraded to 10-second cinematic choreography

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const SAMPLE_ORNAMENTS = [
  {
    id: 'sample-palakka-necklace',
    name: 'Royal Kerala Bridal Haar',
    category: 'Necklace',
    isSample: true,
    created_at: '2026-11-26T00:00:00.000Z',
    image_url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 620" width="800" height="620">
        <defs>
          <radialGradient id="bgGlow" cx="50%" cy="46%" r="48%">
            <stop offset="0%" stop-color="#F8DC88" stop-opacity="0.28"/>
            <stop offset="65%" stop-color="#C89328" stop-opacity="0.06"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="goldRich" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF4C2"/>
            <stop offset="30%" stop-color="#F0C75E"/>
            <stop offset="62%" stop-color="#C98E1D"/>
            <stop offset="85%" stop-color="#F7DC88"/>
            <stop offset="100%" stop-color="#8A5A10"/>
          </linearGradient>
          <linearGradient id="goldVert" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFF5C8"/>
            <stop offset="45%" stop-color="#E5B748"/>
            <stop offset="100%" stop-color="#9A6814"/>
          </linearGradient>
          <radialGradient id="rubyGem" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#FF6B8B"/>
            <stop offset="45%" stop-color="#B80F38"/>
            <stop offset="100%" stop-color="#520418"/>
          </radialGradient>
          <radialGradient id="emeraldGem" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#52E5A8"/>
            <stop offset="50%" stop-color="#0C7A4D"/>
            <stop offset="100%" stop-color="#03331F"/>
          </radialGradient>
          <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000000" flood-opacity="0.55"/>
          </filter>
        </defs>
        <rect width="800" height="620" fill="url(#bgGlow)"/>
        <g filter="url(#dropShadow)">
          <path d="M 155 70 C 170 300, 275 425, 400 425 C 525 425, 630 300, 645 70" fill="none" stroke="url(#goldRich)" stroke-width="18" stroke-linecap="round"/>
          <path d="M 185 75 C 200 280, 290 385, 400 385 C 510 385, 600 280, 615 75" fill="none" stroke="url(#goldVert)" stroke-width="9" stroke-dasharray="10 8" stroke-linecap="round"/>
          <g fill="url(#goldRich)" stroke="#7D4F0C" stroke-width="2">
            <circle cx="192" cy="185" r="22"/><circle cx="216" cy="242" r="24"/><circle cx="250" cy="296" r="26"/>
            <circle cx="294" cy="342" r="28"/><circle cx="345" cy="376" r="29"/>
            <circle cx="455" cy="376" r="29"/><circle cx="506" cy="342" r="28"/><circle cx="550" cy="296" r="26"/>
            <circle cx="584" cy="242" r="24"/><circle cx="608" cy="185" r="22"/>
          </g>
          <g fill="url(#emeraldGem)" stroke="#FFF2BE" stroke-width="1.5">
            <ellipse cx="192" cy="185" rx="7" ry="10"/><ellipse cx="250" cy="296" rx="8" ry="12"/>
            <ellipse cx="345" cy="376" rx="9" ry="13"/><ellipse cx="455" cy="376" rx="9" ry="13"/>
            <ellipse cx="550" cy="296" rx="8" ry="12"/><ellipse cx="608" cy="185" rx="7" ry="10"/>
          </g>
          <g fill="url(#rubyGem)" stroke="#FFF2BE" stroke-width="1.5">
            <circle cx="216" cy="242" r="9"/><circle cx="294" cy="342" r="10"/>
            <circle cx="506" cy="342" r="10"/><circle cx="584" cy="242" r="9"/>
          </g>
          <path d="M 400 355 L 468 425 L 400 525 L 332 425 Z" fill="url(#goldRich)" stroke="#FFF3C4" stroke-width="3"/>
          <path d="M 400 376 L 448 425 L 400 496 L 352 425 Z" fill="#3B1A08" stroke="url(#goldVert)" stroke-width="2.5"/>
          <ellipse cx="400" cy="432" rx="26" ry="34" fill="url(#rubyGem)" stroke="#FFF4C8" stroke-width="2.5"/>
          <g fill="url(#goldRich)">
            <circle cx="350" cy="482" r="7"/><circle cx="372" cy="512" r="8"/><circle cx="400" cy="548" r="12"/>
            <circle cx="428" cy="512" r="8"/><circle cx="450" cy="482" r="7"/>
          </g>
          <g fill="#FFF9E0" opacity="0.9">
            <path d="M 388 410 L 392 422 L 404 426 L 392 430 L 388 442 L 384 430 L 372 426 L 384 422 Z"/>
            <path d="M 294 316 L 296 324 L 304 326 L 296 328 L 294 336 L 292 328 L 284 326 L 292 324 Z" opacity="0.75"/>
            <path d="M 552 268 L 554 276 L 562 278 L 554 280 L 552 288 L 550 280 L 542 278 L 550 276 Z" opacity="0.75"/>
          </g>
        </g>
      </svg>
    `),
  },
  {
    id: 'sample-royal-bangle',
    name: '22K Antique Temple Bangles',
    category: 'Bangle',
    isSample: true,
    created_at: '2026-11-25T00:00:00.000Z',
    image_url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 620" width="800" height="620">
        <defs>
          <linearGradient id="bangleGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF5C8"/>
            <stop offset="35%" stop-color="#EBBF52"/>
            <stop offset="68%" stop-color="#B97D16"/>
            <stop offset="100%" stop-color="#F6DA86"/>
          </linearGradient>
          <radialGradient id="bGlow" cx="50%" cy="50%" r="48%">
            <stop offset="0%" stop-color="#F4D078" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
          </radialGradient>
          <filter id="bShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#000" flood-opacity="0.58"/>
          </filter>
        </defs>
        <rect width="800" height="620" fill="url(#bGlow)"/>
        <g filter="url(#bShadow)">
          <ellipse cx="340" cy="315" rx="165" ry="155" fill="none" stroke="url(#bangleGold)" stroke-width="38"/>
          <ellipse cx="340" cy="315" rx="165" ry="155" fill="none" stroke="#FFF6CE" stroke-width="4" stroke-dasharray="14 14"/>
          <ellipse cx="475" cy="335" rx="160" ry="150" fill="none" stroke="url(#bangleGold)" stroke-width="34"/>
          <ellipse cx="475" cy="335" rx="160" ry="150" fill="none" stroke="#7A4B0A" stroke-width="6" stroke-dasharray="6 14"/>
          <circle cx="340" cy="160" r="14" fill="#B80F38" stroke="#FFF3C4" stroke-width="3"/>
          <circle cx="475" cy="185" r="13" fill="#0C7A4D" stroke="#FFF3C4" stroke-width="3"/>
          <circle cx="635" cy="335" r="13" fill="#B80F38" stroke="#FFF3C4" stroke-width="3"/>
          <circle cx="175" cy="315" r="13" fill="#0C7A4D" stroke="#FFF3C4" stroke-width="3"/>
        </g>
      </svg>
    `),
  },
  {
    id: 'sample-diamond-pendant',
    name: 'Heritage Gold & Diamond Pendant',
    category: 'Pendant',
    isSample: true,
    created_at: '2026-11-24T00:00:00.000Z',
    image_url: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 620" width="800" height="620">
        <defs>
          <linearGradient id="pGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF6CE"/>
            <stop offset="40%" stop-color="#ECC258"/>
            <stop offset="75%" stop-color="#B07614"/>
            <stop offset="100%" stop-color="#F7DC8A"/>
          </linearGradient>
          <radialGradient id="dia" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="50%" stop-color="#E2F1FF"/>
            <stop offset="100%" stop-color="#8CB4D8"/>
          </radialGradient>
          <filter id="pShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="16" stdDeviation="15" flood-color="#000" flood-opacity="0.55"/>
          </filter>
        </defs>
        <g filter="url(#pShadow)">
          <path d="M 270 30 L 400 225 L 530 30" fill="none" stroke="url(#pGold)" stroke-width="8" stroke-linecap="round"/>
          <ellipse cx="400" cy="235" rx="18" ry="28" fill="none" stroke="url(#pGold)" stroke-width="10"/>
          <circle cx="400" cy="365" r="118" fill="url(#pGold)" stroke="#FFF6D2" stroke-width="4"/>
          <circle cx="400" cy="365" r="92" fill="#2A1608" stroke="url(#pGold)" stroke-width="4"/>
          <polygon points="400,285 456,365 400,445 344,365" fill="url(#dia)" stroke="#FFFFFF" stroke-width="3"/>
          <polygon points="400,308 438,365 400,422 362,365" fill="none" stroke="#B6D7F5" stroke-width="2"/>
          <circle cx="400" cy="512" r="18" fill="url(#pGold)" stroke="#FFF6D2" stroke-width="2.5"/>
          <circle cx="350" cy="490" r="11" fill="url(#pGold)"/>
          <circle cx="450" cy="490" r="11" fill="url(#pGold)"/>
        </g>
      </svg>
    `),
  },
];

export const DEFAULT_RATE_DATA = {
  date: formatDateDDMMMYYYY(),
  rate_22k_1g: 11250,
  rate_22k_8g: 90000,
  rate_18k_1g: 9280,
  rate_9k_1g: 4650,
  change_1g: 60,
  trend: 'UP',
  customMalayalamText: '',
};

/**
 * Automatic daily colour: one theme per weekday, so the poster changes colour every day
 * without anyone choosing it. (0 = Sunday … 6 = Saturday)
 */
export const DAILY_THEME_ROTATION = {
  0: 'ruby', // Sunday
  1: 'emerald', // Monday
  2: 'maroon', // Tuesday
  3: 'sapphire', // Wednesday
  4: 'plum', // Thursday
  5: 'champagne', // Friday
  6: 'charcoal', // Saturday
};

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getDailyTheme(date = new Date()) {
  const id = DAILY_THEME_ROTATION[date.getDay()];
  return COLOR_THEMES.find((t) => t.id === id) || COLOR_THEMES[0];
}
