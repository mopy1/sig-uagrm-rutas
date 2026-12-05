import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";

import { styles } from "./PoiFormModal.styles";

interface PoiPhotoFieldProps {
  uri: string | null;
  capturing: boolean;
  error: string | null;
  hint: string;
  onCapture: () => void;
  onRemove: () => void;
}

export function PoiPhotoField({
  uri,
  capturing,
  error,
  hint,
  onCapture,
  onRemove,
}: PoiPhotoFieldProps) {
  return (
    <View style={styles.photoBlock}>
      <Text style={styles.label}>Foto del punto</Text>

      {uri ? (
        <Image source={{ uri }} style={styles.photo} resizeMode="cover" />
      ) : (
        <View style={styles.photoPlaceholder}>
          <Ionicons name="image-outline" size={28} color="#64748b" />
        </View>
      )}

      <View style={styles.photoActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onCapture}
          disabled={capturing}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.secondaryButtonPressed,
          ]}
        >
          {capturing ? (
            <ActivityIndicator color="#38bdf8" />
          ) : (
            <Ionicons name="camera" size={18} color="#38bdf8" />
          )}
          <Text style={styles.secondaryText}>
            {capturing ? "Guardando…" : "Tomar foto"}
          </Text>
        </Pressable>

        {uri ? (
          <Pressable accessibilityRole="button" onPress={onRemove}>
            <Text style={styles.removePhoto}>Quitar</Text>
          </Pressable>
        ) : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}
