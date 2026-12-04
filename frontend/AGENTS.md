# Frontend SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)

> Documentación viva **Nivel 2/3 (Frontend Next.js 16 + React 19 + MapLibre GL 6 + shadcn/ui Base UI)**.
> Contratos compartidos: [`../SPEC_CONTRACTS.md`](../SPEC_CONTRACTS.md).

---

## Arquitectura Feature-Based

```text
frontend/
├── public/data/                              # Capas GeoJSON limpias (fallback local Zero-Config)
│   ├── edificios.geojson                     # 179 polígonos MultiPolygon con altura_m (extrusión 3D)
│   ├── senderos.geojson                      # 746 tramos LineString (accesible / gradas)
│   ├── areas_verdes.geojson                  # 22 polígonos de canchas, parques y explanadas
│   ├── puntos_interes.geojson                # POIs marcados de seguridad, salud y acceso (5 tipos)
│   └── perimetro_campus.geojson              # Perímetro del campus + máscara exterior
└── src/
    ├── app/
    │   ├── layout.tsx                        # Fuentes Plus_Jakarta_Sans + JetBrains_Mono, TooltipProvider, Toaster
    │   ├── globals.css                       # Paleta institucional UAGRM Cobalto + MapLibre CSS + scrollbars
    │   ├── page.tsx                          # Ruta pública visitante (/) — Cero login, acceso directo al mapa 3D
    │   ├── campo/page.tsx                    # Ruta oculta (/campo) — Relevamiento móvil protegido por PIN
    │   └── api/campo/route.ts                # API híbrida CRUD (local GeoJSON / Supabase PostGIS) con x-admin-pin
    ├── components/ui/                        # Primitivos shadcn/ui (style: base-nova / @base-ui/react)
    ├── lib/
    │   ├── supabase.ts                       # Cliente condicional Supabase + isSupabaseConfigured()
    │   ├── campus-data.ts                    # Carga híbrida de capas GeoJSON + /api/campo y helpers CRUD
    │   └── utils.ts                          # Utilidad cn()
    ├── types/
    │   └── campus.ts                         # Tipos GeoJSON, contratos /api/campo y estado del mapa/rutas/consultas
    └── features/
        ├── map/                              # Mapa 3D MapLibre GL delimitado al Campus UAGRM (MAX_BOUNDS)
        │   ├── config.ts                     # HOME_VIEW, MAX_BOUNDS, paletas (light/satellite/dark), colores POIs
        │   ├── lib/
        │   │   ├── build-style.ts            # Generador de estilos Carto Positron / Esri Satélite / Carto Dark
        │   │   └── map-layers.ts             # Fuentes, extrusión 3D, etiquetas >=16.3, ruta, buffers y marcador GPS
        │   ├── hooks/
        │   │   ├── useCampusMap.ts           # Ciclo de vida MapLibre GL, marcadores A/B, clics y transiciones 2D/3D
        │   │   └── useCampusExperienceState.ts # Estado orquestador del visitante (rutas, emergencias, consultas)
        │   └── components/
        │       ├── CampusExperience.tsx      # Composición principal (carga CampusMapCanvas con next/dynamic ssr:false)
        │       ├── CampusMapCanvas.tsx       # Contenedor interactivo del lienzo MapLibre + banners de selección/consulta
        │       ├── MapFloatingControls.tsx   # Controles flotantes (2D/3D, Centrar UAGRM, Mi GPS, Leyenda)
        │       ├── ThemeModeToggle.tsx       # Selector ToggleGroup (Mapa 3D | Satélite | Oscuro)
        │       ├── MapLegendPanel.tsx        # Simbología cartográfica y switches de visibilidad por capa
        │       ├── FeatureDetailCard.tsx     # Ficha contextual al tocar un edificio o POI (Ir hasta aquí / Salir)
        │       └── FeatureDetailBody.tsx     # Métricas de edificio (pisos/altura/m²) o detalles de seguridad/extintor
        ├── routing/                          # Motor Punto 22: Dijkstra + seguridad en recorrido + guía GPS
        │   ├── lib/
        │   │   ├── dijkstra.ts               # Grafo peatonal (~2m snap + densificado + puente 7.5m), Dijkstra y Turf
        │   │   └── spatial-queries.ts        # Búsqueda priorizada sin tildes, emergencia más cercana y proximidad
        │   ├── hooks/
        │   │   └── useRouteGuidance.ts       # Guía GPS real (watchPosition) + simulación + alerta/beep desvío > 15 m
        │   └── components/
        │       ├── RoutePanel.tsx            # Panel flotante minimalista de 1 paso (¿A dónde vas? + Desde + Emergencias)
        │       ├── CampusHeader.tsx          # Encabezado Guía UAGRM + botón directo Cerca de mí
        │       ├── PlaceSearchInput.tsx      # Buscador único con lupa y destinos frecuentes de la UAGRM
        │       ├── PlaceSuggestionList.tsx   # Lista desplegable con iconos semánticos (sin códigos técnicos)
        │       ├── OriginSelectorRow.tsx     # Barra compacta Desde + Mi GPS + Cambiar origen
        │       ├── EmergencyQuickBar.tsx     # 3 botones rápidos: Extintor, Médico y Salida más cercana
        │       ├── RouteSummaryCard.tsx      # Tiempo estimado grande (min) + distancia (m) + guía
        │       ├── GuidanceStatusBox.tsx     # Controles Iniciar guía GPS / Ver recorrido / Probar desvío (> 15 m)
        │       └── SafetyAlongRouteList.tsx  # Lista de extintores, salud y salidas detectados en el recorrido
        ├── infrastructure/                   # Modal simple Lugares cerca de vos (proximidad ordenada en metros)
        │   └── components/
        │       ├── InfrastructureModal.tsx   # Dialog/Bottom-sheet directo de Lugares cerca de vos
        │       └── NearbyPlacesTab.tsx       # Buscador + chips + lista ordenada por metros desde GPS/origen con botón Ir
        └── field-admin/                      # Herramienta móvil oculta en /campo (relevamiento de puntos marcados)
            ├── lib/
            │   └── parse-coordinates.ts      # Parser Google Maps (decimal, DMS, URLs), par lat/lng y validación MAX_BOUNDS
            ├── hooks/
            │   ├── useFieldMiniMap.ts        # Mini-mapa MapLibre con edificios de referencia, pin arrastrable y selección de POIs
            │   └── useFieldCaptureState.ts   # Estado de coordenadas, pestañas (nuevo/editar/lista), GPS y mutaciones de POIs
            └── components/
                ├── FieldAdminPage.tsx        # Guardia de sesión por PIN (sessionStorage)
                ├── PinGateCard.tsx           # Pantalla de validación de PIN vía POST /api/campo + enlace a /
                ├── FieldCaptureView.tsx      # Vista mobile-first con mini-mapa, entrada de coordenadas y pestañas CRUD de POIs
                ├── FieldMiniMap.tsx          # Contenedor dinámico (ssr:false) del mini-mapa
                ├── CoordinateInputCard.tsx   # Pegado rápido Google Maps (decimal/DMS/URL), inputs Lat/Lng y botón Mi GPS
                ├── PoiTypeSelector.tsx       # Selector visual de 5 tipos (Extinguidor, Centro médico, Botiquín, Salida, Entrada)
                ├── PoiFormCard.tsx           # Alta rápida de puntos marcados (Extinguidor automático sin campos opcionales)
                ├── PoiEditCard.tsx           # Edición de tipo, nombre y coordenadas de un punto marcado existente
                └── RegisteredPoisCard.tsx    # Listado con coordenadas, acceso rápido a editar y borrado de puntos registrados
```

