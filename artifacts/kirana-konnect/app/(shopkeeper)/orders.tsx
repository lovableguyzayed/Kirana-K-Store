import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import OrdersStaleBanner from "@/components/OrdersStaleBanner";
import { Order, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { confirm } from "@/utils/confirm";
import { formatItemQuantity, formatRupees, paymentLabel, shortOrderId } from "@/utils/orderUtils";
import { formatDistance } from "@/utils/shopUtils";

/**
 * Everything needed to pack and deliver an order. Shown on new and active
 * orders alike, so nothing disappears once an order is accepted.
 */
function OrderDetails({ order }: { order: Order }) {
  const colors = useColors();
  const phone = order.customerPhone;
  const isDelivery = order.mode === "delivery";

  return (
    <>
      <View style={styles.itemsList}>
        {order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <Text style={[styles.itemName, { color: colors.foreground }]}>{item.name}</Text>
            <Text style={[styles.itemQty, { color: colors.foreground }]}>{formatItemQuantity(item)}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.customerBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={styles.customerRow}>
          <Feather name={isDelivery ? "map-pin" : "shopping-bag"} size={16} color={colors.primary} style={styles.customerIcon} />
          <Text style={[styles.customerText, { color: colors.foreground }]} selectable>
            {isDelivery ? order.address || "No address given — call the customer" : "Pickup — customer will come to the shop"}
          </Text>
        </View>
        {isDelivery ? (
          <Text style={[styles.modeText, { color: colors.mutedForeground }]}>
            {order.distanceKm === undefined
              ? "Distance not known. Check the address before you accept."
              : `${formatDistance(order.distanceKm)} from your shop`}
          </Text>
        ) : null}
        <Text style={[styles.modeText, { color: colors.mutedForeground }]}>
          {isDelivery ? `Delivery fee ₹${order.deliveryFee} · ` : ""}{paymentLabel(order)}
        </Text>
        {phone ? (
          <TouchableOpacity
            style={[styles.callBtn, { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
            onPress={() => Linking.openURL(`tel:+91${phone}`)}
            accessibilityLabel={`Call customer ${phone}`}
            accessibilityRole="button"
          >
            <Feather name="phone" size={16} color={colors.primary} />
            <Text style={[styles.callText, { color: colors.primary }]}>Call {phone}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  );
}

export default function ShopkeeperOrders() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { orders, updateOrderStatus, currentUser, refreshOrders, ordersLoadFailed } = useApp();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const bottomPad = insets.bottom + (Platform.OS === "web" ? 84 : 0);

  const shopId = currentUser?.shopId ?? "s1";

  const myOrders = useMemo(
    () => orders.filter((o) => o.shopId === shopId),
    [orders, shopId]
  );
  const newOrders = useMemo(
    () => myOrders.filter((o) => o.status === "pending"),
    [myOrders]
  );
  const activeOrders = useMemo(
    () => myOrders.filter((o) => ["accepted", "packed", "out_for_delivery"].includes(o.status)),
    [myOrders]
  );

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => { setRefreshing(true); await refreshOrders(); setRefreshing(false); };

  const handleAccept = (order: Order) => {
    updateOrderStatus(order.id, "accepted");
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };
  const handleCancel = (order: Order) => {
    const isNew = order.status === "pending";
    confirm({
      title: isNew ? "Reject this order?" : "Cancel this order?",
      message: `${order.customerPhone ? "Call the customer first if you can. " : ""}They will see that the order is cancelled. This cannot be undone.`,
      confirmLabel: isNew ? "Reject" : "Cancel order",
      onConfirm: () => {
        updateOrderStatus(order.id, "rejected");
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      },
    });
  };
  const handlePack = (order: Order) => {
    updateOrderStatus(order.id, "packed");
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  const handleReady = (order: Order) => {
    // For a pickup order this status means "ready for pickup".
    updateOrderStatus(order.id, "out_for_delivery");
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };
  const handleDeliver = (order: Order) => {
    updateOrderStatus(order.id, "delivered");
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Manage Orders</Text>
        {newOrders.length > 0 && (
          <View style={[styles.newBadge, { backgroundColor: colors.accent }]}>
            <Text style={styles.newBadgeText}>{newOrders.length} New</Text>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: bottomPad + 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <OrdersStaleBanner />

        {newOrders.length > 0 && (
          <View>
            <Text style={[styles.sectionLabel, { color: colors.foreground }]}>New Orders</Text>
            {newOrders.map((order) => (
              <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.accent + "40" }]}>
                <View style={styles.orderHeader}>
                  <View>
                    <Text style={[styles.orderId, { color: colors.foreground }]}>Order #{shortOrderId(order.id)}</Text>
                    <Text style={[styles.orderTime, { color: colors.mutedForeground }]}>
                      {new Date(order.placedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                  <Text style={[styles.orderTotal, { color: colors.primary }]}>{formatRupees(order.total)}</Text>
                </View>
                <OrderDetails order={order} />
                <View style={styles.actionBtns}>
                  <TouchableOpacity
                    style={[styles.rejectBtn, { borderColor: colors.destructive }]}
                    onPress={() => handleCancel(order)}
                    accessibilityLabel="Reject order"
                    accessibilityRole="button"
                  >
                    <Feather name="x" size={16} color={colors.destructive} />
                    <Text style={[styles.rejectText, { color: colors.destructive }]}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.acceptBtn, { backgroundColor: colors.primary }]}
                    onPress={() => handleAccept(order)}
                    accessibilityLabel="Accept order"
                    accessibilityRole="button"
                  >
                    <Feather name="check" size={16} color="#fff" />
                    <Text style={styles.acceptText}>Accept</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {activeOrders.length > 0 && (
          <View>
            <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Active Orders</Text>
            {activeOrders.map((order) => (
              <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.orderHeader}>
                  <View>
                    <Text style={[styles.orderId, { color: colors.foreground }]}>#{shortOrderId(order.id)}</Text>
                    <Text style={[styles.orderTime, { color: colors.mutedForeground }]}>
                      {new Date(order.placedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                  <Text style={[styles.orderTotal, { color: colors.primary }]}>{formatRupees(order.total)}</Text>
                </View>
                <OrderDetails order={order} />
                <View style={styles.statusRow}>
                  {order.status === "accepted" && (
                    <TouchableOpacity
                      style={[styles.statusBtn, { backgroundColor: "#7B1FA2" }]}
                      onPress={() => handlePack(order)}
                      accessibilityLabel="Mark as packed"
                      accessibilityRole="button"
                    >
                      <Feather name="package" size={14} color="#fff" />
                      <Text style={styles.statusBtnText}>Mark as Packed</Text>
                    </TouchableOpacity>
                  )}
                  {order.status === "packed" && (
                    <TouchableOpacity
                      style={[styles.statusBtn, { backgroundColor: colors.success }]}
                      onPress={() => handleReady(order)}
                      accessibilityLabel={order.mode === "delivery" ? "Mark as out for delivery" : "Mark as ready for pickup"}
                      accessibilityRole="button"
                    >
                      <Feather name={order.mode === "delivery" ? "truck" : "check-circle"} size={14} color="#fff" />
                      <Text style={styles.statusBtnText}>
                        {order.mode === "delivery" ? "Out for Delivery" : "Ready for Pickup"}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {order.status === "out_for_delivery" && (
                    <TouchableOpacity
                      style={[styles.statusBtn, { backgroundColor: colors.success }]}
                      onPress={() => handleDeliver(order)}
                      accessibilityLabel={order.mode === "delivery" ? "Mark as delivered" : "Mark as collected"}
                      accessibilityRole="button"
                    >
                      <Feather name="check-circle" size={14} color="#fff" />
                      <Text style={styles.statusBtnText}>
                        {order.mode === "delivery" ? "Mark Delivered" : "Customer Collected"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.cancelLink}
                  onPress={() => handleCancel(order)}
                  accessibilityLabel="Cancel this order"
                  accessibilityRole="button"
                >
                  <Text style={[styles.rejectText, { color: colors.destructive }]}>Cancel order</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {newOrders.length === 0 && activeOrders.length === 0 && !ordersLoadFailed && (
          <View style={styles.empty}>
            <Feather name="inbox" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No pending orders</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>New orders will appear here</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  title: { fontSize: 22, fontWeight: "800", fontFamily: "Inter_700Bold" },
  newBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  newBadgeText: { color: "#fff", fontSize: 12, fontWeight: "700", fontFamily: "Inter_700Bold" },
  sectionLabel: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold", marginBottom: 10 },
  orderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  orderHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  orderId: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  orderTime: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  orderTotal: { fontSize: 17, fontWeight: "800", fontFamily: "Inter_700Bold" },
  itemsList: { gap: 6 },
  itemRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  itemName: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  itemQty: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  customerBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  customerRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  customerIcon: { marginTop: 2 },
  customerText: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: "Inter_500Medium", fontWeight: "500" },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
  },
  callText: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  modeText: { fontSize: 12, fontFamily: "Inter_500Medium", fontWeight: "500" },
  actionBtns: { flexDirection: "row", gap: 10 },
  rejectBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  rejectText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  acceptBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  acceptText: { color: "#fff", fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  cancelLink: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  statusRow: { flexDirection: "row" },
  statusBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  statusBtnText: { color: "#fff", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusBadgeText: { fontSize: 12, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: "700", fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
