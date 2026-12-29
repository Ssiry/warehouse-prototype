import styles from "../src/styles/app-print-labels.styles";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    FlatList,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import QRCode from "react-native-qrcode-svg";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { Printer, Search, Check, Package, ScanLine, Minus, Plus, X, ArrowRight, ArrowLeft } from "lucide-react-native";
import {
    Product,
    listProducts,
    getStockByProduct,
    getProductPhotos,
} from "../src/db/repository";
import { colors, spacing } from "../src/theme";
import { Alert } from "../src/components/AppAlert";
import { Header } from "../src/ui";
import ScreenSkeleton from "../src/components/ScreenSkeleton";
import { goBackOrReplace } from "../src/utils/navigation";

type ProductWithStock = Product & { stock: number };

const LABELS_PER_PAGE = 36;

function escapeHtml(value: string) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function safeFilenamePart(value: string) {
    return value
        .trim()
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^[.-]+|[.-]+$/g, "")
        .slice(0, 80) || "product";
}

function createPrintHtml(
    product: ProductWithStock,
    count: number,
    qrData: string
) {
    const salePrice = Number(product.selling_price || 0).toFixed(2);
    const pdfName = `${safeFilenamePart(product.name)}-${safeFilenamePart(product.sku || "no-sku")}-lable.pdf`;

    const labels = Array.from({ length: count }, () => `
      <div class="label">
        <div class="brand">FLASH LIGHT</div>
        <img src="data:image/png;base64,${qrData}" />
        <div class="sku">${escapeHtml(product.sku || "بدون SKU")}</div>
        <div class="name">${escapeHtml(product.name)}</div>

        <div class="price">${salePrice}        <span>ج.م<span>
</div>
      </div>
    `);

    const pages: string[] = [];

    for (let i = 0; i < labels.length; i += LABELS_PER_PAGE) {
        pages.push(`
          <section class="page">
            ${labels.slice(i, i + LABELS_PER_PAGE).join("")}
          </section>
        `);
    }

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(pdfName)}</title>
        <style>
   
@page {
  size: A4 portrait;
  margin: 7mm 3.5mm;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  font-family: Arial, sans-serif;
  color: #111827;
}


.page {
  width: 203mm;
  height: 283mm;
  display: grid;
  grid-template-columns: repeat(6, 33.5mm);
  grid-template-rows: repeat(6, 46.8mm);
  column-gap: 0.4mm;
  row-gap: 0.44mm;
  page-break-after: always;
  break-after: page;
  overflow: hidden;
}

.page:last-child {
  page-break-after: auto;
  break-after: auto;
}


.label {
  width: 33.5mm;
  height: 46.8mm;
  border: 1px dashed #9ca3af;
  border-radius: 3mm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.0mm;
  padding: 0.7mm;
  overflow: hidden;
  text-align: center;
}

.brand {
  font-size: 6.5pt;
  font-weight: 900;
  letter-spacing: 1px;
}

.label img {
  width: 13mm;
  height: 13mm;
  object-fit: contain;
  flex-shrink: 0;
}

.sku {
  font-size: 5.5pt;
  font-weight: bold;
  overflow-wrap: anywhere;
}

.mark {
  font-size: 5pt;
  font-weight: bold;
  align-self: flex-start;
  margin-left: 1mm;
}

