
import { Tabs } from "expo-router";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ChartNoAxesCombined,
  ScanLine,
  Receipt,
  Cloud,
} from "lucide-react-native";
import { colors, fonts, typography } from "../../src/theme";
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
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: 66,
            paddingTop: 8,
            paddingBottom: 5,
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            elevation: 0,
          },
          tabBarLabelStyle: {
            fontFamily: fonts.body,
            fontSize: typography.caption,
            marginTop: 3,
          },
          tabBarItemStyle: {
            paddingVertical: 2,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "الرئيسية",
            tabBarIcon: ({ color, size, focused }) => (
              <LayoutDashboard
                color={color}
                size={size}
                strokeWidth={focused ? 2.5 : 2}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="products"
          options={{
            title: "المنتجات",
            tabBarIcon: ({ color, size, focused }) => (
              <Package
                color={color}
                size={size}
                strokeWidth={focused ? 2.5 : 2}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="scan"
          options={{
            title: "مسح QR",
            tabBarIcon: ({ color, size, focused }) => (
              <ScanLine
                color={color}
                size={size}
                strokeWidth={focused ? 2.5 : 2}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="movements"
          options={{
            title: "الحركات",
            tabBarIcon: ({ color, size, focused }) => (
              <ArrowLeftRight
                color={color}
                size={size}
                strokeWidth={focused ? 2.5 : 2}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="reports"
          options={{
            title: "التقارير",
            tabBarIcon: ({ color, size, focused }) => (
              <ChartNoAxesCombined
                color={color}
                size={size}
                strokeWidth={focused ? 2.5 : 2}
              />
            ),
          }}
        />
      
        <Tabs.Screen
          name="sales"
          options={{
            title: "المبيعات",
            tabBarIcon: ({ color, size }) => (
              <Receipt color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="cloud"
          options={{
            title: "Google",
            tabBarIcon: ({ color, size, focused }) => (
              <Cloud color={color} size={size} strokeWidth={focused ? 2.5 : 2} />
            ),
          }}
        />
      </Tabs>
    </SafeAreaView>
  );
}
