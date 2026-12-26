
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import {
    ArrowRight,
    CalendarDays,
    FileText,
    Package,
    Share2,
    Trash2,
    UserRound,
} from "lucide-react-native";

import {
    getSale,
    type SaleInvoiceRecord,
} from "../src/db/repository";
import { generateSaleInvoice } from "../src/utils/invoicePdf";
import { colors, fonts, spacing, radius, typography } from "../src/theme";

function formatMoney(value: number) {
    return `${Number(value || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} ج.م`;
}

function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("ar-EG", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export default function SaleDetailsScreen() {
    const db = useSQLiteContext();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [sale, setSale] = useState<SaleInvoiceRecord | null>(null);
    const [loading, setLoading] = useState(true);
    const [sharing, setSharing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const loadSale = useCallback(async () => {
        if (!id) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const result = await getSale(db, id);
            setSale(result);
        } catch (error) {
            console.error("Failed to load sale:", error);
            Alert.alert("خطأ", "تعذر تحميل بيانات الفاتورة.");
        } finally {
            setLoading(false);
        }
    }, [db, id]);

    useFocusEffect(
        useCallback(() => {
            loadSale();
        }, [loadSale])
    );

    const handleShareInvoice = async () => {
        if (!sale || sharing) return;

        try {
            setSharing(true);
            await generateSaleInvoice(sale, db);
        } catch (error) {
            console.error("Invoice sharing failed:", error);
            Alert.alert("خطأ", "تعذر إنشاء أو مشاركة ملف الفاتورة.");
        } finally {
            setSharing(false);
        }
    };

    const handleDeleteSale = () => {
        if (!sale || deleting) return;

        Alert.alert(
            "حذف الفاتورة",
            `هل أنت متأكد من حذف الفاتورة ${sale.invoice_number}؟ سيتم إرجاع الكميات إلى المخزون ولا يمكن التراجع عن العملية.`,
            [
                { text: "إلغاء", style: "cancel" },
                {
                    text: "حذف الفاتورة",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setDeleting(true);
                            const { deleteSale } = await import("../src/db/repository");
                            await deleteSale(db, sale.id);
                            Alert.alert("تم الحذف", "تم حذف الفاتورة وإرجاع الكميات إلى المخزون.");
                            router.replace("/(tabs)/sales");
                        } catch (error) {
                            console.error("Failed to delete sale:", error);
                            Alert.alert("خطأ", error instanceof Error ? error.message : "تعذر حذف الفاتورة.");
                        } finally {
                            setDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={["top"]}>
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.mutedText}>جاري تحميل الفاتورة...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!sale) {
        return (
            <SafeAreaView style={styles.container} edges={["top"]}>
                <View style={styles.center}>
                    <FileText size={44} color={colors.muted} />
                    <Text style={styles.emptyTitle}>الفاتورة غير موجودة</Text>
                    <Pressable style={styles.backButton} onPress={() => router.back()}>
                        <Text style={styles.backButtonText}>العودة للمبيعات</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.iconButton}>
                    <ArrowRight size={22} color={colors.dark} />
                </Pressable>

                <View style={styles.headerText}>
                    <Text style={styles.title}>تفاصيل الفاتورة</Text>
                    <Text style={styles.subtitle}>{sale.invoice_number}</Text>
                </View>

                <View style={styles.headerIcon}>
                    <FileText size={23} color={colors.primary} />
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.infoCard}>
                    <View style={styles.infoRow}>
                        <View style={styles.infoIcon}>
                            <UserRound size={19} color={colors.primary} />
                        </View>
                        <View style={styles.infoText}>
                            <Text style={styles.infoLabel}>اسم العميل</Text>
                            <Text style={styles.infoValue}>
                                {sale.customer_name || "عميل نقدي"}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.infoDivider} />

                    <View style={styles.infoRow}>
                        <View style={styles.infoIcon}>
                            <CalendarDays size={19} color={colors.primary} />
                        </View>
                        <View style={styles.infoText}>
                            <Text style={styles.infoLabel}>تاريخ الفاتورة</Text>
                            <Text style={styles.infoValue}>
                                {formatDate(sale.created_at)}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.sectionHeader}>
                    <View style={styles.productCount}>
                        <Text style={styles.productCountText}>
                            {sale.items.length}
                        </Text>
                    </View>
                    <Text style={styles.sectionTitle}>المنتجات المباعة</Text>
                </View>

                {sale.items.map((item, index) => (
                    <View key={`${item.product_id}-${index}`} style={styles.productCard}>
                        <View style={styles.productTop}>
                            <View style={styles.productIcon}>
                                <Package size={20} color={colors.primary} />
                            </View>

                            <View style={styles.productInfo}>
                                <Text style={styles.productName}>
                                    {item.product_name}
                                </Text>
                                {!!item.sku && (
                                    <Text style={styles.productMeta}>SKU: {item.sku}</Text>
                                )}
                                {!!item.barcode && (
                                    <Text style={styles.productMeta}>
                                        Barcode: {item.barcode}
                                    </Text>
                                )}
                            </View>

                            <Text style={styles.lineTotal}>
                                {formatMoney(item.line_total)}
                            </Text>
                        </View>

                        <View style={styles.productBottom}>
                            <Text style={styles.productDetail}>
                                الكمية: {item.quantity}
                            </Text>
                            <Text style={styles.productDetail}>
                                سعر الوحدة: {formatMoney(item.unit_price)}
                            </Text>
                            <Text style={styles.productDetail}>
                                المتبقي: {item.stock_after}
                            </Text>
                        </View>
                    </View>
                ))}

                <View style={styles.summaryCard}>
                    <Text style={styles.sectionTitle}>ملخص الفاتورة</Text>

                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryValue}>
                            {formatMoney(sale.subtotal)}
                        </Text>
                        <Text style={styles.summaryLabel}>الإجمالي قبل الخصم</Text>
                    </View>

                    <View style={styles.summaryRow}>
                        <Text style={styles.discountValue}>
                            - {formatMoney(sale.discount)}
                        </Text>
                        <Text style={styles.summaryLabel}>الخصم</Text>
                    </View>

                    <View style={styles.summaryDivider} />

                    <View style={styles.totalRow}>
                        <Text style={styles.grandTotal}>
                            {formatMoney(sale.total)}
                        </Text>
                        <Text style={styles.totalLabel}>الإجمالي النهائي</Text>
                    </View>
                </View>

                {!!sale.note && (
                    <View style={styles.noteCard}>
                        <Text style={styles.noteTitle}>ملاحظات الفاتورة</Text>
                        <Text style={styles.noteText}>{sale.note}</Text>
                    </View>
                )}

                <Pressable
                    style={[styles.shareButton, sharing && styles.disabledButton]}
                    onPress={handleShareInvoice}
                    disabled={sharing}
                >
                    {sharing ? (
                        <ActivityIndicator color={colors.white} />
                    ) : (
                        <Share2 size={20} color={colors.white} />
                    )}
                    <Text style={styles.shareButtonText}>
                        {sharing ? "جاري تجهيز الفاتورة..." : "إعادة مشاركة الفاتورة PDF"}
                    </Text>
                </Pressable>

                <Pressable
                    style={[styles.deleteButton, deleting && styles.disabledButton]}
                    onPress={handleDeleteSale}
                    disabled={deleting || sharing}
                >
                    {deleting ? (
                        <ActivityIndicator color={colors.white} />
                    ) : (
                        <Trash2 size={20} color={colors.white} />
                    )}
                    <Text style={styles.deleteButtonText}>
                        {deleting ? "جاري حذف الفاتورة..." : "حذف الفاتورة وإرجاع المخزون"}
                    </Text>
                </Pressable>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        paddingHorizontal: spacing.screen,
        paddingVertical: spacing.lg,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
    },
    iconButton: {
        width: 42,
        height: 42,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: colors.border,
    },
    headerText: {
        flex: 1,
        alignItems: "flex-end",
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: typography.title,
        color: colors.dark,
    },
    subtitle: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
        marginTop: 2,
    },
    headerIcon: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        paddingHorizontal: spacing.screen,
        paddingBottom: 40,
        gap: spacing.md,
    },
    infoCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.border,
    },
    infoRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
    },
    infoIcon: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    infoText: {
        flex: 1,
        alignItems: "flex-end",
    },
    infoLabel: {
        fontFamily: fonts.body,
        fontSize: typography.caption,
        color: colors.muted,
    },
    infoValue: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.dark,
        marginTop: 3,
    },
    infoDivider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.md,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: spacing.sm,
        marginTop: spacing.sm,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.dark,
    },
    productCount: {
        minWidth: 25,
        height: 25,
        paddingHorizontal: 6,
        borderRadius: radius.full,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    productCountText: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.primary,
    },
    productCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.border,
    },
    productTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    productIcon: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    productInfo: {
        flex: 1,
        alignItems: "flex-end",
    },
    productName: {
        fontFamily: fonts.heading,
        fontSize: typography.body,
        color: colors.dark,
        textAlign: "right",
    },
    productMeta: {
        fontFamily: fonts.english,
        fontSize: typography.caption,
        color: colors.muted,
        marginTop: 3,
    },
    lineTotal: {
        fontFamily: fonts.heading,
        fontSize: typography.body,
        color: colors.primary,
    },
    productBottom: {
        flexDirection: "row",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        marginTop: spacing.md,
        paddingTop: spacing.md,
    },
    productDetail: {
        fontFamily: fonts.body,
        fontSize: typography.caption,
        color: colors.muted,
    },
    summaryCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.border,
        gap: spacing.md,
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    summaryLabel: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.muted,
    },
    summaryValue: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.dark,
    },
    discountValue: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.success,
    },
    summaryDivider: {
        height: 1,
        backgroundColor: colors.border,
    },
    totalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    totalLabel: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.dark,
    },
    grandTotal: {
        fontFamily: fonts.heading,
        fontSize: typography.heading,
        color: colors.primary,
    },
    noteCard: {
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.md,
        padding: spacing.lg,
        gap: spacing.xs,
    },
    noteTitle: {
        fontFamily: fonts.heading,
        fontSize: typography.body,
        color: colors.dark,
        textAlign: "right",
    },
    noteText: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.muted,
        textAlign: "right",
    },
    shareButton: {
        height: 54,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        marginTop: spacing.sm,
    },
    disabledButton: {
        opacity: 0.7,
    },
    deleteButton: {
        height: 54,
        borderRadius: radius.md,
        backgroundColor: "#B42318",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        marginTop: spacing.xs,
    },
    deleteButtonText: {
        fontFamily: fonts.heading,
        fontSize: typography.body,
        color: colors.white,
    },
    shareButtonText: {
        fontFamily: fonts.heading,
        fontSize: typography.body,
        color: colors.white,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.xxl,
    },
    mutedText: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.muted,
        marginTop: spacing.md,
    },
    emptyTitle: {
        fontFamily: fonts.heading,
        fontSize: typography.heading,
        color: colors.dark,
        marginTop: spacing.md,
    },
    backButton: {
        backgroundColor: colors.primary,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        borderRadius: radius.md,
        marginTop: spacing.lg,
    },
    backButtonText: {
        fontFamily: fonts.heading,
        color: colors.white,
        fontSize: typography.body,
    },
});

