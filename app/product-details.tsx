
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
import { colors } from "../src/theme";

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

        <SectionTitle title="بيانات المخزون والأسعار" />

        <View style={styles.infoGrid}>
          <InfoCard
            label="الكمية الحالية"
            value={stock.toLocaleString("en-US")}
            accent={colors.teal}
          />
          <InfoCard
            label="الحد الأدنى"
            value={Number(product.minimum_stock).toLocaleString("en-US")}
            accent={colors.orange}
          />
          <InfoCard
            label="سعر الشراء"
            value={formatPrice(product.purchase_price)}
            accent={colors.blue}
          />
          <InfoCard
            label="سعر البيع"
            value={formatPrice(product.selling_price)}
            accent={colors.teal}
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

function InfoCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <View style={styles.infoCard}>
      <View style={[styles.infoAccent, { backgroundColor: accent }]} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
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
    marginTop: 12,
    fontSize: 13,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 30,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    marginBottom: 20,
  },
  backText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  productCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    padding: 20,
    marginBottom: 16,
  },
  productImage: {
    width: 112,
    height: 112,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 14,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  productName: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "900",
    textAlign: "center",
  },
  sku: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 6,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.tealSoft,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 12,
  },
  categoryText: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
  },
  stockBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 10,
  },
  lowStockBadge: {
    backgroundColor: colors.orangeSoft,
  },
  goodStockBadge: {
    backgroundColor: colors.tealSoft,
  },
  stockBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  lowStockText: {
    color: colors.orange,
  },
  goodStockText: {
    color: colors.teal,
  },
  actions: {
    gap: 10,
    marginBottom: 25,
  },
  editButton: {
    minHeight: 49,
    borderRadius: 13,
    backgroundColor: colors.teal,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  inButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: colors.tealSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  outButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: colors.orange,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  actionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  inButtonText: {
    color: colors.teal,
    fontSize: 13,
    fontWeight: "800",
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 24,
  },
  infoCard: {
    width: "48%",
    flexGrow: 1,
    minHeight: 100,
    backgroundColor: colors.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    alignItems: "flex-end",
  },
  infoAccent: {
    width: 25,
    height: 4,
    borderRadius: 5,
    marginBottom: 12,
  },
  infoLabel: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
  },
  infoValue: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 7,
    textAlign: "right",
  },
  detailsCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 24,
  },
  detailRow: {
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  lastDetailRow: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "right",
  },
  detailValue: {
    flex: 1,
    color: colors.text,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "left",
  },
  qrCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginBottom: 24,
  },
  qrHint: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 12,
  },
  qrCode: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 7,
    textAlign: "center",
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyCount: {
    color: colors.muted,
    fontSize: 11,
    marginBottom: 12,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
  },
  noHistory: {
    padding: 24,
    alignItems: "center",
    gap: 9,
  },
  noHistoryText: {
    color: colors.muted,
    fontSize: 12,
  },
  movementRow: {
    minHeight: 76,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 10,
  },
  lastMovement: {
    borderBottomWidth: 0,
  },
  movementIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  movementIn: {
    backgroundColor: colors.tealSoft,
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
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "right",
  },
  movementDate: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
    textAlign: "right",
  },
  movementNote: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
    textAlign: "right",
  },
  movementQuantity: {
    fontSize: 15,
    fontWeight: "900",
    minWidth: 48,
    textAlign: "left",
  },
  inQuantity: {
    color: colors.teal,
  },
  outQuantity: {
    color: colors.orange,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
  },
  backButton: {
    backgroundColor: colors.teal,
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  bottomSpace: {
    height: 20,
  },
  galleryContainer: {
    width: 220,
    height: 220,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    marginBottom: 14,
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
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },

  galleryCounterText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },

  galleryDots: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    flexDirection: "row",
    gap: 5,
  },

  galleryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.55)",
  },

  galleryDotActive: {
    width: 17,
    backgroundColor: "#FFFFFF",
  },
});
