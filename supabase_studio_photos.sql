-- Remembers the AI studio photo made for each ornament + colour, so every phone and computer
-- reuses it and Gemini is not paid twice for the same picture. Only adds a table.
CREATE TABLE IF NOT EXISTS public.studio_photos (
  item_key TEXT NOT NULL,
  theme_key TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (item_key, theme_key)
);
ALTER TABLE public.studio_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read studio_photos" ON public.studio_photos FOR SELECT USING (true);
CREATE POLICY "Public insert studio_photos" ON public.studio_photos FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update studio_photos" ON public.studio_photos FOR UPDATE USING (true) WITH CHECK (true);

-- Let the app keep Gemini's ornament videos in the same storage bucket.
UPDATE storage.buckets
SET allowed_mime_types = array_append(allowed_mime_types, 'video/mp4')
WHERE id = 'ornaments' AND allowed_mime_types IS NOT NULL AND NOT ('video/mp4' = ANY (allowed_mime_types));
