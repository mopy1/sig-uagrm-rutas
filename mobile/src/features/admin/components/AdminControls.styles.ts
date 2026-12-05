import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    left: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  lockFab: {
    bottom: 24,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    backgroundColor: "#1e293b",
  },
  lockFabActive: {
    borderColor: "rgba(34, 197, 94, 0.6)",
    backgroundColor: "rgba(34, 197, 94, 0.15)",
  },
  addFab: {
    bottom: 88,
    backgroundColor: "#38bdf8",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
