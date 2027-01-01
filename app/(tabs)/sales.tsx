import styles from "../../src/styles/app-tabs-sales.styles";
import { useCallback, useEffect, useState } from "react";
import {
    FlatList,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { Header } from "../../src/ui";
import ScreenSkeleton from "../../src/components/ScreenSkeleton";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import {
    Search,
    Receipt,
    ChevronLeft,
    ShoppingBag,
    ScanLine,
    TrendingUp,
} from "lucide-react-native";

import { listSales, type SaleSummary } from "../../src/db/repository";
import { colors } from "../../src/theme";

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
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function SalesScreen() {
    const db = useSQLiteContext();
    const params = useLocalSearchParams<{ barcode?: string }>();

    const [sales, setSales] = useState<SaleSummary[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (typeof params.barcode === "string" && params.barcode.trim()) {
            setSearch(params.barcode.trim());
        }
    }, [params.barcode]);

    const loadSales = useCallback(async () => {
        try {
            setLoading(true);
            const result = await listSales(db, search);
            setSales(result);
        } catch (error) {
            console.error("Failed to load sales:", error);
        } finally {
            setLoading(false);
        }
    }, [db, search]);

    useFocusEffect(
        useCallback(() => {
            loadSales();
        }, [loadSales])
    );

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={["top"]}>
                <ScreenSkeleton variant="list" />
            </SafeAreaView>
        );
    }

    const displayedSalesTotal = sales.reduce(
        (sum, sale) => sum + Number(sale.total || 0),
        0
    );

    const renderSale = ({ item }: { item: SaleSummary }) => (
        <Pressable
            style={styles.saleCard}
            onPress={() =>
                router.push({
                    pathname: "/sale-details",
                    params: { id: item.id },
                })
            }
        >
            <View style={styles.cardTop}>
                <View style={styles.invoiceIcon}>
                    <Receipt size={21} color={colors.primary} />
                </View>

                <View style={styles.invoiceInfo}>
                    <Text style={styles.invoiceNumber}>
                        {item.invoice_number}
                    </Text>
                    <Text style={styles.customerName}>
                        {item.customer_name || "عميل نقدي"}
                    </Text>
                </View>

                <ChevronLeft size={20} color={colors.muted} />
            </View>

            <View style={styles.cardDivider} />

            {item.stock_reconciliation_status === "pending" && (
                <Text style={{ color: colors.primary, textAlign: "right", marginBottom: 8, fontWeight: "600" }}>
                    بانتظار مزامنة المخزون
                </Text>
            )}
            {item.stock_reconciliation_status === "conflict" && (
                <Text style={{ color: colors.danger, textAlign: "right", marginBottom: 8, fontWeight: "600" }}>
                    تعارض مخزون — راجع الكميات
                </Text>
            )}
            <View style={styles.cardBottom}>
                <View style={styles.dateInfo}>
                    <Text style={styles.dateText}>
                        {formatDate(item.created_at)}
                    </Text>
                    <Text style={styles.itemsText}>
                        {item.item_count} منتجات · {item.total_quantity} قطعة
                    </Text>
                </View>

                <Text style={styles.totalText}>
                    {formatMoney(item.total)}
                </Text>
            </View>
        </Pressable>
    );

    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <View style={styles.pageHeader}>
                <Header
                    eyebrow="إدارة المبيعات"
                    title="سجل المبيعات"
                    subtitle="جميع الفواتير وعمليات البيع"
                    icon={<Receipt size={24} color={colors.primary} />}
                />
            </View>

            <View style={styles.searchContainer}>
                <Search size={20} color={colors.muted} />
                <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="ابحث برقم الفاتورة أو اسم العميل"
                    placeholderTextColor={colors.muted}
                    style={styles.searchInput}
                    textAlign="right"
                    returnKeyType="search"
                />
                <Pressable
                    onPress={() => router.push({
                        pathname: "/(tabs)/scan",
                        params: { returnTo: "/(tabs)/sales", searchMode: "1" },
                    })}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="البحث باستخدام QR"
                >
                    <ScanLine size={20} color={colors.primary} />
                </Pressable>
            </View>

            <View style={styles.overviewCard}>
                <View style={styles.overviewIcon}>
                    <TrendingUp size={21} color={colors.primary} />
                </View>
                <View style={styles.overviewInfo}>
                    <Text style={styles.overviewLabel}>إجمالي المبيعات الظاهرة</Text>
                    <Text style={styles.overviewValue}>
                        {formatMoney(displayedSalesTotal)}
                    </Text>
                </View>
            </View>

            <View style={styles.sectionHeader}>
                <Text style={styles.countText}>{sales.length} فاتورة</Text>
                <Text style={styles.sectionTitle}>قائمة الفواتير</Text>
            </View>

            <FlatList
                data={sales}
                keyExtractor={(item) => item.id}
                renderItem={renderSale}
                contentContainerStyle={[
                    styles.listContent,
                    sales.length === 0 && styles.emptyList,
                ]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                    <View style={styles.centerState}>
                        <View style={styles.emptyIcon}>
                            <ShoppingBag size={34} color={colors.muted} />
                        </View>
                        <Text style={styles.emptyTitle}>
                            {search.trim() ? "لا توجد نتائج مطابقة" : "لا توجد فواتير بعد"}
                        </Text>
                        <Text style={styles.stateText}>
                            {search.trim()
                                ? "جرّب البحث برقم فاتورة أو اسم عميل آخر."
                                : "ستظهر فواتير البيع هنا بعد إتمام أول عملية بيع."}
                        </Text>
                    </View>
                }
            />
        </SafeAreaView>
    );
}