.name {
  font-size: 6.2pt;
  font-weight: bold;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.price {
  font-size: 7pt;
  font-weight: 900;
 display: flex;
  flex-direction: row-reverse;
  align-items: center;
  justify-content: center;
  gap: 1.0mm;
}

        </style>
      </head>
      <body>
        ${pages.join("")}
      </body>
      </html>
    `;
}


export default function PrintLabelsScreen() {
    const db = useSQLiteContext();
    const params = useLocalSearchParams<{ productId?: string; barcode?: string }>();
    const qrRef = useRef<any>(null);

    const [products, setProducts] = useState<ProductWithStock[]>([]);
    const [selected, setSelected] = useState<ProductWithStock | null>(null);
    const [productModalVisible, setProductModalVisible] = useState(false);
    const [query, setQuery] = useState("");
    const [quantity, setQuantity] = useState("0");
    const [qrData, setQrData] = useState("");
    const [loading, setLoading] = useState(false);
    const [productsLoading, setProductsLoading] = useState(true);
    const hasLoadedProducts = useRef(false);

    const load = useCallback(async () => {
        if (!hasLoadedProducts.current) setProductsLoading(true);
        try {
            const result = await listProducts(db, query);

            const withStock = await Promise.all(
                result.map(async product => ({
                    ...product,
                    stock: await getStockByProduct(db, product.id),
                }))
            );

            setProducts(withStock);
            hasLoadedProducts.current = true;
        } catch (error) {
            console.error("Could not load products for labels:", error);
            Alert.alert("خطأ", "تعذر تحميل المنتجات.");
        } finally {
            setProductsLoading(false);
        }
    }, [db, query]);

    const chooseProduct = useCallback((product: ProductWithStock) => {
        setSelected(product);
        setQuantity(String(Math.max(0, Math.floor(product.stock || 0))));
        setProductModalVisible(false);
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    useEffect(() => {
        if (typeof params.barcode === "string" && params.barcode.trim()) {
            setQuery(params.barcode.trim());
            setProductModalVisible(true);
        }
    }, [params.barcode]);

    useEffect(() => {
        if (!selected && typeof params.productId === "string") {
            const match = products.find(product => product.id === params.productId);
            if (match) chooseProduct(match);
        }
    }, [products, params.productId, selected, chooseProduct]);

    useEffect(() => {
        setQrData("");

        if (selected) {
            qrRef.current?.toDataURL((data: string) => {
                setQrData(data);
            });
        }
    }, [selected]);

    const printLabels = async () => {
        const count = Number(quantity);

        if (!selected) {
            Alert.alert("تنبيه", "اختر المنتج أولاً.");
            return;
        }

        if (!Number.isSafeInteger(count) || count < 1) {
            Alert.alert("تنبيه", "أدخل عدد ملصقات صحيحاً.");
            return;
        }

        if (count > 5000) {
            Alert.alert("تنبيه", "الحد الأقصى للطباعة هو 5000 ملصق في المرة الواحدة.");
            return;
        }

        if (!qrData) {
            Alert.alert("انتظر", "جاري تجهيز رمز QR.");
            return;
        }

        try {
            setLoading(true);

            const html = createPrintHtml(selected, count, qrData);

            if (Platform.OS === "web") {
                const printWindow = window.open("", "_blank");
                if (!printWindow) {
                    throw new Error("تعذر فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى.");
                }

                printWindow.document.open();
                printWindow.document.write(html);
                printWindow.document.close();

                // Wait for the generated label HTML and QR images to render
                // before opening the browser's Save as PDF / print dialog.
                window.setTimeout(() => {
                    printWindow.focus();
                    printWindow.print();
                }, 700);
                return;
            }

            const result = await Print.printToFileAsync({
                html,
                width: 595,
                height: 842,
            });
            if (!FileSystem.documentDirectory) {
                throw new Error("مجلد المستندات غير متاح لحفظ ملف PDF.");
            }
            const directory = `${FileSystem.documentDirectory}flash-light-labels/`;
            await FileSystem.makeDirectoryAsync(directory, { intermediates: true });

            const filename = `${safeFilenamePart(selected.name)}-${safeFilenamePart(selected.sku || "no-sku")}-lable.pdf`;
            const fileUri = `${directory}${filename}`;
            if ((await FileSystem.getInfoAsync(fileUri)).exists) {
                await FileSystem.deleteAsync(fileUri, { idempotent: true });
            }
            await FileSystem.copyAsync({ from: result.uri, to: fileUri });

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(fileUri, {
                    mimeType: "application/pdf",
                    UTI: "com.adobe.pdf",
                    dialogTitle: filename,
                });
            } else {
                Alert.alert("تم إنشاء PDF", `تم حفظ الملف باسم ${filename}`);
            }
        } catch (error) {
            Alert.alert(
                "خطأ",
                error instanceof Error
                    ? error.message
                    : "تعذر إنشاء ملف PDF."
            );
        } finally {
            setLoading(false);
        }
    };

    if (productsLoading) {
        return (
            <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
                <ScreenSkeleton variant="list" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <Header
                    eyebrow="إدارة الملصقات"
                    title="طباعة الملصقات"
                    subtitle="اختر منتجاً وحدد عدد الملصقات المطلوبة"
                    icon={
                        <Pressable
                        >
                            <ArrowLeft size={23} color={colors.primary} />
                        </Pressable>
                    }
                />

                <Pressable
                    onPress={() => setProductModalVisible(true)}
                    style={{
                        flexDirection: "row-reverse",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        minHeight: 54,
                        paddingHorizontal: 15,
                        marginBottom: 12,
                        borderRadius: 13,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                    }}
                >
                    <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 9, flex: 1 }}>
                        <Search size={19} color={colors.primary} />
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>
                            {selected ? "تغيير المنتج المحدد" : "اختر منتجاً"}
                        </Text>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                        {selected ? selected.name : "عرض المنتجات"}
                    </Text>
                </Pressable>

                {selected ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
                        <View style={{
                            width: 74, height: 74, borderRadius: 18,
                            backgroundColor: colors.tealSoft,
                            alignItems: "center", justifyContent: "center",
                            marginBottom: 12,
                        }}>
                            {getProductPhotos(selected)[0] ? (
                                <Image source={{ uri: getProductPhotos(selected)[0] }} style={{ width: 74, height: 74, borderRadius: 18 }} resizeMode="cover" />
                            ) : <Package size={34} color={colors.teal} />}
                        </View>
                        <Text style={{ color: colors.text, fontSize: 15, fontWeight: "800", textAlign: "center" }}>
                            {selected.name}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 5 }}>
                            {selected.sku || "بدون SKU"} · {selected.category || "بدون تصنيف"}
                        </Text>
                        <Text style={{ color: colors.teal, fontSize: 12, fontWeight: "700", marginTop: 5 }}>
                            المخزون: {selected.stock}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.footerHint}>
                        <Package size={30} color={colors.muted} />
                        <Text style={styles.hint}>اختر منتجاً للبدء بالطباعة</Text>
                    </View>
                )}



                {selected && (
                    <View style={styles.bottomPanel}>
                        <Text style={styles.sectionTitle}>المنتج المحدد</Text>
                        <View style={styles.labelPreview}>
                            <View style={styles.previewDetails}>
                                <Text style={styles.previewBrand}>FLASH LIGHT</Text>
                                <Text style={styles.previewName} numberOfLines={2}>
                                    {selected.name}
                                </Text>
                                {/* <Text style={styles.previewMeta}>
                                    {selected.sku || "بدون SKU"}
                                </Text> */}
                                <Text style={styles.previewPrice}>
                                    {Number(selected.selling_price || 0).toFixed(2)}ج.م
                                </Text>
                            </View>
                            <View style={styles.qrPreview}>
                                <QRCode
                                    value={`warehouse://product/${selected.id}`}
                                    size={72}
                                    getRef={(ref: any) => {
                                        qrRef.current = ref;
                                        if (ref) {
                                            ref.toDataURL((data: string) => {
                                                if (data) setQrData(data);
                                            });
                                        }
                                    }}
                                />
                                <Text style={styles.qrCaption}>{selected.sku}</Text>
                            </View>
                        </View>

                        <View style={styles.quantityHeader}>
                            <Text style={styles.inputLabel}>عدد الملصقات</Text>
                            <Text style={styles.stockHint}>المتاح: {selected.stock}</Text>
                        </View>
                        <View style={styles.quantityControls}>
                            <Pressable
                                style={styles.quantityButton}
                                onPress={() => setQuantity(value =>
                                    String(Math.max(1, (Number(value) || 1) - 1))
                                )}
                                accessibilityLabel="تقليل عدد الملصقات"
                            >
                                <Minus size={18} color={colors.dark} />
                            </Pressable>
                            <TextInput

                                value={quantity}
                                onChangeText={value =>
                                    setQuantity(value.replace(/[^0-9]/g, ""))
                                }
                                keyboardType="number-pad"
                                style={styles.quantityInput}
                                textAlign="center"
                                selectTextOnFocus
                            />
                            <Pressable
                                style={styles.quantityButton}
                                onPress={() => setQuantity(value =>
                                    String(Math.min(5000, (Number(value) || 0) + 1))
                                )}
                                accessibilityLabel="زيادة عدد الملصقات"
                            >
                                <Plus size={18} color={colors.primary} />
                            </Pressable>
                        </View>

                        <View style={styles.hintContainer}>


                            <Text style={styles.hint}>
                                {Number(quantity) > 0
                                    ? `سيتم إنشاء ${Math.ceil(Number(quantity) / LABELS_PER_PAGE)} صفحة A4`
                                    : "أدخل عدد الملصقات المطلوبة"}
                                {/* {"\t"} */}
                            </Text>
                            <Text style={styles.hint}>36 ملصقاً في صفحة A4 — تخطيط 6 × 6</Text>

                        </View>
                        <Pressable
                            style={[
                                styles.printButton,
                                (loading || !qrData) && styles.disabled,
                            ]}
                            onPress={printLabels}
                            disabled={loading || !qrData}
                        >
                            <Printer color="#fff" size={19} />
                            <Text style={styles.printText}>
                                {loading ? "جاري تجهيز PDF..." : "إنشاء ملف PDF للطباعة"}
                            </Text>
                        </Pressable>
                    </View>
                )}

            </KeyboardAvoidingView>
            <Modal
                visible={productModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setProductModalVisible(false)}
                statusBarTranslucent
                style={{ width: "100%", backgroundColor: "red" }}
            >
                <View style={{
                    padding: spacing.xxxl,
                    flex: 1, width: "100%", justifyContent: "center", alignItems: "center",
                    paddingHorizontal: 16,
                    paddingVertical: 24, backgroundColor: "transparent"
                }}>
                    <Pressable
                        onPress={() => setProductModalVisible(false)}
                        style={{
                            position: "absolute", top: 0, right: 0, bottom: 0, left: 0,
                            backgroundColor: "rgba(20, 15, 12, 0.58)",
                            zIndex: 0,
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="إغلاق نافذة اختيار المنتج"
                    />
                    <View style={{
                        width: "100%",
                        maxWidth: 560,
                        maxHeight: "88%",
                        borderRadius: 20,
                        padding: 16,
                        backgroundColor: colors.surface,
                        overflow: "hidden",
                        zIndex: 1,
                        elevation: 12,
                    }}>
                        <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>اختيار المنتج</Text>
                            <Pressable
                                onPress={() => setProductModalVisible(false)}
                                hitSlop={10}
                                style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}
                                accessibilityRole="button"
                                accessibilityLabel="رجوع وإغلاق"
                            >
                                <ArrowRight size={20} color={colors.dark} />
                            </Pressable>
                        </View>

                        <View style={[styles.search, { marginHorizontal: 0, marginTop: 0, marginBottom: 12 }]}>
                            <Search size={18} color={colors.muted} />
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder="ابحث بالاسم أو SKU أو الباركود..."
                                placeholderTextColor={colors.muted}
                                style={styles.searchInput}
                                textAlign="right"
                                autoFocus
                            />
                            <Pressable
                                onPress={() => {
                                    setProductModalVisible(false);
                                    router.push({
                                        pathname: "/(tabs)/scan",
                                        params: { returnTo: "/print-labels", searchMode: "1" },
                                    });
                                }}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel="البحث بمسح QR أو باركود"
                            >
                                <ScanLine size={20} color={colors.primary} />
                            </Pressable>
                            {!!query && (
                                <Pressable onPress={() => setQuery("")} hitSlop={8}>
                                    <X size={18} color={colors.muted} />
                                </Pressable>
                            )}
                        </View>

                        <FlatList
                            data={products}
                            keyExtractor={item => item.id}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingBottom: 8 }}
                            ListEmptyComponent={
                                <View style={styles.empty}>
                                    <Package color={colors.muted} size={30} />
                                    <Text style={styles.subtitle}>لا توجد منتجات</Text>
                                </View>
                            }
                            renderItem={({ item }) => {
                                const active = selected?.id === item.id;
                                const photo = getProductPhotos(item)[0];
                                return (
                                    <Pressable
                                        style={[
                                            styles.product,
                                            active && styles.selectedProduct,
                                            { marginBottom: 8, padding: 10 },
                                        ]}
                                        onPress={() => chooseProduct(item)}
                                    >
                                        {photo ? (
                                            <Image source={{ uri: photo }} style={{ width: 58, height: 58, borderRadius: 11, backgroundColor: colors.background }} resizeMode="cover" />
                                        ) : (
                                            <View style={{ width: 58, height: 58, borderRadius: 11, backgroundColor: colors.tealSoft, alignItems: "center", justifyContent: "center" }}>
                                                <Package size={25} color={colors.teal} />
                                            </View>
                                        )}
                                        <View style={styles.productDetails}>
                                            <Text style={styles.productName}>{item.name}</Text>
                                            <Text style={styles.productSku}>
                                                {item.sku || "بدون SKU"} · {item.category || "بدون تصنيف"}
                                            </Text>
                                            <Text style={{ color: colors.teal, fontSize: 11, fontWeight: "700", marginTop: 4 }}>
                                                {Number(item.selling_price || 0).toFixed(2)} ج.م · المخزون {item.stock} {item.unit || ""}
                                            </Text>
                                        </View>
                                        {active && <Check color={colors.teal} size={21} />}
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}



