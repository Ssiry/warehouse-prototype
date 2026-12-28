import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  canvas: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
  },
  appFrame: {
    flex: 1,
    width: "100%",
    alignSelf: "center",
    backgroundColor: colors.background,
  },
  webAppFrame: {
    maxWidth: 768,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
});
