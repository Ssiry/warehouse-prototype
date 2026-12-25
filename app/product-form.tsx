
import { useCallback, useEffect, useState } from "react";
import {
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
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import {
  createCategory,
  generateBarcode,
  getProduct,
  getProductPhotos,
  getStockByProduct,
  listCategories,
  saveProduct,
  setProductStock,
  type Category,
} from "../src/db/repository";
import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
  layout,
} from "../src/theme";
import { Camera, ImagePlus, Plus, X, ChevronLeft, ChevronRight } from "lucide-react-native";
import QRCodePreview from "../src/components/QRCodePreview";

export default function ProductFormScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : undefined;

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [initialQuantity, setInitialQuantity] = useState("0");
  const [currentStock, setCurrentStock] = useState(0);
  const [targetStock, setTargetStock] = useState("0");
  const [minimum, setMinimum] = useState("0");
  const [photos, setPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    const result = await listCategories(db);
    setCategories(result);
  }, [db]);

  useEffect(() => {
    let active = true;

    async function loadForm() {
      try {
        await loadCategories();

        if (id) {
          const product = await getProduct(db, id);

          if (!product || !active) return;

          const stock = await getStockByProduct(db, id);

          if (!active) return;

          setCurrentStock(stock);
          setTargetStock(String(stock));

          setName(product.name);
          setSku(product.sku ?? "");
          setBarcode(product.barcode ?? "");
          setCategory(product.category ?? "");
          setSupplierName(product.supplier_name ?? "");
          setPurchasePrice(String(product.purchase_price ?? 0));
          setSellingPrice(String(product.selling_price ?? 0));
          setMinimum(String(product.minimum_stock));
          setPhotos(getProductPhotos(product));
        } else {
          const generated = await generateBarcode(db);
          if (active) setBarcode(generated);
        }
      } catch {
        if (active) {
          Alert.alert("حدث خطأ", "تعذر تحميل بيانات المنتج.");
        }
      }
    }

    loadForm();

    return () => {
      active = false;
    };
  }, [db, id, loadCategories]);

  const savePhotoLocally = async (sourceUri: string) => {
    const directory = FileSystem.documentDirectory;

    if (!directory) {
      throw new Error("مساحة تخزين الصور غير متاحة.");
    }

    const folder = `${directory}product-photos/`;
    const folderInfo = await FileSystem.getInfoAsync(folder);

    if (!folderInfo.exists) {
      await FileSystem.makeDirectoryAsync(folder, {
        intermediates: true,
      });
    }

    const extension = sourceUri.split(".").pop()?.split("?")[0] || "jpg";
    const filename = `product-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${extension}`;
    const destination = `${folder}${filename}`;

    await FileSystem.copyAsync({
      from: sourceUri,
      to: destination,
    });

    return destination;
  };

  const addPhotos = async (source: "camera" | "gallery") => {
    if (loading) return;
    try {
      let result: ImagePicker.ImagePickerResult;

      if (source === "camera") {
        const permission =
          await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            "إذن الكاميرا مطلوب",
            "اسمح للتطبيق باستخدام الكاميرا لالتقاط صورة المنتج."
          );
          return;
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
        });
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            "إذن الصور مطلوب",
            "اسمح للتطبيق بالوصول إلى الصور لاختيار صور المنتج."
          );
          return;
        }

        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: true,
          selectionLimit: 10,
          quality: 0.8,
        });
      }

      if (result.canceled || !result.assets?.length) return;

      const remainingSlots = Math.max(0, 10 - photos.length);

      if (remainingSlots === 0) {
        Alert.alert("وصلت للحد الأقصى", "يمكنك إضافة 10 صور كحد أقصى.");
        return;
      }

      const selectedAssets = result.assets.slice(0, remainingSlots);
      const savedPhotos: string[] = [];

      for (const asset of selectedAssets) {
        try {
          const localUri = await savePhotoLocally(asset.uri);
          savedPhotos.push(localUri);
        } catch {
          // Continue saving the remaining selected photos.
        }
      }

      if (savedPhotos.length > 0) {
        setPhotos((current) => [...current, ...savedPhotos]);
      }

      if (savedPhotos.length < selectedAssets.length) {
        Alert.alert(
          "بعض الصور لم تُضف",
          `تمت إضافة ${savedPhotos.length} من أصل ${selectedAssets.length} صور. يمكنك المحاولة مرة أخرى.`
        );
      }

      if (result.assets.length > remainingSlots) {
        Alert.alert(
          "تم الوصول للحد الأقصى",
          "تمت إضافة الصور المتاحة. الحد الأقصى هو 10 صور."
        );
      }
    } catch (error) {
      Alert.alert(
        "تعذر إضافة الصور",
        error instanceof Error ? error.message : "حاول مرة أخرى."
      );
    }
  };

  const removePhoto = (index: number) => {
    if (loading) return;

    setPhotos((current) => current.filter((_, i) => i !== index));
  };

  const movePhoto = (index: number, direction: "left" | "right") => {
    if (loading) return;
    setPhotos((current) => {
      const newIndex = direction === "left" ? index - 1 : index + 1;

      if (newIndex < 0 || newIndex >= current.length) {
        return current;
      }

      const updated = [...current];
      [updated[index], updated[newIndex]] = [
        updated[newIndex],
        updated[index],
      ];

      return updated;
    });
  };

  const addCategory = async () => {
    const cleanName = newCategory.trim();

    if (!cleanName) {
      Alert.alert("اسم التصنيف مطلوب", "اكتب اسم التصنيف أولاً.");
      return;
    }

    try {
      const created = await createCategory(db, cleanName);
      await loadCategories();
      setCategory(created.name);
      setNewCategory("");
      setShowNewCategory(false);
    } catch (error) {
      Alert.alert(
        "تعذر إضافة التصنيف",
        error instanceof Error
          ? error.message
          : "حدث خطأ أثناء إضافة التصنيف."
      );
    }
  };

  const submit = async () => {
    if (loading) return;
    if (!name.trim()) {
      Alert.alert("اسم المنتج مطلوب", "اكتب اسم المنتج للمتابعة.");
      return;
    }

    const min = Number(minimum);
    const purchase = Number(purchasePrice);
    const selling = Number(sellingPrice);
    const opening = id ? 0 : Number(initialQuantity);
    const target = Number(targetStock);

    if (
      !Number.isFinite(min) ||
      (id && (!targetStock.trim() || !Number.isFinite(target) || target < 0)) ||
      min < 0 ||
      !Number.isFinite(purchase) ||
      purchase < 0 ||
      !Number.isFinite(selling) ||
      selling < 0 ||
      !Number.isFinite(opening) ||
      opening < 0
    ) {
      Alert.alert(
        "بيانات رقمية غير صحيحة",
        "تأكد من إدخال أرقام صحيحة لا تقل عن صفر في الأسعار والكميات."
      );
      return;
    }

    setLoading(true);

    try {
      const savedProductId = await saveProduct(db, {
        id,
        name: name.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        category: category.trim(),
        photos,
        supplier_name: supplierName.trim(),
        purchase_price: purchase,
        selling_price: selling,
        initial_quantity: id ? 0 : opening,
        minimum_stock: min,
      });
      if (id) {
        await setProductStock(db, savedProductId, target);
      }
      router.back();
    } catch (error) {
      Alert.alert(
        "تعذر حفظ المنتج",
        error instanceof Error ? error.message : "حاول مرة أخرى."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>إدارة المخزون</Text>

          <Text style={styles.title}>
            {id ? "تعديل المنتج" : "إضافة منتج جديد"}
          </Text>

          <Text style={styles.subtitle}>
            أدخل بيانات المنتج واحفظها لإضافته إلى المخزون.
          </Text>

          <Text style={styles.label}>صور المنتج</Text>

          <View style={styles.photoSection}>
            {photos.length > 0 ? (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photoGallery}
                >
                  {photos.map((uri, index) => (
                    <View key={`${uri}-${index}`} style={styles.photoItem}>
                      <Image
                        source={{ uri }}
                        style={styles.photo}
                        resizeMode="cover"
                      />

                      <View style={styles.photoNumber}>
                        <Text style={styles.photoNumberText}>
                          {index + 1}
                        </Text>
                      </View>

                      <Pressable
                        style={({ pressed }) => [
                          styles.removePhoto,
                          pressed && styles.pressed,
                          loading && styles.disabledControl,
                        ]} onPress={() => removePhoto(index)}
                        hitSlop={8}
                        disabled={loading}
                      >
                        <X color="#fff" size={16} />
                      </Pressable>
                      <View style={styles.photoReorder}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.reorderButton,
                            pressed && styles.pressed,
                            (loading || index === 0) && styles.disabledControl,
                          ]}
                          onPress={() => movePhoto(index, "left")}
                          disabled={loading || index === 0}
                        >
                          <ChevronLeft
                            color={index === 0 ? colors.muted : "#fff"}
                            size={17}
                          />
                        </Pressable>

                        <Pressable
                          style={({ pressed }) => [
                            styles.reorderButton,
                            pressed && styles.pressed,
                            (loading || index === photos.length - 1) && styles.disabledControl,
                          ]}
                          onPress={() => movePhoto(index, "right")}
                          disabled={loading || index === photos.length - 1}
                        >
                          <ChevronRight
                            color={index === photos.length - 1 ? colors.muted : "#fff"}
                            size={17}
                          />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                <Text style={styles.photoCount}>
                  {photos.length} من 10 صور
                </Text>
              </>
            ) : (
              <View style={styles.photoPlaceholder}>
                <ImagePlus color={colors.muted} size={34} />
                <Text style={styles.photoPlaceholderText}>
                  لا توجد صور للمنتج
                </Text>
                <Text style={styles.photoHint}>
                  يمكنك إضافة أكثر من صورة للمنتج
                </Text>
              </View>
            )}

            <View style={styles.photoActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.photoButton,
                  pressed && styles.pressed,
                  (photos.length >= 10 || loading) && styles.disabledControl,
                ]}
                onPress={() => addPhotos("camera")}
                disabled={photos.length >= 10 || loading}
              >
                <Camera color={colors.teal} size={18} />
                <Text style={styles.photoButtonText}>الكاميرا</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.photoButton,
                  pressed && styles.pressed,
                  (photos.length >= 10 || loading) && styles.disabledControl,
                ]}
                onPress={() => addPhotos("gallery")}
                disabled={photos.length >= 10 || loading}              >
                <ImagePlus color={colors.teal} size={18} />
                <Text style={styles.photoButtonText}>معرض الصور</Text>
              </Pressable>
            </View>

            <Text style={styles.photoHint}>
              يمكنك إضافة حتى 10 صور. اضغط على علامة × لحذف أي صورة.
            </Text>
          </View>

          <Field
            label="اسم المنتج *"
            value={name}
            onChangeText={setName}
            placeholder="مثال: شريط تغليف"
          />

          <Field
            label="رمز المنتج (SKU)"
            value={sku}
            onChangeText={setSku}
            placeholder="مثال: TAP-001"
            autoCapitalize="characters"
          />

          <Text style={styles.label}>رمز QR الخاص بالمنتج</Text>

          <View style={styles.qrCard}>
            {id ? (
              <>
                <QRCodePreview productId={id} size={180} />
                <Text style={styles.qrHint}>
                  امسح الرمز للوصول إلى بيانات هذا المنتج.
                </Text>
              </>
            ) : (
              <Text style={styles.qrHint}>
                سيتم إنشاء رمز QR تلقائياً بعد حفظ المنتج لأول مرة.
              </Text>
            )}
          </View>

          <Text style={styles.sectionTitle}>بيانات المورد والأسعار</Text>

          <Field
            label="اسم المورد أو الشركة"
            value={supplierName}
            onChangeText={setSupplierName}
            placeholder="اسم المورد أو الشركة"
          />

          <Field
            label="سعر الشراء"
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            keyboardType="decimal-pad"
            placeholder="0"
          />

          <Field
            label="سعر البيع"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            keyboardType="decimal-pad"
            placeholder="0"
          />

          <Text style={styles.sectionTitle}>تصنيف المنتج</Text>

          <View style={styles.categoryList}>
            {categories.length === 0 ? (
              <Text style={styles.emptyText}>
                لا توجد تصنيفات بعد. أضف تصنيفاً جديداً.
              </Text>
            ) : (
              categories.map((item) => {
                const selected = category === item.name;

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setCategory(selected ? "" : item.name)}
                    style={({ pressed }) => [
                      styles.categoryChip,
                      selected && styles.categoryChipSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        selected && styles.categoryChipTextSelected,
                      ]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.addCategoryButton,
              pressed && styles.pressed,
              loading && styles.disabledControl,
            ]}
            onPress={() => setShowNewCategory((value) => !value)}
          >
            <Plus color={colors.teal} size={17} />
            <Text style={styles.addCategoryText}>إضافة تصنيف جديد</Text>
          </Pressable>

          {showNewCategory && (
            <View style={styles.newCategoryBox}>
              <TextInput
                value={newCategory}
                onChangeText={setNewCategory}
                placeholder="اكتب اسم التصنيف"
                placeholderTextColor={colors.muted}
                style={styles.input}
                textAlign="right"
              />

              <Pressable
                style={({ pressed }) => [
                  styles.createCategoryButton,
                  pressed && styles.pressed,
                  loading && styles.disabledControl,
                ]}
                onPress={addCategory}
              >
                <Text style={styles.createCategoryText}>حفظ التصنيف</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.sectionTitle}>إعدادات المخزون</Text>

          {id && (
            <View style={styles.stockEditor}>
              <Text style={styles.stockEditorLabel}>تعديل كمية المخزون</Text>

              <Text style={styles.currentStockText}>
                الكمية الحالية: {currentStock}
              </Text>

              <View style={styles.stockControls}>
                <Pressable
                  style={({ pressed }) => [
                    styles.stockControlButton,
                    pressed && styles.pressed,
                    loading && styles.disabledControl,
                  ]}
                  onPress={() =>
                    setTargetStock((value) =>
                      String(Math.max(0, (Number(value) || 0) - 1))
                    )
                  }
                  disabled={loading}
                >
                  <Text style={styles.stockControlText}>−</Text>
                </Pressable>

                <TextInput
                  value={targetStock}
                  onChangeText={(value) => {
                    if (/^\d*$/.test(value)) {
                      setTargetStock(value);
                    }
                  }}
                  keyboardType="number-pad"
                  style={styles.stockInput}
                  textAlign="center"
                  editable={!loading}
                />

                <Pressable
                  style={styles.stockControlButton}
                  onPress={() =>
                    setTargetStock((value) =>
                      String((Number(value) || 0) + 1)
                    )
                  }
                  disabled={loading}
                >
                  <Text style={styles.stockControlText}>+</Text>
                </Pressable>
              </View>

              <Text style={styles.helperText}>
                حدد الكمية الجديدة التي تريد أن تصبح متوفرة في المخزون.
              </Text>
            </View>
          )}

          {!id && (
            <View style={styles.openingStockBox}>
              <Field
                label="الكمية الافتتاحية"
                value={initialQuantity}
                onChangeText={setInitialQuantity}
                keyboardType="decimal-pad"
                placeholder="0"
              />
              <Text style={styles.helperText}>
                هذه الكمية ستُضاف إلى المخزون عند إنشاء المنتج لأول مرة.
              </Text>
            </View>
          )}

          <Field
            label="حد التنبيه عند انخفاض المخزون"
            value={minimum}
            onChangeText={setMinimum}
            keyboardType="decimal-pad"
            placeholder="0"
          />

          <Pressable
            style={({ pressed }) => [
              styles.save,
              pressed && !loading && styles.pressed,
              loading && styles.disabled,
            ]}
            onPress={submit}
            disabled={loading}
          >
            <Text style={styles.saveText}>
              {loading ? "جارٍ الحفظ..." : "حفظ المنتج"}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.cancel,
              pressed && styles.pressed,
            ]}
            onPress={() => router.back()}
            disabled={loading}
          >
            <Text style={styles.cancelText}>إلغاء</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: any) {
  const { label, ...inputProps } = props;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={colors.muted}
        style={styles.input}
        textAlign="right"
      />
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
    padding: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    textAlign: "right",
  },
  title: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.display,
    marginTop: spacing.sm,
    textAlign: "right",
    lineHeight: 42,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    marginTop: spacing.xs,
    marginBottom: spacing.xxl,
    textAlign: "right",
    lineHeight: 23,
  },
  sectionTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
    textAlign: "right",
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    lineHeight: 30,
  },
  field: {
    marginBottom: spacing.lg,
  },
  label: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    marginBottom: spacing.sm,
    textAlign: "right",
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: layout.inputHeight,
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    writingDirection: "rtl",
  },
  photoSection: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  photoGallery: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  photoItem: {
    width: 190,
    height: 155,
    borderRadius: radius.md,
    overflow: "hidden",
    position: "relative",
    backgroundColor: colors.surfaceAlt,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  photoNumber: {
    position: "absolute",
    bottom: spacing.sm,
    left: spacing.sm,
    minWidth: 25,
    height: 25,
    borderRadius: radius.full,
    backgroundColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  photoNumberText: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.caption,
  },
  photoPlaceholder: {
    height: 155,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  photoPlaceholderText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  photoHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    marginTop: spacing.sm,
    lineHeight: 19,
  },
  photoCount: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    marginTop: spacing.sm,
  },
  removePhoto: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    flexDirection: "row-reverse",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  photoButton: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  photoButtonText: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  categoryList: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipSelected: {
    backgroundColor: colors.tealSoft,
    borderColor: colors.primary,
  },
  categoryChipText: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  categoryChipTextSelected: {
    color: colors.primary,
    fontFamily: fonts.body,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    paddingVertical: spacing.sm,
  },
  addCategoryButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  addCategoryText: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  newCategoryBox: {
    backgroundColor: colors.surfaceAlt,
    padding: spacing.md,
    borderRadius: radius.md,
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  createCategoryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 44,
    padding: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  createCategoryText: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.body,
  },
  openingStockBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  helperText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    marginTop: -spacing.sm,
    lineHeight: 19,
  },
  save: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: layout.buttonHeight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
  },
  disabled: {
    opacity: 0.6,
  },
  saveText: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },
  cancel: {
    alignItems: "center",
    padding: spacing.lg,
  },
  cancelText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },
  qrCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  qrHint: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "center",
    marginTop: spacing.md,
    lineHeight: 22,
  },
  photoReorder: {
    position: "absolute",
    bottom: spacing.sm,
    right: spacing.sm,
    flexDirection: "row",
    gap: spacing.xs,
  },
  reorderButton: {
    width: 29,
    height: 29,
    borderRadius: radius.sm,
    backgroundColor: "rgba(40,22,16,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },

  stockEditor: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  stockEditorLabel: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
    marginBottom: spacing.sm,
  },
  currentStockText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    marginBottom: spacing.md,
  },
  stockControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  stockControlButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stockControlText: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: 26,
  },
  stockInput: {
    flex: 1,
    maxWidth: 130,
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.title,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.97 }],
  },
  disabledControl: {
    opacity: 0.4,
  },


});
