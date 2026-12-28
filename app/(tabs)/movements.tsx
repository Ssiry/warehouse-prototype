import styles from "../../src/styles/app-tabs-movements.styles";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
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
  ScanLine,
} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
  listMovements,
  MovementWithProduct,
} from "../../src/db/repository";
import {
  colors,
} from "../../src/theme";
import { Header } from "../../src/ui";
import ScreenSkeleton from "../../src/components/ScreenSkeleton";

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
  const params = useLocalSearchParams<{ barcode?: string }>();

  const [items, setItems] = useState<MovementItem[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof params.barcode === "string" && params.barcode.trim()) {
      setQuery(params.barcode.trim());
    }
  }, [params.barcode]);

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
        item.product_barcode?.toLowerCase().includes(normalizedQuery) ||
        item.product_sku?.toLowerCase().includes(normalizedQuery) ||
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

  if (loading) {
    return (
      <View style={styles.page}>
        <ScreenSkeleton variant="list" />
      </View>
    );
  }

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
            icon={<ClipboardList color={colors.primary} size={24} />}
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

              <Pressable
                onPress={() => router.push({
                  pathname: "/(tabs)/scan",
                  params: { returnTo: "/(tabs)/movements", searchMode: "1" },
                })}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="البحث باستخدام QR"
              >
                <ScanLine color={colors.primary} size={20} />
              </Pressable>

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


