
import { useCallback, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  RefreshControl,
} from "react-native";
import {
  Modal,
  TextInput,
  Keyboard,
  ActivityIndicator,
} from "react-native";

import { Search, X, PackageSearch } from "lucide-react-native";

import { useFocusEffect, router } from "expo-router";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Package,
  AlertTriangle,
  Plus,
  ChevronLeft,
  Clock3,
  Boxes,
  TrendingUp,
} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  getDashboard,
  listProducts,
  DashboardData,
  Product,
} from "../../src/db/repository";

import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
  layout
} from "../../src/theme";
import { Header, SectionTitle } from "../../src/ui";

export default function DashboardScreen() {
  const db = useSQLiteContext();

  const [data, setData] = useState<DashboardData>({
    products: 0,
    totalUnits: 0,
    lowStock: 0,
    movementsToday: 0,
    recent: [],
  });

  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [movementType, setMovementType] = useState<"IN" | "OUT">("IN");

  const openProductSearch = (type: "IN" | "OUT") => {
    setMovementType(type);
    setSearchQuery("");
    setSearchResults([]);
    setSearchVisible(true);
  };

  const searchForProducts = async (value: string) => {
    setSearchQuery(value);
    setSearching(true);

    try {
      const results = await listProducts(db, value);
      setSearchResults(results.slice(0, 30));
    } catch (error) {
      console.error("Product search failed:", error);
    } finally {
      setSearching(false);
    }
  };

  const selectProduct = (product: Product) => {
    Keyboard.dismiss();
    setSearchVisible(false);

    router.push({
      pathname: "/movement-form",
      params: {
        type: movementType,
        productId: product.id,
      },
    });
  };

  const load = useCallback(async () => {
    const result = await getDashboard(db);
    setData(result);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load().catch(error =>
        console.error("Dashboard loading failed:", error)
      );
    }, [load])
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const quickActions = [
    {
      title: "إضافة مخزون",
      subtitle: "تسجيل منتجات واردة",
      icon: ArrowDownToLine,
      color: colors.teal,
      background: colors.tealSoft,
      onPress: () => openProductSearch("IN"),
    },
    {
      title: "بيع منتجات",
      subtitle: "تسجيل عملية بيع",
      icon: ArrowUpFromLine,
      color: colors.orange,
      background: colors.orangeSoft,
      onPress: () => openProductSearch("OUT"),
    },
    {
      title: "منتج جديد",
      subtitle: "إضافة منتج للمستودع",
      icon: Plus,
      color: colors.blue,
      background: colors.blueSoft,
      onPress: () => router.push("/product-form"),
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.teal}
            colors={[colors.teal]}
          />
        }
      >
        <Header
          eyebrow="إدارة المستودع"
          title="لوحة التحكم"
          subtitle="مرحباً بك، إليك ملخص حالة المستودع"
        />

        {/* Main inventory overview */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Boxes size={21} color="#FFFFFF" />
            </View>

            <View style={styles.heroLabelContainer}>
              <Text style={styles.heroEyebrow}>
                إجمالي الكمية الحالية
              </Text>
              <Text style={styles.heroTitle}>
                المخزون المتاح
              </Text>
            </View>
          </View>

          <Text style={styles.heroValue}>
            {data.totalUnits.toLocaleString("en-EG")}
          </Text>

          <View style={styles.heroDivider} />

          <View style={styles.heroFooter}>
            <View style={styles.heroFooterItem}>
              <Text style={styles.heroFooterValue}>
                {data.products.toLocaleString("en-EG")}
              </Text>
              <Text style={styles.heroFooterLabel}>
                منتج نشط
              </Text>
            </View>

            <View style={styles.heroFooterSeparator} />

            <View style={styles.heroFooterItem}>
              <Text style={styles.heroFooterValue}>
                {data.movementsToday.toLocaleString("en-EG")}
              </Text>
              <Text style={styles.heroFooterLabel}>
                حركة اليوم
              </Text>
            </View>
          </View>
        </View>

        {/* Inventory status */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <View style={[styles.metricIcon, { backgroundColor: colors.tealSoft }]}>
                <Package size={18} color={colors.teal} />
              </View>
              <Text style={styles.metricLabel}>المنتجات</Text>
            </View>

            <Text style={styles.metricValue}>
              {data.products.toLocaleString("en-EG")}
            </Text>

            <Text style={styles.metricHint}>إجمالي المنتجات النشطة</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <View style={[styles.metricIcon, { backgroundColor: "#FFF3E8" }]}>
                <AlertTriangle size={18} color={colors.warning} />
              </View>
              <Text style={styles.metricLabel}>مخزون منخفض</Text>
            </View>

            <Text
              style={[
                styles.metricValue,
                {
                  color:
                    data.lowStock > 0
                      ? colors.warning
                      : colors.teal,
                },
              ]}
            >
              {data.lowStock.toLocaleString("en-EG")}
            </Text>

            <Text style={styles.metricHint}>منتجات تحتاج متابعة</Text>
          </View>
        </View>

        {/* Low stock warning */}
        {data.lowStock > 0 && (
          <Pressable
            style={styles.warningBanner}
            onPress={() => router.push("/(tabs)/products")}
          >
            <View style={styles.warningIcon}>
              <AlertTriangle size={19} color={colors.warning} />
            </View>

            <View style={styles.warningDetails}>
              <Text style={styles.warningTitle}>
                تنبيه انخفاض المخزون
              </Text>
              <Text style={styles.warningSubtitle}>
                يوجد {data.lowStock} منتج وصل إلى الحد الأدنى أو أقل.
              </Text>
            </View>

            <ChevronLeft size={19} color={colors.warning} />
          </Pressable>
        )}

        {/* Quick actions */}
        <SectionTitle title="الإجراءات السريعة" />

        <View style={styles.actions}>
          {quickActions.map((action, index) => {
            const Icon = action.icon;

            return (
              <Pressable
                key={index}
                style={({ pressed }) => [
                  styles.action,
                  pressed && styles.pressed,
                ]}
                onPress={action.onPress}
              >
                <View
                  style={[
                    styles.actionIcon,
                    { backgroundColor: action.background },
                  ]}
                >
                  <Icon size={21} color={action.color} />
                </View>

                <Text style={styles.actionTitle}>
                  {action.title}
                </Text>

                <Text style={styles.actionHint}>
                  {action.subtitle}
                </Text>

                <View style={styles.actionArrow}>
                  <ChevronLeft size={15} color={colors.muted} />
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Recent activity */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <SectionTitle title="أحدث الحركات" />
          </View>

          <Pressable
            style={styles.viewAll}
            onPress={() => router.push("/(tabs)/movements")}
          >
            <Text style={styles.viewAllText}>عرض الكل</Text>
            <ChevronLeft size={15} color={colors.teal} />
          </Pressable>
        </View>

        <View style={styles.activityCard}>
          {data.recent.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Clock3 size={24} color={colors.muted} />
              </View>
              <Text style={styles.emptyTitle}>
                لا توجد حركات حتى الآن
              </Text>
              <Text style={styles.emptyText}>
                ستظهر هنا أحدث عمليات الإضافة والبيع.
              </Text>
            </View>
          ) : (
            data.recent.map((item, index) => {
              const isIncoming = item.type === "IN";

              return (
                <View
                  key={item.id}
                  style={[
                    styles.activity,
                    index > 0 && styles.activityBorder,
                  ]}
                >
                  <View
                    style={[
                      styles.activityIcon,
                      {
                        backgroundColor: isIncoming
                          ? colors.tealSoft
                          : colors.orangeSoft,
                      },
                    ]}
                  >
                    {isIncoming ? (
                      <ArrowDownToLine
                        size={19}
                        color={colors.teal}
                      />
                    ) : (
                      <ArrowUpFromLine
                        size={19}
                        color={colors.orange}
                      />
                    )}
                  </View>

                  <View style={styles.activityDetails}>
                    <Text style={styles.activityName}>
                      {item.product_name}
                    </Text>

                    <Text style={styles.activityMeta}>
                      {isIncoming ? "إضافة مخزون" : "بيع منتجات"}
                    </Text>

                    <Text style={styles.activityDate}>
                      {new Date(item.created_at).toLocaleString("ar-EG")}
                    </Text>
                  </View>

                  <View style={styles.activityQuantity}>
                    <Text
                      style={[
                        styles.quantity,
                        {
                          color: isIncoming
                            ? colors.teal
                            : colors.orange,
                        },
                      ]}
                    >
                      {isIncoming ? "+" : "−"}
                      {item.quantity.toLocaleString("en-EG")}
                    </Text>

                    <Text style={styles.quantityLabel}>
                      {isIncoming ? "وارد" : "مباع"}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <TrendingUp size={15} color={colors.muted} />
          <Text style={styles.footerText}>
            يتم تحديث بيانات لوحة التحكم عند فتح الصفحة
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={searchVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSearchVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSearchVisible(false)}
          />

          <View style={styles.searchModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalTitle}>
                  {movementType === "IN" ? "إضافة مخزون" : "بيع منتجات"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  ابحث عن المنتج الذي تريد تنفيذ الإجراء عليه
                </Text>
              </View>

              <Pressable
                style={styles.closeButton}
                onPress={() => setSearchVisible(false)}
              >
                <X size={20} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.searchInputContainer}>
              <Search size={19} color={colors.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="اسم المنتج أو SKU أو الباركود"
                placeholderTextColor={colors.muted}
                value={searchQuery}
                onChangeText={searchForProducts}
                autoFocus
                textAlign="right"
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => searchForProducts("")}>
                  <X size={17} color={colors.muted} />
                </Pressable>
              )}
            </View>

            {searching ? (
              <View style={styles.searchState}>
                <ActivityIndicator color={colors.teal} />
                <Text style={styles.searchStateText}>جاري البحث...</Text>
              </View>
            ) : searchResults.length === 0 ? (
              <View style={styles.searchState}>
                <PackageSearch size={34} color={colors.muted} />
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim()
                    ? "لم يتم العثور على المنتج"
                    : "لا توجد منتجات للعرض"}
                </Text>
                <Text style={styles.searchStateText}>
                  {searchQuery.trim()
                    ? "جرّب البحث باسم آخر أو باستخدام الباركود."
                    : "ابدأ بكتابة اسم المنتج أو رقم SKU."}
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.searchResults}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {searchResults.map(product => (
                  <Pressable
                    key={product.id}
                    style={({ pressed }) => [
                      styles.searchResult,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => selectProduct(product)}
                  >
                    <View style={styles.searchProductIcon}>
                      <Package size={20} color={colors.teal} />
                    </View>

                    <View style={styles.searchProductDetails}>
                      <Text style={styles.searchProductName}>
                        {product.name}
                      </Text>
                      <Text style={styles.searchProductMeta}>
                        {product.sku || product.barcode || "بدون SKU"}
                        {product.category ? ` • ${product.category}` : ""}
                      </Text>
                    </View>

                    <ChevronLeft size={18} color={colors.muted} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },

  heroCard: {
    backgroundColor: colors.dark,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: "rgba(233,177,98,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroLabelContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  heroEyebrow: {
    color: colors.secondary,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    textAlign: "right",
  },
  heroTitle: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  heroValue: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: 38,
    textAlign: "right",
    marginTop: spacing.xxl,
    writingDirection: "ltr",
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.16)",
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  heroFooterItem: {
    flex: 1,
    alignItems: "center",
  },
  heroFooterValue: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.heading,
  },
  heroFooterLabel: {
    color: "#E9D9CE",
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  heroFooterSeparator: {
    width: 1,
    height: 32,
    backgroundColor: "rgba(255,255,255,0.2)",
  },

  metricsGrid: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  metricCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metricIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  metricLabel: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  metricValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.title,
    textAlign: "right",
    marginTop: spacing.md,
  },
  metricHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "right",
    marginTop: spacing.xs,
  },

  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#FFF3E8",
    marginBottom: spacing.xxl,
  },
  warningIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: "#FFE6CE",
    alignItems: "center",
    justifyContent: "center",
  },
  warningDetails: {
    flex: 1,
  },
  warningTitle: {
    color: colors.warning,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
  },
  warningSubtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },

  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  action: {
    flex: 1,
    minHeight: 150,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "flex-end",
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  actionTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
  },
  actionHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
    textAlign: "right",
    lineHeight: 19,
  },
  actionArrow: {
    marginTop: "auto",
    alignSelf: "flex-start",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitleContainer: {
    flex: 1,
  },
  viewAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  viewAllText: {
    color: colors.primary,
    fontFamily: fonts.heading,
    fontSize: typography.small,
  },

  activityCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  activity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  activityBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  activityIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  activityDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  activityName: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
  },
  activityMeta: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  activityDate: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  activityQuantity: {
    alignItems: "flex-start",
  },
  quantity: {
    fontFamily: fonts.english,
    fontSize: typography.subtitle,
    writingDirection: "ltr",
  },
  quantityLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  empty: {
    alignItems: "center",
    paddingVertical: spacing.xxxl,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  emptyTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.sm,
    textAlign: "center",
    lineHeight: 21,
  },

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  footerText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(40,22,16,0.5)",
    justifyContent: "flex-end",
  },
  searchModal: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    maxHeight: "82%",
    minHeight: "55%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  modalTitleContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  modalTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.heading,
    color: colors.dark,
    textAlign: "right",
  },
  modalSubtitle: {
    fontFamily: fonts.body,
    fontSize: typography.small,
    color: colors.muted,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.md,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    height: layout.inputHeight,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    paddingVertical: 0,
  },
  searchResults: {
    flex: 1,
  },
  searchResult: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  searchProductIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  searchProductDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  searchProductName: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
  },
  searchProductMeta: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  searchState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xxxl,
    gap: spacing.md,
  },
  searchStateText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "center",
  },
});
