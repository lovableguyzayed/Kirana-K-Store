import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { PRIVACY_URL } from "@/utils/api";

/** In short; the full policy is the web page behind the button. */
const PRIVACY_POINTS = [
  "We store your mobile number and your orders. For home delivery also the address and its distance from the shop.",
  "The shop you order from sees your number, order and address, so that it can deliver.",
  "Your saved addresses stay on this phone.",
  "We do not sell your information. The app has no ads and no tracking.",
  "You can ask us to delete your account at the bottom of your Profile or Dashboard.",
];

export default function AboutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + (Platform.OS === "web" ? 34 : 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>Privacy & About</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: bottomPad + 24 }}>
        <View style={[styles.appCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "25" }]}>
          <View style={[styles.appIcon, { backgroundColor: colors.primary }]}>
            <Image
              source={require("../assets/images/icon.png")}
              style={styles.appIconImg}
              resizeMode="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.appName, { color: colors.foreground }]}>Kirana Konnect</Text>
            <Text style={[styles.appVersion, { color: colors.mutedForeground }]}>Version 1.0.0</Text>
            <Text style={[styles.appTagline, { color: colors.mutedForeground }]}>
              Your neighbourhood store, delivered to your door
            </Text>
          </View>
        </View>

        <View style={[styles.missionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Our Mission</Text>
          <Text style={[styles.missionText, { color: colors.mutedForeground }]}>
            Kirana Konnect exists to digitise India's 12 million kirana stores and give every neighbourhood
            grocer a modern digital presence — without complexity or cost. We believe local commerce
            is the backbone of India, and technology should strengthen that, not replace it.
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground, paddingHorizontal: 4 }]}>Privacy Policy</Text>

        <View style={[styles.privacyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {PRIVACY_POINTS.map((point) => (
            <View key={point} style={styles.point}>
              <Feather name="check" size={16} color={colors.primary} style={styles.pointIcon} />
              <Text style={[styles.pointText, { color: colors.foreground }]}>{point}</Text>
            </View>
          ))}
          <TouchableOpacity
            style={[styles.policyBtn, { backgroundColor: colors.primary }]}
            onPress={() => Linking.openURL(PRIVACY_URL)}
            accessibilityLabel="Read the full privacy policy"
            accessibilityRole="link"
          >
            <Text style={styles.policyBtnText}>Read the full policy</Text>
            <Feather name="external-link" size={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <Text style={[styles.copyright, { color: colors.mutedForeground }]}>
          © 2026 Kirana Konnect · Made with ❤️ in India
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  appCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  appIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  appIconImg: { width: 56, height: 56, borderRadius: 14 },
  appName: { fontSize: 17, fontWeight: "700", fontFamily: "Inter_700Bold" },
  appVersion: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  appTagline: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 4, lineHeight: 17 },
  missionCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold" },
  missionText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 21 },
  privacyCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 12 },
  point: { flexDirection: "row", gap: 10 },
  pointIcon: { marginTop: 3 },
  pointText: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 22 },
  policyBtn: {
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  policyBtnText: { color: "#fff", fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  copyright: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", paddingBottom: 8 },
});
