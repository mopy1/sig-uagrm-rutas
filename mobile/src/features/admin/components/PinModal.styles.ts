import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(2, 6, 23, 0.78)",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.3)",
    backgroundColor: "#0f172a",
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(56, 189, 248, 0.15)",
    marginBottom: 14,
  },
  title: {
    color: "#f8fafc",
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  input: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
    backgroundColor: "rgba(2, 6, 23, 0.65)",
    color: "#f8fafc",
    fontSize: 16,
    letterSpacing: 2,
  },
  error: {
    color: "#fca5a5",
    fontSize: 13,
    marginTop: 10,
  },
  primary: {
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: "#38bdf8",
  },
  primaryDisabled: {
    backgroundColor: "rgba(56, 189, 248, 0.35)",
  },
  primaryPressed: {
    backgroundColor: "#7dd3fc",
  },
  primaryText: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "700",
  },
  cancel: {
    alignItems: "center",
    paddingVertical: 11,
    marginTop: 4,
  },
  cancelText: {
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "600",
  },
  server: {
    color: "#475569",
    fontSize: 10,
    textAlign: "center",
    marginTop: 6,
  },
});
