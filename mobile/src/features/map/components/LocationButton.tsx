import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable } from "react-native";

import { styles } from "./LocationButton.styles";

interface LocationButtonProps {
  onPress: () => void;
  loading: boolean;
}

export function LocationButton({ onPress, loading }: LocationButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Mi ubicación"
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {loading ? (
        <ActivityIndicator color="#0f172a" />
      ) : (
        <Ionicons name="locate" size={24} color="#0f172a" />
      )}
    </Pressable>
  );
}
