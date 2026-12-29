import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
        padding: spacing.xl
    },
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    content: {
        padding: spacing.screen,
        paddingBottom: spacing.xxxl,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.background,
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.screen,
        // borderBottomColor: "#8a8a8a"
    },
    headerText: {
        flex: 1,
        alignItems: "flex-end",
    },
    backButton: {
        // width: 44,
        // height: 44,
        // borderRadius: radius.md,
        // backgroundColor: colors.surface,
        // borderWidth: 1,
        // borderColor: colors.border,
        // alignItems: "center",
        // justifyContent: "center",
    },
    headerIcon: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        backgroundColor: colors.tealSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: typography.title,
        color: colors.dark,
        textAlign: "right",
    },
    subtitle: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
        textAlign: "right",
        marginTop: spacing.xs,
    },

    cameraCard: {
        padding: spacing.sm,
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.lg,
    },
    cameraContainer: {
        height: 310,
        borderRadius: radius.md,
        overflow: "hidden",
        backgroundColor: colors.dark,
    },
    scanOverlay: {
        ...StyleSheet.absoluteFill,
        alignItems: "center",
        justifyContent: "center",
    },
    scanFrame: {
        width: 210,
        height: 210,
        borderWidth: 2,
        borderColor: colors.secondary,
        borderRadius: radius.lg,
        alignItems: "center",
        justifyContent: "center",
    },
    scanHint: {
        color: colors.white,
        fontFamily: fonts.body,
        fontSize: typography.body,
        marginTop: spacing.lg,
    },
    cameraPlaceholder: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.md,
        backgroundColor: colors.surfaceAlt,
    },
    permissionCard: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.xxxl,
        gap: spacing.lg,
    },
    description: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.body,
        textAlign: "center",
        lineHeight: 23,
    },

    resultCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.xl,
        marginBottom: spacing.lg,
    },
    resultTitle: {
        color: colors.primary,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        textAlign: "right",
        marginBottom: spacing.md,
    },
    productName: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.title,
        textAlign: "right",
        marginBottom: spacing.lg,
    },
    stockBox: {
        backgroundColor: colors.tealSoft,
        borderRadius: radius.lg,
        padding: spacing.lg,
        alignItems: "center",
        marginBottom: spacing.lg,
    },
    stockLabel: {
        color: colors.dark,
        fontFamily: fonts.body,
        fontSize: typography.body,
    },
    stockValue: {
        color: colors.primary,
        fontFamily: fonts.english,
        fontSize: typography.display,
        marginTop: spacing.xs,
    },
    details: {
        gap: spacing.md,
    },
    detailRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        paddingBottom: spacing.md,
        gap: spacing.md,
    },
    detailLabel: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.body,
    },
    detailValue: {
        color: colors.dark,
        fontFamily: fonts.body,
        fontSize: typography.body,
        flexShrink: 1,
        textAlign: "left",
    },

    messageCard: {
        backgroundColor: "#FFF3E8",
        borderRadius: radius.md,
        padding: spacing.lg,
        marginBottom: spacing.lg,
    },
    messageText: {
        color: colors.warning,
        fontFamily: fonts.body,
        fontSize: typography.body,
        textAlign: "center",
        lineHeight: 22,
    },
    primaryButton: {
        minHeight: layout.buttonHeight,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        marginTop: spacing.md
    },
    primaryButtonText: {
        color: colors.white,
        fontFamily: fonts.heading,
        fontSize: typography.body,
    },
    disabledControl: {
        opacity: 0.45,
    },
    totalBox: {
        backgroundColor: colors.tealSoft,
        borderRadius: radius.lg,
        padding: spacing.md,
        marginTop: spacing.md,
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.secondary,
    },
    totalLabel: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.muted,
        marginBottom: spacing.xs,
    },
    totalValue: {
        fontFamily: fonts.heading,
        fontSize: typography.heading,
        color: colors.primary,
    },

});
