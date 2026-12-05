import { Ionicons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";

import { styles } from "./AdminControls.styles";

interface AdminControlsProps {
  isAuthenticated: boolean;
  hidden?: boolean;
  onAuthenticate: () => void;
  onAddPoi: () => void;
  onLogout: () => void;
}

/**
 * Accesos de administrador en la esquina inferior izquierda:
 * candado para autenticarse (o cerrar sesión) y botón «+» para crear un POI.
 */
export function AdminControls({
  isAuthenticated,
  hidden,
  onAuthenticate,
  onAddPoi,
  onLogout,
}: AdminControlsProps) {
  if (hidden) return null;

  return (
    <>
      {isAuthenticated ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Crear punto de interés"
          onPress={onAddPoi}
          style={({ pressed }) => [
            styles.fab,
            styles.addFab,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="add" size={28} color="#0f172a" />
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          isAuthenticated
            ? "Cerrar sesión de administrador"
            : "Iniciar sesión de administrador"
        }
        onPress={isAuthenticated ? onLogout : onAuthenticate}
        style={({ pressed }) => [
          styles.fab,
          styles.lockFab,
          isAuthenticated && styles.lockFabActive,
          pressed && styles.pressed,
        ]}
      >
        <View>
          <Ionicons
            name={isAuthenticated ? "lock-open" : "lock-closed"}
            size={22}
            color={isAuthenticated ? "#22c55e" : "#f8fafc"}
          />
        </View>
      </Pressable>
    </>
  );
}
