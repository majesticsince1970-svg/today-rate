import { getAppConfig } from './configStore';
import { createGoogleGenAIClient, formatGeminiError } from './geminiService';
import { imageUrlToBase64 } from '../utils/imageProcessing';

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
}

/**
 * Auto-select a realistic jewellery display prop by ornament category, the way a
 * professional jewellery photographer would style it in a real studio.
 */
export function getStandDescriptionForCategory(category?: string): string {
  const cat = String(category || '').toLowerCase().trim();

  if (cat.includes('bangle') || cat.includes('bracelet') || cat.includes('kada')) {
    return 'a round velvet bangle roll / cylinder stand, the bangles slid over it and resting with their own weight';
  }
  if (cat.includes('ring')) {
    return 'an open velvet ring box with the ring pushed snugly into the cushion slot, the band partly hidden by the velvet';
  }
  if (
    cat.includes('necklace') ||
    cat.includes('chain') ||
    cat.includes('pendant') ||
    cat.includes('bridal') ||
    cat.includes('haar') ||
    cat.includes('mala')
  ) {
    return 'a velvet neck-bust display, the necklace draped around the neck with the chain following its curve and the pendant hanging by gravity';
  }
  if (cat.includes('earring') || cat.includes('jhumka') || cat.includes('stud')) {
    return 'a small velvet earring stand, the pair hanging from it side by side, slightly angled';
  }
  return 'a folded piece of soft velvet cloth with a sheet of crumpled ivory tissue paper beside it, the ornament laid on the fabric';
}

/**
 * Build the Gemini image-editing prompt. The aim is a believable photograph taken in a real
 * studio, NOT a cut-out pasted on a background.
 */
export function buildStudioStagingPrompt(category: string | undefined, theme: StudioThemeSpec): string {
  const standDescription = getStandDescriptionForCategory(category);
  const rawColor = (theme.velvetColorName || theme.name).replace(/\bvelvet\b/gi, '').trim();
  const lightScene = theme.mode === 'light';

  return [
    'Create a real, high-end jewellery product photograph using the gold ornament in the attached photo.',
    '',
    'THE ORNAMENT: keep it exactly the same piece — same design, shape, motifs, stones, colours, proportions and gold tone. Do not redesign, simplify or add parts. Ignore the original background, price tags, hands and clutter of the attached photo.',
    '',
    `THE SCENE: the ornament is physically displayed on ${standDescription}, in ${rawColor} velvet, with matching ${rawColor} velvet fabric softly draped behind it and out of focus.`,
    '',
    'MAKE IT LOOK LIKE A REAL PHOTO, NOT A CUT-OUT:',
    '- The ornament must sit IN the scene: it touches the velvet, presses slightly into the soft fabric, and casts soft contact shadows and ambient occlusion where it touches.',
    `- The polished gold reflects the ${rawColor} surroundings and the studio softboxes, with natural specular highlights and gentle bright glints on edges and stones.`,
    '- One consistent light direction for the ornament and the scene: large soft key light from upper left, subtle rim light from behind.',
    '- Shot on a full-frame camera with a 100mm macro lens at f/4: the ornament is tack sharp, the backdrop falls into a smooth creamy blur. Real velvet texture and pile visible near the ornament.',
    '- No hard outlines, no halos, no white fringes, no flat sticker look, no collage, no floating object.',
    lightScene
      ? '- Bright, airy, premium mood with soft luminous shadows.'
      : '- Rich, moody, premium mood with deep shadows and a warm glow on the gold.',
    '',
    'COMPOSITION: square frame. The ornament and its stand fill about 60-70% of the frame width, centred slightly above the middle. Keep the bottom 20% as plain out-of-focus velvet (no objects) so text can fade in below.',
    '',
    'Do not add any text, letters, numbers, logos or watermarks.',
  ].join('\n');
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Generate a photorealistic luxury studio photograph of the uploaded ornament resting on
 * its category-matched velvet stand/cushion using Gemini Image-to-Image generation
 * (`gemini-3-pro-image-preview`, falling back to `gemini-2.5-flash-image`).
 */
export async function generateStudioStagedOrnament(
  ornament: StudioOrnamentInput,
  theme: StudioThemeSpec
): Promise<StudioStagingResult> {
  const { geminiApiKey } = getAppConfig();
  if (!geminiApiKey || geminiApiKey.includes('your_gemini_api_key')) {
    throw new Error(
      'Gemini API Key is not configured. Open Settings and add your VITE_GEMINI_API_KEY to generate AI Studio backdrops.'
    );
  }

  const ai = createGoogleGenAIClient(geminiApiKey);
  const { base64, mimeType } = await imageUrlToBase64(ornament.image_url);
  const standDescription = getStandDescriptionForCategory(ornament.category);
  const promptUsed = buildStudioStagingPrompt(ornament.category, theme);

  // Image-capable Gemini models, best quality first. (Text-only models such as
  // gemini-2.5-flash cannot return an image, so they are not in this list.)
  const candidateModels = ['gemini-3-pro-image-preview', 'gemini-2.5-flash-image'];

  const failures: string[] = [];
  let lastError: unknown = null;

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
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
              { text: promptUsed },
            ],
          },
        ],
        config: {
          responseModalities: ['IMAGE', 'TEXT'],
          imageConfig:
            model === 'gemini-3-pro-image-preview'
              ? { aspectRatio: '1:1', imageSize: '2K' }
              : { aspectRatio: '1:1' },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((p: { inlineData?: { data?: string; mimeType?: string } }) =>
        Boolean(p.inlineData && p.inlineData.data)
      );

      if (imagePart?.inlineData?.data) {
        const outMime = imagePart.inlineData.mimeType || 'image/png';
        const outBase64 = imagePart.inlineData.data;
        const dataUrl = `data:${outMime};base64,${outBase64}`;
        const blob = base64ToBlob(outBase64, outMime);

        return {
          dataUrl,
          blob,
          standDescription,
          promptUsed,
          modelUsed: model,
        };
      }

      // Model answered but sent no picture (e.g. safety block or a text-only reply)
      const textReply = parts
        .map((p: { text?: string }) => p.text || '')
        .join(' ')
        .trim();
      const finishReason = response?.candidates?.[0]?.finishReason;
      failures.push(
        `${model}: no image returned${finishReason ? ` (${finishReason})` : ''}${
          textReply ? ` — ${textReply.slice(0, 160)}` : ''
        }`
      );
    } catch (err) {
      lastError = err;
      failures.push(`${model}: ${formatGeminiError(err)}`);
    }
  }

  console.warn('[AI Studio staging] all models failed', failures);
  if (lastError && failures.length === candidateModels.length && !failures.some((f) => f.includes('no image returned'))) {
    throw new Error(formatGeminiError(lastError));
  }
  throw new Error(`AI Studio photo could not be generated. ${failures.join(' | ')}`);
}
