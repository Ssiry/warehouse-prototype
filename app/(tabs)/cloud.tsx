import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, Linking, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useIdTokenAuthRequest } from "expo-auth-session/providers/google";
import { Cloud, CloudUpload, FileSpreadsheet, RefreshCw, ShieldCheck } from "lucide-react-native";
import { colors, fonts } from "../../src/theme";
import { syncWarehouseWithGoogle } from "../../src/sync/googleSync";

WebBrowser.maybeCompleteAuthSession();

type GoogleConfig = {
  appsScriptUrl?: string;
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
};
const googleConfig = (Constants.expoConfig?.extra?.googleSync || {}) as GoogleConfig;

export default function CloudSyncScreen() {
  const db = useSQLiteContext();
  const [idToken, setIdToken] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("اربط حساب Google المشترك لبدء المزامنة.");
  const [spreadsheetUrl, setSpreadsheetUrl] = useState("");
  const [lastResult, setLastResult] = useState("");

  const configured = Boolean(
    googleConfig.appsScriptUrl && googleConfig.webClientId &&
    googleConfig.iosClientId && googleConfig.androidClientId
  );

  const [request, response, promptAsync] = useIdTokenAuthRequest({
    webClientId: googleConfig.webClientId || "not-configured.apps.googleusercontent.com",
    iosClientId: googleConfig.iosClientId || "not-configured.apps.googleusercontent.com",
    androidClientId: googleConfig.androidClientId || "not-configured.apps.googleusercontent.com",
    scopes: ["openid", "email", "profile"],
    extraParams: { prompt: "select_account" },
  });

  useEffect(() => {
    if (response?.type !== "success") return;
    const token = response.params?.id_token || response.authentication?.idToken;
    if (!token) {
      setMessage("لم يرجع Google رمز تسجيل الدخول. حاول مرة أخرى.");
      return;
    }
    setIdToken(token);
    setAccountEmail(response.params?.email || "حساب Google متصل");
    setMessage("تم تسجيل الدخول. يمكنك بدء المزامنة.");
  }, [response]);

  const connectGoogle = async () => {
    if (!configured) {
      Alert.alert("إعداد Google غير مكتمل", "أضف رابط Apps Script ومعرّفات OAuth الثلاثة داخل app.json، ثم أعد تشغيل Expo.");
      return;
    }
    try {
      await promptAsync();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر فتح تسجيل الدخول.");
    }
  };

  const syncNow = async () => {
    if (!idToken) {
      Alert.alert("تسجيل الدخول مطلوب", "اربط حساب Google المشترك أولاً.");
      return;
    }
    setBusy(true);
    setMessage("جاري مزامنة البيانات...");
    setLastResult("");
    try {
      const result = await syncWarehouseWithGoogle(db, idToken);
      setSpreadsheetUrl(result.spreadsheetUrl);
      setLastResult("تم رفع " + result.uploaded + " عملية واستقبال " + result.downloaded + " تحديث.");
      setMessage("المزامنة اكتملت بنجاح.");
    } catch (error) {
      const errorText = error instanceof Error ? error.message : "حدث خطأ أثناء المزامنة.";
      setMessage(errorText);
      if (/expired|invalid|sign-in|token/i.test(errorText)) setIdToken("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}><Cloud size={30} color={colors.primary} /></View>
        <Text style={styles.title}>المزامنة السحابية</Text>
        <Text style={styles.subtitle}>
          اربط جميع أجهزة المخزن بحساب Google واحد لمشاركة المنتجات والفواتير وحركات المخزون.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <ShieldCheck size={22} color={colors.success} />
          <Text style={styles.cardTitle}>حساب المخزن المشترك</Text>
        </View>
        <Text style={styles.body}>
          يجب تسجيل الدخول بنفس حساب Google على كل الأجهزة. لا تستخدم حسابات شخصية مختلفة.
        </Text>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: idToken ? colors.success : colors.warning }]} />
          <Text style={styles.statusText}>{idToken ? accountEmail : "غير متصل"}</Text>
        </View>
        <Pressable
          disabled={!request || busy}
          onPress={connectGoogle}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (!request || busy) && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>{idToken ? "تسجيل الدخول مرة أخرى" : "ربط حساب Google"}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <CloudUpload size={22} color={colors.primary} />
          <Text style={styles.cardTitle}>مزامنة البيانات</Text>
        </View>
        <Text style={styles.body}>
          تُحفظ التغييرات محليًا أولاً. بعد تأكيد Google استلام العملية، تُحذف من قائمة الانتظار فقط، ولا تُحذف المنتجات أو الفواتير من الهاتف.
        </Text>
        <Pressable
          disabled={!idToken || busy}
          onPress={syncNow}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (!idToken || busy) && styles.disabled]}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <RefreshCw size={18} color="#FFFFFF" />}
          <Text style={styles.primaryButtonText}>{busy ? "جاري المزامنة..." : "مزامنة الآن"}</Text>
        </Pressable>
        <Text style={styles.message}>{message}</Text>
        {!!lastResult && <Text style={styles.successText}>{lastResult}</Text>}
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <FileSpreadsheet size={22} color={colors.success} />
          <Text style={styles.cardTitle}>ملف Google Sheets</Text>
        </View>
        <Text style={styles.body}>
          سيُنشأ ملف المخزن تلقائيًا في حساب Google المشترك عند أول مزامنة.
        </Text>
        {!!spreadsheetUrl && (
          <Pressable onPress={() => Linking.openURL(spreadsheetUrl)} style={styles.linkButton}>
            <Text style={styles.linkText}>فتح ملف بيانات المخزن</Text>
          </Pressable>
        )}
      </View>

      {!configured && (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>يلزم إعداد Google مرة واحدة</Text>
          <Text style={styles.warningText}>
            رابط Apps Script ومعرّفات OAuth غير مضافة بعد. ستجد خطوات الإعداد في ملف GOOGLE_SYNC_SETUP.md داخل المستودع.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, paddingBottom: 36, gap: 14 },
  hero: { alignItems: "center", paddingVertical: 18, gap: 8 },
  heroIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.orangeSoft, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.heading, color: colors.dark, fontSize: 25 },
  subtitle: { fontFamily: fonts.body, color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: "center" },
  card: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  cardTitle: { fontFamily: fonts.heading, color: colors.dark, fontSize: 18 },
  body: { fontFamily: fonts.body, color: colors.muted, fontSize: 13, lineHeight: 21 },
  status: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  dot: { width: 9, height: 9, borderRadius: 9 },
  statusText: { color: colors.dark, fontFamily: fonts.body, fontSize: 13 },
  primaryButton: { minHeight: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9, paddingHorizontal: 14 },
  primaryButtonText: { color: "#FFFFFF", fontFamily: fonts.heading, fontSize: 15 },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.45 },
  message: { color: colors.muted, fontFamily: fonts.body, fontSize: 12, lineHeight: 19 },
  successText: { color: colors.success, fontFamily: fonts.body, fontSize: 13 },
  linkButton: { paddingVertical: 8 },
  linkText: { color: colors.primary, fontFamily: fonts.heading, fontSize: 14 },
  warningBox: { backgroundColor: colors.warning + "14", borderRadius: 14, padding: 14, gap: 6 },
  warningTitle: { color: colors.dark, fontFamily: fonts.heading, fontSize: 15 },
  warningText: { color: colors.muted, fontFamily: fonts.body, fontSize: 12, lineHeight: 20 },
});
