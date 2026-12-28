import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  rootSheet: {
    justifyContent: "flex-end",
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  rootDialog: {
    justifyContent: "center",
  },
  rootDesktop: {
    padding: spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(40,22,16,0.5)",
  },
  panel: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    overflow: "hidden",
  },
  sheetPanel: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
  },
  dialogPanel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
  },
  desktopPanel: {
    borderRadius: radius.xl,
  },
});
