import type { SearchablePlace } from "@sig-uagrm/core";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { styles } from "./MapTopPanel.styles";

interface MapTopPanelProps {
  query: string;
  onChangeQuery: (value: string) => void;
  results: SearchablePlace[];
  onSubmit: () => void;
  onSelect: (place: SearchablePlace) => void;
  hasSelection: boolean;
  collapseSignal: number;
}

export function MapTopPanel({
  query,
  onChangeQuery,
  results,
  onSubmit,
  onSelect,
  hasSelection,
  collapseSignal,
}: MapTopPanelProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const collapse = useCallback(() => {
    Keyboard.dismiss();
    inputRef.current?.blur();
    setFocused(false);
    setCollapsed(true);
  }, []);

  useEffect(() => {
    if (collapseSignal > 0) collapse();
  }, [collapseSignal, collapse]);

  useEffect(() => {
    if (hasSelection) collapse();
  }, [hasSelection, collapse]);

  const handleSelect = (place: SearchablePlace) => {
    collapse();
    onSelect(place);
  };

  const handleSubmit = () => {
    if (results.length > 0) collapse();
    onSubmit();
  };

  const hasQuery = query.trim().length > 0;
  const showResults = focused && !hasSelection && results.length > 0;
  const showEmpty =
    focused && !hasSelection && hasQuery && results.length === 0;

  return (
    <View style={styles.card}>
      {collapsed ? null : (
        <>
          <Text style={styles.eyebrow}>UAGRM · Punto 22</Text>
          <Text style={styles.title}>SIG UAGRM Rutas</Text>
          <Text style={styles.subtitle}>Campus universitario · Santa Cruz</Text>
        </>
      )}

      <TextInput
        ref={inputRef}
        value={query}
        onChangeText={onChangeQuery}
        onSubmitEditing={handleSubmit}
        onFocus={() => {
          setFocused(true);
          setCollapsed(false);
        }}
        onBlur={() => setFocused(false)}
        placeholder="Buscar punto de interés…"
        placeholderTextColor="#64748b"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.input}
      />

      {showEmpty ? (
        <Text style={styles.empty}>Sin resultados para «{query.trim()}»</Text>
      ) : null}

      {showResults ? (
        <View style={styles.results}>
          {results.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => handleSelect(place)}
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
