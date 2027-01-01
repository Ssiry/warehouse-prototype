import styles from "../src/styles/app-product-form.styles";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import { goBackOrReplace } from "../src/utils/navigation";
import {
  createCategory,
  generateBarcode,
  getProduct,
  getProductPhotos,
  getStockByProduct,
  listCategories,
  listSuppliers,
  saveProduct,
  setProductStock,
  type Category,
  type Supplier,
} from "../src/db/repository";
import {
  colors,
} from "../src/theme";
import { Camera, ImagePlus, Plus, X, ChevronLeft, ChevronRight, Package } from "lucide-react-native";
import QRCodePreview from "../src/components/QRCodePreview";
import { Alert } from "../src/components/AppAlert";
import { Header } from "../src/ui";
import ScreenSkeleton from "../src/components/ScreenSkeleton";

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
  const [supplierAddress, setSupplierAddress] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [initialQuantity, setInitialQuantity] = useState("0");
  const [currentStock, setCurrentStock] = useState(0);
  const [targetStock, setTargetStock] = useState("0");
  const [minimum, setMinimum] = useState("0");
  const [storePublished, setStorePublished] = useState(false);
  const [storeFeatured, setStoreFeatured] = useState(false);
  const [storeDescription, setStoreDescription] = useState("");
  const [storeImageUrls, setStoreImageUrls] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(true);

  const loadCategories = useCallback(async () => {
    const result = await listCategories(db);
    setCategories(result);
  }, [db]);

  const loadSuppliers = useCallback(async () => {
    setSuppliers(await listSuppliers(db));
  }, [db]);

  useEffect(() => {
    let active = true;

    async function loadForm() {
      try {
        await loadCategories();
        await loadSuppliers();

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
          setSupplierAddress(product.supplier_address ?? "");
          setSupplierPhone(product.supplier_phone ?? "");
          setSupplierId(product.supplier_id ?? null);
          setPurchasePrice(String(product.purchase_price ?? 0));
          setSellingPrice(String(product.selling_price ?? 0));
          setMinimum(String(product.minimum_stock));
          setStorePublished(product.store_published === 1);
          setStoreFeatured(product.store_featured === 1);
          setStoreDescription(product.store_description ?? "");
          try { setStoreImageUrls(JSON.parse(product.store_image_urls || "[]").join(String.fromCharCode(10))); } catch { setStoreImageUrls(""); }
          setPhotos(getProductPhotos(product));
        } else {
          const generated = await generateBarcode(db);
          if (active) setBarcode(generated);
        }
      } catch {
        if (active) {
          Alert.alert("حدث خطأ", "تعذر تحميل بيانات المنتج.");
        }
      } finally {
        if (active) setFormLoading(false);
      }
    }

    loadForm();

    return () => {
      active = false;
    };
  }, [db, id, loadCategories, loadSuppliers]);

  if (formLoading) {
    return (
      <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
        <ScreenSkeleton variant="form" />
      </SafeAreaView>
    );
  }

  const savePhotoLocally = async (sourceUri: string) => {
    // Normalize every selected image to WebP before it enters the local product data.
    const converted = await ImageManipulator.manipulateAsync(
      sourceUri,
      [],
      { compress: 0.82, format: ImageManipulator.SaveFormat.WEBP, base64: Platform.OS === "web" }
    );

    if (Platform.OS === "web") {
      let dataUrl = "";
      if (converted.base64) {
        dataUrl = "data:image/webp;base64," + converted.base64;
      } else {
        const response = await fetch(converted.uri);
        if (!response.ok) throw new Error("تعذر تجهيز الصورة بصيغة WebP.");
        const blob = await response.blob();
        if (blob.type !== "image/webp") throw new Error("المتصفح لم يتمكن من تحويل الصورة إلى WebP.");
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("تعذر تجهيز الصورة."));
          reader.onerror = () => reject(new Error("تعذر قراءة الصورة."));
          reader.readAsDataURL(blob);
        });
      }
      const size = Math.ceil((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
      if (size > 6 * 1024 * 1024) throw new Error("حجم الصورة بعد التحويل أكبر من 6 ميجابايت.");
      return dataUrl;
    }

    const directory = FileSystem.documentDirectory;
    if (!directory) throw new Error("مساحة تخزين الصور غير متاحة.");
    const folder = directory + "product-photos/";
    const folderInfo = await FileSystem.getInfoAsync(folder);
    if (!folderInfo.exists) await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    const filename = "product-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".webp";
    const destination = folder + filename;
    await FileSystem.copyAsync({ from: converted.uri, to: destination });
    const info = await FileSystem.getInfoAsync(destination);
    if (info.exists && "size" in info && (info.size || 0) > 6 * 1024 * 1024) {
      await FileSystem.deleteAsync(destination, { idempotent: true });
      throw new Error("حجم الصورة بعد التحويل أكبر من 6 ميجابايت.");
    }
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
      const normalizedPhotos = await Promise.all(
        photos.map((uri) =>
          uri.startsWith("data:image/webp;") || (Platform.OS !== "web" && uri.toLowerCase().endsWith(".webp"))
            ? Promise.resolve(uri)
            : savePhotoLocally(uri)
        )
      );
      const savedProductId = await saveProduct(db, {
        id,
        name: name.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        category: category.trim(),
        photos: normalizedPhotos,
        supplier_name: supplierName.trim(),
        supplier_address: supplierAddress.trim(),
        supplier_phone: supplierPhone.trim(),
        supplier_id: supplierId,
        purchase_price: purchase,
        selling_price: selling,
        initial_quantity: id ? 0 : opening,
        minimum_stock: min,
        store_published: storePublished,
        store_featured: storeFeatured,
        store_description: storeDescription.trim(),
        store_image_urls: storeImageUrls.split(String.fromCharCode(10)).flatMap((line) => line.split(",")).map((url) => url.trim()).filter(Boolean),
      });
      if (id) {
        await setProductStock(db, savedProductId, target);
      }
      goBackOrReplace("/(tabs)/products");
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
          <Header
            eyebrow="إدارة المخزون"
            title={id ? "تعديل المنتج" : "إضافة منتج جديد"}
            subtitle="أدخل بيانات المنتج واحفظها لإضافته إلى المخزون."
            icon={<Package size={23} color={colors.primary} />}
          />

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

          <Text style={styles.label}>المورد المسجل</Text>
          {suppliers.length === 0 ? (
            <View style={styles.supplierEmpty}>
              <Text style={styles.emptyText}>
                لا يوجد موردون مسجلون. أضف الموردين من قسم المزيد.
              </Text>
              <Pressable
                style={styles.addSupplierButton}
                onPress={() => router.push("/(tabs)/suppliers")}
              >
                <Text style={styles.addSupplierText}>فتح إدارة الموردين</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.supplierList}
            >
              {suppliers.map((supplier) => {
                const selected = supplierId === supplier.id;
                return (
                  <Pressable
                    key={supplier.id}
                    disabled={loading}
                    onPress={() => {
                      setSupplierId(selected ? null : supplier.id);
                      setSupplierName(selected ? "" : supplier.name);
                      setSupplierAddress(selected ? "" : supplier.address);
                      setSupplierPhone(selected ? "" : supplier.phone);
                    }}
                    style={[
                      styles.supplierChip,
                      selected && styles.supplierChipSelected,
                      loading && styles.disabledControl,
                    ]}
                  >
                    <Text
                      style={[
                        styles.supplierChipText,
                        selected && styles.supplierChipTextSelected,
                      ]}
                    >
                      {supplier.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {supplierId && (
            <View style={styles.supplierDetails}>
              <Text style={styles.supplierDetailName}>{supplierName}</Text>
              {!!supplierAddress && (
                <Text style={styles.supplierDetailText}>العنوان: {supplierAddress}</Text>
              )}
              {!!supplierPhone && (
                <Text style={styles.supplierDetailText}>الهاتف: {supplierPhone}</Text>
              )}
              <Text style={styles.supplierReadonly}>بيانات المورد للعرض فقط وتُدار من قسم الموردين</Text>
            </View>
          )}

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

          <Text style={styles.sectionTitle}>إعدادات المتجر الإلكتروني</Text>
          <View style={{ backgroundColor: "#F7F2EC", borderRadius: 14, padding: 16, marginBottom: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.label}>نشر المنتج في المتجر</Text>
                <Text style={styles.helperText}>عند التفعيل سيظهر المنتج للزوار مع سعر البيع فقط.</Text>
              </View>
              <Switch value={storePublished} onValueChange={setStorePublished} disabled={loading} trackColor={{ false: "#C8C0B8", true: colors.primary }} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.label}>منتج مميز</Text>
                <Text style={styles.helperText}>يمكن عرضه في قسم المنتجات المميزة بالصفحة الرئيسية.</Text>
              </View>
              <Switch value={storeFeatured} onValueChange={setStoreFeatured} disabled={loading || !storePublished} trackColor={{ false: "#C8C0B8", true: colors.primary }} />
            </View>
            <Text style={styles.label}>وصف المنتج للمتجر</Text>
            <TextInput
              value={storeDescription}
              onChangeText={setStoreDescription}
              placeholder="اكتب وصفاً يظهر لزوار المتجر..."
              placeholderTextColor={colors.muted}
              style={[styles.input, { minHeight: 96, textAlignVertical: "top", paddingTop: 12 }]}
              textAlign="right"
              multiline
              editable={!loading}
            />
            <Text style={[styles.label, { marginTop: 14 }]}>روابط صور عامة للمتجر (اختياري)</Text>
            <TextInput
              value={storeImageUrls}
              onChangeText={setStoreImageUrls}
              placeholder={"ضع رابط صورة HTTPS في كل سطر"}
              placeholderTextColor={colors.muted}
              style={[styles.input, { minHeight: 82, textAlignVertical: "top", paddingTop: 12 }]}
              textAlign="left"
              autoCapitalize="none"
              multiline
              editable={!loading}
            />
            <Text style={[styles.helperText, { marginTop: 8 }]}>استخدم روابط صور عامة فقط. صور Drive الخاصة بالمخزن لا يتم نشرها تلقائياً.</Text>
          </View>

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
            onPress={() => goBackOrReplace("/(tabs)/products")}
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


