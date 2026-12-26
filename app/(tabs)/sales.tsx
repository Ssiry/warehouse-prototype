
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useFocusEffect, router } from "expo-router";
import {
    Search,
    Receipt,
    ChevronLeft,
    ShoppingBag,
} from "lucide-react-native";

import { listSales, type SaleSummary } from "../../src/db/repository";
import { colors, fonts, spacing, radius, typography } from "../../src/theme";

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

    const [sales, setSales] = useState<SaleSummary[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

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
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>سجل المبيعات</Text>
                    <Text style={styles.subtitle}>
                        جميع الفواتير وعمليات البيع
                    </Text>
                </View>

                <View style={styles.headerIcon}>
                    <Receipt size={24} color={colors.primary} />
                </View>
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
            </View>

            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>الفواتير السابقة</Text>
                <Text style={styles.countText}>{sales.length} فاتورة</Text>
            </View>

            {loading ? (
                <View style={styles.centerState}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.stateText}>جاري تحميل المبيعات...</Text>
                </View>
            ) : (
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
                                لا توجد فواتير
                            </Text>
                            <Text style={styles.stateText}>
                                ستظهر فواتير البيع هنا بعد إتمام أول عملية بيع.
                            </Text>
                        </View>
                    }
                />
            )}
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
        paddingTop: spacing.lg,
        paddingBottom: spacing.lg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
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
        marginTop: 4,
        textAlign: "right",
    },
    headerIcon: {
        width: 48,
        height: 48,
        borderRadius: radius.md,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    searchContainer: {
        marginHorizontal: spacing.screen,
        marginBottom: spacing.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        height: 50,
        paddingHorizontal: spacing.md,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    searchInput: {
        flex: 1,
        color: colors.text,
        fontFamily: fonts.body,
        fontSize: typography.body,
        height: "100%",
    },
    sectionHeader: {
        paddingHorizontal: spacing.screen,
        marginBottom: spacing.md,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.dark,
    },
    countText: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
    },
    listContent: {
        paddingHorizontal: spacing.screen,
        paddingBottom: 110,
        gap: spacing.md,
    },
    emptyList: {
        flexGrow: 1,
        justifyContent: "center",
    },
    saleCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.border,
    },
    cardTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
    },
    invoiceIcon: {
        width: 42,
        height: 42,
        borderRadius: radius.md,
        backgroundColor: colors.orangeSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    invoiceInfo: {
        flex: 1,
        alignItems: "flex-end",
    },
    invoiceNumber: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.dark,
    },
    customerName: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
        marginTop: 3,
    },
    cardDivider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.md,
    },
    cardBottom: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
    },
    dateInfo: {
        flex: 1,
        alignItems: "flex-start",
    },
    dateText: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
    },
    itemsText: {
        fontFamily: fonts.body,
        fontSize: typography.caption,
        color: colors.muted,
        marginTop: 5,
    },
    totalText: {
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        color: colors.primary,
    },
    centerState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.xxl,
    },
    stateText: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
        textAlign: "center",
        marginTop: spacing.sm,
        lineHeight: 21,
    },
    emptyIcon: {
        width: 76,
        height: 76,
        borderRadius: radius.xl,
        backgroundColor: colors.surfaceAlt,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: spacing.md,
    },
    emptyTitle: {
        fontFamily: fonts.heading,
        fontSize: typography.heading,
        color: colors.dark,
    },
});
