import { formatGeminiError, generateGemini, isGeminiConfigured, TEXT_MODELS } from './geminiService';
import { imageUrlToBase64, shrinkBase64ForAI } from '../utils/imageProcessing';

export interface StudioThemeSpec {
  id: string;
  name: string;
  primary: string;
  mode: 'dark' | 'light';
  velvetColorName?: string;
}

export interface StudioOrnamentInput {
  id: string;
  name: string;
  category?: string;
  image_url: string;
  staged_url?: string | null;
  staged_theme_id?: string | null;
}

export interface StudioStagingResult {
  dataUrl: string;
  blob: Blob;
  standDescription: string;
  promptUsed: string;
  modelUsed: string;
  designWarning: string;
}

const STANDS: Array<[RegExp, string[]]> = [
  // "earring" before "ring": the word contains it
  [/earring|jhumka|stud/, [
    'a small, simple velvet earring stand, both earrings side by side and facing the camera',
    'a low velvet earring card tilted towards the camera, both earrings fixed on it side by side',
  ]],
  [/nose/, [
    'a small smooth velvet cushion, the nose pin standing upright in it in an extreme close-up',
  ]],
  [/anklet/, [
    'a gently sloped velvet ramp, the anklet laid in an open curve with its front facing the camera',
  ]],
  [/ring/, [
    'a slim velvet ring cone, the ring resting on it with its whole front design facing the camera',
    'a low velvet ring cushion, the ring standing in a shallow slot with its whole top design and most of the band clearly visible',
  ]],
  [/bangle|bracelet|kada/, [
    'a horizontal velvet bangle roll, the ornament resting around it with its main design facing the camera',
    'a low rounded velvet bangle pillow, the ornament resting over it with its main design facing the camera',
  ]],
  [/necklace|chain|pendant|bridal|haar|mala/, [
    'a velvet neck-bust display seen from the front and close up, the ornament hanging naturally with its design centred',
    'a softly sloped velvet necklace board seen from the front and close up, the ornament hanging naturally with its design centred',
  ]],
];

/** Realistic jewellery stand for the category; pieces of the same kind get different stands. */
export function getStandDescriptionForCategory(category?: string, seed = ''): string {
  const cat = String(category || '').toLowerCase();
  const options = STANDS.find(([re]) => re.test(cat))?.[1] || [
    'a low, smooth velvet display block, the ornament laid on it with its design facing the camera',
  ];
  let n = 0;
  for (const ch of seed) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return options[n % options.length];
}

/**
 * Gemini image-editing prompt: a real studio photograph of exactly this piece, large and sharp.
 */
