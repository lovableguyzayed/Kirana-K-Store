import type { CartItem, Order, Product } from "@/context/AppContext";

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

/** Weight and volume units, and how many make a kg or litre. Same as the server. */
const UNITS_PER_BASE = new Map([
  ["kg", 1],
  ["g", 1000],
  ["gm", 1000],
  ["gram", 1000],
  ["l", 1],
  ["litre", 1],
  ["liter", 1],
  ["ml", 1000],
]);

/** Kg or litres in a label like "500 gm" or "1.5 L"; null if it is not one. */
export function baseQuantity(label: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]+)$/i.exec(label.trim());
  const unitsPerBase = match && UNITS_PER_BASE.get(match[2].toLowerCase());
  return match && unitsPerBase ? Number(match[1]) / unitsPerBase : null;
}

/** Same rounding as the server, which prices an item from its weight label. */
export function priceForWeight(baseQty: number, pricePerBase: number): number {
  return Math.round(baseQty * pricePerBase * 100) / 100;
}

/** How many of an item (or of a chosen weight of it) the shop has. */
export function maxQuantity(product: Pick<Product, "stock" | "unit">, selectedWeight?: string): number {
  if (product.stock <= 0) return 0;
  if (!selectedWeight) return product.stock;
  const weight = baseQuantity(selectedWeight);
  // Stock is in kg or litres only when the item is sold by the kg or litre.
  if (!weight || UNITS_PER_BASE.get(product.unit.toLowerCase()) !== 1) return Infinity;
  return Math.floor(product.stock / weight + 1e-9);
}

export const STATUS_COLORS: Record<Order["status"], string> = {
  pending: "#FF9800",
  accepted: "#1976D2",
  packed: "#7B1FA2",
  out_for_delivery: "#0097A7",
  delivered: "#43A047",
  rejected: "#ef4444",
};

/**
 * What to call an order's status. Pickup orders use the same statuses, but
 * "out for delivery" means the order is waiting at the shop. "Rejected"
 * covers both the shop refusing and the customer cancelling.
 */
export function statusLabel(order: Pick<Order, "status" | "mode">): string {
  const pickup = order.mode === "pickup";
  switch (order.status) {
    case "pending":
      return "Pending";
    case "accepted":
      return "Accepted";
    case "packed":
      return "Packed";
    case "out_for_delivery":
      return pickup ? "Ready for Pickup" : "Out for Delivery";
    case "delivered":
      return pickup ? "Collected" : "Delivered";
    case "rejected":
      return "Cancelled";
  }
}
