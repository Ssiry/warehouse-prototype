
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
  listCategories,
  saveProduct,
  type Category,
} from "../src/db/repository";
import { colors } from "../src/theme";
import { Camera, ImagePlus, Plus, X, ChevronLeft, ChevronRight } from "lucide-react-native"; import QRCodePreview from "../src/components/QRCodePreview";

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

    if (
      !Number.isFinite(min) ||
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
      await saveProduct(db, {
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
                        style={styles.removePhoto}
                        onPress={() => removePhoto(index)}
                        hitSlop={8}
                        disabled={loading}
                      >
                        <X color="#fff" size={16} />
                      </Pressable>
                      <View style={styles.photoReorder}>
                        <Pressable
                          style={styles.reorderButton}
                          onPress={() => movePhoto(index, "left")}
                          disabled={loading || index === 0}
                        >
                          <ChevronLeft
                            color={index === 0 ? colors.muted : "#fff"}
                            size={17}
                          />
                        </Pressable>

                        <Pressable
                          style={styles.reorderButton}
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
                style={styles.photoButton}
                onPress={() => addPhotos("camera")}
                disabled={photos.length >= 10 || loading}
              >
                <Camera color={colors.teal} size={18} />
                <Text style={styles.photoButtonText}>الكاميرا</Text>
              </Pressable>

              <Pressable
                style={styles.photoButton}
                onPress={() => addPhotos("gallery")}
                disabled={photos.length >= 10}
              >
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
                    style={[
                      styles.categoryChip,
                      selected && styles.categoryChipSelected,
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
            style={styles.addCategoryButton}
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
                style={styles.createCategoryButton}
                onPress={addCategory}
              >
                <Text style={styles.createCategoryText}>حفظ التصنيف</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.sectionTitle}>إعدادات المخزون</Text>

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
            style={[styles.save, loading && styles.disabled]}
            onPress={submit}
            disabled={loading}
          >
            <Text style={styles.saveText}>
              {loading ? "جارٍ الحفظ..." : "حفظ المنتج"}
            </Text>
          </Pressable>

          <Pressable
            style={styles.cancel}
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
    padding: 22,
    paddingTop: 18,
    paddingBottom: 35,
  },
  eyebrow: {
    color: colors.teal,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "right",
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "right",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 6,
    marginBottom: 24,
    textAlign: "right",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 12,
    marginBottom: 14,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    color: colors.text,
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 8,
    textAlign: "right",
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 48,
    color: colors.text,
    fontSize: 14,
    writingDirection: "rtl",
  },
  photoSection: {
    backgroundColor: colors.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 20,
  },
  photoGallery: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 3,
  },
  photoItem: {
    width: 190,
    height: 155,
    borderRadius: 11,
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
    bottom: 8,
    left: 8,
    minWidth: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "#30363B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  photoNumberText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
  },
  photoPlaceholder: {
    height: 155,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  photoPlaceholderText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  photoHint: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
    marginTop: 9,
  },
  photoCount: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
    marginTop: 8,
  },
  removePhoto: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#30363B",
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    flexDirection: "row-reverse",
    gap: 9,
    marginTop: 12,
  },
  photoButton: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    height: 43,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  photoButtonText: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
  },
  categoryList: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipSelected: {
    backgroundColor: colors.tealSoft,
    borderColor: colors.teal,
  },
  categoryChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "600",
  },
  categoryChipTextSelected: {
    color: colors.teal,
    fontWeight: "800",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "right",
    paddingVertical: 8,
  },
  addCategoryButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 12,
    marginBottom: 8,
  },
  addCategoryText: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "800",
  },
  newCategoryBox: {
    backgroundColor: colors.surfaceAlt,
    padding: 11,
    borderRadius: 12,
    gap: 9,
    marginBottom: 15,
  },
  createCategoryButton: {
    backgroundColor: colors.teal,
    borderRadius: 9,
    padding: 12,
    alignItems: "center",
  },
  createCategoryText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  openingStockBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 13,
    padding: 12,
    marginBottom: 12,
  },
  helperText: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
    marginTop: -8,
    lineHeight: 18,
  },
  save: {
    backgroundColor: colors.teal,
    borderRadius: 13,
    height: 51,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  disabled: {
    opacity: 0.6,
  },
  saveText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
  },
  cancel: {
    alignItems: "center",
    padding: 16,
  },
  cancelText: {
    color: colors.muted,
    fontWeight: "700",
  },
  qrCard: {
    backgroundColor: colors.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  qrHint: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 10,
  },
  photoReorder: {
    position: "absolute",
    bottom: 7,
    right: 7,
    flexDirection: "row",
    gap: 5,
  },

  reorderButton: {
    width: 29,
    height: 29,
    borderRadius: 9,
    backgroundColor: "rgba(48,54,59,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
});
