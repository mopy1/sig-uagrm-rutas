# 🗺️ SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)

> Documentación viva **Nivel 1 (Monorepo Root)** para el proyecto de **Sistemas de Información Geográfica (INF442-SA — UAGRM)**, Campus Universitario (Ciudad Universitaria, Santa Cruz de la Sierra).

---

## 🎯 Visión Global del Proyecto

Aplicación web SIG enfocada en la **orientación peatonal 3D y respuesta ante emergencias** dentro del campus de la UAGRM (**Punto 22**):

- **Mapa 3D interactivo del campus:** Edificios extruidos proporcionalmente a su altura (`pisos` / `altura_m`), senderos peatonales y accesibles, áreas deportivas/verdes y máscara perimetral del campus.
- **Capas de seguridad y acceso (5 tipos):** Visualización, búsqueda y filtrado de extinguidores, centros médicos, botiquines, entradas y salidas de emergencia.
- **Enrutamiento peatonal y accesibilidad:** Cálculo de ruta óptima entre edificios o puntos de interés (modo normal o accesible sin gradas) y ruta rápida hacia el punto de seguridad/emergencia más cercano.
- **Guía GPS en tiempo real con alerta de desvío:** Seguimiento de ubicación del usuario sobre la ruta activa con **alerta de desvío cuando se supera `> 15 m`** respecto a la polilínea planificada.
- **Tabla de infraestructura:** Vista tabular buscable y filtrable de edificios y equipamiento de seguridad conectada bidireccionalmente con el mapa.
- **Captura móvil oculta (`/campo`):** Interfaz mobile-first protegida por PIN (`CAMPUS_ADMIN_PIN`) enfocada exclusivamente en crear, editar y eliminar puntos marcados (5 tipos con `Extinguidor` sin campos opcionales) mediante pin en mapa, GPS o coordenadas/enlaces de Google Maps.

---

## 🌳 Árbol de Carpetas del Monorepo

```text
sig-uagrm-rutas/
├── AGENTS.md                 # (Este archivo) Contexto global Nivel 1
├── SPEC_CONTRACTS.md         # Contratos TypeScript, API /api/campo y constantes GIS
├── docker-compose.yml        # PostGIS 16 + pgRouting en puerto 5436 (restart: "no")
├── .env.example              # Plantilla de variables de entorno (Supabase, PIN, Postgres)
├── .gitignore                # Reglas Git (mantiene versionados frontend/public/data/*.geojson)
├── database/                 # Capa de datos GIS, ETL Python y SQL PostGIS/pgRouting
│   ├── AGENTS.md             # Documentación Nivel 2 de base de datos y scripts ETL
│   ├── init/                 # Scripts SQL montados en /docker-entrypoint-initdb.d
│   └── scripts/              # Limpieza OSM y generación de GeoJSON/seeds (clean_and_seed.py)
└── frontend/                 # Aplicación Next.js (React 19 + TS + Tailwind + shadcn + MapLibre)
    ├── AGENTS.md             # Documentación Nivel 2 de arquitectura Feature-Based
    ├── public/data/          # Capas GeoJSON limpias versionadas para modo local/fallback
    └── src/                  # Features modulares, rutas App Router y /api/campo
```

---

## 🔌 Puertos Locales

| Servicio | Puerto Local | Contenedor / Comando | Notas |
| :--- | :---: | :--- | :--- |
| **Frontend Next.js** | `:3000` | `cd frontend && npm run dev` | Incluye API Route `/api/campo` y vista oculta `/campo` |
| **PostGIS + pgRouting** | `:5436` | `siguagrm_postgis` (`5436:5432`) | PostgreSQL 16 + PostGIS + pgRouting (evita colisión con `:5433`, `:5434`, `:5435`) |

> **Regla estricta de RAM (WSL 8 GB):** El contenedor `siguagrm_postgis` usa obligatoriamente `restart: "no"`. Nunca cambiar a `always` ni `unless-stopped`; se enciende y apaga manualmente bajo demanda.

---

## ⚡ Comandos Rápidos

```bash
# 1. Ejecutar el frontend Next.js en desarrollo (http://localhost:3000)
cd frontend && npm run dev

# 2. Limpiar datos OSM y regenerar GeoJSON + SQL seeds
python3 database/scripts/clean_and_seed.py

# 3. Encender Docker bajo demanda y gestionar contenedores con TUI
dockon
lazydocker
# (Alternativa manual: docker compose up -d postgis-db | Al terminar: dockoff)

# 4. Validar tipos TypeScript y build de producción
cd frontend && npx tsc --noEmit && npm run build
```

---

## 🔄 Modo Híbrido de Datos (Cloud vs. Local Zero-Config)

El sistema está diseñado para funcionar tanto en despliegues con base de datos espacial en la nube como en demostraciones locales sin configuración previa:

1. **Modo Supabase Cloud (PostGIS + pgRouting + RLS):**
   - Se activa automáticamente cuando `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` están definidas en el entorno.
   - Usa tablas espaciales PostGIS (SRID `4326`), funciones RPC de enrutamiento (`pgRouting`) y políticas RLS para lectura pública + escritura autenticada/controlada.
2. **Modo Local / Fallback (Listo sin configuración):**
   - Cuando las variables de Supabase están vacías, la aplicación carga directamente las capas GeoJSON versionadas en `frontend/public/data/*.geojson`.
   - El enrutamiento peatonal corre sobre el grafo de caminos en memoria y las mutaciones de la vista `/campo` operan contra el endpoint Next.js `/api/campo` protegido con `x-admin-pin`.

---

## 📚 Documentación por Paquete y Contratos

- **Contratos compartidos (Fuente de Verdad):** [`SPEC_CONTRACTS.md`](./SPEC_CONTRACTS.md) — Interfaces TypeScript, esquema de `/api/campo` y límites geográficos del campus.
- **Base de datos y ETL:** [`database/AGENTS.md`](./database/AGENTS.md) — Esquema PostGIS/pgRouting, tablas, scripts Python y flujo de limpieza OSM.
- **Frontend Next.js:** [`frontend/AGENTS.md`](./frontend/AGENTS.md) — Estructura Feature-Based (`src/features/`), componentes granulares (`< 120` líneas), shadcn/ui y capa de mapa 3D.

---

## 🛡️ Convenciones de Ingeniería del Proyecto

- **Feature-Based estricto:** Cada dominio en `frontend/src/features/<modulo>/` agrupa sus propios `components/`, `hooks/`, `services/` y `types/` sin importar componentes privados de otros módulos.
- **Granularidad y UX sin páginas huérfanas:** Componentes `< 120` líneas, affordance clara en controles del mapa y navegación coherente (con `/campo` como ruta utilitaria protegida por PIN).
- **DB-First sin sobreingeniería:** Las geometrías y propiedades respetan 1:1 los contratos de [`SPEC_CONTRACTS.md`](./SPEC_CONTRACTS.md) tanto en GeoJSON como en PostGIS.
