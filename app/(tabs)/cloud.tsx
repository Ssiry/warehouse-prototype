import styles from "../../src/styles/app-tabs-cloud.styles";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { Alert } from "../../src/components/AppAlert";
import { Header } from "../../src/ui";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useIdTokenAuthRequest } from "expo-auth-session/providers/google";
import {
  Cloud,
  CloudUpload,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
} from "lucide-react-native";
import { colors } from "../../src/theme";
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
  const {
    idToken,
    setIdToken,
    clearIdToken,
    syncNow,
    syncing,
    online,
    lastResult,
    error,
    syncMode,
    setSyncMode,
  } = useGoogleSync();

  const [message, setMessage] = useState("اربط حساب Google المشترك لبدء المزامنة.");

  const configured = Boolean(
    googleConfig.appsScriptUrl &&
      googleConfig.webClientId &&
      googleConfig.iosClientId &&
      googleConfig.androidClientId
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
    setMessage("تم ربط حساب Google المشترك. اضغط مزامنة الآن عند رغبتك في تبادل البيانات.");
  }, [response, setIdToken]);

  const connectGoogle = async () => {
    if (!configured) {
      Alert.alert(
        "إعداد Google غير مكتمل",
        "أضف رابط Apps Script ومعرّفات OAuth الثلاثة داخل app.json، ثم أعد تشغيل Expo."
      );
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
    if (result) {
      setMessage("اكتملت المزامنة بنجاح.");
    } else if (!online) {
      setMessage("لا يوجد اتصال بالإنترنت. بياناتك محفوظة على هذا الجهاز.");
    }
  };

  useEffect(() => {
    if (syncMode === "auto" && lastResult && !syncing) {
      setMessage("اكتملت المزامنة التلقائية.");
    }
  }, [lastResult, syncing, syncMode]);

  useEffect(() => {
    if (syncMode === "auto" && error) setMessage("تعذرت المزامنة التلقائية. " + error);
  }, [error, syncMode]);

  const spreadsheetUrl = lastResult?.spreadsheetUrl || "";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Header
        eyebrow="إدارة التطبيق"
        title="المزامنة السحابية"
        subtitle="تبادل بيانات الموردين والمنتجات والفواتير بين أجهزة المخزن."
        icon={<Cloud size={25} color={colors.primary} />}
      />

      <View style={styles.card}>
        <View style={styles.row}>
          <ShieldCheck size={22} color={colors.success} />
          <Text style={styles.cardTitle}>حساب المخزن المشترك</Text>
        </View>

        <Text style={styles.body}>
          سجّل الدخول بنفس حساب Google على كل الأجهزة. لا تستخدم حسابات شخصية مختلفة.
        </Text>

        <View style={styles.status}>
          <View
            style={[
              styles.dot,
              { backgroundColor: idToken ? colors.success : colors.warning },
            ]}
          />
          <Text style={styles.statusText}>
            {idToken ? "حساب Google متصل" : "غير متصل"}
          </Text>
        </View>

        <Pressable
          disabled={!request || syncing}
          onPress={connectGoogle}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
            (!request || syncing) && styles.disabled,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {idToken ? "تغيير / إعادة ربط الحساب" : "ربط حساب Google"}
          </Text>
        </Pressable>

        {idToken ? (
          <Pressable
            onPress={() => void clearIdToken()}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryText}>فصل الحساب من هذا الجهاز</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={[styles.row, { justifyContent: "space-between", alignItems: "center" }]}>
          <View style={[styles.row, { alignItems: "center" }]}>
            <CloudUpload size={22} color={colors.primary} />
            <Text style={styles.cardTitle}>حالة المزامنة</Text>
          </View>
          <View style={[styles.row, { alignItems: "center", gap: 8 }]}>
            <Text style={styles.statusText}>تلقائية</Text>
            <Switch
              value={syncMode === "auto"}
              onValueChange={(enabled) => void setSyncMode(enabled ? "auto" : "manual")}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.border}
              accessibilityLabel="تفعيل المزامنة التلقائية"
            />
          </View>
        </View>

        <View style={styles.status}>
          <View
            style={[
              styles.dot,
              { backgroundColor: online ? colors.success : colors.warning },
            ]}
          />
          <Text style={styles.statusText}>
            {online ? "متصل بالإنترنت" : "غير متصل بالإنترنت"}
          </Text>
        </View>

        <Text style={styles.body}>
          {syncMode === "auto" ? "المزامنة التلقائية مفعّلة: تتم عند توفر الإنترنت وكل 20 ثانية أثناء فتح التطبيق." : "المزامنة اليدوية مفعّلة: اضغط الزر لرفع التغييرات وتنزيل تحديثات الأجهزة الأخرى."} تحفظ البيانات محليًا أولًا،
          وبعد تأكيد Google استلامها تُحذف من قائمة الانتظار فقط، ولا تُحذف من قاعدة
          بيانات الهاتف.
        </Text>

        <Pressable
          disabled={!idToken || syncing || !online}
          onPress={manualSync}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
            (!idToken || syncing || !online) && styles.disabled,
          ]}
        >
          {syncing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <RefreshCw size={18} color="#FFFFFF" />
          )}
          <Text style={styles.primaryButtonText}>
            {syncing ? "جاري المزامنة..." : "مزامنة الآن"}
          </Text>
        </Pressable>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}

        {lastResult ? (
          <Text style={styles.successText}>
            آخر نتيجة: رفع {lastResult.uploaded} عملية، واستقبال {lastResult.downloaded} تحديث.
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <FileSpreadsheet size={22} color={colors.success} />
          <Text style={styles.cardTitle}>ملف Google Sheets</Text>
        </View>

        <Text style={styles.body}>
          سيُنشأ ملف المخزن تلقائيًا في حساب Google المشترك عند أول مزامنة، ويتضمن
          ورقة مستقلة للموردين.
        </Text>

        {spreadsheetUrl ? (
          <Pressable
            onPress={() => void Linking.openURL(spreadsheetUrl)}
            style={styles.linkButton}
          >
            <Text style={styles.linkText}>فتح ملف بيانات المخزن</Text>
          </Pressable>
        ) : null}
      </View>

      {!configured ? (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>يلزم إعداد Google مرة واحدة</Text>
          <Text style={styles.warningText}>
            رابط Apps Script ومعرّفات OAuth غير مضافة بعد. اتبع خطوات
            GOOGLE_SYNC_SETUP.md داخل المستودع.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
