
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
        backgroundColor: "#F8F7F2",
    },
    content: {
        padding: 18,
        paddingBottom: 40,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F8F7F2",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 20,
        gap: 12,
    },
    headerText: {
        flex: 1,
        alignItems: "flex-end",
    },
    backButton: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
    },
    title: {
        fontSize: 21,
        fontWeight: "700",
        color: "#30363B",
        textAlign: "right",
    },
    subtitle: {
        fontSize: 12,
        color: "#777F83",
        textAlign: "right",
        marginTop: 5,
    },
    cameraCard: {
        padding: 10,
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        borderWidth: 1,
        borderColor: "#D5DADD",
        marginBottom: 18,
    },
    cameraContainer: {
        height: 310,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: "#20272B",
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
        borderColor: "#FFFFFF",
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    scanHint: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "600",
        marginTop: 18,
    },
    cameraPlaceholder: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        backgroundColor: "#F8F7F2",
    },
    permissionCard: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 28,
        gap: 16,
    },
    description: {
        color: "#777F83",
        fontSize: 14,
        textAlign: "center",
    },
    resultCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#D5DADD",
        padding: 18,
        marginBottom: 18,
    },
    resultTitle: {
        color: "#036E65",
        fontSize: 14,
        fontWeight: "700",
        textAlign: "right",
        marginBottom: 12,
    },
    productName: {
        color: "#30363B",
        fontSize: 20,
        fontWeight: "700",
        textAlign: "right",
        marginBottom: 16,
    },
    stockBox: {
        backgroundColor: "#EAF4F1",
        borderRadius: 12,
        padding: 16,
        alignItems: "center",
        marginBottom: 14,
    },
    stockLabel: {
        color: "#47736D",
        fontSize: 13,
    },
    stockValue: {
        color: "#036E65",
        fontSize: 28,
        fontWeight: "800",
        marginTop: 5,
    },
    details: {
        gap: 12,
    },
    detailRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: "#EEF0F1",
        paddingBottom: 10,
        gap: 12,
    },
    detailLabel: {
        color: "#777F83",
        fontSize: 13,
    },
    detailValue: {
        color: "#30363B",
        fontSize: 13,
        fontWeight: "600",
        flexShrink: 1,
        textAlign: "left",
    },
    messageCard: {
        backgroundColor: "#FFF2E8",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    messageText: {
        color: "#9A5426",
        fontSize: 14,
        textAlign: "center",
    },
    primaryButton: {
        minHeight: 50,
        borderRadius: 12,
        backgroundColor: "#036E65",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 9,
        paddingHorizontal: 18,
    },
    primaryButtonText: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "700",
    },
});
