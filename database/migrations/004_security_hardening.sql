-- ============================================================================
-- PROVECHO DATABASE MIGRATION 004: SECURITY HARDENING
--
-- Safe to run more than once. Apply in the Supabase SQL editor (or via the
-- Supabase connector) after review. Nothing here deletes data.
--
-- One related fix can't be done in SQL by the project owner: PostGIS lives in
-- the public schema, and its tables (spatial_ref_sys, geometry_columns,
-- geography_columns) are owned by supabase_admin with write access for anon.
-- The website never reads the database through Supabase's Data API (it only
-- uses Supabase for sign-in and photo storage; everything else goes through the
-- NestJS API), so the fix is to stop exposing the public schema there:
-- Supabase dashboard > Project Settings > Data API > Exposed schemas: remove
-- "public" (or turn the Data API off).
-- ============================================================================

-- 1. The claim function should only be called by the backend, never directly
--    through Supabase's REST endpoint, and must not be fooled by a different
--    search_path.
ALTER FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    FROM PUBLIC, anon, authenticated;

-- 2. Photo storage for listings ("food-photos"), used by /donate.
--    Public read (photos are shown on public listings), images only, 5 MB max,
--    no SVG (SVG files can carry scripts). Only signed-in users may upload, only
--    into the listings/ folder, and nobody can overwrite or delete through the API.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('food-photos', 'food-photos', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Signed-in users upload listing photos" ON storage.objects;
CREATE POLICY "Signed-in users upload listing photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'food-photos'
    AND (storage.foldername(name))[1] = 'listings'
);
