/**
 * Configuración de entorno de la app móvil.
 *
 * La URL del backend se inyecta en build-time mediante
 * `EXPO_PUBLIC_API_BASE_URL` (ver `mobile/.env.example`):
 *
 * - Local:      `http://192.168.1.100:3000` (IP de tu máquina en la LAN)
 * - Producción: `https://<tu-deploy>.vercel.app`
 *
 * Cambiando únicamente esta variable se migra entre local y producción sin
 * tocar el código. `localhost` no es accesible desde un teléfono físico.
 */
const FALLBACK_API_BASE_URL = "http://localhost:3000";

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export const API_BASE_URL = normalizeBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL ?? FALLBACK_API_BASE_URL,
);

/** Endpoint híbrido de lectura/escritura de POIs con `x-admin-pin`. */
export const API_CAMPO_URL = `${API_BASE_URL}/api/campo`;
