import {
  POI_TYPE_LABELS,
  POI_TYPE_ORDER,
  type PoiType,
} from "@sig-uagrm/core";
import { Pressable, Text, View } from "react-native";

import { styles } from "./PoiFormModal.styles";

interface PoiTypeChipsProps {
  value: PoiType;
  onChange: (tipo: PoiType) => void;
}

export function PoiTypeChips({ value, onChange }: PoiTypeChipsProps) {
  return (
    <View style={styles.types}>
      {POI_TYPE_ORDER.map((tipo) => {
        const active = tipo === value;
        return (
          <Pressable
            key={tipo}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tipo)}
            style={[styles.typeChip, active && styles.typeChipActive]}
          >
            <Text style={[styles.typeText, active && styles.typeTextActive]}>
              {POI_TYPE_LABELS[tipo]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
