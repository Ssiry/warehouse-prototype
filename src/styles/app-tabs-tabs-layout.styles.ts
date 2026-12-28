import { StyleSheet } from "react-native";
import { colors, radius } from "../theme";

export default StyleSheet.create({
  cartIcon: {
    position: "relative",
  },
  cartDot: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
    borderWidth: 1,
    borderColor: colors.surface,
  },
});