export function buildStudioStagingPrompt(
  category: string | undefined,
  theme: StudioThemeSpec,
  seed = '',
  correction = ''
): string {
  const stand = getStandDescriptionForCategory(category, seed);
  const colour = (theme.velvetColorName || theme.name).replace(/\bvelvet\b/gi, '').trim();

  return [
    'Photograph the exact jewellery piece in the attached product photo for a premium jewellery catalogue.',
    '',
    'THE PIECE MUST NOT CHANGE. It is a real product that customers will buy:',
    '- Same number of pieces, bands, strands, links, beads, motifs and stones. Never add, remove, repeat, stack or merge any.',
    '- Same shapes, pattern, openings, proportions, thickness, enamel colours, stone colours and metal colour (keep yellow, rose or white exactly as it is).',
    '- Show it from nearly the same angle as the attached photo, so the design reads the same.',
    '- If a small detail is unclear in the photo, keep it simple. Do not invent decoration.',
    correction ? `- An earlier attempt was wrong. Correct this: ${correction}` : '',
    '',
    `THE STAND: ${stand}. The stand is plain ${colour} velvet, small, no wider than the piece, and hides no part of the design.`,
    `BACKGROUND: one seamless plain ${colour} backdrop filling the whole frame, softly blurred, with a gentle pool of light behind the piece. Nothing else in the picture: no lamps, softboxes, reflectors, panels, backdrop edges, folds, props, flowers or other jewellery.`,
    '',
    'PHOTOGRAPHY: real close-up product photo, 100mm macro lens, focus-stacked so the whole piece is crisp from edge to edge. Soft, even, bright light from the upper left with a subtle rim of light behind. Clean, well exposed metal with smooth highlights; stones clear and sparkling. The piece truly rests on the stand with a soft contact shadow. No haze, blur, grain, glow, halo or cut-out edges.',
    '',
    'FRAMING: square, tight close-up. The piece is the hero and fills about 65-70% of the frame width, centred, with nothing cropped. Keep the top-left corner, the top 15% and the bottom 20% as plain empty backdrop.',
    '',
    'No text, letters, numbers, logos or watermarks.',
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n');
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

type Photo = { base64: string; mimeType: string };

// Best quality first. (Text-only models cannot return an image, so they are not here.)
const IMAGE_MODELS = ['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image-preview', 'gemini-2.5-flash-image'];

async function makePhoto(source: Photo, prompt: string): Promise<Photo & { model: string }> {
  const failures: string[] = [];
  for (const model of IMAGE_MODELS) {
    try {
      const response: any = await generateGemini({
        model,
        contents: [
          { role: 'user', parts: [{ inlineData: { mimeType: source.mimeType, data: source.base64 } }, { text: prompt }] },
        ],
        config: {
          responseModalities: ['IMAGE', 'TEXT'],
          imageConfig: model.startsWith('gemini-3') ? { aspectRatio: '1:1', imageSize: '2K' } : { aspectRatio: '1:1' },
        },
      });
      const candidate = response?.candidates?.[0];
      const images = (candidate?.content?.parts || []).filter((p: any) => p.inlineData?.data && !p.thought);
      const image = images[images.length - 1]?.inlineData;
      if (image) return { base64: image.data, mimeType: image.mimeType || 'image/png', model };
      failures.push(`${model}: no image returned (${candidate?.finishReason || 'unknown reason'})`);
    } catch (err) {
      failures.push(`${model}: ${formatGeminiError(err)}`);
    }
  }
  console.warn('[AI Studio staging] all models failed', failures);
  throw new Error(`AI Studio photo could not be generated. ${failures.join(' | ')}`);
}

/** Compares the new photo with the original. Returns what is wrong, '' if the design matches. */
export async function findDesignChange(original: Photo, made: Photo): Promise<string> {
  const small = await shrinkBase64ForAI(made.base64, made.mimeType, 1200, true);
  const response: any = await generateGemini({
    model: TEXT_MODELS,
    contents: [
      {
        role: 'user',
        parts: [
          { text: 'Photo 1, the real product:' },
          { inlineData: { mimeType: original.mimeType, data: original.base64 } },
          { text: 'Photo 2, a new studio photo that should show the same product:' },
          { inlineData: { mimeType: small.mimeType, data: small.base64 } },
          {
            text: 'Is the jewellery in photo 2 the same design as in photo 1? Compare the number of pieces, bands and strands, the motifs and their count and arrangement, the stones, the enamel and metal colours, and whether anything is cropped. Ignore the stand, background, lighting, reflections, small differences in viewing angle, and parts naturally hidden behind the stand. Set same to false only for a clear difference that a customer would notice, and describe it in one short sentence in problem.',
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { same: { type: 'BOOLEAN' }, problem: { type: 'STRING' } },
        required: ['same', 'problem'],
      },
      temperature: 0,
    },
  });
  const verdict = JSON.parse(response.text);
  return verdict.same ? '' : verdict.problem || 'The design looks different from the product photo.';
}

/**
 * Studio photograph of the ornament. The result is compared with the product photo and made
 * once more if the design changed. `designWarning` is set when it still does not match, or
 * could not be checked, so the person can look before posting.
 */
export async function generateStudioStagedOrnament(
  ornament: StudioOrnamentInput,
  theme: StudioThemeSpec
): Promise<StudioStagingResult> {
  if (!isGeminiConfigured()) {
    throw new Error('Gemini API Key is not configured. Add GEMINI_API_KEY in Vercel.');
  }

  const original = await imageUrlToBase64(ornament.image_url);
  const source = await shrinkBase64ForAI(original.base64, original.mimeType, 1600, true);
  const seed = ornament.id;

  let promptUsed = buildStudioStagingPrompt(ornament.category, theme, seed);
  let photo = await makePhoto(source, promptUsed);
  let designWarning = '';
  try {
    designWarning = await findDesignChange(source, photo);
    if (designWarning) {
      promptUsed = buildStudioStagingPrompt(ornament.category, theme, seed, designWarning);
      photo = await makePhoto(source, promptUsed);
      designWarning = await findDesignChange(source, photo);
    }
  } catch (err) {
    console.warn('[AI Studio staging] design check failed', err);
    designWarning = designWarning || 'The design could not be checked automatically.';
  }

  return {
    dataUrl: `data:${photo.mimeType};base64,${photo.base64}`,
    blob: base64ToBlob(photo.base64, photo.mimeType),
    standDescription: getStandDescriptionForCategory(ornament.category, seed),
    promptUsed,
    modelUsed: photo.model,
    designWarning,
  };
}
