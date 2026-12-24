import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";

import { Shop, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatShopHours, isShopCurrentlyOpen } from "@/utils/shopUtils";

const RADIUS_OPTIONS = [1, 2, 3, 5, 10];

/** The shopkeeper's open/closed switch and delivery area. */
export default function ShopControls({ shop }: { shop: Shop }) {
  const colors = useColors();
  const { updateShop } = useApp();
  /** The change being saved, shown straight away and dropped if it fails. */
  const [saving, setSaving] = useState<{ isOpen?: boolean; deliveryRadiusKm?: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const isOpen = saving?.isOpen ?? shop.isOpen;
  const radius = saving?.deliveryRadiusKm ?? shop.deliveryRadiusKm;

  const save = async (changes: { isOpen?: boolean; deliveryRadiusKm?: number }) => {
    setSaving(changes);
    setFailed(false);
    try {
      await updateShop(shop.id, changes);
    } catch {
      setFailed(true);
    } finally {
      setSaving(null);
    }
  };

  const status = !isOpen
    ? "Customers cannot place orders until you open it."
    : isShopCurrentlyOpen({ ...shop, isOpen })
      ? `Customers can order now. Shop hours: ${formatShopHours(shop)}`
      : `Closed now because of your shop hours: ${formatShopHours(shop)}`;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>
            {isOpen ? "Taking orders" : "Not taking orders"}
          </Text>
          <Text style={[styles.text, { color: colors.mutedForeground }]}>{status}</Text>
        </View>
        <Switch
          value={isOpen}
          onValueChange={(next) => save({ isOpen: next })}
          disabled={saving !== null}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#fff"
          accessibilityLabel="Take orders"
        />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <Text style={[styles.title, { color: colors.foreground }]}>Home delivery up to</Text>
      <View style={styles.options}>
        {RADIUS_OPTIONS.map((km) => {
          const active = km === radius;
          return (
            <TouchableOpacity
              key={km}
              style={[
                styles.option,
                {
                  backgroundColor: active ? colors.primary : colors.background,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => save({ deliveryRadiusKm: km })}
              disabled={saving !== null || active}
              accessibilityLabel={`Deliver up to ${km} km`}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.optionText, { color: active ? "#fff" : colors.foreground }]}>{km} km</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {failed ? (
        <View style={styles.error} accessibilityRole="alert">
          <Feather name="alert-circle" size={16} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive }]}>
            Not saved. Check your internet and try again.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold" },
  text: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
  divider: { height: 1 },
  options: { flexDirection: "row", gap: 6 },
  option: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  optionText: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  error: { flexDirection: "row", alignItems: "center", gap: 8 },
  errorText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", fontWeight: "500" },
});
