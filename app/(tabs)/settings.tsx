import styles from "../../src/styles/app-tabs-settings.styles";
import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Alert } from "../../src/components/AppAlert";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowLeftRight,
  Cloud,
  Truck,
} from "lucide-react-native";
import {
  createSupplier,
  deleteSupplier,
  listSuppliers,
  type Supplier,
} from "../../src/db/repository";
import { colors } from "../../src/theme";
import { Header } from "../../src/ui";

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setSuppliers(await listSuppliers(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadSuppliers().catch(() => undefined);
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
            eyebrow="إدارة التطبيق"
            title="المزيد والإعدادات"
            subtitle=""
            icon={<Truck size={24} color={colors.primary} />
            }
          />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>متابعة المخزون </Text>
          </View>

          <Pressable
            style={styles.settingRow}
            onPress={() => router.push("/(tabs)/movements")}
          >
            <View style={styles.settingIcon}>
              <ArrowLeftRight size={21} color={colors.primary} />
            </View>
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}> حركةالمخزون</Text>
              <Text style={styles.settingSubtitle}>متابعة حركات البيع و التوريد  بالمخزن</Text>
            </View>
          </Pressable>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>الموردون</Text>
          </View>

          <Pressable
            style={styles.settingRow}
            onPress={() => router.push("/(tabs)/suppliers")}
          >
            <View style={styles.settingIcon}>
              <Truck size={21} color={colors.primary} />
            </View>
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>بيانات الموردين</Text>
              <Text style={styles.settingSubtitle}>ادارة بيانات الموردين ( الاسم، العنوان، الهاتف ) </Text>
            </View>
          </Pressable>


          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>المزامنة بالانترنت</Text>
          </View>
          <Pressable
            style={styles.settingRow}
            onPress={() => router.push("/(tabs)/cloud")}
          >
            <View style={styles.settingIcon}>
              <Cloud size={21} color={colors.primary} />
            </View>
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>المزامنة السحابية</Text>
              <Text style={styles.settingSubtitle}>مزامنة الموردين والمنتجات وبيانات المخزن مع Google</Text>
            </View>
          </Pressable>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

