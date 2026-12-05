import { Ionicons } from "@expo/vector-icons";
import type { PoiFeature } from "@sig-uagrm/core";
import { Alert, Pressable, Text, View } from "react-native";

import { styles } from "./PoiAdminActions.styles";

interface PoiAdminActionsProps {
  poi: PoiFeature;
  onEdit: (poi: PoiFeature) => void;
  onDelete: (poi: PoiFeature) => void;
}

/** Acciones exclusivas del modo admin dentro de la ficha de un POI. */
export function PoiAdminActions({
  poi,
  onEdit,
  onDelete,
}: PoiAdminActionsProps) {
  const confirmDelete = () => {
    Alert.alert(
      "Eliminar punto",
      `¿Eliminar «${poi.properties.nombre}»? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () => onDelete(poi),
        },
      ],
    );
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={() => onEdit(poi)}
        style={({ pressed }) => [
          styles.button,
          styles.editButton,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="create-outline" size={16} color="#38bdf8" />
        <Text style={styles.editText}>Editar</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={confirmDelete}
        style={({ pressed }) => [
          styles.button,
          styles.deleteButton,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="trash-outline" size={16} color="#fca5a5" />
        <Text style={styles.deleteText}>Eliminar</Text>
      </Pressable>
    </View>
  );
}
