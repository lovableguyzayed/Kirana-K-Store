import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

/** Tells a shopkeeper that orders could not be loaded, instead of showing none. */
export default function OrdersStaleBanner() {
  const colors = useColors();
  const { ordersLoadFailed, refreshOrders } = useApp();
  const [retrying, setRetrying] = useState(false);

  if (!ordersLoadFailed) return null;

  const retry = async () => {
    setRetrying(true);
    await refreshOrders();
    setRetrying(false);
  };

  return (
    <View
      style={[styles.box, { backgroundColor: colors.destructive + "12", borderColor: colors.destructive + "50" }]}
      accessibilityRole="alert"
    >
      <Feather name="wifi-off" size={18} color={colors.destructive} />
      <Text style={[styles.text, { color: colors.foreground }]}>
        Orders could not be loaded. New orders may be missing.
      </Text>
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: colors.destructive }]}
        onPress={retry}
        disabled={retrying}
        accessibilityLabel="Try loading orders again"
        accessibilityRole="button"
      >
        {retrying ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Try again</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
  text: { flex: 1, fontSize: 14, lineHeight: 19, fontFamily: "Inter_500Medium", fontWeight: "500" },
  btn: { minHeight: 40, minWidth: 84, paddingHorizontal: 12, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
});
