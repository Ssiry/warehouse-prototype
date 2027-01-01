import styles from "../../src/styles/app-sale-cart.styles";
import { useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Minus, Plus, Trash2, X, ShoppingBag, ShoppingBasket, LucideShoppingCartMinus } from "lucide-react-native";
import { createSale } from "../../src/db/repository";
import { useGoogleSync } from "../../src/sync/GoogleSyncProvider";
import { colors } from "../../src/theme";
import { generateSaleInvoice } from "../../src/utils/invoicePdf";
import { goBackOrReplace } from "../../src/utils/navigation";
import { useCartStore } from "../../src/store/cart";
import { Alert } from "../../src/components/AppAlert";
import { Header } from "../../src/ui";

export default function SaleCartScreen() {
    const db = useSQLiteContext();
    const { online } = useGoogleSync();
    const cart = useCartStore((state) => state.cart);
    const setCart = useCartStore((state) => state.setCart);
    const clearCart = useCartStore((state) => state.clearCart);

    const [customerName, setCustomerName] = useState("");
    const [customerAddress, setCustomerAddress] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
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
                customer_address: customerAddress,
                customer_phone: customerPhone,
                discount,
                note,
                stock_reconciliation_status: online ? "synced" : "pending",
                items: cart.map(item => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit_price: item.selling_price,
                })),
            });
            clearCart();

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
        <SafeAreaView style={styles.safe} edges={["top"]}>
            <KeyboardAvoidingView
                style={styles.page}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <Header
                    eyebrow="إتمام البيع"
                    title="سلة البيع"
                    subtitle={`${cart.length} منتج في الفاتورة`}
                    icon={<ShoppingBag color={colors.primary} size={21} />}
                />

                <ScrollView
                    style={styles.page}
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {cart.length === 0 ? (
                        <View style={styles.empty}>
                            <LucideShoppingCartMinus size={38} color={colors.muted} />
                            <Text style={styles.emptyTitle}>السلة فارغة</Text>
                            <Text style={styles.subtitle}>ارجع إلى المنتجات واختر ما تريد بيعه.</Text>
                            <Pressable style={styles.primaryButton} onPress={() => goBackOrReplace("/(tabs)/products")}>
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
                                    value={customerAddress}
                                    onChangeText={setCustomerAddress}
                                    placeholder="عنوان العميل (اختياري)"
                                    placeholderTextColor={colors.muted}
                                    style={styles.input}
                                    textAlign="right"
                                />
                                <TextInput
                                    value={customerPhone}
                                    onChangeText={setCustomerPhone}
                                    placeholder="رقم هاتف العميل (اختياري)"
                                    placeholderTextColor={colors.muted}
                                    keyboardType="phone-pad"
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

                            {!online && (
                                <View style={{ padding: 12, marginBottom: 12, borderRadius: 10, backgroundColor: "#FFF4DF" }}>
                                    <Text style={{ color: "#8A4B08", textAlign: "right", fontWeight: "600" }}>
                                        أنت غير متصل الآن. سيُحفظ البيع على هذا الجهاز، وستظهر حالة المخزون بانتظار المزامنة. قد يحدث تعارض إذا باع جهاز آخر الكمية نفسها.
                                    </Text>
                                </View>
                            )}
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

