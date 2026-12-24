import type { CartItem } from "@/context/AppContext";

/**
 * Short order number people can read out on a call. Server ids are 36-char
 * UUIDs; the first six characters are what every screen shows, so customer
 * and shopkeeper always see the same number.
 */
export function shortOrderId(id: string): string {
  return id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

/** How much of an item to pack: "1.5 kg", "2 × 500 gm" or "3 packet". */
export function formatItemQuantity(
  item: Pick<CartItem, "quantity" | "unit" | "selectedWeight">,
): string {
  if (item.selectedWeight) {
    return item.quantity > 1
      ? `${item.quantity} × ${item.selectedWeight}`
      : item.selectedWeight;
  }
  return `${item.quantity} ${item.unit}`;
}

/** "₹60" or "₹127.50". Rounds away float noise such as 99.89999999999999. */
export function formatRupees(amount: number): string {
  const paise = Math.round(amount * 100);
  return `₹${paise % 100 === 0 ? paise / 100 : (paise / 100).toFixed(2)}`;
}

/** How the shop gets paid. Nothing is ever charged inside the app. */
export function paymentLabel(order: { mode: "pickup" | "delivery"; paymentMethod: "cod" | "upi" }): string {
  const method = order.paymentMethod === "cod" ? "Cash" : "UPI";
  return order.mode === "delivery" ? `${method} on delivery` : `${method} at the shop`;
}
