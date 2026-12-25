import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { CartItem, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { maxQuantity } from "@/utils/orderUtils";

/** Plus and minus for an item in the cart, limited to what the shop has. */
export default function QtyControl({ item }: { item: CartItem }) {
  const colors = useColors();
  const { getProductById, updateQuantity } = useApp();
  const product = getProductById(item.id);
  const max = product ? maxQuantity(product, item.selectedWeight) : Infinity;
  const atMax = item.quantity >= max;

  const change = (quantity: number) => {
    updateQuantity(item.id, quantity);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.control, { borderColor: colors.primary }]}>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => change(item.quantity - 1)}
          accessibilityLabel="Decrease quantity"
          accessibilityRole="button"
        >
          <Feather name="minus" size={14} color={colors.primary} />
        </TouchableOpacity>
        <Text style={[styles.qty, { color: colors.primary }]}>{item.quantity}</Text>
        <TouchableOpacity
          style={[styles.btn, atMax && styles.disabled]}
          onPress={() => change(item.quantity + 1)}
          disabled={atMax}
          accessibilityLabel="Increase quantity"
          accessibilityRole="button"
        >
          <Feather name="plus" size={14} color={colors.primary} />
        </TouchableOpacity>
      </View>
      {atMax ? (
        <Text
          style={[styles.limit, { color: item.quantity > max ? colors.destructive : colors.mutedForeground }]}
        >
          {max > 0 ? `Only ${max} left` : "Out of stock"}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 2 },
  control: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: 10, overflow: "hidden" },
  btn: { paddingHorizontal: 11, paddingVertical: 10 },
  disabled: { opacity: 0.3 },
  qty: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold", minWidth: 20, textAlign: "center" },
  limit: { fontSize: 12, fontFamily: "Inter_500Medium", fontWeight: "500" },
});
