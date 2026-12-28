import styles from "../../src/styles/app-tabs-index.styles";
import { useCallback, useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  RefreshControl,
} from "react-native";
import {
  TextInput,
  Keyboard,
  ActivityIndicator,
} from "react-native";

import { Search, X, PackageSearch, ScanLine } from "lucide-react-native";

import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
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
import { useGoogleSync } from "../../src/sync/GoogleSyncProvider";
import ResponsiveModal from "../../src/components/ResponsiveModal";
import ScreenSkeleton from "../../src/components/ScreenSkeleton";

function formatMoney(value: number) {
  return `${value.toLocaleString("en-EG", {
    maximumFractionDigits: 2,
  })} ج.م`;
}

export default function DashboardScreen() {
  const db = useSQLiteContext();
  const { syncNow } = useGoogleSync();
  const params = useLocalSearchParams<{ barcode?: string }>();

  const [data, setData] = useState<DashboardData>({
    products: 0,
    totalUnits: 0,
    lowStock: 0,
    movementsToday: 0,
    inventoryCost: 0,
    potentialRevenue: 0,
    todaySalesRevenue: 0,
    todayCostOfSales: 0,
    todayGrossProfit: 0,
    todayUnpricedSales: 0,
    recent: [],
  });

  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [movementType, setMovementType] = useState<"IN" | "OUT">("IN");
  const [initialLoading, setInitialLoading] = useState(true);

  const openProductSearch = (type: "IN" | "OUT") => {
    setMovementType(type);
    setSearchQuery("");
    setSearchResults([]);
    setSearchVisible(true);
  };

  const searchForProducts = useCallback(async (value: string) => {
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
  }, [db]);

  useEffect(() => {
    if (typeof params.barcode === "string" && params.barcode.trim()) {
      setMovementType("OUT");
      setSearchVisible(true);
      setSearchQuery(params.barcode.trim());
      void searchForProducts(params.barcode.trim());
    }
  }, [params.barcode, searchForProducts]);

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
    try {
      const result = await getDashboard(db);
      setData(result);
    } finally {
      setInitialLoading(false);
    }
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
      await syncNow();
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

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScreenSkeleton variant="dashboard" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={{
        paddingHorizontal: spacing.screen,
        paddingTop: spacing.lg,

      }}>

        <Header
          eyebrow="إدارة المستودع"
          title="لوحة التحكم"
          subtitle="مرحباً بك، إليك ملخص حالة المستودع"
          icon={<Boxes color={colors.primary} size={24} />}
        />
      </View>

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

        <View style={styles.financialCard}>
          <View style={styles.financialHeader}>
            <View style={styles.financialIcon}>
              <TrendingUp size={19} color={colors.primary} />
            </View>
            <View style={styles.financialHeading}>
              <Text style={styles.financialTitle}>الأداء المالي اليوم</Text>
              <Text style={styles.financialSubtitle}>ملخص المبيعات والربحية</Text>
            </View>
          </View>

          <View style={styles.financialMetrics}>
            <View style={styles.financialMetric}>
              <Text style={styles.financialLabel}>إيرادات المبيعات</Text>
              <Text style={styles.financialValue}>
                {formatMoney(data.todaySalesRevenue)}
              </Text>
            </View>
            <View style={styles.financialDivider} />
            <View style={styles.financialMetric}>
              <Text style={styles.financialLabel}>إجمالي الربح</Text>
              <Text
                style={[
                  styles.financialValue,
                  {
                    color:
                      data.todayGrossProfit >= 0
                        ? colors.success
                        : colors.danger,
                  },
                ]}
              >
                {formatMoney(data.todayGrossProfit)}
              </Text>
            </View>
          </View>

          <View style={styles.financialFooter}>
            <Text style={styles.financialFooterText}>
              تكلفة المبيعات: {formatMoney(data.todayCostOfSales)}
            </Text>
            <Text style={styles.financialFooterText}>
              {data.movementsToday.toLocaleString("en-EG")} حركة اليوم
            </Text>
          </View>

          {data.todayUnpricedSales > 0 && (
            <Text style={styles.financialWarning}>
              توجد {data.todayUnpricedSales.toLocaleString("en-EG")} كمية مباعة دون أسعار محفوظة، ولم تدخل في حساب الربح.
            </Text>
          )}
        </View>

        {/* Inventory status */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <View style={[styles.metricIcon, { backgroundColor: colors.tealSoft }]}>
                <Package size={18} color={colors.teal} />
              </View>
              <Text style={styles.metricLabel}>تكلفة المخزون</Text>
            </View>

            <Text style={[styles.metricValue, styles.currencyMetricValue]}>
              {formatMoney(data.inventoryCost)}
            </Text>

            <Text style={styles.metricHint}>
              بقيمة بيع متوقعة {formatMoney(data.potentialRevenue)}
            </Text>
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

      <ResponsiveModal
        visible={searchVisible}
        onRequestClose={() => setSearchVisible(false)}
        variant="sheet"
        contentStyle={styles.searchModal}
      >
          <View>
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
              <Pressable
                onPress={() => router.push({
                  pathname: "/(tabs)/scan",
                  params: { returnTo: "/dashboard-search", searchMode: "1" },
                })}
                accessibilityRole="button"
                accessibilityLabel="البحث بمسح QR أو باركود"
                hitSlop={8}
              >
                <ScanLine size={20} color={colors.primary} />
              </Pressable>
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
      </ResponsiveModal>

    </SafeAreaView>
  );
}


