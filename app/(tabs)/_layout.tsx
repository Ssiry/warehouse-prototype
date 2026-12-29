
import { Tabs } from "expo-router";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  ArrowLeftRight,
  ScanLine,
  Receipt,
  Settings,
  Cloud,
  Truck,
} from "lucide-react-native";
import { colors, fonts, typography } from "../../src/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { View } from "react-native";
import { useCartStore } from "../../src/store/cart";
import styles from "../../src/styles/app-tabs-tabs-layout.styles";



export default function TabLayout() {
  const cartCount = useCartStore((state) =>
    state.cart.reduce((sum, item) => sum + item.quantity, 0)
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface }}
      edges={["bottom"]}
    >
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarAllowFontScaling: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: 72,
            paddingTop: 7,
            paddingBottom: 8,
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
          name="cart"
          options={{
            title: "السلة",
            tabBarAccessibilityLabel:
              cartCount > 0 ? `السلة، ${cartCount} قطعة` : "السلة",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={styles.cartIcon}>
                <ShoppingBag
                  color={color}
                  size={size}
                  strokeWidth={focused ? 2.5 : 2}
                />
                {cartCount > 0 && <View style={styles.cartDot} />}
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="scan"
          options={{
            title: "مسح QR",
            href: null,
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
            href: null,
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
            href: null,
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
            href: null,
            tabBarIcon: ({ color, size, focused }) => (
              <Cloud color={color} size={size} strokeWidth={focused ? 2.5 : 2} />
            ),
          }}
        />
        <Tabs.Screen
          name="suppliers"
          options={{
            title: "الموردين",
            href: null,
            tabBarIcon: ({ color, size, focused }) => (
              <Truck color={color} size={size} strokeWidth={focused ? 2.5 : 2} />
            ),
          }}
        />

        <Tabs.Screen
          name="settings"
          options={{
            title: "المزيد",
            tabBarIcon: ({ color, size, focused }) => (
              <Settings color={color} size={size} strokeWidth={focused ? 2.5 : 2} />
            ),
          }}
        />
      </Tabs>
    </SafeAreaView>
  );
}
