import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiError } from "@workspace/api-client-react";

import AddressForm from "@/components/AddressForm";
import DeliveryDistance from "@/components/DeliveryDistance";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { addressIcon, useSavedAddresses } from "@/hooks/useSavedAddresses";
import { formatRupees, paymentLabel } from "@/utils/orderUtils";
import { deliveryCheck, isShopCurrentlyOpen } from "@/utils/shopUtils";

function describeOrderError(err: unknown): string {
  if (!(err instanceof ApiError)) {
    // No reply: the order may or may not have reached the server.
    return "No reply from the server. Check your internet, then look in My Orders before ordering again.";
  }
  if (err.status === 409) {
    // Closed, too far to deliver or out of stock: the server says which.
    const message = (err.data as { message?: string } | null)?.message;
    if (message) return message;
  }
  if (err.status === 404) {
    return "The shop or something in your cart is no longer available. Please check your cart.";
  }
  return "Your order was not placed. Your cart is safe. Please try again.";
}

export default function CheckoutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { cart, cartTotal, cartShopId, deliveryMode, placeOrder, shops, refreshShops, refreshProducts } = useApp();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + (Platform.OS === "web" ? 34 : 0);

  const { addresses, loaded, saveAddress, markAddressUsed } = useSavedAddresses();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const selectedAddress = addresses.find((a) => a.id === selectedId) ?? addresses[0];
  const showAddressForm = loaded && (adding || addresses.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "upi">("cod");
  const [placing, setPlacing] = useState(false);

  // The shop being ordered from is the one the cart items belong to.
  const shop = shops.find((s) => s.id === cartShopId);
  const deliveryFee = deliveryMode === "delivery" ? (cartTotal < 200 ? 30 : 0) : 0;
  const grandTotal = cartTotal + deliveryFee;

  // The shop may have closed since the list was loaded.
  useFocusEffect(
    useCallback(() => {
      refreshShops();
    }, [refreshShops]),
  );

  const handlePlaceOrder = async () => {
    setError(null);
    if (deliveryMode === "delivery" && (showAddressForm || !selectedAddress)) {
      setError("Save your delivery address first.");
      return;
    }
    if (deliveryMode === "delivery" && shop && deliveryCheck(shop, selectedAddress?.location)?.tooFar) {
      setError("This address is too far for this shop.");
      return;
    }
    if (shop && !isShopCurrentlyOpen(shop)) {
      setError("This shop is closed right now. Please order when it opens.");
      refreshShops(); // so that trying again works once it has opened
      return;
    }

    setPlacing(true);
    try {
      const order = await placeOrder(selectedAddress ?? null, paymentMethod);
      if (deliveryMode === "delivery" && selectedAddress) markAddressUsed(selectedAddress.id);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: "/order-success/[id]", params: { id: order.id } });
    } catch (err) {
      setError(describeOrderError(err));
      refreshShops();
      if (cartShopId) refreshProducts(cartShopId); // so the cart shows what is left
    } finally {
      setPlacing(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.header, { paddingTop: topPad + 16, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>Checkout</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 160 }}>
        {deliveryMode === "delivery" && (
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Delivery Address</Text>
            {showAddressForm ? (
              <AddressForm
                submitLabel="Save address"
                onSubmit={(fields) => {
                  saveAddress(fields);
                  setSelectedId(null); // the new address is first in the list
                  setAdding(false);
                  setError(null);
                }}
                onCancel={addresses.length > 0 ? () => setAdding(false) : undefined}
              />
            ) : (
              <>
                {addresses.map((addr) => {
                  const active = addr.id === selectedAddress?.id;
                  return (
                    <TouchableOpacity
                      key={addr.id}
                      style={[
                        styles.addressCard,
                        {
                          backgroundColor: active ? colors.primary + "10" : colors.card,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => {
                        setSelectedId(addr.id);
                        setError(null);
                      }}
                      accessibilityLabel={`Deliver to ${addr.label}, ${addr.address}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                    >
                      <View style={[styles.addrIcon, { backgroundColor: active ? colors.primary : colors.muted }]}>
                        <Feather name={addressIcon(addr.label)} size={16} color={active ? "#fff" : colors.mutedForeground} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.addrLabel, { color: colors.foreground }]}>{addr.label}</Text>
                        <Text style={[styles.addrText, { color: colors.mutedForeground }]}>{addr.address}</Text>
                      </View>
                      {active && <Feather name="check-circle" size={20} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
                {shop && selectedAddress ? (
                  <DeliveryDistance
                    key={selectedAddress.id}
                    shop={shop}
                    address={selectedAddress}
                    onLocated={(location) => {
                      saveAddress({ ...selectedAddress, location }, selectedAddress.id);
                      setError(null);
                    }}
                  />
                ) : null}
                <TouchableOpacity
                  style={styles.addAddressBtn}
                  onPress={() => setAdding(true)}
                  accessibilityLabel="Add another address"
                  accessibilityRole="button"
                >
                  <Feather name="plus" size={16} color={colors.primary} />
                  <Text style={[styles.addAddressText, { color: colors.primary }]}>Add another address</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Payment Method</Text>
          <View style={{ gap: 10 }}>
            {[
              { id: "cod" as const, icon: "dollar-sign" as const, desc: "Pay the shop in cash" },
              { id: "upi" as const, icon: "smartphone" as const, desc: "Pay the shop by GPay, PhonePe or Paytm. Nothing is charged now." },
            ].map((pm) => ({ ...pm, label: paymentLabel({ mode: deliveryMode, paymentMethod: pm.id }) })).map((pm) => (
              <TouchableOpacity
                key={pm.id}
                style={[
                  styles.payCard,
                  {
                    backgroundColor: paymentMethod === pm.id ? colors.primary + "10" : colors.card,
                    borderColor: paymentMethod === pm.id ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setPaymentMethod(pm.id)}
                accessibilityLabel={`Pay with ${pm.label}`}
                accessibilityRole="radio"
              >
                <View style={[styles.payIcon, { backgroundColor: paymentMethod === pm.id ? colors.primary : colors.muted }]}>
                  <Feather name={pm.icon} size={18} color={paymentMethod === pm.id ? "#fff" : colors.mutedForeground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.payLabel, { color: colors.foreground }]}>{pm.label}</Text>
                  <Text style={[styles.payDesc, { color: colors.mutedForeground }]}>{pm.desc}</Text>
                </View>
                {paymentMethod === pm.id && (
                  <Feather name="check-circle" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.orderSummary, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Order Summary</Text>
          <Text style={[styles.shopFrom, { color: colors.mutedForeground }]}>From: {shop?.name ?? cart[0]?.shopName}</Text>
          {cart.map((item) => (
            <View key={item.id} style={styles.summaryRow}>
              <Text style={[styles.summaryItemName, { color: colors.foreground }]} numberOfLines={1}>
                {item.quantity}× {item.name}
              </Text>
              <Text style={[styles.summaryItemPrice, { color: colors.foreground }]}>{formatRupees(item.price * item.quantity)}</Text>
            </View>
          ))}
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Subtotal</Text>
            <Text style={[styles.summaryVal, { color: colors.foreground }]}>{formatRupees(cartTotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Delivery Fee</Text>
            <Text style={[styles.summaryVal, { color: deliveryFee === 0 ? colors.success : colors.foreground }]}>
              {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
            </Text>
          </View>
          <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.totalLabel, { color: colors.foreground }]}>Total</Text>
            <Text style={[styles.totalVal, { color: colors.primary }]}>{formatRupees(grandTotal)}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.placeOrderBar, { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: bottomPad + 12 }]}>
        {error ? (
          <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>
        ) : null}
        <TouchableOpacity
          style={[styles.placeOrderBtn, { backgroundColor: colors.primary }]}
          onPress={handlePlaceOrder}
          disabled={placing}
          activeOpacity={0.85}
          accessibilityLabel={`Place order — ${formatRupees(grandTotal)}`}
          accessibilityRole="button"
        >
          {placing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={styles.placeOrderText}>Place Order · {formatRupees(grandTotal)}</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold" },
  sectionTitle: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 10 },
  addressCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  addrIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  addrLabel: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  addrText: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2, lineHeight: 16 },
  addAddressBtn: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  addAddressText: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  errorText: {
    color: "#ef4444",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: "Inter_500Medium",
    marginBottom: 10,
  },
  payCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  payIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  payLabel: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  payDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  orderSummary: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 8 },
  shopFrom: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 6 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryItemName: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  summaryItemPrice: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold", marginLeft: 8 },
  summaryDivider: { height: 1, marginVertical: 4 },
  summaryLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  summaryVal: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  totalLabel: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  totalVal: { fontSize: 18, fontWeight: "800", fontFamily: "Inter_700Bold" },
  placeOrderBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  placeOrderBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 15,
    borderRadius: 16,
  },
  placeOrderText: { color: "#fff", fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
});
