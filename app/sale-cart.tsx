
import { useMemo, useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Minus, Plus, Trash2, X, ShoppingBag } from "lucide-react-native";
import { createSale } from "../src/db/repository";
import { colors, fonts, spacing, radius, typography } from "../src/theme";
import { generateSaleInvoice } from "../src/utils/invoicePdf";

type CartItem = {
    product_id: string;
    name: string;
    selling_price: number;
    stock: number;
    quantity: number;
};

export default function SaleCartScreen() {
    const db = useSQLiteContext();
    const params = useLocalSearchParams<{ cart?: string }>();

    const [cart, setCart] = useState<CartItem[]>(() => {
        try {
            const parsed = JSON.parse(params.cart || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    });

    const [customerName, setCustomerName] = useState("");
    const [discountText, setDiscountText] = useState("0");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity * item.selling_price, 0),
        [cart]
    );

    const discount = Number(discountText) || 0;
    const total = subtotal - discount;

    const formatMoney = (value: number) =>
        `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ج.م`;

    const updateQuantity = (productId: string, difference: number) => {
        setCart(current =>
            current
                .map(item =>
                    item.product_id === productId
                        ? {
                            ...item,
                            quantity: Math.min(
                                item.stock,
                                Math.max(0, item.quantity + difference)
                            ),
                        }
                        : item
                )
                .filter(item => item.quantity > 0)
        );
    };

    const updatePrice = (productId: string, value: string) => {
        const price = Number(value);
        if (!Number.isFinite(price) || price < 0) return;

        setCart(current =>
            current.map(item =>
                item.product_id === productId
                    ? { ...item, selling_price: price }
                    : item
            )
        );
    };

    const removeItem = (productId: string) => {
        setCart(current => current.filter(item => item.product_id !== productId));
    };

    const submitSale = async () => {
        if (saving) return;

        if (cart.length === 0) {
            Alert.alert("السلة فارغة", "أضف منتجات قبل تأكيد البيع.");
            return;
        }

        if (!Number.isFinite(discount) || discount < 0 || discount > subtotal) {
            Alert.alert("الخصم غير صحيح", "تأكد أن الخصم لا يتجاوز إجمالي الفاتورة.");
            return;
        }

        setSaving(true);

        try {
            const sale = await createSale(db, {
                customer_name: customerName,
                discount,
                note,
                items: cart.map(item => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit_price: item.selling_price,
                })),
            });

            try {
                await generateSaleInvoice(sale, db);

                Alert.alert(
                    "تم حفظ الفاتورة",
                    `رقم الفاتورة: ${sale.invoice_number}\nالإجمالي: ${formatMoney(sale.total)}`,
                    [{ text: "حسنًا", onPress: () => router.replace("/(tabs)/products") }]
                );
            } catch {
                Alert.alert(
                    "تم البيع بنجاح",
                    `تم حفظ البيع وخصم المخزون، لكن تعذّر إنشاء أو مشاركة PDF.\nرقم الفاتورة: ${sale.invoice_number}`,
                    [{ text: "إنهاء", onPress: () => router.replace("/(tabs)/products") }]
                );
            }
        } catch (error) {
            Alert.alert(
                "لم يتم حفظ الفاتورة",
                error instanceof Error ? error.message : "حدث خطأ أثناء تسجيل البيع."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
            <KeyboardAvoidingView
                style={styles.page}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <View style={styles.header}>
                    <Pressable onPress={() => router.back()} style={styles.close}>
                        <X color={colors.dark} size={21} />
                    </Pressable>
                    <View style={styles.headerText}>
                        <Text style={styles.title}>سلة البيع</Text>
                        <Text style={styles.subtitle}>{cart.length} منتج في الفاتورة</Text>
                    </View>
                    <ShoppingBag color={colors.primary} size={25} />
                </View>

                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {cart.length === 0 ? (
                        <View style={styles.empty}>
                            <ShoppingBag size={38} color={colors.muted} />
                            <Text style={styles.emptyTitle}>السلة فارغة</Text>
                            <Text style={styles.subtitle}>ارجع إلى المنتجات واختر ما تريد بيعه.</Text>
                            <Pressable style={styles.primaryButton} onPress={() => router.back()}>
                                <Text style={styles.primaryButtonText}>العودة للمنتجات</Text>
                            </Pressable>
                        </View>
                    ) : (
                        <>
                            {cart.map(item => (
                                <View key={item.product_id} style={styles.itemCard}>
                                    <View style={styles.itemTop}>
                                        <Pressable onPress={() => removeItem(item.product_id)}>
                                            <Trash2 color={colors.danger} size={19} />
                                        </Pressable>
                                        <View style={styles.itemDetails}>
                                            <Text style={styles.itemName}>{item.name}</Text>
                                            <Text style={styles.stockText}>
                                                المتاح: {item.stock}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.itemBottom}>
                                        <View style={styles.quantityControl}>
                                            <Pressable
                                                style={styles.quantityButton}
                                                onPress={() => updateQuantity(item.product_id, 1)}
                                                disabled={item.quantity >= item.stock}
                                            >
                                                <Plus size={17} color={colors.primary} />
                                            </Pressable>
                                            <Text style={styles.quantity}>{item.quantity}</Text>
                                            <Pressable
                                                style={styles.quantityButton}
                                                onPress={() => updateQuantity(item.product_id, -1)}
                                            >
                                                <Minus size={17} color={colors.dark} />
                                            </Pressable>
                                        </View>

                                        <View style={styles.priceEditor}>
                                            <Text style={styles.fieldLabel}>سعر الوحدة</Text>
                                            <TextInput
                                                value={String(item.selling_price)}
                                                onChangeText={value => updatePrice(item.product_id, value)}
                                                keyboardType="decimal-pad"
                                                style={styles.priceInput}
                                                selectTextOnFocus
                                            />
                                        </View>

                                        <Text style={styles.lineTotal}>
                                            {formatMoney(item.quantity * item.selling_price)}
                                        </Text>
                                    </View>
                                </View>
                            ))}

                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>بيانات العميل</Text>
                                <TextInput
                                    value={customerName}
                                    onChangeText={setCustomerName}
                                    placeholder="اسم العميل (اختياري)"
                                    placeholderTextColor={colors.muted}
                                    style={styles.input}
                                    textAlign="right"
                                />
                                <TextInput
                                    value={note}
                                    onChangeText={setNote}
                                    placeholder="ملاحظات الفاتورة (اختياري)"
                                    placeholderTextColor={colors.muted}
                                    style={styles.input}
                                    textAlign="right"
                                />
                            </View>

                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>الخصم</Text>
                                <TextInput
                                    value={discountText}
                                    onChangeText={setDiscountText}
                                    keyboardType="decimal-pad"
                                    style={styles.input}
                                    placeholder="0"
                                    textAlign="right"
                                />
                            </View>

                            <View style={styles.summary}>
                                <View style={styles.summaryRow}>
                                    <Text style={styles.summaryValue}>{formatMoney(subtotal)}</Text>
                                    <Text style={styles.summaryLabel}>الإجمالي قبل الخصم</Text>
                                </View>
                                <View style={styles.summaryRow}>
                                    <Text style={styles.summaryValue}>{formatMoney(discount)}</Text>
                                    <Text style={styles.summaryLabel}>الخصم</Text>
                                </View>
                                <View style={styles.totalRow}>
                                    <Text style={styles.totalValue}>{formatMoney(total)}</Text>
                                    <Text style={styles.totalLabel}>الإجمالي النهائي</Text>
                                </View>
                            </View>

                            <Pressable
                                style={[
                                    styles.primaryButton,
                                    (saving || total < 0 || discount > subtotal) && styles.disabled,
                                ]}
                                onPress={submitSale}
                                disabled={saving || total < 0 || discount > subtotal}
                            >
                                <Text style={styles.primaryButtonText}>
                                    {saving ? "جارٍ حفظ الفاتورة..." : "تأكيد البيع وحفظ الفاتورة"}
                                </Text>
                            </Pressable>
                        </>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    header: {
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.surface,
    },
    close: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.surfaceAlt,
    },
    headerText: { flex: 1, alignItems: "flex-end" },
    title: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.heading,
    },
    subtitle: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.small,
        marginTop: 3,
    },
    content: { padding: spacing.lg, paddingBottom: 40, gap: spacing.md },
    empty: { alignItems: "center", paddingVertical: 70, gap: spacing.md },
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
