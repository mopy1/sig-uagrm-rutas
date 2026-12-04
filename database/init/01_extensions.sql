-- ============================================================================
-- SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)
-- 01_extensions.sql — Extensiones espaciales y de búsqueda de texto
-- Compatible con PostgreSQL local (pgrouting/pgrouting:16-3.4-3.6) y Supabase Cloud
-- ============================================================================

-- En Supabase Cloud las extensiones viven usualmente en el esquema `extensions`
-- (incluido por defecto en search_path). En Docker local se instalan en `public`.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgrouting CASCADE;
CREATE EXTENSION IF NOT EXISTS unaccent;
