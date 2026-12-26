import React, { useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSQLiteContext } from "expo-sqlite";
import { useRouter } from "expo-router";
import {
    ArrowLeft,
    Camera,
    RefreshCw,
    ScanLine,
} from "lucide-react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as bwipjs from "@bwip-js/react-native";
import {
    createMovement,
    getProduct,
    getProductByBarcode,
    getProductPhotos,
    getStockByProduct,
    Product,
} from "../../src/db/repository";
import {
    colors,
    fonts,
    spacing,
    radius,
    typography,
    layout,
} from "../../src/theme";

export default function ScanScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const [permission, requestPermission] = useCameraPermissions();
    const [quantity, setQuantity] = useState("1");
    const [saleLoading, setSaleLoading] = useState(false);
    const [photoIndex, setPhotoIndex] = useState(0);

    const [scanned, setScanned] = useState(false);
    const [loading, setLoading] = useState(false);
    const [product, setProduct] = useState<Product | null>(null);
    const [stock, setStock] = useState<number | null>(null);
    const [message, setMessage] = useState("");
    const productPhotos: string[] = product ? getProductPhotos(product) : [];
    const maxStock = Math.max(0, Math.floor(Number(stock) || 0));
    const [customerName, setCustomerName] = useState("");

    const [lastInvoice, setLastInvoice] = useState<{
        invoiceNumber: string;
        date: Date;
        customerName: string;
        product: Product;
        quantity: number;
        total: number;
        stockAfter: number;
    } | null>(null);

    function updateQuantity(value: string) {
        const cleaned = value.replace(/[^0-9]/g, "");

        if (!cleaned) {
            setQuantity("");
            return;
        }

        const amount = Number(cleaned);
        setQuantity(String(Math.min(amount, maxStock)));
    }

    function increaseQuantity() {
        setQuantity((current) => {
            const amount = Math.max(0, Number(current) || 0);
            return String(Math.min(amount + 1, maxStock));
        });
    }

    function decreaseQuantity() {
        setQuantity((current) => {
            const amount = Math.max(1, Number(current) || 1);
            return String(Math.max(1, amount - 1));
        });
    }

    const scanLock = useRef(false);

    async function handleSale() {
        if (!product || stock === null || saleLoading) return;

        const amount = Number(quantity);

        if (!Number.isInteger(amount) || amount <= 0) {
            Alert.alert("كمية غير صحيحة", "أدخل عدد قطع صحيحاً أكبر من صفر.");
            return;
        }

        setSaleLoading(true);

        try {
            const latestStock = await getStockByProduct(db, product.id);

            if (amount > latestStock) {
                setStock(latestStock);
                Alert.alert(
                    "الكمية غير متاحة",
                    `المتاح حالياً ${latestStock} قطعة فقط.`
                );
                return;
            }

            await createMovement(db, {
                product_id: product.id,
                type: "OUT",
                quantity: amount,
                note: "بيع من شاشة مسح QR",
            });

            const updatedStock = await getStockByProduct(db, product.id);

            setStock(updatedStock);

            setLastInvoice({
                invoiceNumber: `FL-${Date.now()}`,
                date: new Date(),
                customerName: customerName.trim() || "عميل نقدي",
                product,
                quantity: amount,
                total: amount * Number(product.selling_price ?? 0),
                stockAfter: updatedStock,
            });

            setQuantity("1");

            Alert.alert(
                "تم البيع بنجاح",
                `تم بيع ${amount} قطعة. الكمية المتبقية: ${updatedStock}.`
            );
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : "";

            if (errorMessage.startsWith("Insufficient stock")) {
                const latestStock = await getStockByProduct(db, product.id);
                setStock(latestStock);

                Alert.alert(
                    "الكمية غير متاحة",
                    `المتاح حالياً ${latestStock} قطعة فقط.`
                );
            } else {
                Alert.alert("تعذر إتمام البيع", "حدث خطأ أثناء تسجيل عملية البيع.");
            }
        } finally {
            setSaleLoading(false);
        }
    }


    async function handleScan(data: string) {
        if (scanLock.current) return;

        scanLock.current = true;
        setScanned(true);
        setLoading(true);
        setProduct(null);
        setPhotoIndex(0);
        setStock(null);
        setMessage("");

        try {
            const value = data.trim();
            const prefix = "warehouse://product/";

            let foundProduct: Product | null = null;

            if (value.startsWith(prefix)) {
                const productId = value.slice(prefix.length).trim();

                if (!productId) {
                    setMessage("لم يتم العثور على رقم المنتج داخل الرمز.");
                    return;
                }

                foundProduct = await getProduct(db, productId);
            } else {
                foundProduct = await getProductByBarcode(db, value);
            }

            if (!foundProduct || !foundProduct.is_active) {
                setMessage("المنتج غير موجود أو لم يعد متاحاً.");
                return;
            }

            const currentStock = await getStockByProduct(
                db,
                foundProduct.id
            );

            setProduct(foundProduct);
            setStock(currentStock);
        } catch {
            setMessage("حدث خطأ أثناء البحث عن المنتج. حاول مرة أخرى.");
        } finally {
            setLoading(false);
        }
    }

    async function handleExportPDF() {
        if (!lastInvoice) {
            Alert.alert("لا توجد فاتورة", "سجّل عملية البيع أولاً.");
            return;
        }

        const escapeHtml = (value: unknown) =>
            String(value ?? "").replace(/[&<>"']/g, (char) => {
                const entities: Record<string, string> = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;",
                };
                return entities[char];
            });

        const invoice = lastInvoice;
        const soldProduct = invoice.product;

        const productName = escapeHtml(soldProduct.name);
        const category = escapeHtml(soldProduct.category || "غير محدد");

        const rawBarcode = String(
            soldProduct.barcode ?? ""
        ).trim();
        const barcodeValue = escapeHtml(rawBarcode || "غير مسجل");

        let barcodeImageUri = "";

        if (rawBarcode) {
            try {
                const generated = await bwipjs.toDataURL({
                    bcid: "code128",
                    text: rawBarcode,
                    scale: 3,
                    height: 15,
                    includetext: false,
                    backgroundcolor: "FFFFFF",
                    barcolor: "000000",
                    padding: 8,
                });

                barcodeImageUri = generated.uri;
            } catch {
                Alert.alert(
                    "تعذر إنشاء الباركود",
                    "تأكد من صحة رقم باركود المنتج."
                );
                return;
            }
        }

        const customer = escapeHtml(invoice.customerName);
        const invoiceNumber = escapeHtml(invoice.invoiceNumber);
        const date = escapeHtml(
            invoice.date.toLocaleString("ar-EG")
        );

        const unitPrice = Number(soldProduct.selling_price || 0);
        const total = Number(invoice.total || 0);

        const formatMoney = (value: number) =>
            `${value.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })} ج.م`;

        const invoiceContent = (internal: boolean) => `
        <section class="invoice">
            <div class="header">
                <div>
                    <h1>FLASH LIGHT</h1>
                    <p>فاتورة بيع</p>
                </div>
                <div class="copy">
                    ${internal ? "نسخة المحل" : "نسخة العميل"}
                </div>
            </div>

            <div class="meta">
                <div>
                    <span>رقم الفاتورة</span>
                    <strong>${invoiceNumber}</strong>
                </div>
                <div>
                    <span>التاريخ</span>
                    <strong>${date}</strong>
                </div>
                <div>
                    <span>اسم العميل</span>
                    <strong>${customer}</strong>
                </div>
            </div>

            <div class="product">
                <h2>${productName}</h2>
                <p>الصنف: ${category}</p>
<div class="barcode">
    <span>الباركود</span>

    ${barcodeImageUri
                ? `<img class="barcode-image" src="${barcodeImageUri}" />`
                : ""
            }

    <strong>${barcodeValue}</strong>
</div>
            </div>

            <div class="table">
                <div class="table-row table-head">
                    <span>الكمية</span>
                    <span>سعر القطعة</span>
                    <span>الإجمالي</span>
                </div>

                <div class="table-row">
                    <strong>${invoice.quantity}</strong>
                    <strong>${formatMoney(unitPrice)}</strong>
                    <strong>${formatMoney(total)}</strong>
                </div>
            </div>

            <div class="total">
                <span>الإجمالي النهائي</span>
                <strong>${formatMoney(total)}</strong>
            </div>

            ${internal
                ? `
                    <div class="stock">
                        <span>المخزون المتبقي بعد البيع</span>
                        <strong>${invoice.stockAfter} قطعة</strong>
                    </div>
                    `
                : ""
            }

            <div class="footer">
                شكراً لتعاملكم مع FLASH LIGHT
            </div>
        </section>
    `;

        const html = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
        <meta charset="UTF-8" />
        <style>
            @page {
                size: A4 portrait;
                margin: 0;
            }

            * {
                box-sizing: border-box;
            }

            body {
                margin: 0;
                padding: 0;
                width: 210mm;
                height: 297mm;
                font-family: Arial, sans-serif;
                color: #281610;
                direction: rtl;
            }

            .invoice {
                width: 210mm;
                height: 148.5mm;
                padding: 9mm 12mm;
                position: relative;
                overflow: hidden;
            }

            .invoice:first-child {
                border-bottom: 1px dashed #999;
            }

            .header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding-bottom: 8px;
                border-bottom: 2px solid #C56930;
            }

            h1 {
                margin: 0;
                color: #C56930;
                font-size: 24px;
            }

            .header p {
                margin: 3px 0 0;
                font-size: 13px;
            }

            .copy {
                border: 1px solid #C56930;
                color: #C56930;
                border-radius: 6px;
                padding: 7px 12px;
                font-size: 13px;
                font-weight: bold;
            }

            .meta {
                display: flex;
                justify-content: space-between;
                gap: 10px;
                margin-top: 12px;
                padding: 10px;
                background: #F8F9FA;
                border-radius: 6px;
            }

            .meta div {
                display: flex;
                flex-direction: column;
                gap: 5px;
                min-width: 0;
            }

            .meta span,
            .barcode span {
                color: #82766F;
                font-size: 11px;
            }

            .meta strong {
                font-size: 12px;
            }

            .product {
                margin-top: 13px;
            }

            .product h2 {
                margin: 0 0 5px;
                font-size: 18px;
            }

            .product p {
                margin: 0;
                font-size: 12px;
            }

            .barcode {
                margin-top: 8px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border: 1px solid #E8E2DD;
                border-radius: 5px;
                padding: 7px 10px;
            }
                .barcode-image {
    display: block;
    width: 180px;
    height: 48px;
    object-fit: contain;
}

            .barcode strong {
                font-size: 14px;
                letter-spacing: 1px;
            }

            .table {
                margin-top: 13px;
                border: 1px solid #E8E2DD;
                border-radius: 6px;
                overflow: hidden;
            }

            .table-row {
                display: grid;
                grid-template-columns: 1fr 1fr 1fr;
                text-align: center;
                padding: 9px;
                font-size: 12px;
            }

            .table-head {
                background: #F8EDE5;
                color: #281610;
            }

            .total {
                margin-top: 12px;
                padding: 10px 12px;
                background: #281610;
                color: white;
                border-radius: 6px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .total strong {
                color: #E9B162;
                font-size: 18px;
            }

            .stock {
                margin-top: 10px;
                padding: 8px 10px;
                background: #F8EDE5;
                border-radius: 5px;
                display: flex;
                justify-content: space-between;
                font-size: 12px;
            }

            .footer {
                position: absolute;
                bottom: 7mm;
                left: 12mm;
                right: 12mm;
                text-align: center;
                color: #82766F;
                font-size: 10px;
            }
        </style>
    </head>

    <body>
        ${invoiceContent(false)}
        ${invoiceContent(true)}
    </body>
    </html>
    `;

        try {
            await Print.printAsync({ html });
        } catch (error) {
            Alert.alert(
                "تعذرت الطباعة",
                "حدث خطأ أثناء تجهيز الفاتورة."
            );
        }
    }

    function resetScanner() {
        scanLock.current = false;
        setScanned(false);
        setProduct(null);
        setStock(null);
        setMessage("");
        setQuantity("1");
        setPhotoIndex(0);
    }
    if (!permission) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.container}>
                <Pressable
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <ArrowLeft color={colors.dark} size={22} />
                </Pressable>

                <View style={styles.permissionCard}>
                    <Camera size={48} color={colors.primary} />

                    <Text style={styles.title}>
                        السماح باستخدام الكاميرا
                    </Text>

                    <Text style={styles.description}>
                        نحتاج إلى إذن الكاميرا لمسح رمز QR الخاص بالمنتج.
                    </Text>

                    <Pressable
                        style={styles.primaryButton}
                        onPress={requestPermission}
                    >
                        <Text style={styles.primaryButtonText}>
                            السماح بالكاميرا
                        </Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <SafeAreaView
            style={styles.safeArea}
            edges={["top"]}
        >
            {/* Header */}
            <View style={[styles.header]}>
                <Pressable
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <ArrowLeft color={colors.dark} size={22} />
                </Pressable>

                <View style={styles.headerText}>
                    <Text style={styles.title}>
                        {product ? "المنتج المحدد" : "مسح رمز QR"}
                    </Text>

                    <Text style={styles.subtitle}>
                        {product
                            ? "عرض المنتج وإتمام البيع"
                            : "امسح رمز QR لعرض المنتج"}
                    </Text>
                </View>
            </View>

            <ScrollView
                style={styles.container}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >

                {/* Camera */}
                {!scanned && (
                    <View style={styles.cameraCard}>
                        <View style={styles.cameraContainer}>
                            <CameraView
                                style={StyleSheet.absoluteFill}
                                facing="back"
                                barcodeScannerSettings={{
                                    barcodeTypes: [
                                        "qr",
                                        "code128",
                                        "code39",
                                        "code93",
                                        "ean13",
                                        "ean8",
                                        "upc_a",
                                        "upc_e",
                                        "itf14",
                                    ],
                                }}
                                onBarcodeScanned={({ data }) => handleScan(data)}
                            />

                            <View
                                pointerEvents="none"
                                style={styles.scanOverlay}
                            >
                                <View style={styles.scanFrame}>
                                    <ScanLine size={42} color="#FFFFFF" />
                                </View>

                                <Text style={styles.scanHint}>
                                    ضع رمز QR داخل الإطار
                                </Text>
                            </View>
                        </View>
                    </View>
                )}

                {/* Loading */}
                {scanned && loading && (
                    <View style={styles.cameraPlaceholder}>
                        <ActivityIndicator
                            size="large"
                            color={colors.primary}
                        />

                        <Text style={styles.description}>
                            جاري البحث عن المنتج...
                        </Text>
                    </View>
                )}

                {/* Product */}
                {product && stock !== null && !loading && (
                    <View style={styles.resultCard}>
                        <Text style={styles.resultTitle}>
                            تفاصيل المنتج
                        </Text>

                        {/* Product Photos */}
                        {productPhotos.length > 0 ? (
                            <View style={{ marginVertical: spacing.md }}>
                                <View
                                    style={{
                                        height: 260,
                                        backgroundColor: colors.surfaceAlt,
                                        borderRadius: radius.lg,
                                        overflow: "hidden",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Image
                                        source={{
                                            uri: productPhotos[
                                                Math.min(
                                                    photoIndex,
                                                    productPhotos.length - 1
                                                )
                                            ],
                                        }}
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                        }}
                                        resizeMode="contain"
                                    />
                                </View>

                                {productPhotos.length > 1 && (
                                    <>
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                marginTop: spacing.md,
                                            }}
                                        >
                                            <Pressable
                                                onPress={() =>
                                                    setPhotoIndex((current) =>
                                                        Math.max(0, current - 1)
                                                    )
                                                }
                                                disabled={photoIndex === 0}
                                            >
                                                <Text
                                                    style={{
                                                        color:
                                                            photoIndex === 0
                                                                ? colors.muted
                                                                : colors.primary,
                                                        fontFamily: fonts.body,
                                                    }}
                                                >
                                                    الصورة السابقة
                                                </Text>
                                            </Pressable>

                                            <Text
                                                style={{
                                                    color: colors.dark,
                                                    fontFamily: fonts.body,
                                                }}
                                            >
                                                {photoIndex + 1} / {productPhotos.length}
                                            </Text>

                                            <Pressable
                                                onPress={() =>
                                                    setPhotoIndex((current) =>
                                                        Math.min(
                                                            productPhotos.length - 1,
                                                            current + 1
                                                        )
                                                    )
                                                }
                                                disabled={
                                                    photoIndex ===
                                                    productPhotos.length - 1
                                                }
                                            >
                                                <Text
                                                    style={{
                                                        color:
                                                            photoIndex ===
                                                                productPhotos.length - 1
                                                                ? colors.muted
                                                                : colors.primary,
                                                        fontFamily: fonts.body,
                                                    }}
                                                >
                                                    الصورة التالية
                                                </Text>
                                            </Pressable>
                                        </View>

                                        <ScrollView
                                            horizontal
                                            showsHorizontalScrollIndicator={false}
                                            contentContainerStyle={{
                                                gap: spacing.sm,
                                                paddingVertical: spacing.md,
                                            }}
                                        >
                                            {productPhotos.map((uri, index) => (
                                                <Pressable
                                                    key={`${uri}-${index}`}
                                                    onPress={() =>
                                                        setPhotoIndex(index)
                                                    }
                                                    style={{
                                                        borderWidth:
                                                            photoIndex === index
                                                                ? 2
                                                                : 1,
                                                        borderColor:
                                                            photoIndex === index
                                                                ? colors.primary
                                                                : colors.border,
                                                        borderRadius: radius.md,
                                                        overflow: "hidden",
                                                    }}
                                                >
                                                    <Image
                                                        source={{ uri }}
                                                        style={{
                                                            width: 64,
                                                            height: 64,
                                                        }}
                                                        resizeMode="cover"
                                                    />
                                                </Pressable>
                                            ))}
                                        </ScrollView>
                                    </>
                                )}
                            </View>
                        ) : (
                            <View
                                style={{
                                    height: 180,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    backgroundColor: colors.surfaceAlt,
                                    borderRadius: radius.lg,
                                    marginVertical: spacing.md,
                                }}
                            >
                                <Camera size={42} color={colors.muted} />

                                <Text style={styles.description}>
                                    لا توجد صور لهذا المنتج
                                </Text>
                            </View>
                        )}

                        {/* Product Information */}
                        <Text style={styles.productName}>
                            {product.name}
                        </Text>

                        <View style={styles.details}>
                            <Detail
                                label="الصنف"
                                value={product.category || "غير محدد"}
                            />

                            <Detail
                                label="سعر البيع"
                                value={Number(
                                    product.selling_price ?? 0
                                ).toFixed(2)}
                            />
                        </View>

                        {/* Available Stock */}
                        <View style={styles.stockBox}>
                            <Text style={styles.stockLabel}>
                                المخزون المتاح
                            </Text>

                            <Text style={styles.stockValue}>
                                {maxStock}
                            </Text>
                        </View>

                        {/* Quantity Selector */}
                        <View style={{ marginTop: spacing.xl }}>
                            <Text style={styles.resultTitle}>
                                عدد القطع للبيع
                            </Text>

                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: spacing.lg,
                                    marginTop: spacing.md,
                                }}
                            >
                                {/* Decrease */}
                                <Pressable
                                    onPress={() =>
                                        setQuantity((current) => {
                                            const amount = Math.max(
                                                1,
                                                Number(current) || 1
                                            );

                                            return String(
                                                Math.max(1, amount - 1)
                                            );
                                        })
                                    }
                                    disabled={
                                        saleLoading ||
                                        maxStock === 0 ||
                                        Number(quantity) <= 1
                                    }
                                    style={{
                                        width: 48,
                                        height: 48,
                                        borderRadius: radius.md,
                                        backgroundColor: colors.surfaceAlt,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        opacity:
                                            saleLoading ||
                                                maxStock === 0 ||
                                                Number(quantity) <= 1
                                                ? 0.45
                                                : 1,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 24,
                                            color: colors.dark,
                                        }}
                                    >
                                        −
                                    </Text>
                                </Pressable>

                                {/* Quantity Input */}
                                <TextInput
                                    value={quantity}
                                    onChangeText={(value) => {
                                        const cleaned = value.replace(
                                            /[^0-9]/g,
                                            ""
                                        );

                                        if (!cleaned) {
                                            setQuantity("");
                                            return;
                                        }

                                        const amount = Number(cleaned);

                                        setQuantity(
                                            String(
                                                Math.min(amount, maxStock)
                                            )
                                        );
                                    }}
                                    keyboardType="number-pad"
                                    selectTextOnFocus
                                    editable={
                                        !saleLoading && maxStock > 0
                                    }
                                    style={{
                                        width: 100,
                                        height: 48,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        borderRadius: radius.md,
                                        textAlign: "center",
                                        fontFamily: fonts.heading,
                                        fontSize: typography.heading,
                                        color: colors.dark,
                                    }}
                                />

                                {/* Increase */}
                                <Pressable
                                    onPress={() =>
                                        setQuantity((current) => {
                                            const amount = Math.max(
                                                0,
                                                Number(current) || 0
                                            );

                                            return String(
                                                Math.min(
                                                    amount + 1,
                                                    maxStock
                                                )
                                            );
                                        })
                                    }
                                    disabled={
                                        saleLoading ||
                                        maxStock === 0 ||
                                        Number(quantity) >= maxStock
                                    }
                                    style={{
                                        width: 48,
                                        height: 48,
                                        borderRadius: radius.md,
                                        backgroundColor: colors.primary,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        opacity:
                                            saleLoading ||
                                                maxStock === 0 ||
                                                Number(quantity) >= maxStock
                                                ? 0.45
                                                : 1,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 24,
                                            color: colors.white,
                                        }}
                                    >
                                        +
                                    </Text>
                                </Pressable>
                            </View>

                            {/* Quantity Limit Hint */}
                            <Text
                                style={{
                                    textAlign: "center",
                                    color: colors.muted,
                                    fontFamily: fonts.body,
                                    marginTop: spacing.sm,
                                }}
                            >
                                الحد الأقصى للبيع: {maxStock} قطعة
                            </Text>

                            {/* Sale Total */}
                            <View style={styles.totalBox}>
                                <Text style={styles.totalLabel}>
                                    إجمالي البيع
                                </Text>

                                <Text style={styles.totalValue}>
                                    {(
                                        Number(quantity || 0) *
                                        Number(product.selling_price ?? 0)
                                    ).toLocaleString("ar-EG")}{" "}
                                    ج.م
                                </Text>
                            </View>
                        </View>
                        <View style={{ marginTop: spacing.lg }}>
                            <Text style={styles.resultTitle}>اسم العميل</Text>

                            <TextInput
                                value={customerName}
                                onChangeText={setCustomerName}
                                placeholder="أدخل اسم العميل"
                                placeholderTextColor={colors.muted}
                                style={{
                                    height: 50,
                                    marginTop: spacing.sm,
                                    paddingHorizontal: spacing.md,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    borderRadius: radius.md,
                                    backgroundColor: colors.surface,
                                    color: colors.dark,
                                    fontFamily: fonts.body,
                                    textAlign: "right",
                                }}
                            />
                        </View>

                        {/* Sell Button */}
                        <Pressable
                            style={[
                                styles.primaryButton,
                                (maxStock <= 0 ||
                                    saleLoading ||
                                    !Number.isInteger(Number(quantity)) ||
                                    Number(quantity) <= 0) &&
                                styles.disabledControl,
                            ]}
                            onPress={handleSale}
                            disabled={
                                maxStock <= 0 ||
                                saleLoading ||
                                !Number.isInteger(Number(quantity)) ||
                                Number(quantity) <= 0 ||
                                Number(quantity) > maxStock
                            }
                        >
                            {saleLoading ? (
                                <ActivityIndicator color={colors.white} />
                            ) : (
                                <Text style={styles.primaryButtonText}>
                                    {maxStock <= 0
                                        ? "نفد المخزون"
                                        : "بيع الآن"}
                                </Text>
                            )}
                        </Pressable>

                        {/* PDF Button */}
                        <Pressable
                            style={[
                                styles.primaryButton,
                                {
                                    marginTop: spacing.md,
                                    backgroundColor: colors.dark,
                                },
                            ]}
                            onPress={handleExportPDF}
                        >
                            <Text style={styles.primaryButtonText}>
                                إنشاء PDF للمنتج
                            </Text>
                        </Pressable>
                    </View>
                )}

                {/* Error / Scan Message */}
                {!!message && (
                    <View style={styles.messageCard}>
                        <Text style={styles.messageText}>
                            {message}
                        </Text>
                    </View>
                )}

                {/* Scan Another Product */}
                {scanned && !loading && (
                    <Pressable
                        style={[
                            styles.primaryButton,
                            { marginTop: spacing.lg },
                        ]}
                        onPress={resetScanner}
                    >
                        <RefreshCw
                            size={18}
                            color={colors.white}
                        />

                        <Text style={styles.primaryButtonText}>
                            مسح منتج آخر
                        </Text>
                    </Pressable>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.detailRow}>
            <Text style={styles.detailValue}>{value}</Text>
            <Text style={styles.detailLabel}>{label}</Text>
        </View>
    );
}


const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    content: {
        padding: spacing.screen,
        paddingBottom: spacing.xxxl,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.background,
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.screen,
        // borderBottomColor: "#8a8a8a"
    },
    headerText: {
        flex: 1,
        alignItems: "flex-end",
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: typography.title,
        color: colors.dark,
        textAlign: "right",
    },
    subtitle: {
        fontFamily: fonts.body,
        fontSize: typography.small,
        color: colors.muted,
        textAlign: "right",
        marginTop: spacing.xs,
    },

    cameraCard: {
        padding: spacing.sm,
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: spacing.lg,
    },
    cameraContainer: {
        height: 310,
        borderRadius: radius.md,
        overflow: "hidden",
        backgroundColor: colors.dark,
    },
    scanOverlay: {
        ...StyleSheet.absoluteFill,
        alignItems: "center",
        justifyContent: "center",
    },
    scanFrame: {
        width: 210,
        height: 210,
        borderWidth: 2,
        borderColor: colors.secondary,
        borderRadius: radius.lg,
        alignItems: "center",
        justifyContent: "center",
    },
    scanHint: {
        color: colors.white,
        fontFamily: fonts.body,
        fontSize: typography.body,
        marginTop: spacing.lg,
    },
    cameraPlaceholder: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.md,
        backgroundColor: colors.surfaceAlt,
    },
    permissionCard: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.xxxl,
        gap: spacing.lg,
    },
    description: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.body,
        textAlign: "center",
        lineHeight: 23,
    },

    resultCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.xl,
        marginBottom: spacing.lg,
    },
    resultTitle: {
        color: colors.primary,
        fontFamily: fonts.heading,
        fontSize: typography.subtitle,
        textAlign: "right",
        marginBottom: spacing.md,
    },
    productName: {
        color: colors.dark,
        fontFamily: fonts.heading,
        fontSize: typography.title,
        textAlign: "right",
        marginBottom: spacing.lg,
    },
    stockBox: {
        backgroundColor: colors.tealSoft,
        borderRadius: radius.lg,
        padding: spacing.lg,
        alignItems: "center",
        marginBottom: spacing.lg,
    },
    stockLabel: {
        color: colors.dark,
        fontFamily: fonts.body,
        fontSize: typography.body,
    },
    stockValue: {
        color: colors.primary,
        fontFamily: fonts.english,
        fontSize: typography.display,
        marginTop: spacing.xs,
    },
    details: {
        gap: spacing.md,
    },
    detailRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        paddingBottom: spacing.md,
        gap: spacing.md,
    },
    detailLabel: {
        color: colors.muted,
        fontFamily: fonts.body,
        fontSize: typography.body,
    },
    detailValue: {
        color: colors.dark,
        fontFamily: fonts.body,
        fontSize: typography.body,
        flexShrink: 1,
        textAlign: "left",
    },

    messageCard: {
        backgroundColor: "#FFF3E8",
        borderRadius: radius.md,
        padding: spacing.lg,
        marginBottom: spacing.lg,
    },
    messageText: {
        color: colors.warning,
        fontFamily: fonts.body,
        fontSize: typography.body,
        textAlign: "center",
        lineHeight: 22,
    },
    primaryButton: {
        minHeight: layout.buttonHeight,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        marginTop: spacing.md
    },
    primaryButtonText: {
        color: colors.white,
        fontFamily: fonts.heading,
        fontSize: typography.body,
    },
    disabledControl: {
        opacity: 0.45,
    },
    totalBox: {
        backgroundColor: colors.tealSoft,
        borderRadius: radius.lg,
        padding: spacing.md,
        marginTop: spacing.md,
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.secondary,
    },
    totalLabel: {
        fontFamily: fonts.body,
        fontSize: typography.body,
        color: colors.muted,
        marginBottom: spacing.xs,
    },
    totalValue: {
        fontFamily: fonts.heading,
        fontSize: typography.heading,
        color: colors.primary,
    },

});
