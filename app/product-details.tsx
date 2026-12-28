import styles from "../src/styles/app-product-details.styles";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Alert } from "../src/components/AppAlert";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Edit3,
  Package,
  Tag,
  TrendingDown,
  TrendingUp,
  Printer,
  ArrowRight,
} from "lucide-react-native";

import {
  Product,
  MovementWithProduct,
  getProduct,
  getStockByProduct,
  getProductPhotos,
} from "../src/db/repository";

import QRCodePreview from "../src/components/QRCodePreview";
import ScreenSkeleton from "../src/components/ScreenSkeleton";
import { goBackOrReplace } from "../src/utils/navigation";
import { Header, SectionTitle } from "../src/ui";
import {
  colors,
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
      <SafeAreaView style={styles.container} edges={["top"]}>
        <ScreenSkeleton variant="detail" />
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
            onPress={() => goBackOrReplace("/(tabs)/products")}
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
        <Header
          eyebrow="PRODUCT DETAILS"
          title="تفاصيل المنتج"
          subtitle="عرض بيانات المنتج ومتابعة حركات المخزون"
          icon={
            <Pressable onPress={() => goBackOrReplace("/(tabs)/products")}>
              <ArrowRight size={21} color={colors.primary} />
            </Pressable>
          }
        />

        <View style={styles.productCard}>


          <ProductPhotoGallery
            photos={getProductPhotos(product)}
            activeIndex={activePhotoIndex}
            onIndexChange={setActivePhotoIndex}
          />
          <Text style={styles.productName}>{product.name}</Text>


          <View style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", }}>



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

          <Pressable
            style={styles.labelButton}
            onPress={() =>
              router.push({
                pathname: "/print-labels",
                params: { productId: product.id },
              })
            }
          >
            <Printer size={18} color={colors.primary} />
            <Text style={styles.labelButtonText}>طباعة ملصق المنتج</Text>
          </Pressable>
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

                  <Text
                    style={[
                      styles.movementQuantity,
                      isIn ? styles.inQuantity : styles.outQuantity,
                    ]}
                  >
                    {isIn ? "+" : isOut ? "-" : ""}
                    {Number(movement.quantity).toLocaleString("en-US")}
                  </Text>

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


