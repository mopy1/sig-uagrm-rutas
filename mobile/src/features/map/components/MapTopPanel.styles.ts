import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  card: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    backgroundColor: "rgba(15, 23, 42, 0.92)",
  },
  eyebrow: {
    color: "#38bdf8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    color: "#f8fafc",
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 2,
  },
  input: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    backgroundColor: "rgba(2, 6, 23, 0.65)",
    color: "#f8fafc",
    fontSize: 15,
  },
  empty: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 10,
  },
  results: {
    marginTop: 10,
    gap: 6,
  },
  resultRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
  },
  resultRowPressed: {
    backgroundColor: "rgba(56, 189, 248, 0.25)",
  },
  resultName: {
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "600",
  },
  resultSubtitle: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 2,
  },
});
