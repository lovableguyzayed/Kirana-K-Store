import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { SavedAddress, addressIcon } from "@/hooks/useSavedAddresses";
import { useColors } from "@/hooks/useColors";
import { describePlace, locateMe } from "@/utils/locationUtils";

const LABELS = ["Home", "Work", "Other"];
const MIN_LENGTH = 10;

interface AddressFormProps {
  initial?: SavedAddress;
  submitLabel: string;
  onSubmit: (fields: Omit<SavedAddress, "id">) => void;
  onCancel?: () => void;
}

export default function AddressForm({ initial, submitLabel, onSubmit, onCancel }: AddressFormProps) {
  const colors = useColors();
  const [label, setLabel] = useState(initial?.label ?? "Home");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [location, setLocation] = useState(initial?.location);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const fillFromLocation = async () => {
    setLocating(true);
    setMessage(null);
    const result = await locateMe();
    if (result.location) {
      setLocation(result.location);
      const { lat, lng } = result.location;
      const line = address.trim() ? null : await describePlace(lat, lng).catch(() => null);
      if (line) {
        setAddress(line);
        setMessage("Please check this and add your house number.");
      }
    } else {
      setMessage(`${result.problem} You can also type your address.`);
    }
    setLocating(false);
  };

  const submit = () => {
    const value = address.trim();
    if (value.length < MIN_LENGTH) {
      setMessage("Enter your full address: house number, street and area.");
      return;
    }
    onSubmit({ label, address: value, location });
  };

  return (
    <View style={[styles.box, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.labels}>
        {LABELS.map((l) => {
          const active = label === l;
          return (
            <TouchableOpacity
              key={l}
              style={[
                styles.labelChip,
                {
                  backgroundColor: active ? colors.primary : colors.background,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setLabel(l)}
              accessibilityLabel={`Address type ${l}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Feather name={addressIcon(l)} size={14} color={active ? "#fff" : colors.mutedForeground} />
              <Text style={[styles.labelText, { color: active ? "#fff" : colors.foreground }]}>{l}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TextInput
        style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
        placeholder="House no., street, area, landmark"
        placeholderTextColor={colors.mutedForeground}
        value={address}
        onChangeText={(v) => {
          setAddress(v);
          setMessage(null);
        }}
        multiline
        maxLength={200}
        accessibilityLabel="Delivery address"
      />

      {location ? (
        <View style={styles.locationBtn}>
          <Feather name="check-circle" size={16} color={colors.primary} />
          <Text style={[styles.locationText, { color: colors.primary, flex: 1 }]}>Location added</Text>
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={() => setLocation(undefined)}
            accessibilityLabel="Remove location"
            accessibilityRole="button"
          >
            <Text style={[styles.locationText, { color: colors.mutedForeground }]}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.locationBtn}
          onPress={fillFromLocation}
          disabled={locating}
          accessibilityLabel="Use my current location"
          accessibilityRole="button"
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather name="crosshair" size={16} color={colors.primary} />
          )}
          <Text style={[styles.locationText, { color: colors.primary }]}>Use my current location</Text>
        </TouchableOpacity>
      )}

      {message ? <Text style={[styles.message, { color: colors.destructive }]}>{message}</Text> : null}

      <View style={styles.actions}>
        {onCancel ? (
          <TouchableOpacity
            style={[styles.btn, { borderColor: colors.border, borderWidth: 1 }]}
            onPress={onCancel}
            accessibilityLabel="Cancel address"
            accessibilityRole="button"
          >
            <Text style={[styles.btnText, { color: colors.foreground }]}>Cancel</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary }]}
          onPress={submit}
          accessibilityLabel={submitLabel}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, { color: "#fff" }]}>{submitLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 12 },
  labels: { flexDirection: "row", gap: 8 },
  labelChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  labelText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  input: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
  locationBtn: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  locationText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  removeBtn: { minHeight: 44, paddingHorizontal: 8, justifyContent: "center" },
  message: { fontSize: 14, lineHeight: 20, fontFamily: "Inter_500Medium", fontWeight: "500" },
  actions: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
});
