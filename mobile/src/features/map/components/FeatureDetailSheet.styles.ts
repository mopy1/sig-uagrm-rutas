import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  sheet: {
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    color: "#38bdf8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  close: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(56, 189, 248, 0.15)",
  },
  closePressed: {
    backgroundColor: "rgba(56, 189, 248, 0.3)",
  },
  closeText: {
    color: "#38bdf8",
    fontSize: 13,
    fontWeight: "600",
  },
  title: {
    color: "#f8fafc",
    fontSize: 20,
    fontWeight: "700",
    marginTop: 10,
  },
  code: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 4,
  },
  meta: {
    color: "#cbd5e1",
    fontSize: 14,
    marginTop: 8,
  },
  primary: {
    marginTop: 14,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#38bdf8",
  },
  primaryPressed: {
    backgroundColor: "#7dd3fc",
  },
  primaryText: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
  },
});
