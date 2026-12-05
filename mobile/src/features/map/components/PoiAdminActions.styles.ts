import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  editButton: {
    borderColor: "rgba(56, 189, 248, 0.45)",
    backgroundColor: "rgba(56, 189, 248, 0.12)",
  },
  deleteButton: {
    borderColor: "rgba(248, 113, 113, 0.45)",
    backgroundColor: "rgba(248, 113, 113, 0.12)",
  },
  pressed: {
    opacity: 0.8,
  },
  editText: {
    color: "#38bdf8",
    fontSize: 13,
    fontWeight: "600",
  },
  deleteText: {
    color: "#fca5a5",
    fontSize: 13,
    fontWeight: "600",
  },
});
