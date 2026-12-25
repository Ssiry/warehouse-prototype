
import React, { useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSQLiteContext } from "expo-sqlite";
import { useRouter } from "expo-router";
import { ArrowLeft, Camera, RefreshCw, ScanLine } from "lucide-react-native";
import {
    getProduct,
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

    const [scanned, setScanned] = useState(false);
    const [loading, setLoading] = useState(false);
    const [product, setProduct] = useState<Product | null>(null);
    const [stock, setStock] = useState<number | null>(null);
    const [message, setMessage] = useState("");

    const scanLock = useRef(false);

    async function handleScan(data: string) {
        if (scanLock.current) return;

        scanLock.current = true;
        setScanned(true);
        setLoading(true);
        setProduct(null);
        setStock(null);
        setMessage("");

        try {
            const prefix = "warehouse://product/";

            if (!data.startsWith(prefix)) {
                setMessage("رمز QR غير صالح أو لا يتبع هذا النظام.");
                return;
            }

            const productId = data.slice(prefix.length).trim();

            if (!productId) {
                setMessage("لم يتم العثور على رقم المنتج داخل الرمز.");
                return;
            }

            const foundProduct = await getProduct(db, productId);

            if (!foundProduct || !foundProduct.is_active) {
                setMessage("المنتج غير موجود أو لم يعد متاحاً.");
                return;
            }

            const currentStock = await getStockByProduct(db, productId);

            setProduct(foundProduct);
            setStock(currentStock);
        } catch {
            setMessage("حدث خطأ أثناء البحث عن المنتج. حاول مرة أخرى.");
        } finally {
            setLoading(false);
        }
    }

    function resetScanner() {
        scanLock.current = false;
        setScanned(false);
        setProduct(null);
        setStock(null);
        setMessage("");
    }

    if (!permission) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#036E65" />
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.container}>
                <Pressable style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft color="#30363B" size={22} />
                </Pressable>

                <View style={styles.permissionCard}>
                    <Camera size={48} color="#036E65" />
                    <Text style={styles.title}>السماح باستخدام الكاميرا</Text>
                    <Text style={styles.description}>
                        نحتاج إلى إذن الكاميرا لمسح رمز QR الخاص بالمنتج.
                    </Text>

                    <Pressable style={styles.primaryButton} onPress={requestPermission}>
                        <Text style={styles.primaryButtonText}>السماح بالكاميرا</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.content}
        >
            <View style={styles.header}>
                <Pressable style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft color="#30363B" size={22} />
                </Pressable>

                <View style={styles.headerText}>
                    <Text style={styles.title}>مسح رمز QR</Text>
                    <Text style={styles.subtitle}>
                        امسح رمز المنتج لعرض بياناته والمخزون المتاح.
                    </Text>
                </View>
            </View>

            <View style={styles.cameraCard}>
                <View style={styles.cameraContainer}>
                    {!scanned && (
                        <CameraView
                            style={StyleSheet.absoluteFill}
                            facing="back"
                            barcodeScannerSettings={{
                                barcodeTypes: ["qr"],
                            }}
                            onBarcodeScanned={({ data }) => handleScan(data)}
                        />
                    )}

                    {!scanned && (
                        <View pointerEvents="none" style={styles.scanOverlay}>
                            <View style={styles.scanFrame}>
                                <ScanLine size={42} color="#FFFFFF" />
                            </View>
                            <Text style={styles.scanHint}>
                                ضع رمز QR داخل الإطار
                            </Text>
                        </View>
                    )}

                    {scanned && loading && (
                        <View style={styles.cameraPlaceholder}>
                            <ActivityIndicator size="large" color="#036E65" />
                            <Text style={styles.description}>جاري البحث عن المنتج...</Text>
                        </View>
                    )}

                    {scanned && !loading && (
                        <View style={styles.cameraPlaceholder}>
                            <ScanLine size={44} color="#036E65" />
                            <Text style={styles.description}>تمت قراءة الرمز</Text>
                        </View>
                    )}
                </View>
            </View>

            {product && stock !== null && (
                <View style={styles.resultCard}>
                    <Text style={styles.resultTitle}>بيانات المنتج</Text>

                    <Text style={styles.productName}>{product.name}</Text>

                    <View style={styles.stockBox}>
                        <Text style={styles.stockLabel}>الكمية المتاحة حالياً</Text>
                        <Text style={styles.stockValue}>
                            {stock}
                        </Text>
                    </View>

                    <View style={styles.details}>
                        <Detail label="كود المنتج" value={product.sku || "—"} />
                        <Detail label="الباركود" value={product.barcode || "—"} />
                        <Detail label="التصنيف" value={product.category || "—"} />
                        <Detail
                            label="الحد الأدنى للمخزون"
                            value={`${product.minimum_stock} `}
                        />
                    </View>
                </View>
            )}

            {!!message && (
                <View style={styles.messageCard}>
                    <Text style={styles.messageText}>{message}</Text>
                </View>
            )}

            {scanned && !loading && (
                <Pressable style={styles.primaryButton} onPress={resetScanner}>
                    <RefreshCw size={18} color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>مسح منتج آخر</Text>
                </Pressable>
            )}
        </ScrollView>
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
        marginBottom: spacing.xl,
        gap: spacing.md,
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
    },
    primaryButtonText: {
        color: colors.white,
        fontFamily: fonts.heading,
        fontSize: typography.body,
    },
});
