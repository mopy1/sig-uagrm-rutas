# @sig-uagrm/core

Paquete compartido para contratos y lógica GIS de **SIG UAGRM Rutas**.

En esta fase (M1) es solo un esqueleto: `src/index.ts` no exporta todavía
ningún símbolo. Su objetivo es alojar, sin acoplarse al frontend web ni a la
app móvil, los tipos GeoJSON, constantes del campus, validaciones y el motor
de rutas que hoy viven en `frontend/src/features/routing`.

## Estado

- Paquete privado, TypeScript, sin build publicado.
- `main`/`types` apuntan directamente a `src/index.ts`.
- No contiene dependencias de React, Next.js ni React Native.

## Uso previsto

```ts
import { /* futuros contratos */ } from "@sig-uagrm/core";
```

## Verificación

```bash
npm run typecheck
```
