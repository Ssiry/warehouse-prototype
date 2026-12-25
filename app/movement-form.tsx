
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
} from "../src/db/repository";

import { colors } from "../src/theme";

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
      Alert.alert(
        "لم يتم حفظ الحركة",
        error instanceof Error
          ? error.message
          : "حدث خطأ. حاول مرة أخرى."
      );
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
              style={styles.closeButton}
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
                {product.photo_uri ? (
                  <Image
                    source={{ uri: product.photo_uri }}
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
                style={[
                  styles.quantityButton,
                  styles.minusButton,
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
                style={[
                  styles.quantityButton,
                  { backgroundColor: softAccent },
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
    paddingHorizontal: 19,
    paddingTop: 14,
    paddingBottom: 35,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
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
    width: 41,
    height: 41,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    color: colors.teal,
    fontSize: 10,
    fontWeight: "800",
    textAlign: "right",
  },
  title: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 4,
    textAlign: "right",
  },
  subtitleRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 7,
    marginTop: 9,
    marginBottom: 21,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
  },

  productCard: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 25,
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  productDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  productName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "right",
  },
  productMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 7,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  productMeta: {
    color: colors.muted,
    fontSize: 10,
  },
  supplierText: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 7,
    textAlign: "right",
  },
  productImage: {
    width: 59,
    height: 59,
    borderRadius: 15,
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
    marginVertical: 14,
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
    fontSize: 10,
  },
  stockValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 3,
  },
  stockUnit: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 2,
  },
  stockIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 3,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "900",
    textAlign: "right",
  },
  sectionHint: {
    color: colors.muted,
    fontSize: 10,
  },
  optionalText: {
    color: colors.muted,
    fontSize: 10,
  },

  quantityCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quantityButton: {
    width: 53,
    height: 53,
    borderRadius: 15,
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
    color: colors.text,
    fontSize: 31,
    fontWeight: "900",
    textAlign: "center",
    padding: 0,
  },
  quantityUnit: {
    color: colors.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 7,
  },
  quickQuantities: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 17,
  },
  quickButton: {
    minWidth: 57,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 11,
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
    color: colors.text,
    fontSize: 11,
    fontWeight: "800",
  },

  stockPreview: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderRadius: 15,
    padding: 14,
    marginTop: 12,
    marginBottom: 22,
  },
  previewItem: {
    flex: 1,
    alignItems: "center",
  },
  previewLabel: {
    color: colors.muted,
    fontSize: 10,
  },
  previewValue: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 5,
  },
  previewDivider: {
    width: 1,
    height: 37,
    backgroundColor: colors.border,
  },

  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 23,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  summaryIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: colors.orangeSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryHeaderText: {
    flex: 1,
    alignItems: "flex-end",
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "900",
    textAlign: "right",
  },
  summarySubtitle: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
    textAlign: "right",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  infoLabel: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
  },
  infoValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
  },
  profitBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: colors.tealSoft,
    padding: 13,
    borderRadius: 13,
    marginTop: 9,
  },
  profitIcon: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profitDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  profitLabel: {
    color: colors.teal,
    fontSize: 10,
    fontWeight: "700",
  },
  profitValue: {
    color: colors.teal,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 4,
  },
  warning: {
    color: colors.orange,
    fontSize: 10,
    textAlign: "right",
    marginTop: 10,
  },

  noteInput: {
    minHeight: 90,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 13,
    color: colors.text,
    fontSize: 12,
    textAlign: "right",
    textAlignVertical: "top",
    marginBottom: 21,
  },

  saveButton: {
    height: 55,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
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
    fontSize: 10,
    textAlign: "center",
    marginTop: 12,
  },
});
