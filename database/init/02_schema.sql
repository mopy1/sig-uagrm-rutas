-- ============================================================================
-- SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)
-- 02_schema.sql — Esquema espacial PostGIS (EPSG:4326), pgRouting, vistas y RLS
-- Compatible con Docker local (siguagrm_postgis) y Supabase Cloud
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tablas Espaciales Base (WGS 84 / SRID 4326)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.edificio (
  id text PRIMARY KEY,
  codigo text UNIQUE NOT NULL,
  nombre text NOT NULL,
  categoria text NOT NULL CHECK (
    categoria IN ('facultad', 'modulo', 'administrativo', 'deportivo', 'servicio')
  ),
  pisos smallint NOT NULL DEFAULT 1 CHECK (pisos >= 1 AND pisos <= 30),
  pisos_estimado boolean NOT NULL DEFAULT false,
  altura_m numeric(6, 1) GENERATED ALWAYS AS (round((pisos * 3.6)::numeric, 1)) STORED,
  sin_nombre_osm boolean NOT NULL DEFAULT false,
  descripcion text,
  geom geometry(MultiPolygon, 4326) NOT NULL,
  centro geometry(Point, 4326) GENERATED ALWAYS AS (st_pointonsurface(geom)) STORED,
  area_m2 numeric(12, 2) GENERATED ALWAYS AS (round(st_area(geom::geography)::numeric, 2)) STORED,
  actualizado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sendero_nodo (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  geom geometry(Point, 4326) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.sendero (
  id text PRIMARY KEY,
  gid integer GENERATED ALWAYS AS IDENTITY UNIQUE,
  codigo text UNIQUE NOT NULL,
  nombre text,
  tipo text NOT NULL CHECK (tipo IN ('peatonal', 'interno', 'calle')),
  superficie text,
  accesible boolean NOT NULL DEFAULT true,
  geom geometry(LineString, 4326) NOT NULL,
  longitud_m numeric(10, 2) GENERATED ALWAYS AS (round(st_length(geom::geography)::numeric, 2)) STORED,
  origen integer REFERENCES public.sendero_nodo(id) ON DELETE SET NULL,
  destino integer REFERENCES public.sendero_nodo(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.area (
  id text PRIMARY KEY,
  codigo text UNIQUE NOT NULL,
  nombre text,
  tipo text NOT NULL CHECK (tipo IN ('cancha', 'parque', 'explanada')),
  deporte text,
  geom geometry(MultiPolygon, 4326) NOT NULL,
  area_m2 numeric(12, 2) GENERATED ALWAYS AS (round(st_area(geom::geography)::numeric, 2)) STORED
);

CREATE TABLE IF NOT EXISTS public.tipo_punto (
  codigo text PRIMARY KEY,
  nombre text NOT NULL,
  categoria text NOT NULL CHECK (categoria IN ('seguridad', 'salud', 'acceso')),
  color text NOT NULL,
  icono text NOT NULL,
  orden smallint NOT NULL DEFAULT 0
);

INSERT INTO public.tipo_punto (codigo, nombre, categoria, color, icono, orden) VALUES
  ('EXTINTOR',          'Extinguidor',            'seguridad', '#DC2626', 'flame',             1),
  ('CENTRO_MEDICO',     'Centro Médico',          'salud',     '#059669', 'cross',             2),
  ('BOTIQUIN',          'Botiquín',               'salud',     '#10B981', 'briefcase-medical', 3),
  ('ENTRADA',           'Entrada del Campus',     'acceso',    '#2563EB', 'door-open',         4),
  ('SALIDA_EMERGENCIA', 'Salida de Emergencia',   'seguridad', '#EA580C', 'log-out',           5)
ON CONFLICT (codigo) DO UPDATE SET
  nombre    = EXCLUDED.nombre,
  categoria = EXCLUDED.categoria,
  color     = EXCLUDED.color,
  icono     = EXCLUDED.icono,
  orden     = EXCLUDED.orden;

CREATE TABLE IF NOT EXISTS public.punto_interes (
  id text PRIMARY KEY,
  codigo text UNIQUE NOT NULL,
  tipo text NOT NULL REFERENCES public.tipo_punto(codigo) ON UPDATE CASCADE,
  categoria text NOT NULL CHECK (categoria IN ('seguridad', 'salud', 'acceso')),
  nombre text NOT NULL,
  edificio_codigo text,
  edificio_nombre text,
  piso smallint NOT NULL DEFAULT 0,
  accesible boolean NOT NULL DEFAULT true,
  nota text,
  horario text,
  telefono text,
  extintor_agente text CHECK (
    extintor_agente IS NULL OR extintor_agente IN ('PQS', 'CO2', 'AGUA', 'ESPUMA', 'K')
  ),
  extintor_kg numeric(4, 1),
  extintor_vence date,
  foto_url text,
  geom geometry(Point, 4326) NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Índices Espaciales GiST y Auxiliares B-Tree
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_edificio_geom           ON public.edificio USING gist (geom);
CREATE INDEX IF NOT EXISTS idx_edificio_centro         ON public.edificio USING gist (centro);
CREATE INDEX IF NOT EXISTS idx_edificio_categoria      ON public.edificio (categoria);

CREATE INDEX IF NOT EXISTS idx_sendero_nodo_geom       ON public.sendero_nodo USING gist (geom);

CREATE INDEX IF NOT EXISTS idx_sendero_geom            ON public.sendero USING gist (geom);
CREATE INDEX IF NOT EXISTS idx_sendero_origen_destino  ON public.sendero (origen, destino);
CREATE INDEX IF NOT EXISTS idx_sendero_accesible       ON public.sendero (accesible);

CREATE INDEX IF NOT EXISTS idx_area_geom               ON public.area USING gist (geom);
CREATE INDEX IF NOT EXISTS idx_area_tipo               ON public.area (tipo);

CREATE INDEX IF NOT EXISTS idx_punto_interes_geom      ON public.punto_interes USING gist (geom);
CREATE INDEX IF NOT EXISTS idx_punto_interes_tipo      ON public.punto_interes (tipo);
CREATE INDEX IF NOT EXISTS idx_punto_interes_categoria ON public.punto_interes (categoria);

-- ----------------------------------------------------------------------------
-- 3. Topología de Red Peatonal (armar_red + Trigger)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.armar_red()
RETURNS integer
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  v_nodos integer := 0;
BEGIN
  -- Reiniciar enlaces origen/destino sin modificar `geom` (no re-dispara el trigger)
  UPDATE public.sendero
  SET origen = NULL,
      destino = NULL
  WHERE origen IS NOT NULL OR destino IS NOT NULL;

  DELETE FROM public.sendero_nodo;

  -- Extraer extremos únicos redondeados a grilla 0.00001° (~1.1 m)
  INSERT INTO public.sendero_nodo (geom)
  SELECT DISTINCT st_setsrid(st_snaptogrid(p, 0.00001), 4326)
  FROM (
    SELECT st_startpoint(geom) AS p FROM public.sendero
    UNION ALL
    SELECT st_endpoint(geom) AS p FROM public.sendero
  ) extremos
  WHERE p IS NOT NULL
  ON CONFLICT (geom) DO NOTHING;

  -- Vincular cada segmento de sendero a sus nodos origen y destino
  UPDATE public.sendero s
  SET origen  = n_o.id,
      destino = n_d.id
  FROM public.sendero_nodo n_o,
       public.sendero_nodo n_d
  WHERE n_o.geom = st_setsrid(st_snaptogrid(st_startpoint(s.geom), 0.00001), 4326)
    AND n_d.geom = st_setsrid(st_snaptogrid(st_endpoint(s.geom), 0.00001), 4326);

  SELECT count(*)::integer INTO v_nodos FROM public.sendero_nodo;
  RETURN v_nodos;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sendero_armar_red()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.armar_red();
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS sendero_armar_red_trg ON public.sendero;
CREATE TRIGGER sendero_armar_red_trg
  AFTER INSERT OR DELETE OR UPDATE OF geom ON public.sendero
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.trg_sendero_armar_red();

-- ----------------------------------------------------------------------------
-- 4. Enrutamiento Óptimo con pgRouting + Corredor de Seguridad (ruta)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.ruta(
  o_lon double precision,
  o_lat double precision,
  d_lon double precision,
  d_lat double precision,
  solo_accesible boolean DEFAULT false,
  radio_m double precision DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_origen_pt    geometry(Point, 4326) := st_setsrid(st_makepoint(o_lon, o_lat), 4326);
  v_destino_pt   geometry(Point, 4326) := st_setsrid(st_makepoint(d_lon, d_lat), 4326);
  v_nodo_origen  integer;
  v_nodo_destino integer;
  v_edges_sql    text;
  v_linea        geometry;
  v_longitud_m   numeric(10, 2) := 0;
  v_tiempo_min   numeric(8, 1) := 0;
  v_seguridad    jsonb := '[]'::jsonb;
BEGIN
  -- Buscar nodos más cercanos disponibles según modo de accesibilidad
  IF solo_accesible THEN
    SELECT n.id INTO v_nodo_origen
    FROM public.sendero_nodo n
    WHERE EXISTS (
      SELECT 1 FROM public.sendero s
      WHERE s.accesible = true AND (s.origen = n.id OR s.destino = n.id)
    )
    ORDER BY n.geom <-> v_origen_pt
    LIMIT 1;

    SELECT n.id INTO v_nodo_destino
    FROM public.sendero_nodo n
    WHERE EXISTS (
      SELECT 1 FROM public.sendero s
      WHERE s.accesible = true AND (s.origen = n.id OR s.destino = n.id)
    )
    ORDER BY n.geom <-> v_destino_pt
    LIMIT 1;

    v_edges_sql := $q$
      SELECT
        gid::bigint AS id,
        origen::bigint AS source,
        destino::bigint AS target,
        GREATEST(longitud_m::double precision, 0.1) AS cost,
        GREATEST(longitud_m::double precision, 0.1) AS reverse_cost
      FROM public.sendero
      WHERE origen IS NOT NULL
        AND destino IS NOT NULL
        AND accesible = true
    $q$;
  ELSE
    SELECT n.id INTO v_nodo_origen
    FROM public.sendero_nodo n
    ORDER BY n.geom <-> v_origen_pt
    LIMIT 1;

    SELECT n.id INTO v_nodo_destino
    FROM public.sendero_nodo n
    ORDER BY n.geom <-> v_destino_pt
    LIMIT 1;

    v_edges_sql := $q$
      SELECT
        gid::bigint AS id,
        origen::bigint AS source,
        destino::bigint AS target,
        GREATEST(longitud_m::double precision, 0.1) AS cost,
        GREATEST(longitud_m::double precision, 0.1) AS reverse_cost
      FROM public.sendero
      WHERE origen IS NOT NULL
        AND destino IS NOT NULL
    $q$;
  END IF;

  IF v_nodo_origen IS NULL OR v_nodo_destino IS NULL THEN
    RETURN jsonb_build_object(
      'encontrada', false,
      'longitud_m', 0,
      'tiempo_min', 0,
      'ruta', NULL,
      'seguridad', '[]'::jsonb
    );
  END IF;

  -- Caso borde: origen y destino caen en el mismo nodo
  IF v_nodo_origen = v_nodo_destino THEN
    v_linea := st_makeline(v_origen_pt, v_destino_pt);
    v_longitud_m := round(st_length(v_linea::geography)::numeric, 2);
    v_tiempo_min := round((v_longitud_m / 75.0)::numeric, 1);
  ELSE
    WITH pasos AS (
      SELECT r.seq, r.node, r.edge, s.origen, s.geom, s.longitud_m
      FROM pgr_dijkstra(
        v_edges_sql,
        v_nodo_origen::bigint,
        v_nodo_destino::bigint,
        directed => false
      ) r
      JOIN public.sendero s ON s.gid = r.edge
      WHERE r.edge > 0
      ORDER BY r.seq
    )
    SELECT
      st_linemerge(
        st_collect(
          CASE WHEN node = origen THEN geom ELSE st_reverse(geom) END
          ORDER BY seq
        )
      ),
      round(coalesce(sum(longitud_m), 0)::numeric, 2)
    INTO v_linea, v_longitud_m
    FROM pasos;

    IF v_linea IS NULL THEN
      RETURN jsonb_build_object(
        'encontrada', false,
        'longitud_m', 0,
        'tiempo_min', 0,
        'ruta', NULL,
        'seguridad', '[]'::jsonb
      );
    END IF;

    -- Velocidad peatonal promedio: 1.25 m/s = 75 m/min (SPEC_CONTRACTS.md)
    v_tiempo_min := round((v_longitud_m / 75.0)::numeric, 1);
  END IF;

  -- Puntos de seguridad y salud dentro del radio de cobertura de la ruta
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id',              p.id,
        'codigo',          p.codigo,
        'tipo',            p.tipo,
        'categoria',       p.categoria,
        'nombre',          p.nombre,
        'edificio_codigo', p.edificio_codigo,
        'edificio_nombre', p.edificio_nombre,
        'piso',            p.piso,
        'accesible',       p.accesible,
        'nota',            p.nota,
        'horario',         p.horario,
        'telefono',        p.telefono,
        'extintor_agente', p.extintor_agente,
        'extintor_kg',     p.extintor_kg,
        'extintor_vence',  p.extintor_vence,
        'distancia_m',     round(st_distance(p.geom::geography, v_linea::geography)::numeric, 1),
        'lon',             round(st_x(p.geom)::numeric, 6),
        'lat',             round(st_y(p.geom)::numeric, 6)
      )
      ORDER BY st_distance(p.geom::geography, v_linea::geography)
    ),
    '[]'::jsonb
  )
  INTO v_seguridad
  FROM public.punto_interes p
  WHERE p.categoria IN ('seguridad', 'salud')
    AND st_dwithin(p.geom::geography, v_linea::geography, greatest(radio_m, 1));

  RETURN jsonb_build_object(
    'encontrada', true,
    'longitud_m', v_longitud_m,
    'tiempo_min', v_tiempo_min,
    'ruta',       st_asgeojson(v_linea)::jsonb,
    'seguridad',  v_seguridad
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Búsqueda Alfanumérica Tolerante a Tildes (buscar)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.buscar(q text)
RETURNS TABLE (
  origen_tabla text,
  id text,
  codigo text,
  nombre text,
  subtipo text,
  categoria text,
  lon double precision,
  lat double precision
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  WITH termino AS (
    SELECT unaccent(lower(trim(coalesce(q, '')))) AS needle
  ),
  candidatos AS (
    SELECT
      'edificio'::text AS origen_tabla,
      e.id,
      e.codigo,
      e.nombre,
      e.categoria AS subtipo,
      e.categoria,
      st_x(e.centro) AS lon,
      st_y(e.centro) AS lat,
      CASE
        WHEN unaccent(lower(e.codigo)) = t.needle THEN 1
        WHEN unaccent(lower(e.nombre)) LIKE t.needle || '%' THEN 2
        WHEN unaccent(lower(e.nombre)) LIKE '%' || t.needle || '%' THEN 3
        ELSE 4
      END AS relevancia
    FROM public.edificio e
    CROSS JOIN termino t
    WHERE t.needle <> ''
      AND (
        unaccent(lower(e.nombre)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(e.codigo)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(e.categoria)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(coalesce(e.descripcion, ''))) LIKE '%' || t.needle || '%'
      )

    UNION ALL

    SELECT
      'punto_interes'::text AS origen_tabla,
      p.id,
      p.codigo,
      p.nombre,
      p.tipo AS subtipo,
      p.categoria,
      st_x(p.geom) AS lon,
      st_y(p.geom) AS lat,
      CASE
        WHEN unaccent(lower(p.codigo)) = t.needle THEN 1
        WHEN unaccent(lower(p.nombre)) LIKE t.needle || '%' THEN 2
        WHEN unaccent(lower(p.nombre)) LIKE '%' || t.needle || '%' THEN 3
        ELSE 4
      END AS relevancia
    FROM public.punto_interes p
    CROSS JOIN termino t
    WHERE t.needle <> ''
      AND (
        unaccent(lower(p.nombre)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(p.codigo)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(p.tipo)) LIKE '%' || t.needle || '%'
        OR unaccent(lower(coalesce(p.edificio_nombre, ''))) LIKE '%' || t.needle || '%'
        OR unaccent(lower(coalesce(p.nota, ''))) LIKE '%' || t.needle || '%'
      )
  )
  SELECT origen_tabla, id, codigo, nombre, subtipo, categoria, lon, lat
  FROM candidatos
  ORDER BY relevancia ASC, nombre ASC
  LIMIT 25;
$$;

-- ----------------------------------------------------------------------------
-- 6. Vista Resumen de Infraestructura del Campus
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.v_resumen_infraestructura
WITH (security_invoker = true) AS
SELECT
  (SELECT count(*)::integer FROM public.edificio) AS total_edificios,
  (SELECT round(coalesce(sum(area_m2), 0)::numeric, 2) FROM public.edificio) AS area_construida_m2,
  (SELECT count(*)::integer FROM public.sendero) AS total_senderos,
  (SELECT round(coalesce(sum(longitud_m), 0)::numeric, 2) FROM public.sendero) AS longitud_senderos_m,
  (SELECT count(*)::integer FROM public.area) AS total_areas,
  (SELECT round(coalesce(sum(area_m2), 0)::numeric, 2) FROM public.area) AS area_verde_m2,
  (SELECT count(*)::integer FROM public.punto_interes) AS total_puntos,
  (SELECT count(*)::integer FROM public.punto_interes WHERE categoria = 'seguridad') AS puntos_seguridad,
  (SELECT count(*)::integer FROM public.punto_interes WHERE categoria = 'salud') AS puntos_salud,
  (SELECT count(*)::integer FROM public.punto_interes WHERE categoria = 'acceso') AS puntos_acceso,
  (
    SELECT coalesce(jsonb_object_agg(categoria, total), '{}'::jsonb)
    FROM (
      SELECT categoria, count(*)::integer AS total
      FROM public.punto_interes
      GROUP BY categoria
    ) sub
  ) AS puntos_por_categoria;

-- ----------------------------------------------------------------------------
-- 6.1. RPCs GeoJSON para /api/campo (Vercel + Supabase Cloud)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.campo_listar_puntos()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT jsonb_build_object(
    'type', 'FeatureCollection',
    'features', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'type', 'Feature',
            'geometry', jsonb_build_object(
              'type', 'Point',
              'coordinates', jsonb_build_array(
                round(st_x(p.geom)::numeric, 6),
                round(st_y(p.geom)::numeric, 6)
              )
            ),
            'properties', jsonb_build_object(
              'id', p.id,
              'codigo', p.codigo,
              'tipo', p.tipo,
              'categoria', p.categoria,
              'nombre', p.nombre,
              'edificio_codigo', p.edificio_codigo,
              'edificio_nombre', p.edificio_nombre,
              'piso', p.piso,
              'accesible', p.accesible,
              'nota', p.nota,
              'horario', p.horario,
              'telefono', p.telefono,
              'extintor_agente', p.extintor_agente,
              'extintor_kg', p.extintor_kg,
              'extintor_vence', p.extintor_vence,
              'foto_url', p.foto_url,
              'creado_en', p.creado_en
            )
          )
          ORDER BY p.creado_en ASC, p.codigo ASC
        )
        FROM public.punto_interes p
      ),
      '[]'::jsonb
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.campo_crear_punto(
  p_id text,
  p_codigo text,
  p_tipo text,
  p_categoria text,
  p_nombre text,
  p_lng double precision,
  p_lat double precision
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.punto_interes;
  v_feature jsonb;
BEGIN
  INSERT INTO public.punto_interes (
    id, codigo, tipo, categoria, nombre, piso, accesible, geom
  )
  VALUES (
    p_id,
    p_codigo,
    p_tipo,
    p_categoria,
    p_nombre,
    0,
    true,
    st_setsrid(st_makepoint(round(p_lng::numeric, 6)::double precision, round(p_lat::numeric, 6)::double precision), 4326)
  )
  RETURNING * INTO v_row;

  v_feature := jsonb_build_object(
    'type', 'Feature',
    'geometry', jsonb_build_object(
      'type', 'Point',
      'coordinates', jsonb_build_array(round(st_x(v_row.geom)::numeric, 6), round(st_y(v_row.geom)::numeric, 6))
    ),
    'properties', jsonb_build_object(
      'id', v_row.id,
      'codigo', v_row.codigo,
      'tipo', v_row.tipo,
      'categoria', v_row.categoria,
      'nombre', v_row.nombre,
      'edificio_codigo', v_row.edificio_codigo,
      'edificio_nombre', v_row.edificio_nombre,
      'piso', v_row.piso,
      'accesible', v_row.accesible,
      'nota', v_row.nota,
      'horario', v_row.horario,
      'telefono', v_row.telefono,
      'extintor_agente', v_row.extintor_agente,
      'extintor_kg', v_row.extintor_kg,
      'extintor_vence', v_row.extintor_vence,
      'foto_url', v_row.foto_url,
      'creado_en', v_row.creado_en
    )
  );

  RETURN jsonb_build_object('feature', v_feature, 'puntos', public.campo_listar_puntos());
END;
$$;

CREATE OR REPLACE FUNCTION public.campo_actualizar_punto(
  p_id text,
  p_codigo text,
  p_tipo text,
  p_categoria text,
  p_nombre text,
  p_lng double precision,
  p_lat double precision
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.punto_interes;
  v_feature jsonb;
BEGIN
  UPDATE public.punto_interes
  SET
    codigo    = p_codigo,
    tipo      = p_tipo,
    categoria = p_categoria,
    nombre    = p_nombre,
    geom      = st_setsrid(st_makepoint(round(p_lng::numeric, 6)::double precision, round(p_lat::numeric, 6)::double precision), 4326)
  WHERE id = p_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_feature := jsonb_build_object(
    'type', 'Feature',
    'geometry', jsonb_build_object(
      'type', 'Point',
      'coordinates', jsonb_build_array(round(st_x(v_row.geom)::numeric, 6), round(st_y(v_row.geom)::numeric, 6))
    ),
    'properties', jsonb_build_object(
      'id', v_row.id,
      'codigo', v_row.codigo,
      'tipo', v_row.tipo,
      'categoria', v_row.categoria,
      'nombre', v_row.nombre,
      'edificio_codigo', v_row.edificio_codigo,
      'edificio_nombre', v_row.edificio_nombre,
      'piso', v_row.piso,
      'accesible', v_row.accesible,
      'nota', v_row.nota,
      'horario', v_row.horario,
      'telefono', v_row.telefono,
      'extintor_agente', v_row.extintor_agente,
      'extintor_kg', v_row.extintor_kg,
      'extintor_vence', v_row.extintor_vence,
      'foto_url', v_row.foto_url,
      'creado_en', v_row.creado_en
    )
  );

  RETURN jsonb_build_object('feature', v_feature, 'puntos', public.campo_listar_puntos());
END;
$$;

CREATE OR REPLACE FUNCTION public.campo_eliminar_punto(p_id text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.punto_interes WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object('deletedId', p_id, 'puntos', public.campo_listar_puntos());
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Políticas RLS Condicionales para Supabase Cloud (Seguras en Docker Local)
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  v_tabla text;
  v_tablas text[] := ARRAY[
    'edificio',
    'sendero_nodo',
    'sendero',
    'area',
    'tipo_punto',
    'punto_interes'
  ];
BEGIN
  -- Solo aplicar RLS cuando existen los roles estándar de Supabase (`anon` y `authenticated`)
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN

    FOREACH v_tabla IN ARRAY v_tablas LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_tabla);

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tabla || '_select_public', v_tabla);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true);',
        v_tabla || '_select_public',
        v_tabla
      );

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tabla || '_insert_auth', v_tabla);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (true);',
        v_tabla || '_insert_auth',
        v_tabla
      );

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tabla || '_update_auth', v_tabla);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (true) WITH CHECK (true);',
        v_tabla || '_update_auth',
        v_tabla
      );

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tabla || '_delete_auth', v_tabla);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (true);',
        v_tabla || '_delete_auth',
        v_tabla
      );
    END LOOP;

    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT SELECT ON public.edificio, public.sendero_nodo, public.sendero, public.area, public.tipo_punto, public.punto_interes TO anon, authenticated;
    GRANT ALL ON TABLE public.punto_interes TO service_role;
    GRANT SELECT ON public.v_resumen_infraestructura TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.ruta(double precision, double precision, double precision, double precision, boolean, double precision) TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.buscar(text) TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.campo_listar_puntos() TO anon, authenticated, service_role;

    REVOKE ALL ON FUNCTION public.campo_crear_punto(text, text, text, text, text, double precision, double precision) FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON FUNCTION public.campo_actualizar_punto(text, text, text, text, text, double precision, double precision) FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON FUNCTION public.campo_eliminar_punto(text) FROM PUBLIC, anon, authenticated;

    GRANT EXECUTE ON FUNCTION public.campo_crear_punto(text, text, text, text, text, double precision, double precision) TO service_role;
    GRANT EXECUTE ON FUNCTION public.campo_actualizar_punto(text, text, text, text, text, double precision, double precision) TO service_role;
    GRANT EXECUTE ON FUNCTION public.campo_eliminar_punto(text) TO service_role;
  END IF;
END;
$$;
