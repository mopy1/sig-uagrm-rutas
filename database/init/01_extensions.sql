-- ============================================================================
-- SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)
-- 01_extensions.sql — Extensiones espaciales y de búsqueda de texto
-- Compatible con PostgreSQL local (pgrouting/pgrouting:16-3.4-3.6) y Supabase Cloud
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgrouting WITH SCHEMA extensions CASCADE;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
