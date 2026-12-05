import { formatDistance, type RouteResult } from "@sig-uagrm/core";
import { Pressable, Text, View } from "react-native";

import { styles } from "./RouteSummaryPanel.styles";

interface RouteSummaryPanelProps {
  route: RouteResult;
  onClear: () => void;
}

export function RouteSummaryPanel({
  route,
  onClear,
}: RouteSummaryPanelProps) {
  return (
    <View style={styles.panel}>
      <Text style={styles.eyebrow}>Ruta peatonal</Text>
      <Text style={styles.title} numberOfLines={1}>
        {route.destination.nombre}
      </Text>

      {route.found ? (
        <View style={styles.metrics}>
          <View>
            <Text style={styles.metricValue}>
              {formatDistance(route.distanceM)}
            </Text>
            <Text style={styles.metricLabel}>distancia</Text>
          </View>
          <View>
            <Text style={styles.metricValue}>
              {route.durationMin.toFixed(1)} min
            </Text>
            <Text style={styles.metricLabel}>caminando</Text>
          </View>
        </View>
      ) : (
        <Text style={styles.reason}>
          {route.reason ?? "No se encontró una ruta peatonal."}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={onClear}
        style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
      >
        <Text style={styles.clearText}>Borrar ruta</Text>
      </Pressable>
    </View>
  );
}
