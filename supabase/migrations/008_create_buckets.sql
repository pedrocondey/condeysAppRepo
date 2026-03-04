-- ============================================================
-- Migration 008: Create Storage buckets
-- Run this in the Supabase SQL Editor
-- ============================================================

-- Progress photos bucket (images only, 10 MB limit)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'progress-photos',
  'progress-photos',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Client documents bucket (any file, 50 MB limit)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'client-docs',
  'client-docs',
  false,
  52428800,
  NULL
)
ON CONFLICT (id) DO NOTHING;
