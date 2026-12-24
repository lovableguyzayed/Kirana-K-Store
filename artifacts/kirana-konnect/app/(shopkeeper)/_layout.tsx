import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs, router } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { Feather } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import React, { useEffect, useMemo } from "react";
import { AppState, Platform, StyleSheet, View, useColorScheme } from "react-native";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { onOrderAlert, onOrderAlertTapped } from "@/utils/orderAlerts";

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="dashboard">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Dashboard</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders">
        <Icon sf={{ default: "list.bullet", selected: "list.bullet" }} />
        <Label>Orders</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inventory">
        <Icon sf={{ default: "cube", selected: "cube.fill" }} />
        <Label>Inventory</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout({ pendingCount }: { pendingCount: number }) {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={100} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
          ) : isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="chart.bar" tintColor={color} size={22} /> : <Feather name="bar-chart-2" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="list.bullet" tintColor={color} size={22} /> : <Feather name="list" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: "Inventory",
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="cube" tintColor={color} size={22} /> : <Feather name="package" size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}

export default function ShopkeeperLayout() {
  const { currentUser, orders, refreshOrders } = useApp();

  // Keep orders fresh on every shopkeeper tab: poll while the app is open and
  // check at once when it comes back to the foreground.
  useEffect(() => {
    const t = setInterval(refreshOrders, 15000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshOrders();
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [refreshOrders]);

  // A new-order alert shows the order at once instead of at the next poll;
  // tapping one opens the Orders tab.
  useEffect(() => onOrderAlert(refreshOrders), [refreshOrders]);
  useEffect(
    () =>
      onOrderAlertTapped(() => {
        refreshOrders();
        router.navigate("/(shopkeeper)/orders");
      }),
    [refreshOrders],
  );

  const shopId = currentUser?.shopId ?? "s1";
  const pendingCount = useMemo(
    () => orders.filter((o) => o.shopId === shopId && o.status === "pending").length,
    [orders, shopId]
  );

  useEffect(() => {
    if (currentUser !== null && currentUser?.role !== "shopkeeper") {
      router.replace("/login");
    }
  }, [currentUser]);

  if (isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout pendingCount={pendingCount} />;
}
