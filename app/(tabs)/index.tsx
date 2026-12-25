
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

import { colors } from "../../src/theme";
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 35,
  },

  heroCard: {
    backgroundColor: "#173F3A",
    borderRadius: 21,
    padding: 20,
    marginTop: 12,
    marginBottom: 16,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroLabelContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  heroEyebrow: {
    color: "#C1D8D3",
    fontSize: 10,
    textAlign: "right",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "right",
  },
  heroValue: {
    color: "#FFFFFF",
    fontSize: 37,
    fontWeight: "900",
    textAlign: "right",
    marginTop: 23,
    writingDirection: "ltr",
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.18)",
    marginTop: 20,
    marginBottom: 16,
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
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
  },
  heroFooterLabel: {
    color: "#C1D8D3",
    fontSize: 10,
    marginTop: 5,
  },
  heroFooterSeparator: {
    width: 1,
    height: 32,
    backgroundColor: "rgba(255,255,255,0.2)",
  },

  metricsGrid: {
    flexDirection: "row",
    gap: 11,
    marginBottom: 15,
  },
  metricCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metricIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
  },
  metricValue: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "900",
    textAlign: "right",
    marginTop: 12,
  },
  metricHint: {
    color: colors.muted,
    fontSize: 9,
    textAlign: "right",
    marginTop: 5,
  },

  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 13,
    borderRadius: 14,
    backgroundColor: "#FFF3E8",
    marginBottom: 24,
  },
  warningIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: "#FFE6CE",
    alignItems: "center",
    justifyContent: "center",
  },
  warningDetails: {
    flex: 1,
  },
  warningTitle: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "right",
  },
  warningSubtitle: {
    color: colors.warning,
    fontSize: 10,
    marginTop: 4,
    textAlign: "right",
  },

  actions: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 26,
  },
  action: {
    flex: 1,
    minHeight: 143,
    backgroundColor: colors.surface,
    borderRadius: 15,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "flex-end",
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  actionTitle: {
    color: colors.text,
    fontWeight: "800",
    fontSize: 11,
    textAlign: "right",
  },
  actionHint: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 5,
    textAlign: "right",
    lineHeight: 15,
  },
  actionArrow: {
    marginTop: "auto",
    alignSelf: "flex-start",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitleContainer: {
    flex: 1,
  },
  viewAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginBottom: 10,
  },
  viewAllText: {
    color: colors.teal,
    fontSize: 10,
    fontWeight: "800",
  },

  activityCard: {
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
  },
  activity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 14,
  },
  activityBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  activityIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  activityDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  activityName: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "right",
  },
  activityMeta: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
    textAlign: "right",
  },
  activityDate: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 4,
    textAlign: "right",
  },
  activityQuantity: {
    alignItems: "flex-start",
  },
  quantity: {
    fontSize: 14,
    fontWeight: "900",
    writingDirection: "ltr",
  },
  quantityLabel: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 4,
  },

  empty: {
    alignItems: "center",
    paddingVertical: 28,
  },
  emptyIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: "#F1F4F3",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 6,
    textAlign: "center",
  },

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    marginTop: 22,
  },
  footerText: {
    color: colors.muted,
    fontSize: 9,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  searchModal: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 30,
    maxHeight: "82%",
    minHeight: "55%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  modalTitleContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: colors.text,
    textAlign: "right",
  },
  modalSubtitle: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 5,
    textAlign: "right",
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 15,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    textAlign: "right",
    paddingVertical: 0,
  },
  searchResults: {
    flex: 1,
  },
  searchResult: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 11,
    backgroundColor: colors.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 9,
  },
  searchProductIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  searchProductDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  searchProductName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "right",
  },
  searchProductMeta: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 5,
    textAlign: "right",
  },
  searchState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 35,
    gap: 10,
  },
  searchStateText: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
  },
});
