import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";

const PHOTO_DIRECTORY = "poi-photos";

export interface PhotoCaptureState {
  capture: () => Promise<string | null>;
  capturing: boolean;
  error: string | null;
  clearError: () => void;
}

/**
 * Toma una foto con la cámara y la guarda como archivo local en el
 * dispositivo, devolviendo su URI (`file://...`).
 *
 * TODO(storage): subir la foto a Supabase Storage o S3 y persistir la URL
 * remota en `foto_url`. El backend actual de `/api/campo` no soporta subida,
 * por lo que la imagen se conserva solo localmente.
 */
export function usePhotoCapture(): PhotoCaptureState {
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const capture = useCallback(async (): Promise<string | null> => {
    setCapturing(true);
    setError(null);

    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError("Permiso de cámara denegado.");
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });

      if (result.canceled || result.assets.length === 0) return null;
      const asset = result.assets[0];

      const directory = new Directory(Paths.document, PHOTO_DIRECTORY);
      if (!directory.exists) {
        directory.create({ intermediates: true, idempotent: true });
      }

      const subtype = asset.mimeType?.split("/")[1] ?? "jpg";
      const extension =
        (subtype === "jpeg" ? "jpg" : subtype).replace(/[^a-z0-9]/gi, "") ||
        "jpg";
      const destination = new File(
        directory,
        `poi-${Date.now()}.${extension}`,
      );

      if (asset.base64) {
        destination.create({ overwrite: true });
        await destination.write(asset.base64, { encoding: "base64" });
      } else {
        const source = new File(asset.uri);
        await source.copy(destination, { overwrite: true });
      }

      return destination.uri;
    } catch (cause) {
      console.warn("[admin] No se pudo capturar la foto", cause);
      setError("No se pudo guardar la foto en el dispositivo.");
      return null;
    } finally {
      setCapturing(false);
    }
  }, []);

  return { capture, capturing, error, clearError };
}
