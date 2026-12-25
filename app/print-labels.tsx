
import { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import QRCode from "react-native-qrcode-svg";
import * as Print from "expo-print";
// import * as Sharing from "expo-sharing";
import { Printer, Search, Check, Package } from "lucide-react-native";
import {
    Product,
    listProducts,
    getStockByProduct,
} from "../src/db/repository";
import { colors } from "../src/theme";

type ProductWithStock = Product & { stock: number };

const LABELS_PER_PAGE = 24;

function escapeHtml(value: string) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function createPrintHtml(
    product: ProductWithStock,
    count: number,
    qrData: string
) {
    const salePrice = Number(product.selling_price || 0).toFixed(2);

    const labels = Array.from({ length: count }, () => `
      <div class="label">
        <div class="brand">FLASH LIGHT</div>
        <img src="data:image/png;base64,${qrData}" />
        <div class="sku">${escapeHtml(product.sku || "بدون SKU")}</div>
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
        <style>
   
@page {
  size: A4;
  margin: 8mm;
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
  width: 194mm;
  height: 281mm;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(6, 1fr);
  gap: 1mm;
  page-break-after: auto;
  break-after: auto;
  overflow: hidden;
}

.page:last-child {
page-break-after: always;
break-after: page;
}


.label {
  border: 1px dashed #9ca3af;
  border-radius: 3mm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7mm;
  padding: 1mm;
  overflow: hidden;
  text-align: center;
}

.brand {
  font-size: 8pt;
  font-weight: 900;
  letter-spacing: 1px;
}

.label img {
  width: 20mm;
  height: 20mm;
  object-fit: contain;
  flex-shrink: 0;
}

.sku {
  font-size: 7pt;
  font-weight: bold;
  overflow-wrap: anywhere;
}

.name {
  font-size: 8pt;
  font-weight: bold;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.price {
  font-size: 9pt;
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
    const qrRef = useRef<any>(null);

    const [products, setProducts] = useState<ProductWithStock[]>([]);
    const [selected, setSelected] = useState<ProductWithStock | null>(null);
    const [query, setQuery] = useState("");
    const [quantity, setQuantity] = useState("0");
    const [qrData, setQrData] = useState("");
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        const result = await listProducts(db, query);

        const withStock = await Promise.all(
            result.map(async product => ({
                ...product,
                stock: await getStockByProduct(db, product.id),
            }))
        );

        setProducts(withStock);
    }, [db, query]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    useEffect(() => {
        setQrData("");

        if (selected) {
            qrRef.current?.toDataURL((data: string) => {
                setQrData(data);
            });
        }
    }, [selected]);

    const chooseProduct = (product: ProductWithStock) => {
        setSelected(product);
        setQuantity(String(Math.max(0, product.stock)));
    };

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

            await Print.printAsync({
                html,
                width: 595,
                height: 842,
            });

            // const canShare = await Sharing.isAvailableAsync();

            // if (canShare) {
            //     await Sharing.shareAsync(result.uri, {
            //         mimeType: "application/pdf",
            //         UTI: "com.adobe.pdf",
            //         dialogTitle: "طباعة ملصقات المنتج",
            //     });
            // } else {
            //     Alert.alert(
            //         "تم إنشاء PDF",
            //         `تم إنشاء ملف PDF بنجاح: ${result.uri}`
            //     );
            // }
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

    return (
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <View style={styles.header}>
                    <Text style={styles.eyebrow}>إدارة الملصقات</Text>
                    <Text style={styles.title}>طباعة QR</Text>
                    <Text style={styles.subtitle}>
                        اختر منتجاً وحدد عدد الملصقات المطلوبة
                    </Text>
                </View>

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
                        <Text style={styles.selectedName}>{selected.name}</Text>

                        <Text style={styles.inputLabel}>عدد الملصقات</Text>
                        <TextInput
                            value={quantity}
                            onChangeText={value =>
                                setQuantity(value.replace(/[^0-9]/g, ""))
                            }
                            keyboardType="number-pad"
                            style={styles.quantityInput}
                            textAlign="center"
                        />

                        <Text style={styles.hint}>
                            الكمية الحالية: {selected.stock}
                            {"\n"}
                            مقاس الورق: A4 — عدد 24 ملصقاً في الصفحة
                        </Text>

                        <View style={styles.qrPreview}>
                            <QRCode
                                value={`warehouse://product/${selected.id}`}
                                size={75}
                                getRef={(ref: any) => {
                                    qrRef.current = ref;
                                }}
                            />
                            <Text style={styles.qrCaption}>معاينة QR</Text>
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

                {!selected && (
                    <View style={styles.footerHint}>
                        <Text style={styles.hint}>اختر منتجاً للبدء بالطباعة</Text>
                    </View>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({

    safe: {
        flex: 1,
        backgroundColor: colors.background,
    },
    container: {
        flex: 1,
    },
    header: {
        paddingHorizontal: 20,
        paddingTop: 15,
        paddingBottom: 10,
    },
    eyebrow: {
        color: colors.teal,
        fontSize: 11,
        textAlign: "right",
    },
    title: {
        color: colors.text,
        fontSize: 25,
        fontWeight: "800",
        textAlign: "right",
        marginTop: 5,
    },
    subtitle: {
        color: colors.muted,
        fontSize: 12,
        textAlign: "right",
        marginTop: 5,
    },
    search: {
        marginHorizontal: 20,
        marginVertical: 10,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 13,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        gap: 9,
    },
    searchInput: {
        flex: 1,
        height: 44,
        color: colors.text,
        writingDirection: "rtl",
    },
    list: {
        paddingHorizontal: 20,
        paddingBottom: 15,
    },
    product: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 13,
        marginBottom: 9,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    selectedProduct: {
        borderColor: colors.teal,
        backgroundColor: colors.tealSoft,
    },
    productDetails: {
        flex: 1,
        alignItems: "flex-end",
    },
    productName: {
        color: colors.text,
        fontWeight: "700",
        fontSize: 13,
        textAlign: "right",
    },
    productSku: {
        color: colors.muted,
        fontSize: 10,
        marginTop: 4,
    },
    stockBox: {
        alignItems: "center",
        minWidth: 38,
    },
    stock: {
        color: colors.text,
        fontSize: 15,
        fontWeight: "800",
    },
    stockLabel: {
        color: colors.muted,
        fontSize: 9,
    },
    bottomPanel: {
        padding: 16,
        paddingHorizontal: 20,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    sectionTitle: {
        color: colors.text,
        fontWeight: "800",
        textAlign: "right",
        fontSize: 14,
    },
    selectedName: {
        color: colors.teal,
        textAlign: "right",
        fontSize: 13,
        marginTop: 5,
    },
    inputLabel: {
        color: colors.muted,
        textAlign: "right",
        fontSize: 11,
        marginTop: 12,
    },
    quantityInput: {
        height: 43,
        marginTop: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.border,
        color: colors.text,
        fontSize: 18,
        fontWeight: "800",
        backgroundColor: colors.background,
    },
    hint: {
        color: colors.muted,
        fontSize: 10,
        lineHeight: 17,
        textAlign: "right",
        marginTop: 7,
    },
    qrPreview: {
        position: "absolute",
        right: 20,
        top: 16,
        alignItems: "center",
    },
    qrCaption: {
        color: colors.muted,
        fontSize: 9,
        marginTop: 3,
    },
    printButton: {
        backgroundColor: colors.teal,
        borderRadius: 12,
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 9,
        marginTop: 12,
    },
    disabled: {
        opacity: 0.5,
    },
    printText: {
        color: "#fff",
        fontSize: 13,
        fontWeight: "800",
    },
    empty: {
        alignItems: "center",
        padding: 30,
    },
    footerHint: {
        padding: 15,
        alignItems: "center",
    },

});


