import {
  BUILDING_CATEGORY_LABELS,
  POI_TYPE_LABELS,
  type PoiFeature,
  type SelectedFeature,
} from "@sig-uagrm/core";
import { Pressable, Text, View } from "react-native";

import { styles } from "./FeatureDetailSheet.styles";
import { PoiAdminActions } from "./PoiAdminActions";

interface FeatureDetailSheetProps {
  selected: SelectedFeature | null;
  onClose: () => void;
  onTraceRoute: (poi: PoiFeature) => void;
  isAdmin: boolean;
  onEditPoi: (poi: PoiFeature) => void;
  onDeletePoi: (poi: PoiFeature) => void;
}

function buildDetail(selected: SelectedFeature) {
  if (selected.kind === "building") {
    const properties = selected.feature.properties;
    const pisos = `${properties.pisos} ${
      properties.pisos === 1 ? "piso" : "pisos"
    }`;
    return {
      badge: BUILDING_CATEGORY_LABELS[properties.categoria],
      title: properties.nombre,
      code: properties.codigo,
      meta: `${pisos} · ${properties.altura_m.toFixed(1)} m · ${Math.round(
        properties.area_m2,
      )} m²`,
    };
  }

  const properties = selected.feature.properties;
  const metaParts = [
    properties.edificio_nombre,
    properties.accesible ? "Accesible" : null,
  ].filter((value): value is string => Boolean(value));

  return {
    badge: POI_TYPE_LABELS[properties.tipo],
    title: properties.nombre,
    code: properties.codigo,
    meta: metaParts.join(" · "),
  };
}

export function FeatureDetailSheet({
  selected,
  onClose,
  onTraceRoute,
  isAdmin,
  onEditPoi,
  onDeletePoi,
}: FeatureDetailSheetProps) {
  if (!selected) return null;

  const detail = buildDetail(selected);

  return (
    <View style={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.badge}>{detail.badge}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
        >
          <Text style={styles.closeText}>Cerrar</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>{detail.title}</Text>
      <Text style={styles.code}>{detail.code}</Text>
      {detail.meta ? <Text style={styles.meta}>{detail.meta}</Text> : null}

      {selected.kind === "poi" ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => onTraceRoute(selected.feature)}
            style={({ pressed }) => [
              styles.primary,
              pressed && styles.primaryPressed,
            ]}
          >
            <Text style={styles.primaryText}>Trazar ruta</Text>
          </Pressable>

          {isAdmin ? (
            <PoiAdminActions
              poi={selected.feature}
              onEdit={onEditPoi}
              onDelete={onDeletePoi}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
