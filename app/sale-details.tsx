import styles from "../src/styles/app-sale-details.styles";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { Alert } from "../src/components/AppAlert";
import { Header } from "../src/ui";
import ScreenSkeleton from "../src/components/ScreenSkeleton";
import { SafeAreaView } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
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
import { invoiceQrValue } from "../src/utils/qrCodes";
import { goBackOrReplace } from "../src/utils/navigation";
import { colors } from "../src/theme";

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
            <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
                <ScreenSkeleton variant="detail" />
            </SafeAreaView>
        );
    }

    if (!sale) {
        return (
            <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
                <View style={styles.center}>
                    <FileText size={44} color={colors.muted} />
                    <Text style={styles.emptyTitle}>الفاتورة غير موجودة</Text>
                    <Pressable style={styles.backButton} onPress={() => goBackOrReplace("/(tabs)/sales")}>
                        <Text style={styles.backButtonText}>العودة للمبيعات</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
            <View style={styles.pageHeader}>
                <Header
                    eyebrow="سجل المبيعات"
                    title="تفاصيل الفاتورة"
                    subtitle={sale.invoice_number}
                    icon={<FileText size={23} color={colors.primary} />}
                    accessory={
                        <Pressable
                            onPress={() => goBackOrReplace("/(tabs)/sales")}
                            style={styles.iconButton}
                            accessibilityRole="button"
                            accessibilityLabel="العودة للمبيعات"
                        >
                            <ArrowRight size={22} color={colors.dark} />
                        </Pressable>
                    }
                />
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
                            {!!sale.customer_phone && (
                                <Text style={styles.infoValue}>{sale.customer_phone}</Text>
                            )}
                            {!!sale.customer_address && (
                                <Text style={styles.infoValue}>{sale.customer_address}</Text>
                            )}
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

                {sale.stock_reconciliation_status === "pending" && (
                    <View style={{ padding: 12, marginBottom: 12, borderRadius: 10, backgroundColor: "#FFF4DF" }}>
                        <Text style={{ color: "#8A4B08", textAlign: "right", fontWeight: "600" }}>
                            تمت هذه العملية دون اتصال. حالة المخزون بانتظار المزامنة.
                        </Text>
                    </View>
                )}
                {sale.stock_reconciliation_status === "conflict" && (
                    <View style={{ padding: 12, marginBottom: 12, borderRadius: 10, backgroundColor: "#FDECEC" }}>
                        <Text style={{ color: colors.danger, textAlign: "right", fontWeight: "600" }}>
                            يوجد تعارض في مخزون منتج أو أكثر بعد المزامنة. راجع حركات المخزون.
                        </Text>
                    </View>
                )}
                <View style={styles.qrCard}>
                    <View style={styles.qrInfo}>
                        <Text style={styles.qrTitle}>رمز الفاتورة</Text>
                        <Text style={styles.invoiceQrText}>
                            امسح الرمز لفتح تفاصيل هذه الفاتورة
                        </Text>
                    </View>
                    <QRCode
                        value={invoiceQrValue(sale.id)}
                        size={88}
                        color="#111827"
                        backgroundColor="#FFFFFF"
                        quietZone={6}
                    />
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
                                <Text style={styles.productName} numberOfLines={2}>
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
                        <Trash2 size={19} color={colors.danger} />
                    )}
                    <Text style={styles.deleteButtonText}>
                        {deleting ? "جاري حذف الفاتورة..." : "حذف الفاتورة وإرجاع المخزون"}
                    </Text>
                </Pressable>
            </ScrollView>
        </SafeAreaView>
    );
}


