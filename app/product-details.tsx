
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Edit3,
  Package,
  Tag,
  TrendingDown,
  TrendingUp,
} from "lucide-react-native";

import {
  Product,
  MovementWithProduct,
  getProduct,
  getStockByProduct,
  getProductPhotos,
} from "../src/db/repository";

import QRCodePreview from "../src/components/QRCodePreview";
import { Header, SectionTitle } from "../src/ui";
import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
} from "../src/theme";

type ProductMovement = MovementWithProduct;

function ProductPhotoGallery({
  photos,
  activeIndex,
  onIndexChange,
}: {
  photos: string[];
  activeIndex: number;
  onIndexChange: (index: number) => void;
}) {
  if (photos.length === 0) {
    return (
      <View style={styles.productImage}>
        <Package size={42} color={colors.teal} />
      </View>
    );
  }

  return (
    <View style={styles.galleryContainer}>
      <ScrollView
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const width = event.nativeEvent.layoutMeasurement.width;
          if (!width) return;

          const index = Math.round(
            event.nativeEvent.contentOffset.x / width
          );

          onIndexChange(
            Math.max(0, Math.min(index, photos.length - 1))
          );
        }}
      >
        {photos.map((uri, index) => (
          <View
            key={`${uri}-${index}`}
            style={styles.galleryImageWrapper}
          >
            <Image
              source={{ uri }}
              style={styles.galleryImage}
              resizeMode="cover"
            />
          </View>
        ))}
      </ScrollView>

      {photos.length > 1 && (
        <>
          <View style={styles.galleryCounter}>
            <Text style={styles.galleryCounterText}>
              {activeIndex + 1} / {photos.length}
            </Text>
          </View>

          <View style={styles.galleryDots}>
            {photos.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.galleryDot,
                  activeIndex === index && styles.galleryDotActive,
                ]}
              />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

export default function ProductDetailsScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [stock, setStock] = useState(0);
  const [movements, setMovements] = useState<ProductMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const loadDetails = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);

      const [productResult, stockResult, movementResult] =
        await Promise.all([
          getProduct(db, id),
          getStockByProduct(db, id),
          db.getAllAsync<ProductMovement>(
            `SELECT m.*, p.name AS product_name
             FROM stock_movements m
             JOIN products p ON p.id = m.product_id
             WHERE m.product_id = ?
             ORDER BY m.created_at DESC
             LIMIT 10`,
            id
          ),
        ]);

      setProduct(productResult ?? null);
      setStock(stockResult);
      setMovements(movementResult);
    } catch {
      Alert.alert("حدث خطأ", "تعذر تحميل تفاصيل المنتج.");
    } finally {
      setLoading(false);
    }
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      loadDetails();
    }, [loadDetails])
  );

  const formatPrice = (value: number) =>
    `${Number(value || 0).toLocaleString("en-US", {
      maximumFractionDigits: 2,
    })} ج.م`;

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const openMovement = (type: "IN" | "OUT") => {
    router.push({
      pathname: "/movement-form",
      params: {
        type,
        productId: id,
      },
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.teal} />
        <Text style={styles.loadingText}>جاري تحميل بيانات المنتج...</Text>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyContainer}>
          <Package size={42} color={colors.muted} />
          <Text style={styles.emptyTitle}>المنتج غير موجود</Text>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>العودة</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const isLowStock = stock <= product.minimum_stock;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.backRow} onPress={() => router.back()}>
          <ArrowLeft size={19} color={colors.text} />
          <Text style={styles.backText}>العودة للمنتجات</Text>
        </Pressable>

        <Header
          eyebrow="PRODUCT DETAILS"
          title="تفاصيل المنتج"
          subtitle="عرض بيانات المنتج ومتابعة حركات المخزون"
        />

        <View style={styles.productCard}>


          <ProductPhotoGallery
            photos={getProductPhotos(product)}
            activeIndex={activePhotoIndex}
            onIndexChange={setActivePhotoIndex}
          />

          <Text style={styles.productName}>{product.name}</Text>

          {!!product.sku && (
            <Text style={styles.sku}>SKU: {product.sku}</Text>
          )}

          <View style={styles.categoryBadge}>
            <Tag size={13} color={colors.teal} />
            <Text style={styles.categoryText}>
              {product.category || "بدون تصنيف"}
            </Text>
          </View>

          <View
            style={[
              styles.stockBadge,
              isLowStock ? styles.lowStockBadge : styles.goodStockBadge,
            ]}
          >
            <Text
              style={[
                styles.stockBadgeText,
                isLowStock ? styles.lowStockText : styles.goodStockText,
              ]}
            >
              {isLowStock ? "مخزون منخفض" : "المخزون جيد"}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            style={styles.editButton}
            onPress={() =>
              router.push({
                pathname: "/product-form",
                params: { id: product.id },
              })
            }
          >
            <Edit3 size={18} color="#FFFFFF" />
            <Text style={styles.actionText}>تعديل بيانات المنتج</Text>
          </Pressable>

          <View style={styles.actionRow}>
            <Pressable
              style={styles.inButton}
              onPress={() => openMovement("IN")}
            >
              <ArrowDownToLine size={18} color={colors.teal} />
              <Text style={styles.inButtonText}>إضافة مخزون</Text>
            </Pressable>

            <Pressable
              style={styles.outButton}
              onPress={() => openMovement("OUT")}
            >
              <ArrowUpFromLine size={18} color="#FFFFFF" />
              <Text style={styles.actionText}>بيع المنتج</Text>
            </Pressable>
          </View>
        </View>


        <SectionTitle title="بيانات المنتج والمخزون" />

        <View style={styles.detailsCard}>
          <DetailRow
            label="الكمية الحالية"
            value={stock.toLocaleString("en-US")}
          />
          <DetailRow
            label="الحد الأدنى للمخزون"
            value={Number(product.minimum_stock).toLocaleString("en-US")}
          />
          <DetailRow
            label="سعر الشراء"
            value={formatPrice(product.purchase_price)}
          />
          <DetailRow
            label="سعر البيع"
            value={formatPrice(product.selling_price)}
          />
          <DetailRow
            label="المورد / الشركة"
            value={product.supplier_name || "غير محدد"}
          />
          <DetailRow
            label="التصنيف"
            value={product.category || "غير محدد"}
          />
          <DetailRow
            label="كود المنتج"
            value={product.sku || "غير محدد"}
          />
          <DetailRow
            label="تاريخ الإضافة"
            value={formatDate(product.created_at)}
            last
          />
        </View>


        <SectionTitle title="معلومات إضافية" />

        <View style={styles.detailsCard}>
          <DetailRow
            label="المورد / الشركة"
            value={product.supplier_name || "غير محدد"}
          />
          <DetailRow
            label="التصنيف"
            value={product.category || "غير محدد"}
          />
          <DetailRow
            label="كود المنتج"
            value={product.sku || "غير محدد"}
          />
          <DetailRow
            label="تاريخ الإضافة"
            value={formatDate(product.created_at)}
            last
          />
        </View>

        <SectionTitle title="رمز QR الخاص بالمنتج" />

        <View style={styles.qrCard}>
          <QRCodePreview productId={product.id} size={180} />
          <Text style={styles.qrHint}>
            امسح الرمز للوصول إلى المنتج
          </Text>
          <Text style={styles.qrCode}>
            warehouse://product/{product.id}
          </Text>
        </View>

        <View style={styles.historyHeader}>
          <SectionTitle title="آخر حركات المخزون" />
          <Text style={styles.historyCount}>
            {movements.length} حركة
          </Text>
        </View>

        <View style={styles.historyCard}>
          {movements.length === 0 ? (
            <View style={styles.noHistory}>
              <ActivityIndicator
                animating={false}
                size="small"
                color={colors.muted}
              />
              <Text style={styles.noHistoryText}>
                لا توجد حركات مسجلة لهذا المنتج.
              </Text>
            </View>
          ) : (
            movements.map((movement, index) => {
              const isIn = movement.type === "IN";
              const isOut = movement.type === "OUT";

              return (
                <View
                  key={movement.id}
                  style={[
                    styles.movementRow,
                    index === movements.length - 1 &&
                    styles.lastMovement,
                  ]}
                >
                  <View
                    style={[
                      styles.movementIcon,
                      isIn
                        ? styles.movementIn
                        : isOut
                          ? styles.movementOut
                          : styles.movementAdjustment,
                    ]}
                  >
                    {isIn ? (
                      <TrendingUp size={18} color={colors.teal} />
                    ) : isOut ? (
                      <TrendingDown size={18} color={colors.orange} />
                    ) : (
                      <ActivityIndicator
                        animating={false}
                        size="small"
                        color={colors.blue}
                      />
                    )}
                  </View>

                  <View style={styles.movementInfo}>
                    <Text style={styles.movementTitle}>
                      {isIn
                        ? "إضافة مخزون"
                        : isOut
                          ? "بيع"
                          : "تسوية مخزون"}
                    </Text>
                    <Text style={styles.movementDate}>
                      {formatDate(movement.created_at)}
                    </Text>
                    {!!movement.note && (
                      <Text style={styles.movementNote}>
                        {movement.note}
                      </Text>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.movementQuantity,
                      isIn ? styles.inQuantity : styles.outQuantity,
                    ]}
                  >
                    {isIn ? "+" : isOut ? "-" : ""}
                    {Number(movement.quantity).toLocaleString("en-US")}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}



function DetailRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, last && styles.lastDetailRow]}>
      <Text style={styles.detailValue}>{value}</Text>
      <Text style={styles.detailLabel}>{label}</Text>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: colors.muted,
    marginTop: spacing.md,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.xl,
    minHeight: 40,
  },
  backText: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  productCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  productImage: {
    width: 112,
    height: 112,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  productName: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.title,
    textAlign: "center",
    lineHeight: 38,
  },
  sku: {
    color: colors.muted,
    fontFamily: fonts.english,
    fontSize: typography.small,
    marginTop: spacing.sm,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  categoryText: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  stockBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    marginTop: spacing.sm,
  },
  lowStockBadge: {
    backgroundColor: "#FFF4DF",
  },
  goodStockBadge: {
    backgroundColor: colors.successSoft,
  },
  stockBadgeText: {
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  lowStockText: {
    color: colors.warning,
  },
  goodStockText: {
    color: colors.success,
  },
  actions: {
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  editButton: {
    minHeight: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  inButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  outButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  actionText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  inButtonText: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  detailsCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xxl,
  },
  detailRow: {
    minHeight: 58,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  lastDetailRow: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
  },
  detailValue: {
    flex: 1,
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "left",
  },
  qrCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    marginBottom: spacing.xxl,
  },
  qrHint: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    marginTop: spacing.md,
  },
  qrCode: {
    color: colors.muted,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyCount: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginBottom: spacing.md,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  noHistory: {
    padding: spacing.xxl,
    alignItems: "center",
    gap: spacing.md,
  },
  noHistoryText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "center",
  },
  movementRow: {
    minHeight: 76,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  lastMovement: {
    borderBottomWidth: 0,
  },
  movementIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  movementIn: {
    backgroundColor: colors.successSoft,
  },
  movementOut: {
    backgroundColor: colors.orangeSoft,
  },
  movementAdjustment: {
    backgroundColor: colors.blueSoft,
  },
  movementInfo: {
    flex: 1,
    alignItems: "flex-end",
  },
  movementTitle: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
  },
  movementDate: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  movementNote: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  movementQuantity: {
    fontFamily: fonts.english,
    fontSize: typography.subtitle,
    minWidth: 48,
    textAlign: "left",
  },
  inQuantity: {
    color: colors.success,
  },
  outQuantity: {
    color: colors.primary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.md,
  },
  emptyTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
  },
  backButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  backButtonText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  bottomSpace: {
    height: spacing.xl,
  },
  galleryContainer: {
    width: 220,
    height: 220,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    marginBottom: spacing.md,
    position: "relative",
  },
  galleryImageWrapper: {
    width: 220,
    height: 220,
    alignItems: "center",
    justifyContent: "center",
  },
  galleryImage: {
    width: "100%",
    height: "100%",
  },
  galleryCounter: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: "rgba(40,22,16,0.75)",
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  galleryCounterText: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.caption,
  },
  galleryDots: {
    position: "absolute",
    bottom: spacing.sm,
    alignSelf: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  galleryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  galleryDotActive: {
    width: 17,
    backgroundColor: colors.white,
  },
});
