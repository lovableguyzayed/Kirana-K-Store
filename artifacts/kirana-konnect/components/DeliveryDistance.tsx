import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { LatLng, Shop } from "@/context/AppContext";
import { SavedAddress } from "@/hooks/useSavedAddresses";
import { useColors } from "@/hooks/useColors";
import { locateMe } from "@/utils/locationUtils";
import { deliveryCheck, formatDistance } from "@/utils/shopUtils";

interface DeliveryDistanceProps {
  shop: Shop;
  address: SavedAddress;
  /** Called with the phone's position when the customer adds it to the address. */
  onLocated: (location: LatLng) => void;
}

/** Tells the customer whether the shop delivers to the chosen address. */
export default function DeliveryDistance({ shop, address, onLocated }: DeliveryDistanceProps) {
  const colors = useColors();
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (shop.deliveryRadiusKm === undefined) return null;
  const check = deliveryCheck(shop, address.location);

  if (check) {
    const color = check.tooFar ? colors.destructive : colors.primary;
    return (
      <View style={styles.row}>
        <Feather name={check.tooFar ? "alert-circle" : "check"} size={16} color={color} />
        <Text style={[styles.text, { color }]}>
          {check.tooFar
            ? `This address is ${formatDistance(check.km)} away. ${shop.name} delivers up to ${shop.deliveryRadiusKm} km. Choose another address, or go back and select Pickup.`
            : `${formatDistance(check.km)} from ${shop.name}`}
        </Text>
      </View>
    );
  }

  const locate = async () => {
    setLocating(true);
    setProblem(null);
    const result = await locateMe();
    setLocating(false);
    if (result.location) onLocated(result.location);
    else setProblem(result.problem);
  };

  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.note, { color: colors.mutedForeground }]}>
        {shop.name} delivers up to {shop.deliveryRadiusKm} km. The distance to this address is not known, so the shop
        may refuse the order if it is too far.
      </Text>
      <TouchableOpacity
        style={styles.btn}
        onPress={locate}
        disabled={locating}
        accessibilityLabel="I am at this address now"
        accessibilityRole="button"
      >
        {locating ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Feather name="crosshair" size={16} color={colors.primary} />
        )}
        <Text style={[styles.btnText, { color: colors.primary }]}>I am at this address now. Check distance</Text>
      </TouchableOpacity>
      {problem ? <Text style={[styles.note, { color: colors.destructive }]}>{problem}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  text: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: "500", fontFamily: "Inter_500Medium" },
  note: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
  btn: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  btnText: { flex: 1, fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
