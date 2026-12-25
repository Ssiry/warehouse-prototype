
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { initializeDatabase } from "../src/db/database";

export default function RootLayout() {
  return (
    <SQLiteProvider
      databaseName="warehouse.db"
      onInit={initializeDatabase}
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
      </Stack>
    </SQLiteProvider>
  );
}
