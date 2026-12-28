import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  header: {
    marginBottom: spacing.md,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    marginLeft: spacing.md,
    alignItems: "flex-end",
  },

  eyebrow: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    letterSpacing: 0.5,
    textAlign: "right",
  },

  title: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.display,
    marginTop: spacing.sm,
    textAlign: "right",
    lineHeight: 38,
  },

  subtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    marginTop: spacing.xs,
    textAlign: "right",
    lineHeight: 24,
  },

  section: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
    marginBottom: spacing.md,
    lineHeight: 30,
    // backgroundColor:""
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  metric: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 108,
  },

  metricTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  metricLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    flex: 1,
    lineHeight: 21,
  },

  metricValue: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.title,
    marginTop: spacing.lg,
    textAlign: "right",
  },
});
