import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import EmptyState from "@/components/ui/EmptyState";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

/** Stands in for shop content while the catalog is loading or unreachable. */
export default function CatalogStatus() {
  const colors = useColors();
  const { catalogStatus, reloadCatalog } = useApp();

  if (catalogStatus === "ready") return null;
  if (catalogStatus === "error") {
    return (
      <EmptyState
        icon="wifi-off"
        title="Shops could not be loaded"
        subtitle="Check your internet connection and try again."
        ctaLabel="Try again"
        onCta={reloadCatalog}
      />
    );
  }
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.text, { color: colors.mutedForeground }]}>Loading shops…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 40 },
  text: { fontSize: 14, fontFamily: "Inter_400Regular" },
});
