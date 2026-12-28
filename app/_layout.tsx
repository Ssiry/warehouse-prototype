import styles from "../src/styles/app-_layout.styles";
import { Stack } from "expo-router";
import { I18nManager, Platform, View } from "react-native";
import { SQLiteProvider } from "expo-sqlite";
import { useFonts } from "expo-font";
import { initializeDatabase } from "../src/db/database";
import { GoogleSyncProvider } from "../src/sync/GoogleSyncProvider";
import QuickActions from "../src/components/QuickActions";
import BrandSplash from "../src/components/BrandSplash";
import { AppAlertPresenter } from "../src/components/AppAlert";

export default function RootLayout() {
  if (!I18nManager.isRTL) {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }
  const [fontsLoaded] = useFonts({
    Zein: require("../assets/fonts/alfont_com_zain-Regular-mob.ttf"),
    Moolhem: require("../assets/fonts/alfont_com_Molhim-2.ttf"),
    SaudiRTL: require("../assets/fonts/alfont_com_RTL-Saudi-Bold.ttf"),
  });

  if (!fontsLoaded) {
    return <BrandSplash />;
  }

  return (
    <SQLiteProvider
      databaseName="warehouse.db"
      onInit={initializeDatabase}
    >
      <GoogleSyncProvider>
        <View style={styles.canvas}>
          <View
            style={[
              styles.appFrame,
              Platform.OS === "web" && styles.webAppFrame,
            ]}
          >
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="product-form"
                options={{ presentation: "modal" }}
              />
              <Stack.Screen
                name="product-details"
                options={{ presentation: "card" }}
              />
              <Stack.Screen
                name="movement-form"
                options={{ presentation: "modal" }}
              />
              <Stack.Screen
                name="sale-cart"
                options={{ presentation: "modal" }}
              />
            </Stack>
            <QuickActions />
            <AppAlertPresenter />
          </View>
        </View>
      </GoogleSyncProvider>
    </SQLiteProvider>
  );
}

