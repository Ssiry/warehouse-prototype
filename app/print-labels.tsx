import styles from "../src/styles/app-print-labels.styles";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    FlatList,
    KeyboardAvoidingView,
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
import { Printer, Search, Check, Package, ScanLine, Minus, Plus, X } from "lucide-react-native";
import {
    Product,
    listProducts,
    getStockByProduct,
} from "../src/db/repository";
import { colors } from "../src/theme";
import { Alert } from "../src/components/AppAlert";
import { Header } from "../src/ui";
import ScreenSkeleton from "../src/components/ScreenSkeleton";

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
        <div class="mark">MARK:- ${count}</div>
        <div class="name">${escapeHtml(product.name)}</div>
        <div class="price">${salePrice} ج.م</div>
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
  gap: 0.35mm;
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
        setQuantity("1");
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    useEffect(() => {
        if (typeof params.barcode === "string" && params.barcode.trim()) {
            setQuery(params.barcode.trim());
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
                    icon={<Printer size={23} color={colors.primary} />}
                />

                <View style={styles.search}>
                    <Search size={18} color={colors.muted} />
                    <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="ابحث عن منتج..."
                        placeholderTextColor={colors.muted}
                        style={styles.searchInput}
                        textAlign="right"
                    />
                    <Pressable
                        onPress={() => router.push({
                            pathname: "/(tabs)/scan",
                            params: { returnTo: "/print-labels", searchMode: "1" },
                        })}
                        accessibilityRole="button"
                        accessibilityLabel="البحث بمسح QR أو باركود"
                        hitSlop={8}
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
                    contentContainerStyle={styles.list}
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <Package color={colors.muted} size={30} />
                            <Text style={styles.subtitle}>لا توجد منتجات</Text>
                        </View>
                    }
                    renderItem={({ item }) => {
                        const active = selected?.id === item.id;

                        return (
                            <Pressable
                                style={[
                                    styles.product,
                                    active && styles.selectedProduct,
                                ]}
                                onPress={() => chooseProduct(item)}
                            >
                                <View style={styles.stockBox}>
                                    <Text style={styles.stock}>{item.stock}</Text>
                                </View>

                                <View style={styles.productDetails}>
                                    <Text style={styles.productName}>{item.name}</Text>
                                    <Text style={styles.productSku}>
                                        {item.sku || "بدون SKU"}
                                    </Text>
                                </View>

                                {active && <Check color={colors.teal} size={21} />}
                            </Pressable>
                        );
                    }}
                />

                {selected && (
                    <View style={styles.bottomPanel}>
                        <Text style={styles.sectionTitle}>المنتج المحدد</Text>
                        <View style={styles.labelPreview}>
                            <View style={styles.previewDetails}>
                                <Text style={styles.previewBrand}>FLASH LIGHT</Text>
                                <Text style={styles.previewName} numberOfLines={2}>
                                    {selected.name}
                                </Text>
                                <Text style={styles.previewMeta}>
                                    {selected.sku || "بدون SKU"}
                                </Text>
                                <Text style={styles.previewPrice}>
                                    {Number(selected.selling_price || 0).toFixed(2)} ج.م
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
                                <Text style={styles.qrCaption}>رمز المنتج</Text>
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

                        <Text style={styles.hint}>
                            {Number(quantity) > 0
                                ? `سيتم إنشاء ${Math.ceil(Number(quantity) / LABELS_PER_PAGE)} صفحة A4`
                                : "أدخل عدد الملصقات المطلوبة"}
                            {"\n"}36 ملصقاً في صفحة A4 — تخطيط 6 × 6
                        </Text>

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

                {!selected && (
                    <View style={styles.footerHint}>
                        <Text style={styles.hint}>اختر منتجاً للبدء بالطباعة</Text>
                    </View>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}



