import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },

  top: {
    paddingHorizontal: spacing.screen,
    paddingTop: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  headerContent: {
    flex: 1,
  },

  headerButton: {
    alignItems: "center",
    justifyContent: "center",
  },

  search: {
    marginHorizontal: spacing.screen,
    // marginTop: spacing.lg,
    // marginBottom: spacing.sm,
    minHeight: 52,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },

  searchInput: {
    flex: 1,
    height: 50,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.body,
    writingDirection: "rtl",
  },

  filterSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },

  filterRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },

  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  activeFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  filterText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },

  activeFilterText: {
    color: colors.white,
  },

  summary: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },

  summaryText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    lineHeight: 21,
  },

  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },

  productMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 72,
  },

  photo: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  details: {
    flex: 1,
    alignItems: "flex-end",
    minWidth: 0,
  },

  name: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
    width: "100%",
  },

  category: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },

  meta: {
    color: colors.muted,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    marginTop: spacing.xs,
    textAlign: "right",
  },

  price: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.sm,
    textAlign: "right",
  },
  // MARK:- 
  stockContainer: {
    alignItems: "center",
    // // minWidth: 58,
    // borderRadius: radius.md,
    // backgroundColor: colors.surfaceAlt,
    // padding: spacing.md
  },

  stockNumber: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.title,
  },

  stockUnit: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  lowStockNumber: {
    color: colors.warning,
  },

  lowStockLabel: {
    color: colors.warning,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  outStockNumber: {
    color: colors.danger,
  },

  outStockLabel: {
    color: colors.danger,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  addStockButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },

  sellButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },

  disabledButton: {
    opacity: 0.35,
  },

  actionText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },

  emptyContainer: {
    alignItems: "center",
    padding: spacing.xxxl,
    gap: spacing.md,
  },

  emptyTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
  },

  empty: {
    color: colors.muted,
    fontFamily: fonts.body,
    textAlign: "center",
    fontSize: typography.body,
    lineHeight: 24,
  },

  resetButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },

  resetButtonText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },

  dropdownRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: spacing.md,
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    zIndex: 20,
  },

  dropdownWrapper: {
    flex: 1,
    position: "relative",
    zIndex: 20,
  },

  filterTitle: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginBottom: spacing.sm,
  },

  dropdownButton: {
    minHeight: 46,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  dropdownText: {
    flex: 1,
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownMenu: {
    position: "absolute",
    top: 72,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.xs,
    zIndex: 100,
    elevation: 8,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },

  dropdownScroll: {
    // maxHeight: 190,
    height: "100%"

  },

  dropdownItem: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  dropdownItemActive: {
    backgroundColor: colors.tealSoft,
  },

  dropdownItemText: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownItemTextActive: {
    color: colors.primary,
  },

  photoCarousel: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    position: "relative",
  },

  photoScroll: {
    width: 64,
    height: 64,
  },

  photoImage: {
    width: 64,
    height: 64,
  },

  photoCounter: {
    position: "absolute",
    bottom: spacing.xs,
    right: spacing.xs,
    backgroundColor: "rgba(40,22,16,0.75)",
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },

  photoCounterText: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.caption,
  },
  availableStockLabel: {
    color: colors.success,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
});
