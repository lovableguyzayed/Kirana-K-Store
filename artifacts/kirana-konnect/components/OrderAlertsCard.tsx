import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { OrderAlertStatus, setUpOrderAlerts } from "@/utils/orderAlerts";

const PROBLEMS = {
  off: {
    title: "Order alerts are off",
    text: "This phone will not ring when a new order comes.",
    button: "Turn on",
  },
  blocked: {
    title: "Order alerts are off",
    text: "Allow notifications for Kirana Konnect in your phone's settings.",
    button: "Open settings",
  },
  failed: {
    title: "Order alerts are not working",
    text: "This phone could not be connected. Check your internet and try again.",
    button: "Try again",
  },
};

/** Sets up new-order alerts on this phone and shows whether they work. */
export default function OrderAlertsCard() {
  const colors = useColors();
  const [status, setStatus] = useState<OrderAlertStatus | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const check = (ask: "if-new" | "never") =>
      setUpOrderAlerts(ask).then((next) => {
        if (active) setStatus(next);
      });
    check("if-new");
    // Permission may have been changed in the phone's settings meanwhile.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check("never");
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  if (status === null || status === "unsupported") return null;

  if (status === "on") {
    return (
      <View style={styles.onRow}>
        <Feather name="bell" size={16} color={colors.primary} />
        <Text style={[styles.text, { color: colors.mutedForeground, flex: 1 }]}>
          This phone rings for every new order
        </Text>
      </View>
    );
  }

  const problem = PROBLEMS[status];
  const fix = async () => {
    if (status === "blocked") {
      Linking.openSettings();
      return;
    }
    setBusy(true);
    setStatus(await setUpOrderAlerts("always"));
    setBusy(false);
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.destructive + "10", borderColor: colors.destructive + "50" }]}
      accessibilityRole="alert"
    >
      <Feather name="bell-off" size={20} color={colors.destructive} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>{problem.title}</Text>
        <Text style={[styles.text, { color: colors.foreground }]}>{problem.text}</Text>
      </View>
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: colors.destructive }]}
        onPress={fix}
        disabled={busy}
        accessibilityLabel={`${problem.button}: order alerts`}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>{problem.button}</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  onRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  title: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  text: { fontSize: 13, lineHeight: 19, fontFamily: "Inter_400Regular" },
  btn: { minHeight: 44, minWidth: 84, paddingHorizontal: 12, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
});
