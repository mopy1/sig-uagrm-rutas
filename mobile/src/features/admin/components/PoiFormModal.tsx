import { Ionicons } from "@expo/vector-icons";
import type { LngLat, PoiFeature } from "@sig-uagrm/core";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { usePoiDraft } from "../hooks/usePoiDraft";
import type { PoiDraft, PoiFormMode } from "../types";
import { PoiPhotoField } from "./PoiPhotoField";
import { PoiTypeChips } from "./PoiTypeChips";
import { styles } from "./PoiFormModal.styles";

interface PoiFormModalProps {
  visible: boolean;
  mode: PoiFormMode;
  initialPoi: PoiFeature | null;
  defaultCoordinates: LngLat;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (draft: PoiDraft) => void;
  captureGps: () => Promise<LngLat | null>;
}

export function PoiFormModal({
  visible,
  mode,
  initialPoi,
  defaultCoordinates,
  saving,
  error,
  onClose,
  onSubmit,
  captureGps,
}: PoiFormModalProps) {
  const draft = usePoiDraft({
    visible,
    mode,
    initialPoi,
    defaultCoordinates,
    captureGps,
  });
  const isEdit = mode === "edit";
  const isExtintor = draft.tipo === "EXTINTOR";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEdit ? "Editar punto" : "Nuevo punto"}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              value={isExtintor ? "" : draft.nombre}
              onChangeText={draft.setNombre}
              editable={!isExtintor}
              placeholder={
                isExtintor ? "Extinguidor (automático)" : "Nombre del punto"
              }
              placeholderTextColor="#64748b"
              style={[styles.input, isExtintor && styles.inputDisabled]}
            />

            <Text style={styles.label}>Tipo</Text>
            <PoiTypeChips value={draft.tipo} onChange={draft.setTipo} />

            <View style={styles.switchRow}>
              <Text style={styles.label}>Accesible</Text>
              <Switch
                value={draft.accesible}
                onValueChange={draft.setAccesible}
                trackColor={{ true: "#38bdf8", false: "#334155" }}
              />
            </View>

            <Text style={styles.label}>Ubicación (lat, lng)</Text>
            <View style={styles.coordRow}>
              <Text style={styles.coordText}>
                {draft.coordinates[1].toFixed(5)},{" "}
                {draft.coordinates[0].toFixed(5)}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={draft.refreshGps}
                disabled={draft.locating}
                style={styles.gpsButton}
              >
                {draft.locating ? (
                  <ActivityIndicator color="#38bdf8" size="small" />
                ) : (
                  <Ionicons name="locate" size={16} color="#38bdf8" />
                )}
                <Text style={styles.gpsText}>Usar GPS</Text>
              </Pressable>
            </View>

            <PoiPhotoField
              uri={draft.fotoUri}
              capturing={draft.capturingPhoto}
              error={draft.photoError}
              hint="La foto se guarda en el dispositivo. TODO: subirla a Supabase Storage/S3. «Accesible» aún no lo persiste el backend."
              onCapture={draft.capturePhoto}
              onRemove={draft.removePhoto}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {draft.validationError ? (
              <Text style={styles.error}>{draft.validationError}</Text>
            ) : null}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            disabled={!draft.canSave || saving}
            onPress={() => onSubmit(draft.buildDraft())}
            style={({ pressed }) => [
              styles.saveButton,
              (!draft.canSave || saving) && styles.saveButtonDisabled,
              pressed && styles.saveButtonPressed,
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#0f172a" />
            ) : (
              <Text style={styles.saveText}>
                {isEdit ? "Guardar cambios" : "Crear punto"}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