---

## Rutas y Flujo de Datos Híbrido

| Ruta | Audiencia | Autenticación | Propósito |
| :--- | :--- | :--- | :--- |
| `/` | Visitantes / Estudiantes | Ninguna (directo al mapa) | Mapa 3D, enrutamiento peatonal accesible, emergencias, guía GPS y consultas SIG |
| `/campo` | Brigada / Admin SIG | PIN (`x-admin-pin`, guardado en `sessionStorage`) | Alta, edición y eliminación de puntos marcados (5 tipos con `Extinguidor` sin campos opcionales) vía mapa, GPS o coordenadas de Google Maps |
| `/api/campo` | API App Router | Lectura pública `GET`; escritura con `x-admin-pin` | Persistencia híbrida en GeoJSON local (`public/data/`) o Supabase PostGIS |

### Flujo de Carga
1. `loadCampusDataset()` obtiene las 5 capas GeoJSON de `/data/` con `{ cache: "no-store" }` (con nombres canónicos y fallback automático).
2. En paralelo consulta `GET /api/campo` para sincronizar mutaciones recientes de `puntos` tanto en modo local como en modo Supabase Cloud (`isSupabaseConfigured()`).
3. Todas las operaciones de grafos peatonales (`dijkstra.ts`) y consultas espaciales (`spatial-queries.ts`) corren en cliente con `@turf/turf` sin requerir backend adicional.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
