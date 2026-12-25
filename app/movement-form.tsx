import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";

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
  fonts,
  spacing,
  radius,
  typography,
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
        router.back();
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
          router.back();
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

      router.back();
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
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
          <Text style={styles.loadingText}>جارٍ تحميل المنتج...</Text>
        </View>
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
          {/* Header */}
          <View style={styles.topBar}>
            <Pressable
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
                loading && styles.disabledControl,
              ]}
              onPress={() => router.back()}
              disabled={loading}
            >
              <X size={19} color={colors.text} />
            </Pressable>

            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>إدارة المخزون</Text>
              <Text style={styles.title}>
                {isSale ? "بيع المنتج" : "إضافة مخزون"}
              </Text>
            </View>
          </View>

          <View style={styles.subtitleRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: accent },
              ]}
            />
            <Text style={styles.subtitle}>
              {isSale
                ? "تسجيل عملية بيع جديدة"
                : "إضافة كمية إلى المخزون الحالي"}
            </Text>
          </View>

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


const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboard: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  loadingText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerText: {
    flex: 1,
    alignItems: "flex-end",
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  title: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.title,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  subtitleRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },

  productCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.xxl,
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  productDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  productName: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
  },
  productMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  productMeta: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
  },
  supplierText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.sm,
    textAlign: "right",
  },
  productImage: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  productPhoto: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stockInfo: {
    alignItems: "flex-end",
  },
  stockLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  stockValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.title,
    marginTop: spacing.xs,
  },
  stockUnit: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  stockIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
  },
  sectionHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  optionalText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },

  quantityCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  quantityButton: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  minusButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quantityInput: {
    flex: 1,
    height: 57,
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.display,
    textAlign: "center",
    padding: 0,
  },
  quantityUnit: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  quickQuantities: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  quickButton: {
    minWidth: 57,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  allButton: {
    backgroundColor: colors.orangeSoft,
    borderColor: colors.orangeSoft,
  },
  quickButtonText: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },

  stockPreview: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  previewItem: {
    flex: 1,
    alignItems: "center",
  },
  previewLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  previewValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.heading,
    marginTop: spacing.xs,
  },
  previewDivider: {
    width: 1,
    height: 37,
    backgroundColor: colors.border,
  },

  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.xxl,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.orangeSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryHeaderText: {
    flex: 1,
    alignItems: "flex-end",
  },
  summaryTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
  },
  summarySubtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  infoLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  infoValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.body,
  },
  profitBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.tealSoft,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  profitIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  profitDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  profitLabel: {
    color: colors.teal,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  profitValue: {
    color: colors.teal,
    fontFamily: fonts.english,
    fontSize: typography.heading,
    marginTop: spacing.xs,
  },
  warning: {
    color: colors.danger,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    marginTop: spacing.md,
  },

  noteInput: {
    minHeight: 90,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    textAlignVertical: "top",
    marginBottom: spacing.xl,
  },

  saveButton: {
    height: 55,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  saveText: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.45,
  },
  footerHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "center",
    marginTop: spacing.md,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.97 }],
  },
  disabledControl: {
    opacity: 0.4,
  },

});
