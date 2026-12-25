
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardList,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
  listMovements,
  MovementWithProduct,
} from "../../src/db/repository";
import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
  layout,
} from "../../src/theme";
import { Header } from "../../src/ui";

type FilterType = "ALL" | "IN" | "OUT" | "ADJUSTMENT";

type MovementItem = MovementWithProduct & {
  adjustment_direction?: number;
};


const filters: { label: string; value: FilterType }[] = [
  { label: "الكل", value: "ALL" },
  { label: "إضافة مخزون", value: "IN" },
  { label: "بيع", value: "OUT" },
  { label: "تسوية", value: "ADJUSTMENT" },
];

export default function MovementsScreen() {
  const db = useSQLiteContext();

  const [items, setItems] = useState<MovementItem[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await listMovements(db);
      setItems(result);
    } catch (error) {
      console.error("Failed to load movements:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return items.filter((item) => {
      const matchesFilter =
        activeFilter === "ALL" || item.type === activeFilter;

      const matchesSearch =
        !normalizedQuery ||
        item.product_name?.toLowerCase().includes(normalizedQuery) ||
        item.note?.toLowerCase().includes(normalizedQuery);

      return matchesFilter && matchesSearch;
    });
  }, [items, query, activeFilter]);

  const counts = useMemo(
    () => ({
      all: items.length,
      incoming: items.filter((item) => item.type === "IN").length,
      outgoing: items.filter((item) => item.type === "OUT").length,
      adjustments: items.filter((item) => item.type === "ADJUSTMENT").length,
    }),
    [items]
  );

  const getMovementInfo = (item: MovementItem) => {
    const isIncoming = item.type === "IN";
    const isOutgoing = item.type === "OUT";
    const isAdjustment = item.type === "ADJUSTMENT";

    const adjustmentDirection = item.adjustment_direction ?? 1;
    const isAdjustmentIncrease = isAdjustment && adjustmentDirection === 1;

    if (isIncoming) {
      return {
        title: "إضافة مخزون",
        subtitle: "تمت إضافة كمية للمخزون",
        color: colors.teal,
        background: colors.tealSoft,
        sign: "+",
        Icon: ArrowDownToLine,
      };
    }

    if (isOutgoing) {
      return {
        title: "بيع",
        subtitle: "تم بيع كمية من المنتج",
        color: colors.orange,
        background: colors.orangeSoft,
        sign: "−",
        Icon: ArrowUpFromLine,
      };
    }

    return {
      title: isAdjustmentIncrease ? "تسوية زيادة" : "تسوية نقص",
      subtitle: "تعديل رصيد المخزون",
      color: isAdjustmentIncrease ? colors.teal : colors.orange,
      background: isAdjustmentIncrease
        ? colors.tealSoft
        : colors.orangeSoft,
      sign: isAdjustmentIncrease ? "+" : "−",
      Icon: RotateCcw,
    };
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "تاريخ غير معروف";

    return {
      day: date.toLocaleDateString("ar-EG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      time: date.toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
  };

  const renderItem = ({ item }: { item: MovementItem }) => {
    const info = getMovementInfo(item);
    const formattedDate = formatDate(item.created_at);

    const date =
      typeof formattedDate === "string"
        ? { day: formattedDate, time: "" }
        : formattedDate; const Icon = info.Icon;

    return (
      <View style={styles.movementCard}>
        <View style={styles.cardTop}>
          <View style={styles.movementInfo}>
            <View
              style={[
                styles.movementIcon,
                { backgroundColor: info.background },
              ]}
            >
              <Icon color={info.color} size={20} />
            </View>

            <View style={styles.movementDetails}>
              <Text style={styles.productName} numberOfLines={1}>
                {item.product_name}
              </Text>

              <Text style={[styles.movementType, { color: info.color }]}>
                {info.title}
              </Text>
            </View>
          </View>

          <View style={styles.quantityContainer}>
            <Text style={[styles.quantity, { color: info.color }]}>
              {info.sign}
              {item.quantity}
            </Text>
            <Text style={styles.quantityLabel}>الكمية</Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardBottom}>
          <View style={styles.dateContainer}>
            <Text style={styles.dateText}>{date.day}</Text>
            <Text style={styles.timeText}>{date.time}</Text>
          </View>

          <Text style={styles.movementSubtitle}>{info.subtitle}</Text>
        </View>

        {!!item.note && (
          <View style={styles.noteContainer}>
            <Text style={styles.noteLabel}>ملاحظة</Text>
            <Text style={styles.noteText}>{item.note}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <View style={styles.headerContent}>
          <Header
            eyebrow="سجل النشاط"
            title="حركات المخزون"
            subtitle="تابع جميع عمليات الإضافة والبيع والتسوية"
          />
        </View>

        {/* <Pressable
          style={styles.addButton}
          onPress={() => router.push("/(tabs)/products")}
        >
          <Plus color="#fff" size={21} />
        </Pressable> */}
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.teal}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeading}>
                <View style={styles.summaryIcon}>
                  <ClipboardList color={colors.teal} size={20} />
                </View>
                <Text style={styles.summaryTitle}>ملخص النشاط</Text>
              </View>

              <View style={styles.summaryStats}>
                <View style={styles.totalStat}>
                  <Text style={styles.totalNumber}>{counts.all}</Text>
                  <Text style={styles.totalLabel}>إجمالي الحركات</Text>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.smallStat}>
                  <Text style={[styles.statNumber, { color: colors.teal }]}>
                    {counts.incoming}
                  </Text>
                  <Text style={styles.statLabel}>إضافة</Text>
                </View>

                <View style={styles.smallStat}>
                  <Text style={[styles.statNumber, { color: colors.orange }]}>
                    {counts.outgoing}
                  </Text>
                  <Text style={styles.statLabel}>بيع</Text>
                </View>

                <View style={styles.smallStat}>
                  <Text style={styles.statNumber}>{counts.adjustments}</Text>
                  <Text style={styles.statLabel}>تسوية</Text>
                </View>
              </View>
            </View>

            <View style={styles.searchContainer}>
              <Search color={colors.muted} size={19} />

              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="ابحث باسم المنتج أو الملاحظة..."
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                textAlign="right"
                returnKeyType="search"
              />

              {!!query && (
                <Pressable onPress={() => setQuery("")}>
                  <X color={colors.muted} size={19} />
                </Pressable>
              )}
            </View>

            <View style={styles.filterHeading}>
              <View style={styles.filterTitleContainer}>
                <SlidersHorizontal color={colors.text} size={17} />
                <Text style={styles.filterTitle}>تصفية الحركات</Text>
              </View>

              <Text style={styles.resultsCount}>
                {filteredItems.length} نتيجة
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}
            >
              {filters.map((filter) => {
                const selected = activeFilter === filter.value;

                return (
                  <Pressable
                    key={filter.value}
                    onPress={() => setActiveFilter(filter.value)}
                    style={[
                      styles.filterButton,
                      selected && styles.activeFilterButton,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        selected && styles.activeFilterText,
                      ]}
                    >
                      {filter.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>سجل العمليات</Text>
              <RefreshCw color={colors.muted} size={15} />
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {loading ? (
              <ActivityIndicator color={colors.teal} size="large" />
            ) : (
              <>
                <View style={styles.emptyIcon}>
                  <Package color={colors.muted} size={30} />
                </View>

                <Text style={styles.emptyTitle}>
                  {query || activeFilter !== "ALL"
                    ? "لا توجد نتائج مطابقة"
                    : "لا توجد حركات حتى الآن"}
                </Text>

                <Text style={styles.emptyText}>
                  {query || activeFilter !== "ALL"
                    ? "جرّب تغيير كلمة البحث أو نوع الحركة."
                    : "ستظهر هنا جميع عمليات إضافة وبيع وتسوية المخزون."}
                </Text>

                {(query || activeFilter !== "ALL") && (
                  <Pressable
                    style={styles.resetButton}
                    onPress={() => {
                      setQuery("");
                      setActiveFilter("ALL");
                    }}
                  >
                    <Text style={styles.resetButtonText}>إظهار كل الحركات</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        }
      />
    </View>
  );
}


const styles = StyleSheet.create({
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
  },
  headerContent: {
    flex: 1,
  },
  addButton: {
    backgroundColor: colors.primary,
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
    marginLeft: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },

  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  summaryHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.md,
  },
  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },
  summaryStats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.xl,
  },
  totalStat: {
    flex: 1.3,
    alignItems: "flex-end",
  },
  totalNumber: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.title,
  },
  totalLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  smallStat: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.heading,
  },
  statLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
  },

  searchContainer: {
    minHeight: layout.inputHeight,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.body,
    paddingVertical: spacing.md,
    textAlign: "right",
  },

  filterHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  filterTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  filterTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
  },
  resultsCount: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  filters: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  filterButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activeFilterButton: {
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
    fontFamily: fonts.heading,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },

  movementCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  movementInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  movementIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  movementDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  productName: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
    width: "100%",
  },
  movementType: {
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  quantityContainer: {
    minWidth: 65,
    alignItems: "flex-end",
    marginLeft: spacing.md,
  },
  quantity: {
    fontFamily: fonts.english,
    fontSize: typography.heading,
  },
  quantityLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateContainer: {
    alignItems: "flex-start",
  },
  dateText: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.caption,
  },
  timeText: {
    color: colors.muted,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  movementSubtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  noteContainer: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    alignItems: "flex-end",
  },
  noteLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginBottom: spacing.xs,
  },
  noteText: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    lineHeight: 21,
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    paddingVertical: 48,
    gap: spacing.md,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "center",
    lineHeight: 21,
  },
  resetButton: {
    backgroundColor: colors.tealSoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  resetButtonText: {
    color: colors.primary,
    fontFamily: fonts.heading,
    fontSize: typography.small,
  },
});
