import type { SearchablePlace } from "@sig-uagrm/core";
import { Pressable, Text, TextInput, View } from "react-native";

import { styles } from "./MapTopPanel.styles";

interface MapTopPanelProps {
  query: string;
  onChangeQuery: (value: string) => void;
  results: SearchablePlace[];
  onSubmit: () => void;
  onSelect: (place: SearchablePlace) => void;
}

export function MapTopPanel({
  query,
  onChangeQuery,
  results,
  onSubmit,
  onSelect,
}: MapTopPanelProps) {
  const hasQuery = query.trim().length > 0;

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>UAGRM · Punto 22</Text>
      <Text style={styles.title}>SIG UAGRM Rutas</Text>
      <Text style={styles.subtitle}>Campus universitario · Santa Cruz</Text>

      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        onSubmitEditing={onSubmit}
        placeholder="Buscar punto de interés…"
        placeholderTextColor="#64748b"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.input}
      />

      {hasQuery && results.length === 0 ? (
        <Text style={styles.empty}>Sin resultados para «{query.trim()}»</Text>
      ) : null}

      {results.length > 0 ? (
        <View style={styles.results}>
          {results.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => onSelect(place)}
              style={({ pressed }) => [
                styles.resultRow,
                pressed && styles.resultRowPressed,
              ]}
            >
              <Text style={styles.resultName} numberOfLines={1}>
                {place.nombre}
              </Text>
              <Text style={styles.resultSubtitle} numberOfLines={1}>
                {place.subtitulo}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
