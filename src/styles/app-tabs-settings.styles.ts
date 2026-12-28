import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.screen, paddingBottom: 100 },
  sectionHeader: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm, },
  sectionTitle: { color: colors.dark, fontFamily: fonts.heading, fontSize: typography.heading, textAlign: "right", marginTop: spacing.lg, marginBottom: spacing.md },
  settingRow: { flexDirection: "row-reverse", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  settingIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.tealSoft, alignItems: "center", justifyContent: "center" },
  settingText: { flex: 1, alignItems: "flex-end", marginRight: spacing.md },
  settingTitle: { color: colors.dark, fontFamily: fonts.heading, fontSize: typography.subtitle, textAlign: "right" },
  settingSubtitle: { color: colors.muted, fontFamily: fonts.body, fontSize: typography.small, textAlign: "right", marginTop: 3 },
});
