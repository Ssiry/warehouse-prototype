import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, Linking, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useIdTokenAuthRequest } from "expo-auth-session/providers/google";
import { Cloud, CloudUpload, FileSpreadsheet, RefreshCw, ShieldCheck } from "lucide-react-native";
import { colors, fonts } from "../../src/theme";
import { useGoogleSync } from "../../src/sync/GoogleSyncProvider";

WebBrowser.maybeCompleteAuthSession();

type GoogleConfig = {
  appsScriptUrl?: string;
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
};
const googleConfig = (Constants.expoConfig?.extra?.googleSync || {}) as GoogleConfig;

export default function CloudSyncScreen() {
  const { idToken, setIdToken, clearIdToken, syncNow, syncing, online, lastResult, error } = useGoogleSync();
  const [message, setMessage] = useState("اربط حساب Google المشترك لبدء المزامنة.");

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
    void setIdToken(token);
    setMessage("تم ربط حساب Google المشترك. ستبدأ المزامنة تلقائيًا عند توفر الإنترنت.");
  }, [response, setIdToken]);

  const connectGoogle = async () => {
    if (!configured) {
      Alert.alert("إعداد Google غير مكتمل", "أضف رابط Apps Script ومعرّفات OAuth الثلاثة داخل app.json، ثم أعد تشغيل Expo.");
      return;
    }
    try {
      await promptAsync();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "تعذر فتح تسجيل الدخول.");
    }
  };

  const manualSync = async () => {
    const result = await syncNow();
    if (result) setMessage("اكتملت المزامنة بنجاح.");
    else if (!online) setMessage("لا يوجد اتصال بالإنترنت. ستتم المزامنة عند عودة الاتصال.");
  };

  const spreadsheetUrl = lastResult?.spreadsheetUrl || "";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}><Cloud size={30} color={colors.primary} /></View>
        <Text style={styles.title}>المزامنة السحابية</Text>
        <Text style={styles.subtitle}>
          جميع أجهزة المخزن تستخدم حساب Google واحدًا وتتبادل بيانات المنتجات والفواتير وحركات المخزون.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <ShieldCheck size={22} color={colors.success} />
          <Text style={styles.cardTitle}>حساب المخزن المشترك</Text>
        </View>
        <Text style={styles.body}>
          سجّل الدخول بنفس حساب Google على كل الأجهزة. لا تستخدم حسابات شخصية مختلفة.
        </Text>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: idToken ? colors.success : colors.warning }]} />
          <Text style={styles.statusText}>{idToken ? "حساب Google متصل" : "غير متصل"}</Text>
        </View>
        <Pressable
          disabled={!request || syncing}
          onPress={connectGoogle}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (!request || syncing) && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>{idToken ? "تغيير / إعادة ربط الحساب" : "ربط حساب Google"}</Text>
        </Pressable>
        {idToken && (
          <Pressable onPress={() => void clearIdToken()} style={styles.secondaryButton}>
            <Text style={styles.secondaryText}>فصل الحساب من هذا الجهاز</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <CloudUpload size={22} color={colors.primary} />
          <Text style={styles.cardTitle}>حالة المزامنة</Text>
        </View>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: online ? colors.success : colors.warning }]} />
          <Text style={styles.statusText}>{online ? "متصل بالإنترنت" : "غير متصل بالإنترنت"}</Text>
        </View>
        <Text style={styles.body}>
          تتم المزامنة تلقائيًا كل فترة عند وجود اتصال. تحفظ البيانات محليًا أولًا، وبعد تأكيد Google استلامها تُحذف من قائمة الانتظار فقط، ولا تُحذف من قاعدة بيانات الهاتف.
        </Text>
        <Pressable
          disabled={!idToken || syncing || !online}
          onPress={manualSync}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (!idToken || syncing || !online) && styles.disabled]}
        >
          {syncing ? <ActivityIndicator color="#FFFFFF" /> : <RefreshCw size={18} color="#FFFFFF" />}
          <Text style={styles.primaryButtonText}>{syncing ? "جاري المزامنة..." : "مزامنة الآن"}</Text>
        </Pressable>
        {!!error && <Text style={styles.errorText}>{error}</Text>}
        {!!message && <Text style={styles.message}>{message}</Text>}
        {!!lastResult && (
          <Text style={styles.successText}>
            آخر نتيجة: رفع {lastResult.uploaded} عملية، واستقبال {lastResult.downloaded} تحديث.
          </Text>
        )}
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
            رابط Apps Script ومعرّفات OAuth غير مضافة بعد. اتبع خطوات GOOGLE_SYNC_SETUP.md داخل المستودع.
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
  secondaryButton: { minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.muted, fontFamily: fonts.body, fontSize: 13 },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.45 },
  message: { color: colors.muted, fontFamily: fonts.body, fontSize: 12, lineHeight: 19 },
  successText: { color: colors.success, fontFamily: fonts.body, fontSize: 13 },
  errorText: { color: colors.danger, fontFamily: fonts.body, fontSize: 12, lineHeight: 19 },
  linkButton: { paddingVertical: 8 },
  linkText: { color: colors.primary, fontFamily: fonts.heading, fontSize: 14 },
  warningBox: { backgroundColor: colors.warning + "14", borderRadius: 14, padding: 14, gap: 6 },
  warningTitle: { color: colors.dark, fontFamily: fonts.heading, fontSize: 15 },
  warningText: { color: colors.muted, fontFamily: fonts.body, fontSize: 12, lineHeight: 20 },
});
