import styles from "../src/styles/app-movement-form.styles";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Alert } from "../src/components/AppAlert";
import { Header } from "../src/ui";
import ScreenSkeleton from "../src/components/ScreenSkeleton";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { goBackOrReplace } from "../src/utils/navigation";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Package,
  Plus,
  Minus,
  X,
  Boxes,
  Wallet,
  TrendingUp,
  Tag,
  CheckCircle2,
} from "lucide-react-native";

import {
  Product,
  getProduct,
  createMovement,
  getStockByProduct,
  getProductPhotos,
} from "../src/db/repository";

import {
  colors,
} from "../src/theme";

export default function MovementFormScreen() {
  const db = useSQLiteContext();

  const params = useLocalSearchParams<{
    type?: string;
    productId?: string;
  }>();

  const type: "IN" | "OUT" = params.type === "OUT" ? "OUT" : "IN";
  const productId = params.productId;

  const isSale = type === "OUT";
  const accent = isSale ? colors.orange : colors.teal;
  const softAccent = isSale ? colors.orangeSoft : colors.tealSoft;

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [stock, setStock] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      if (!productId || Array.isArray(productId)) {
        Alert.alert("خطأ", "لم يتم تحديد المنتج.");
        goBackOrReplace("/(tabs)/movements");
        return;
      }

      try {
        const result = await getProduct(db, productId);

        if (!active) return;

        if (!result || !result.is_active) {
          Alert.alert(
            "المنتج غير متاح",
            "هذا المنتج غير موجود أو غير نشط."
          );
          goBackOrReplace("/(tabs)/movements");
          return;
        }

        setProduct(result);

        const currentStock = await getStockByProduct(db, productId);

        if (active) setStock(currentStock);
      } catch {
        if (active) {
          Alert.alert("حدث خطأ", "تعذر تحميل بيانات المنتج.");
        }
      } finally {
        if (active) setPageLoading(false);
      }
    }

    loadProduct();

    return () => {
      active = false;
    };
  }, [db, productId]);

  const amount = Number(quantity);
  const validAmount = Number.isFinite(amount) && amount > 0;
  const exceedsStock = isSale && amount > stock;

  const purchasePrice = product?.purchase_price ?? 0;
  const sellingPrice = product?.selling_price ?? 0;

  const saleTotal = validAmount ? amount * sellingPrice : 0;
  const estimatedCost = validAmount ? amount * purchasePrice : 0;
  const estimatedProfit = saleTotal - estimatedCost;

  const formatNumber = (value: number) =>
    value.toLocaleString("en-US", {
      maximumFractionDigits: 2,
    });

  const formatMoney = (value: number) =>
    `${formatNumber(value)} ج.م`;

  const changeQuantity = (difference: number) => {
    const current = Number(quantity) || 0;
    const next = Math.max(
      0,
      isSale ? Math.min(stock, current + difference) : current + difference
    );

    setQuantity(String(next));
  };

  const submit = async () => {
    if (!product || !productId || Array.isArray(productId)) {
      return Alert.alert("خطأ", "بيانات المنتج غير متاحة.");
    }

    if (!validAmount) {
      return Alert.alert(
        "كمية غير صحيحة",
        "يجب أن تكون الكمية أكبر من صفر."
      );
    }

    if (exceedsStock) {
      return Alert.alert(
        "الكمية غير متاحة",
        `الكمية الموجودة هي ${stock}.`
      );
    }

    if (isSale && sellingPrice <= 0) {
      Alert.alert(
        "سعر البيع غير صحيح",
        "يرجى تحديد سعر بيع للمنتج قبل تسجيل عملية البيع."
      );
      return;
    }

    if (isSale) {
      const latestStock = await getStockByProduct(db, product.id);

      if (amount > latestStock) {
        setStock(latestStock);
        Alert.alert(
          "الكمية غير متاحة",
          `المتاح حالياً ${latestStock} فقط. تم تحديث المخزون.`
        );
        return;
      }
    }

    setLoading(true);

    try {
      await createMovement(db, {
        product_id: productId,
        type,
        quantity: amount,
        note: note.trim(),
      });

      goBackOrReplace("/(tabs)/movements");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "";

      if (message.startsWith("Insufficient stock")) {
        const available = message.match(/Available:\s*(\d+)/)?.[1];

        Alert.alert(
          "الكمية غير متاحة",
          available
            ? `المتاح حالياً ${available} فقط.`
            : "المخزون لا يكفي لإتمام عملية البيع."
        );
      } else if (message === "Product is not available.") {
        Alert.alert(
          "المنتج غير متاح",
          "هذا المنتج غير متاح حالياً."
        );
      } else {
        Alert.alert(
          "لم يتم حفظ الحركة",
          "حدث خطأ أثناء حفظ الحركة. حاول مرة أخرى."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
        <ScreenSkeleton variant="form" />
      </SafeAreaView>
    );
  }

  if (!product) return null;

  const Icon = isSale ? ArrowUpFromLine : ArrowDownToLine;

  return (
    <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
        >
          <Header
            eyebrow="إدارة المخزون"
            title={isSale ? "بيع المنتج" : "إضافة مخزون"}
            subtitle={
              isSale
                ? "تسجيل عملية بيع جديدة"
                : "إضافة كمية إلى المخزون الحالي"
            }
            icon={<Icon color={accent} size={22} />}
            accessory={
              <Pressable
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                  loading && styles.disabledControl,
                ]}
                onPress={() => goBackOrReplace("/(tabs)/movements")}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel="إغلاق"
              >
                <X size={19} color={colors.text} />
              </Pressable>
            }
          />

          {/* Product card */}
          <View style={styles.productCard}>
            <View style={styles.productHeader}>
              <View style={styles.productDetails}>
                <Text style={styles.productName}>
                  {product.name}
                </Text>

                <View style={styles.productMetaRow}>
                  {!!product.sku && (
                    <View style={styles.metaItem}>
                      <Tag size={12} color={colors.muted} />
                      <Text style={styles.productMeta}>
                        {product.sku}
                      </Text>
                    </View>
                  )}

                  {!!product.category && (
                    <Text style={styles.productMeta}>
                      {product.category}
                    </Text>
                  )}
                </View>

                {!!product.supplier_name && (
                  <Text style={styles.supplierText}>
                    المورد: {product.supplier_name}
                  </Text>
                )}
              </View>

              <View style={styles.productImage}>
                {getProductPhotos(product).length > 0 ? (
                  <Image
                    source={{ uri: getProductPhotos(product)[0] }}
                    style={styles.productPhoto}
                  />
                ) : (
                  <Package size={29} color={accent} />
                )}
              </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.stockRow}>
              <View style={styles.stockInfo}>
                <Text style={styles.stockLabel}>
                  المخزون الحالي
                </Text>
                <Text style={styles.stockValue}>
                  {formatNumber(stock)}
                </Text>
                <Text style={styles.stockUnit}>وحدة متاحة</Text>
              </View>

              <View
                style={[
                  styles.stockIcon,
                  { backgroundColor: softAccent },
                ]}
              >
                <Boxes size={23} color={accent} />
              </View>
            </View>
          </View>

          {/* Quantity */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHint}>
              {isSale ? "الكمية المراد بيعها" : "الكمية المراد إضافتها"}
            </Text>
            <Text style={styles.sectionTitle}>تحديد الكمية</Text>
          </View>

          <View style={styles.quantityCard}>
            <View style={styles.quantityControl}>
              <Pressable
                style={({ pressed }) => [
                  styles.quantityButton,
                  styles.minusButton,
                  pressed && styles.pressed,
                  (loading || amount <= 0) && styles.disabledControl,
                ]}
                onPress={() => changeQuantity(-1)}
                disabled={loading || amount <= 0}
              >
                <Minus size={22} color={colors.text} />
              </Pressable>

              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
                style={styles.quantityInput}
                placeholder="0"
                placeholderTextColor={colors.muted}
                textAlign="center"
                editable={!loading}
                selectTextOnFocus
              />

              <Pressable
                style={({ pressed }) => [
                  styles.quantityButton,
                  { backgroundColor: softAccent },
                  pressed && styles.pressed,
                  (loading || (isSale && amount >= stock)) &&
                  styles.disabledControl,
                ]}
                onPress={() => changeQuantity(1)}
                disabled={loading || (isSale && amount >= stock)}
              >
                <Plus size={23} color={accent} />
              </Pressable>
            </View>

            <Text style={styles.quantityUnit}>
              الكمية بالوحدة
            </Text>

            <View style={styles.quickQuantities}>
              {[1, 5, 10].map(value => (
                <Pressable
                  key={value}
                  style={styles.quickButton}
                  onPress={() => changeQuantity(value)}
                  disabled={loading}
                >
                  <Text style={styles.quickButtonText}>
                    +{value}
                  </Text>
                </Pressable>
              ))}

              {isSale && (
                <Pressable
                  style={[
                    styles.quickButton,
                    styles.allButton,
                  ]}
                  onPress={() => setQuantity(String(stock))}
                  disabled={loading || stock <= 0}
                >
                  <Text style={[styles.quickButtonText, { color: accent }]}>
                    الكل
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* Stock preview */}
          <View style={styles.stockPreview}>
            <View style={styles.previewItem}>
              <Text style={styles.previewLabel}>بعد العملية</Text>
              <Text
                style={[
                  styles.previewValue,
                  { color: accent },
                ]}
              >
                {formatNumber(
                  isSale
                    ? stock - (validAmount ? amount : 0)
                    : stock + (validAmount ? amount : 0)
                )}
              </Text>
            </View>

            <View style={styles.previewDivider} />

            <View style={styles.previewItem}>
              <Text style={styles.previewLabel}>قبل العملية</Text>
              <Text style={styles.previewValue}>
                {formatNumber(stock)}
              </Text>
            </View>
          </View>

          {/* Financial summary */}
          {isSale ? (
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View style={styles.summaryIcon}>
                  <Wallet size={19} color={colors.orange} />
                </View>

                <View style={styles.summaryHeaderText}>
                  <Text style={styles.summaryTitle}>
                    ملخص عملية البيع
                  </Text>
                  <Text style={styles.summarySubtitle}>
                    الحساب التقديري لهذه العملية
                  </Text>
                </View>
              </View>

              <View style={styles.cardDivider} />

              <InfoRow
                label="سعر البيع للوحدة"
                value={formatMoney(sellingPrice)}
              />

              <InfoRow
                label="إجمالي البيع"
                value={formatMoney(saleTotal)}
              />

              <InfoRow
                label="تكلفة البضاعة"
                value={formatMoney(estimatedCost)}
              />

              <View style={styles.profitBox}>
                <View style={styles.profitIcon}>
                  <TrendingUp size={18} color={colors.teal} />
                </View>

                <View style={styles.profitDetails}>
                  <Text style={styles.profitLabel}>
                    الربح الإجمالي المتوقع
                  </Text>
                  <Text style={styles.profitValue}>
                    {formatMoney(estimatedProfit)}
                  </Text>
                </View>
              </View>

              {exceedsStock && (
                <Text style={styles.warning}>
                  الكمية المطلوبة أكبر من المخزون المتاح.
                </Text>
              )}

              {sellingPrice <= 0 && (
                <Text style={styles.warning}>
                  سعر البيع غير محدد لهذا المنتج.
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View
                  style={[
                    styles.summaryIcon,
                    { backgroundColor: colors.tealSoft },
                  ]}
                >
                  <ArrowDownToLine size={19} color={colors.teal} />
                </View>

                <View style={styles.summaryHeaderText}>
                  <Text style={styles.summaryTitle}>
                    ملخص الإضافة
                  </Text>
                  <Text style={styles.summarySubtitle}>
                    تفاصيل الكمية الجديدة
                  </Text>
                </View>
              </View>

              <View style={styles.cardDivider} />

              <InfoRow
                label="الكمية الحالية"
                value={formatNumber(stock)}
              />

              <InfoRow
                label="الكمية المضافة"
                value={`+${formatNumber(validAmount ? amount : 0)}`}
              />

              <View style={styles.profitBox}>
                <View style={styles.profitIcon}>
                  <CheckCircle2 size={18} color={colors.teal} />
                </View>

                <View style={styles.profitDetails}>
                  <Text style={styles.profitLabel}>
                    إجمالي المخزون بعد الإضافة
                  </Text>
                  <Text style={styles.profitValue}>
                    {formatNumber(
                      stock + (validAmount ? amount : 0)
                    )}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Note */}
          <View style={styles.sectionHeader}>
            <Text style={styles.optionalText}>اختياري</Text>
            <Text style={styles.sectionTitle}>ملاحظات العملية</Text>
          </View>

          <TextInput
            value={note}
            onChangeText={setNote}
            style={styles.noteInput}
            multiline
            placeholder="أضف مرجع الفاتورة أو أي ملاحظات..."
            placeholderTextColor={colors.muted}
            textAlign="right"
            editable={!loading}
          />

          {/* Submit */}
          <Pressable
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: accent },
              pressed && styles.buttonPressed,
              (loading ||
                !validAmount ||
                exceedsStock) && styles.disabled,
            ]}
            onPress={submit}
            disabled={
              loading ||
              !validAmount ||
              exceedsStock
            }
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Icon size={20} color="#FFFFFF" />
                <Text style={styles.saveText}>
                  {isSale
                    ? "تأكيد عملية البيع"
                    : "تأكيد إضافة المخزون"}
                </Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footerHint}>
            يرجى مراجعة الكمية قبل تأكيد العملية.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoValue}>{value}</Text>
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
  );
}


