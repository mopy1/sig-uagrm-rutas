import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import type {
  PoiCategory,
  PoiFeature,
  PoiProperties,
  PoisFeatureCollection,
  PoiType,
} from '@/types/campus';

// ============================================================================
// Contratos y Constantes (SPEC_CONTRACTS.md)
// ============================================================================

const MAX_BOUNDS: readonly [readonly [number, number], readonly [number, number]] = [
  [-63.2045, -17.7848],
  [-63.1846, -17.7678],
];

const POI_TYPE_TO_CATEGORY: Record<PoiType, PoiCategory> = {
  EXTINTOR: 'seguridad',
  SALIDA_EMERGENCIA: 'seguridad',
  CENTRO_MEDICO: 'salud',
  BOTIQUIN: 'salud',
  ENTRADA: 'acceso',
};

const POI_TYPE_PREFIX: Record<PoiType, string> = {
  EXTINTOR: 'EXT',
  CENTRO_MEDICO: 'MED',
  BOTIQUIN: 'BOT',
  ENTRADA: 'ENT',
  SALIDA_EMERGENCIA: 'SAL',
};

// ============================================================================
// Helpers de Archivo, Supabase Híbrido, Validación y Seguridad
// ============================================================================

const DATA_DIR = path.join(process.cwd(), 'public', 'data');
const POIS_FILE = path.join(DATA_DIR, 'puntos_interes.geojson');

function getSupabaseServerClient(requireAdmin: boolean): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  const key = requireAdmin ? serviceKey : serviceKey || anonKey;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function errorJson(error: string, status: number): NextResponse {
  return NextResponse.json({ ok: false, error }, { status });
}

function validateAdminPin(request: NextRequest): NextResponse | null {
  const expectedPin = (process.env.CAMPUS_ADMIN_PIN || 'uagrm2026').trim();
  const providedPin = request.headers.get('x-admin-pin')?.trim() ?? '';
  if (!providedPin || providedPin !== expectedPin) {
    return errorJson('PIN de administrador inválido', 401);
  }
  return null;
}

function isWithinMaxBounds(coords: unknown): coords is [number, number] {
  if (!Array.isArray(coords) || coords.length !== 2) return false;
  const [lng, lat] = coords;
  if (typeof lng !== 'number' || typeof lat !== 'number') return false;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
  return (
    lng >= MAX_BOUNDS[0][0] &&
    lng <= MAX_BOUNDS[1][0] &&
    lat >= MAX_BOUNDS[0][1] &&
    lat <= MAX_BOUNDS[1][1]
  );
}

