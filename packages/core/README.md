# @sig-uagrm/core

Paquete compartido para contratos y lógica GIS de **SIG UAGRM Rutas**.

Su objetivo es alojar, sin acoplarse al frontend web ni a la app móvil, los
tipos GeoJSON, constantes del campus, validaciones y el motor de rutas que hoy
viven en `frontend/src/features/routing`.

## Estado

- Paquete privado, TypeScript, sin build publicado.
- `main`/`types` apuntan directamente a `src/index.ts`.
- No contiene dependencias de React, Next.js ni React Native.
- Exporta la configuración geográfica del campus (`src/config/campus.ts`).

## Uso

```ts
import {
  CAMPUS_CENTER,
  MAX_BOUNDS,
  MAX_BOUNDS_FLAT,
  HOME_VIEW,
} from "@sig-uagrm/core";
```

`MAX_BOUNDS` mantiene el formato anidado del mapa web
(`[[oeste, sur], [este, norte]]`); `MAX_BOUNDS_FLAT` es la variante plana que
espera MapLibre React Native.

## Verificación

```bash
npm run typecheck
```
