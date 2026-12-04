# SIG UAGRM Rutas — App móvil

Esqueleto **M1** de la app móvil con **Expo + TypeScript + expo-router**, MapLibre
React Native y build Android vía EAS/Gradle.

## Requisitos

- Node.js 22
- npm
- Android Studio / Android SDK para builds locales
- `eas-cli` solo si se usa EAS Build

## Desarrollo

```bash
cd mobile
npm ci
npm run start
```

Atajos:

```bash
npm run android   # Expo Go / emulador Android
npm run ios       # macOS + Xcode
npm run web
```

La pantalla inicial es un placeholder en `app/index.tsx`.
El layout raíz de Expo Router está en `app/_layout.tsx`.

## Build Android local (APK)

```bash
cd mobile
npm ci
npm run prebuild:android
cd android
./gradlew assembleRelease
```

El APK queda en:

```text
mobile/android/app/build/outputs/apk/release/
```

## EAS Build

El perfil `preview` de `eas.json` genera un **APK** con distribución interna:

```bash
cd mobile
npx eas-cli build --platform android --profile preview
```

## CI

El workflow `.github/workflows/mobile-build.yml` se ejecuta únicamente en
`rolando-dev` y por `workflow_dispatch`. Instala con `npm ci`, ejecuta
`expo prebuild` para Android, compila con Gradle y publica el APK como
artefacto.

## Notas de esta fase

- No consume todavía `@sig-uagrm/core`; la integración se hará en una fase
  posterior.
- No hay mapa, rutas ni autenticación implementados.
- `android/` e `ios/` son generados por `expo prebuild` y están ignorados por Git.