function isPoiType(value: unknown): value is PoiType {
  return typeof value === 'string' && value in POI_TYPE_TO_CATEGORY;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function round6(val: number): number {
  return Math.round(val * 1e6) / 1e6;
}

function nextPoiCode(tipo: PoiType, existing: PoisFeatureCollection['features']): string {
  const prefix = POI_TYPE_PREFIX[tipo];
  const used = new Set(existing.map((f) => f.properties.codigo));
  let seq = 1;
  for (const feat of existing) {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(feat.properties.codigo);
    if (match) {
      seq = Math.max(seq, Number.parseInt(match[1], 10) + 1);
    }
  }
  let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

async function readPoisFile(): Promise<PoisFeatureCollection> {
  const raw = await fs.readFile(POIS_FILE, 'utf-8');
  return JSON.parse(raw) as PoisFeatureCollection;
}

async function writePoisFile(data: PoisFeatureCollection): Promise<void> {
  await fs.writeFile(POIS_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
}

async function readPoisFromSupabase(client: SupabaseClient): Promise<PoisFeatureCollection> {
  const { data, error } = await client.rpc('campo_listar_puntos');
  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudieron leer los puntos desde Supabase');
  }
  return data as PoisFeatureCollection;
}

// ============================================================================
// Handlers HTTP: GET / POST / PATCH / DELETE
// ============================================================================

export async function GET(): Promise<NextResponse> {
  try {
    const sb = getSupabaseServerClient(false);
    if (sb) {
      try {
        const puntos = await readPoisFromSupabase(sb);
        return NextResponse.json({ ok: true, puntos }, { status: 200 });
      } catch {
        // Fallback silencioso a GeoJSON estático si Supabase aún no tiene cargadas las tablas
      }
    }
    const puntos = await readPoisFile();
    return NextResponse.json({ ok: true, puntos }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al leer puntos de interés';
    return errorJson(message, 500);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const authError = validateAdminPin(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson('Cuerpo JSON inválido', 400);
  }

  if (!isRecord(body) || typeof body.action !== 'string') {
    return errorJson('Se requiere el campo "action"', 400);
  }

  if (body.action === 'verify_pin') {
    return NextResponse.json({ ok: true, valid: true }, { status: 200 });
  }

  if (body.action !== 'create_poi') {
    return errorJson(`Acción POST no soportada: ${body.action}`, 400);
  }

  if (!isRecord(body.poi)) {
    return errorJson('Se requiere el objeto "poi"', 400);
  }

  const rawPoi = body.poi;
  if (!isPoiType(rawPoi.tipo)) {
    return errorJson('Tipo de punto de interés inválido', 400);
  }
  if (!isWithinMaxBounds(rawPoi.coordinates)) {
    return errorJson('Coordenadas fuera de los límites válidos del campus (MAX_BOUNDS)', 400);
  }

  let nombre: string;
  if (rawPoi.tipo === 'EXTINTOR') {
    nombre = 'Extinguidor';
  } else {
    if (typeof rawPoi.nombre !== 'string' || rawPoi.nombre.trim().length === 0) {
      return errorJson('El nombre del punto es obligatorio', 400);
    }
    nombre = rawPoi.nombre.trim();
  }

  const [lng, lat] = [round6(rawPoi.coordinates[0]), round6(rawPoi.coordinates[1])];
  const categoria = POI_TYPE_TO_CATEGORY[rawPoi.tipo];

  try {
    const sb = getSupabaseServerClient(true);
    if (sb) {
      const current = await readPoisFromSupabase(sb);
      const id = `poi-${randomUUID().slice(0, 8)}`;
      const codigo = nextPoiCode(rawPoi.tipo, current.features);
      const { data, error } = await sb.rpc('campo_crear_punto', {
        p_id: id,
        p_codigo: codigo,
        p_tipo: rawPoi.tipo,
        p_categoria: categoria,
        p_nombre: nombre,
        p_lng: lng,
        p_lat: lat,
      });
      if (error || !data) {
        return errorJson(error?.message ?? 'Error al insertar punto en Supabase', 500);
      }
      const res = data as { feature: PoiFeature; puntos: PoisFeatureCollection };
      return NextResponse.json({ ok: true, feature: res.feature, puntos: res.puntos }, { status: 201 });
    }

    const puntos = await readPoisFile();
    const id = `poi-${randomUUID().slice(0, 8)}`;
    const codigo = nextPoiCode(rawPoi.tipo, puntos.features);

    const feature: PoiFeature = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lng, lat] },
      properties: {
        id,
        codigo,
        tipo: rawPoi.tipo,
        categoria,
        nombre,
        edificio_codigo: null,
        edificio_nombre: null,
        piso: 0,
        accesible: true,
        nota: null,
        horario: null,
        telefono: null,
        extintor_agente: null,
        extintor_kg: null,
        extintor_vence: null,
        foto_url: null,
        creado_en: new Date().toISOString(),
      },
    };

    puntos.features.push(feature);
    await writePoisFile(puntos);

    return NextResponse.json({ ok: true, feature, puntos }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al guardar punto de interés';
    return errorJson(message, 500);
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const authError = validateAdminPin(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson('Cuerpo JSON inválido', 400);
  }

  if (!isRecord(body) || typeof body.action !== 'string' || typeof body.id !== 'string') {
    return errorJson('Se requieren los campos "action" e "id"', 400);
  }

  if (body.action !== 'update_poi') {
    return errorJson(`Acción PATCH no soportada: ${body.action}`, 400);
  }

  if (!isRecord(body.patch)) {
    return errorJson('Se requiere el objeto "patch"', 400);
  }

  try {
    const sb = getSupabaseServerClient(true);
    const puntos = sb ? await readPoisFromSupabase(sb) : await readPoisFile();
    const feature = puntos.features.find((f) => f.properties.id === body.id);
    if (!feature) {
      return errorJson(`Punto de interés no encontrado: ${body.id}`, 404);
    }

    const patch = body.patch;
    const nextProps: PoiProperties = { ...feature.properties };
    let nextCoordinates: [number, number] = [
      round6(feature.geometry.coordinates[0]),
      round6(feature.geometry.coordinates[1]),
    ];

    if (patch.coordinates !== undefined) {
      if (!isWithinMaxBounds(patch.coordinates)) {
        return errorJson('Coordenadas fuera de los límites válidos del campus (MAX_BOUNDS)', 400);
      }
      nextCoordinates = [round6(patch.coordinates[0]), round6(patch.coordinates[1])];
    }

    if (patch.tipo !== undefined) {
      if (!isPoiType(patch.tipo)) {
        return errorJson('Tipo de POI inválido en patch', 400);
      }
      if (patch.tipo !== feature.properties.tipo) {
        nextProps.codigo = nextPoiCode(
          patch.tipo,
          puntos.features.filter((f) => f.properties.id !== feature.properties.id),
        );
      }
      nextProps.tipo = patch.tipo;
      nextProps.categoria = POI_TYPE_TO_CATEGORY[patch.tipo];
    }

    if (nextProps.tipo === 'EXTINTOR') {
      nextProps.nombre = 'Extinguidor';
    } else if (patch.nombre !== undefined) {
      if (typeof patch.nombre !== 'string' || patch.nombre.trim().length === 0) {
        return errorJson('El nombre del punto es obligatorio', 400);
      }
      nextProps.nombre = patch.nombre.trim();
    }

    if (sb) {
      const { data, error } = await sb.rpc('campo_actualizar_punto', {
        p_id: body.id,
        p_codigo: nextProps.codigo,
        p_tipo: nextProps.tipo,
        p_categoria: nextProps.categoria,
        p_nombre: nextProps.nombre,
        p_lng: nextCoordinates[0],
        p_lat: nextCoordinates[1],
      });
      if (error) {
        return errorJson(error.message, 500);
      }
      if (!data) {
        return errorJson(`Punto de interés no encontrado: ${body.id}`, 404);
      }
      const res = data as { feature: PoiFeature; puntos: PoisFeatureCollection };
      return NextResponse.json({ ok: true, feature: res.feature, puntos: res.puntos }, { status: 200 });
    }

    feature.geometry.coordinates = nextCoordinates;
    feature.properties = nextProps;
    await writePoisFile(puntos);

    return NextResponse.json({ ok: true, feature, puntos }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al actualizar POI';
    return errorJson(message, 500);
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const authError = validateAdminPin(request);
  if (authError) return authError;

  const id = request.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return errorJson('Se requiere el parámetro de consulta "id"', 400);
  }

  try {
    const sb = getSupabaseServerClient(true);
    if (sb) {
      const { data, error } = await sb.rpc('campo_eliminar_punto', { p_id: id });
      if (error) {
        return errorJson(error.message, 500);
      }
      if (!data) {
        return errorJson(`Punto de interés no encontrado: ${id}`, 404);
      }
      const res = data as { deletedId: string; puntos: PoisFeatureCollection };
      return NextResponse.json({ ok: true, deletedId: res.deletedId, puntos: res.puntos }, { status: 200 });
    }

    const puntos = await readPoisFile();
    const index = puntos.features.findIndex((f) => f.properties.id === id);
    if (index === -1) {
      return errorJson(`Punto de interés no encontrado: ${id}`, 404);
    }

    puntos.features.splice(index, 1);
    await writePoisFile(puntos);

    return NextResponse.json({ ok: true, deletedId: id, puntos }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al eliminar POI';
    return errorJson(message, 500);
  }
}
