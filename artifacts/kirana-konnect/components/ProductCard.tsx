import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import AddToCartModal from "@/components/AddToCartModal";
import QtyControl from "@/components/QtyControl";
import { getCategoryColor, getCategoryIcon } from "@/constants/categories";
import { CartItem, Product, isWeightBased, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { confirmNewCart } from "@/utils/confirm";
import { formatRupees } from "@/utils/orderUtils";

interface ProductCardProps {
  product: Product;
  cartItem?: CartItem;
  shopOpen?: boolean;
}

export default function ProductCard({ product, cartItem, shopOpen = true }: ProductCardProps) {
  const colors = useColors();
  const { addToCart, replaceCart, cartShopId } = useApp();
  const weightProduct = isWeightBased(product);
  const [modalVisible, setModalVisible] = useState(false);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const outOfStock = product.stock <= 0;
  const canAdd = shopOpen && !outOfStock;

  const handleAdd = () => {
    if (!canAdd) return;
    const otherShop = !!cartShopId && cartShopId !== product.shopId;
    if (weightProduct) {
      // The modal replaces the cart once a weight is chosen; adding the item
      // here would leave it in the cart without one if the modal is closed.
      const choose = () => setModalVisible(true);
      if (otherShop) confirmNewCart(product.name, choose);
      else choose();
    } else if (otherShop) {
      confirmNewCart(product.name, () => { replaceCart(product); haptic(); });
    } else {
      addToCart(product);
      haptic();
    }
  };

  const iconName = getCategoryIcon(product.category) as any;
  const iconBgColor = getCategoryColor(product.category);

  const displayPrice = cartItem ? cartItem.price : product.price;

  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <TouchableOpacity
          style={styles.cardLeft}
          onPress={() => router.push({ pathname: "/product/[id]", params: { id: product.id } })}
          activeOpacity={0.75}
          accessibilityLabel={`View ${product.name} details`}
          accessibilityRole="button"
        >
          <View style={[styles.imgBox, { backgroundColor: iconBgColor + "30" }]}>
            <Feather name={iconName} size={24} color={iconBgColor} />
            {weightProduct && (
              <View style={[styles.weightTag, { backgroundColor: iconBgColor }]}>
                <Text style={styles.weightTagText}>
                  {product.unit === "litre" || product.unit === "liter" || product.unit === "ml" ? "L" : "kg"}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={2}>
              {product.name}
            </Text>
            <Text style={[styles.unitText, { color: colors.mutedForeground }]}>
              {cartItem?.selectedWeight
                ? cartItem.selectedWeight
                : weightProduct
                ? `${product.unit} · tap to select`
                : product.unit}
            </Text>
            <View style={styles.priceRow}>
              <Text style={[styles.price, { color: colors.foreground }]}>{formatRupees(displayPrice)}</Text>
              {!cartItem && weightProduct && (
                <Text style={[styles.perUnit, { color: colors.mutedForeground }]}>/{product.unit}</Text>
              )}
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.actions}>
          {cartItem ? (
            weightProduct ? (
              <View style={styles.weightCartControls}>
                <TouchableOpacity
                  style={[styles.editWeightBtn, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}
                  onPress={() => setModalVisible(true)}
                  accessibilityLabel="Edit weight selection"
                  accessibilityRole="button"
                >
                  <Feather name="edit-2" size={12} color={colors.primary} />
                  <Text style={[styles.editWeightText, { color: colors.primary }]}>Edit</Text>
                </TouchableOpacity>
                <QtyControl item={cartItem} />
              </View>
            ) : (
              <QtyControl item={cartItem} />
            )
          ) : (
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: canAdd ? colors.primary : colors.muted }]}
              onPress={handleAdd}
              activeOpacity={canAdd ? 0.85 : 1}
              disabled={!canAdd}
              accessibilityLabel={!shopOpen ? "Store is closed" : outOfStock ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
              accessibilityRole="button"
            >
              {outOfStock ? (
                <Text style={[styles.addText, { color: colors.mutedForeground }]}>Out of stock</Text>
              ) : weightProduct ? (
                <>
                  <Feather name="sliders" size={13} color={canAdd ? "#fff" : colors.mutedForeground} />
                  <Text style={[styles.addText, { color: canAdd ? "#fff" : colors.mutedForeground }]}>Select</Text>
                </>
              ) : (
                <>
                  <Feather name="plus" size={15} color={canAdd ? "#fff" : colors.mutedForeground} />
                  <Text style={[styles.addText, { color: canAdd ? "#fff" : colors.mutedForeground }]}>Add</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      <AddToCartModal
        product={product}
        cartItem={cartItem}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  cardLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  imgBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  weightTag: {
    position: "absolute",
    bottom: -2,
    right: -2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 5,
  },
  weightTagText: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  info: { flex: 1, gap: 2 },
  name: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    lineHeight: 18,
  },
  unitText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
    marginTop: 2,
  },
  price: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  perUnit: { fontSize: 11, fontFamily: "Inter_400Regular" },
  actions: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addText: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  weightCartControls: { alignItems: "center", gap: 5 },
  editWeightBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  editWeightText: { fontSize: 11, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
});
