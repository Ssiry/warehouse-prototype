import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({

    content: {
        paddingHorizontal: spacing.screen,
        paddingTop: spacing.lg,
        paddingBottom: spacing.xxxl,
    },
    page: { flex: 1, backgroundColor: colors.background },
    safe: {
        flex: 1,
        backgroundColor: colors.background,
        padding: spacing.xl
    },



    subtitle: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.small,
        marginTop: 3,
    },
    empty: {
        alignItems: "center", paddingVertical: 70, gap: spacing.md
    },
    emptyTitle: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
    },
    itemCard: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: spacing.md,
        gap: spacing.md,
    },
    itemTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    itemDetails: { flex: 1, alignItems: "flex-end" },
    itemName: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        textAlign: "right",
    },
    stockText: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.caption,
        marginTop: 3,
    },
    itemBottom: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingTop: spacing.md,
    },
    quantityControl: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    quantityButton: {
        width: 32,
        height: 32,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        alignItems: "center",
        justifyContent: "center",
    },
    quantity: {
        color: colors.dark,
        fontFamily: fonts.english,
        fontSize: typography.body,
        minWidth: 20,
        textAlign: "center",
    },
    priceEditor: { alignItems: "flex-end", flex: 1 },
    fieldLabel: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.caption,
    },
    priceInput: {
        width: 85,
        minHeight: 36,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.sm,
        paddingHorizontal: spacing.sm,
        color: colors.dark,
        fontFamily: fonts.english,
        textAlign: "center",
    },
    lineTotal: {
        color: colors.primary,
        fontFamily: fonts.heading,
        fontSize: typography.small,
        paddingBottom: 8,
    },
    section: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: spacing.md,
        gap: spacing.sm,
    },
    sectionTitle: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        textAlign: "right",
    },
    input: {
        minHeight: 46,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        color: colors.dark,
        backgroundColor: colors.background,
        fontFamily: fonts.body,
    },
    summary: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    summaryLabel: { color: colors.muted, fontFamily: fonts.body },
    summaryValue: { color: colors.dark, fontFamily: fonts.english },
    totalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingTop: spacing.md,
    },
    totalLabel: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
    },
    totalValue: {
        color: colors.primary,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
    },
    primaryButton: {
        minHeight: 52,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
    },
    primaryButtonText: {
        color: colors.white,
        fontFamily: fonts.body,
        fontSize: typography.body,
    },
    disabled: { opacity: 0.45 },
});
