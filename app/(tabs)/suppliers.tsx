import styles from "../../src/styles/app-tabs-suppliers.styles";
import { useCallback, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { Alert } from "../../src/components/AppAlert";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
    Phone,
    Plus,
    Trash2,
    Truck,
    MapPin,
    ChevronDown,
} from "lucide-react-native";
import {
    createSupplier,
    deleteSupplier,
    listSuppliers,
    type Supplier,
} from "../../src/db/repository";
import { colors, fonts, layout, radius, spacing, typography } from "../../src/theme";
import { Header } from "../../src/ui";
import ScreenSkeleton from "../../src/components/ScreenSkeleton";



export default function Suppliers() {
    const db = useSQLiteContext();
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [name, setName] = useState("");
    const [address, setAddress] = useState("");
    const [phone, setPhone] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [expandedSupplierId, setExpandedSupplierId] = useState<string | null>(null);

    const loadSuppliers = useCallback(async () => {
        try {
            setSuppliers(await listSuppliers(db));
        } finally {
            setInitialLoading(false);
        }
    }, [db]);

    useFocusEffect(
        useCallback(() => {
            loadSuppliers().catch((error) =>
                console.error("Failed to load suppliers:", error)
            );
        }, [loadSuppliers])
    );

    const addSupplier = async () => {
        if (saving) return;
        if (!name.trim()) {
            Alert.alert("اسم المورد مطلوب", "أدخل اسم المورد للمتابعة.");
            return;
        }
        setSaving(true);
        try {
            await createSupplier(db, { name, address, phone });
            setName("");
            setAddress("");
            setPhone("");
            setShowForm(false);
            await loadSuppliers();
        } catch (error) {
            Alert.alert(
                "تعذر الحفظ",
                error instanceof Error ? error.message : "حاول مرة أخرى."
            );
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = (supplier: Supplier) => {
        Alert.alert(
            "حذف المورد",
            `سيتم حذف ${supplier.name} وإلغاء ارتباطه بجميع المنتجات.`,
            [
                { text: "إلغاء", style: "cancel" },
                {
                    text: "حذف",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteSupplier(db, supplier.id);
                            await loadSuppliers();
                        } catch (error) {
                            Alert.alert(
                                "تعذر الحذف",
                                error instanceof Error ? error.message : "حاول مرة أخرى."
                            );
                        }
                    },
                },
            ]
        );
    };

    return (

        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <KeyboardAvoidingView
                style={styles.safe}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Header
                        eyebrow="إدارة الموردين"
                        title="الموردين"
                        subtitle=""
                        icon={<Truck size={24} color={colors.primary} />
                        }
                    />
                    {initialLoading ? (
                        <ScreenSkeleton variant="list" showHeader={false} />
                    ) : (
                        <>
                            {suppliers.length === 0 ? (
                                <View style={styles.empty}>
                                    <Truck size={34} color={colors.muted} />
                                    <Text style={styles.emptyTitle}>لا يوجد موردون مسجلون</Text>
                                    <Text style={styles.emptyText}>
                                        أضف موردًا لتظهر بياناته عند إنشاء المنتجات واستخدامها تلقائيًا.
                                    </Text>
                                </View>
                            ) : (
                                suppliers.map((supplier) => (
                                    <View key={supplier.id} style={styles.supplierCard}>
                                        <View style={styles.supplierMain}>
                                            <View style={styles.supplierIcon}>
                                                <Truck size={20} color={colors.primary} />
                                            </View>
                                            <View style={styles.supplierInfo}>
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityState={{
                                                        expanded: expandedSupplierId === supplier.id,
                                                    }}
                                                    onPress={() =>
                                                        setExpandedSupplierId((current) =>
                                                            current === supplier.id ? null : supplier.id
                                                        )
                                                    }
                                                    style={styles.supplierNameButton}
                                                >
                                                    <ChevronDown
                                                        size={17}
                                                        color={colors.muted}
                                                        style={
                                                            expandedSupplierId === supplier.id
                                                                ? styles.expandedChevron
                                                                : undefined
                                                        }
                                                    />
                                                    <Text style={styles.supplierName}>{supplier.name}</Text>
                                                </Pressable>
                                                {expandedSupplierId === supplier.id && (
                                                    <View>
                                                        {!!supplier.address && (
                                                            <View style={styles.detailRow}>
                                                                <MapPin size={14} color={colors.muted} />
                                                                <Text style={styles.detailText}>{supplier.address}</Text>
                                                            </View>
                                                        )}
                                                        {!!supplier.phone && (
                                                            <View style={styles.detailRow}>
                                                                <Phone size={14} color={colors.muted} />
                                                                <Text style={styles.detailText}>{supplier.phone}</Text>
                                                            </View>
                                                        )}
                                                        {!supplier.address && !supplier.phone && (
                                                            <Text style={styles.detailText}>لا توجد بيانات إضافية</Text>
                                                        )}
                                                    </View>
                                                )}
                                            </View>
                                        </View>
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.deleteButton,
                                                pressed && styles.pressed,
                                            ]}
                                            onPress={() => confirmDelete(supplier)}
                                            hitSlop={8}
                                        >
                                            <Trash2 size={18} color={colors.danger} />
                                        </Pressable>
                                    </View>
                                ))
                            )}

                            {!showForm ? (
                                <Pressable
                                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                                    onPress={() => setShowForm(true)}
                                >
                                    <Plus size={20} color={colors.white} />
                                    <Text style={styles.primaryButtonText}>إضافة مورد</Text>
                                </Pressable>
                            ) : (
                                <View style={styles.formCard}>
                                    <Text style={styles.formTitle}>بيانات المورد الجديد</Text>
                                    <TextInput
                                        value={name}
                                        onChangeText={setName}
                                        placeholder="اسم المورد أو الشركة *"
                                        placeholderTextColor={colors.muted}
                                        style={styles.input}
                                        textAlign="right"
                                    />
                                    <TextInput
                                        value={address}
                                        onChangeText={setAddress}
                                        placeholder="عنوان المورد"
                                        placeholderTextColor={colors.muted}
                                        style={styles.input}
                                        textAlign="right"
                                    />
                                    <TextInput
                                        value={phone}
                                        onChangeText={setPhone}
                                        placeholder="رقم الهاتف"
                                        placeholderTextColor={colors.muted}
                                        style={styles.input}
                                        textAlign="right"
                                        keyboardType="phone-pad"
                                    />
                                    <View style={styles.formActions}>
                                        <Pressable
                                            style={styles.cancelButton}
                                            onPress={() => setShowForm(false)}
                                            disabled={saving}
                                        >
                                            <Text style={styles.cancelText}>إلغاء</Text>
                                        </Pressable>
                                        <Pressable
                                            style={[styles.saveButton, saving && styles.disabled]}
                                            onPress={addSupplier}
                                            disabled={saving}
                                        >
                                            <Text style={styles.saveText}>
                                                {saving ? "جاري الحفظ..." : "حفظ المورد"}
                                            </Text>
                                        </Pressable>
                                    </View>
                                </View>
                            )}
                        </>
                    )}

                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>

    )
}


