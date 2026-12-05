import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    left: 16,
    right: 84,
    bottom: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    backgroundColor: "rgba(15, 23, 42, 0.96)",
  },
  eyebrow: {
    color: "#38bdf8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  title: {
    color: "#f8fafc",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  metrics: {
    flexDirection: "row",
    gap: 28,
    marginTop: 12,
  },
  metricValue: {
    color: "#f8fafc",
    fontSize: 22,
    fontWeight: "700",
  },
  metricLabel: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 2,
  },
  reason: {
    color: "#fca5a5",
    fontSize: 13,
    marginTop: 10,
  },
  clear: {
    alignSelf: "flex-start",
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(248, 113, 113, 0.15)",
  },
  clearPressed: {
    backgroundColor: "rgba(248, 113, 113, 0.3)",
  },
  clearText: {
    color: "#fca5a5",
    fontSize: 13,
    fontWeight: "600",
  },
});
