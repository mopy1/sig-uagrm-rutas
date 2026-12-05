import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { verifyAdminPin } from "../../../lib/campo-client";
import { API_BASE_URL } from "../../../lib/env";
import { styles } from "./PinModal.styles";

interface PinModalProps {
  visible: boolean;
  onClose: () => void;
  onVerified: (pin: string) => void;
}

export function PinModal({ visible, onClose, onVerified }: PinModalProps) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (loading) return;
    setPin("");
    setError(null);
    onClose();
  };

  const submit = async () => {
    const value = pin.trim();
    if (!value || loading) return;

    setLoading(true);
    setError(null);
    try {
      const valid = await verifyAdminPin(value);
      if (!valid) {
        setError("PIN incorrecto. Inténtalo de nuevo.");
        return;
      }
      setPin("");
      onVerified(value);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo validar el PIN con el servidor.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.card}>
          <View style={styles.iconBadge}>
            <Ionicons name="lock-closed" size={22} color="#38bdf8" />
          </View>
          <Text style={styles.title}>Modo administrador</Text>
          <Text style={styles.subtitle}>
            Ingresa el PIN de administrador para crear, editar y eliminar
            puntos del campus.
          </Text>

          <TextInput
            value={pin}
            onChangeText={(value) => {
              setPin(value);
              if (error) setError(null);
            }}
            onSubmitEditing={submit}
            placeholder="PIN de administrador"
            placeholderTextColor="#64748b"
            secureTextEntry
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
            style={styles.input}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityRole="button"
            onPress={submit}
            disabled={loading || pin.trim().length === 0}
            style={({ pressed }) => [
              styles.primary,
              (loading || pin.trim().length === 0) && styles.primaryDisabled,
              pressed && styles.primaryPressed,
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#0f172a" />
            ) : (
              <Text style={styles.primaryText}>Validar PIN</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={close}
            disabled={loading}
            style={styles.cancel}
          >
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>

          <Text style={styles.server} numberOfLines={1}>
            Servidor: {API_BASE_URL}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
