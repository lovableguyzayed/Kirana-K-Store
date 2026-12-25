import { Feather } from "@expo/vector-icons";
import {
  getDeletionRequest,
  requestDeletion,
  withdrawDeletionRequest,
} from "@workspace/api-client-react";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { confirm } from "@/utils/confirm";

/** Help, privacy and account deletion, for customers and shopkeepers. */
export default function AccountLinks() {
  const colors = useColors();
  const { currentUser } = useApp();
  const phone = currentUser?.phone;
  const isShopkeeper = currentUser?.role === "shopkeeper";
  /** When this account's deletion was asked for, if it was. */
  const [requestedAt, setRequestedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!phone) return; // not read from storage yet
      let cancelled = false;
      getDeletionRequest()
        .then((r) => {
          if (!cancelled) setRequestedAt(r.requestedAt);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [phone]),
  );

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setFailed(false);
    try {
      setRequestedAt(await action());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const askToDelete = () =>
    confirm({
      title: "Delete your account?",
      message: isShopkeeper
        ? "Your shop and its items will be removed from the app. We will contact you on your number first."
        : "Your number and address will be removed from your orders. We will contact you on your number first.",
      confirmLabel: "Ask to delete",
      cancelLabel: "Keep account",
      onConfirm: () => run(async () => (await requestDeletion()).requestedAt),
    });

  const keepAccount = () =>
    run(async () => {
      await withdrawDeletionRequest();
      return null;
    });

  const row = (icon: "help-circle" | "shield", label: string, path: "/help" | "/about") => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => router.push(path)}
      accessibilityLabel={label}
      accessibilityRole="button"
    >
      <Feather name={icon} size={18} color={colors.mutedForeground} />
      <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
  const divider = <View style={[styles.divider, { backgroundColor: colors.border }]} />;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {row("help-circle", "Help & Support", "/help")}
      {divider}
      {row("shield", "Privacy & About", "/about")}
      {divider}
      {requestedAt ? (
        <View style={styles.requested}>
          <Text style={[styles.requestedTitle, { color: colors.foreground }]}>
            You asked us to delete your account on{" "}
            {new Date(requestedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </Text>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            We will contact you on +91 {phone} and delete it within 30 days.
          </Text>
          <TouchableOpacity
            style={[styles.keepBtn, { borderColor: colors.primary }]}
            onPress={keepAccount}
            disabled={busy}
            accessibilityLabel="Keep my account"
            accessibilityRole="button"
          >
            <Text style={[styles.keepText, { color: colors.primary }]}>Keep my account</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.row}
          onPress={askToDelete}
          disabled={busy}
          accessibilityLabel="Delete my account"
          accessibilityRole="button"
        >
          <Feather name="user-x" size={18} color={colors.destructive} />
          <Text style={[styles.label, { color: colors.destructive }]}>Delete my account</Text>
        </TouchableOpacity>
      )}
      {failed ? (
        <Text style={[styles.note, { color: colors.destructive }]} accessibilityRole="alert">
          Not saved. Check your internet and try again.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  label: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  divider: { height: 1 },
  requested: { paddingVertical: 12, gap: 6 },
  requestedTitle: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold", lineHeight: 21 },
  note: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20, paddingBottom: 6 },
  keepBtn: { minHeight: 44, borderWidth: 1.5, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  keepText: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
