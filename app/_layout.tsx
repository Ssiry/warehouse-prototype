
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { useFonts } from "expo-font";
import { initializeDatabase } from "../src/db/database";
import { GoogleSyncProvider } from "../src/sync/GoogleSyncProvider";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Zein: require("../assets/fonts/alfont_com_zain-Regular-mob.ttf"),
    Moolhem: require("../assets/fonts/alfont_com_Molhim-2.ttf"),
    SaudiRTL: require("../assets/fonts/alfont_com_RTL-Saudi-Bold.ttf"),
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SQLiteProvider
      databaseName="warehouse.db"
      onInit={initializeDatabase}
    >
      <GoogleSyncProvider>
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
      </GoogleSyncProvider>
    </SQLiteProvider>
  );
}
