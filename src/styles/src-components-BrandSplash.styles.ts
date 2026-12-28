import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  name: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.title,
    letterSpacing: 1,
  },
  slogan: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  logo: {
    width: 176,
    height: 176,
    alignItems: "center",
    justifyContent: "center",
  },
});
