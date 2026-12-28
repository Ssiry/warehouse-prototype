import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerIcon: { borderRadius: radius.md },
  headerText: {
    flex: 1,
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  block: {
    backgroundColor: colors.border,
    borderRadius: radius.md,
    alignSelf: "flex-start",
  },
  hero: { height: 176, borderRadius: radius.xl },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: { borderRadius: radius.md },
});
