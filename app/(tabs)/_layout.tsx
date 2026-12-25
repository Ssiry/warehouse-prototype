
import { Tabs } from "expo-router";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ChartNoAxesCombined,
  ScanLine,
} from "lucide-react-native";
import { colors } from "../../src/theme";
import { SafeAreaView } from "react-native-safe-area-context";

export default function TabLayout() {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface }}
      edges={["bottom"]}
    >
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.teal,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: 60,
            paddingTop: 6,
            paddingBottom: 5,
            borderTopColor: colors.border,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "600",
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "الرئيسية",
            tabBarIcon: ({ color, size }) => (
              <LayoutDashboard color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="products"
          options={{
            title: "المنتجات",
            tabBarIcon: ({ color, size }) => (
              <Package color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="scan"
          options={{
            title: "مسح QR",
            tabBarIcon: ({ color, size }) => (
              <ScanLine color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="movements"
          options={{
            title: "الحركات",
            tabBarIcon: ({ color, size }) => (
              <ArrowLeftRight color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="reports"
          options={{
            title: "التقارير",
            tabBarIcon: ({ color, size }) => (
              <ChartNoAxesCombined color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </SafeAreaView>
  );
}
