import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Barrera de errores de nivel raíz: evita pantallas en blanco ante crashes de
 * render y ofrece una acción de reintento sin cerrar la app.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn("[ErrorBoundary] Crash capturado", error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const version = Constants.expoConfig?.version ?? "1.0.0";

      return (
        <View style={styles.container}>
          <View style={styles.iconBadge}>
            <Ionicons name="alert-circle-outline" size={40} color="#fca5a5" />
          </View>
          <Text style={styles.title}>Algo salió mal</Text>
          <Text style={styles.text}>
            La app encontró un error inesperado. Puedes intentar recuperarte sin
            cerrarla.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={this.handleRetry}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
            ]}
          >
            <Ionicons name="refresh" size={18} color="#0f172a" />
            <Text style={styles.buttonText}>Reintentar</Text>
          </Pressable>

          <Text style={styles.version}>SIG UAGRM Rutas · v{version}</Text>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    backgroundColor: "#0f172a",
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(248, 113, 113, 0.12)",
    marginBottom: 18,
  },
  title: {
    color: "#f8fafc",
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 8,
  },
  text: {
    color: "#94a3b8",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 340,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "#38bdf8",
  },
  buttonPressed: {
    backgroundColor: "#7dd3fc",
  },
  buttonText: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "700",
  },
  version: {
    color: "#475569",
    fontSize: 11,
    marginTop: 26,
  },
});
