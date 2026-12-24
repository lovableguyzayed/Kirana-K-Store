import type { LatLng, Shop } from "@/context/AppContext";

function parseTime(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function isShopCurrentlyOpen(shop: Shop): boolean {
  if (!shop.isOpen) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const open = parseTime(shop.openTime);
  const close = parseTime(shop.closeTime);
  if (close < open) {
    return currentMinutes >= open || currentMinutes < close;
  }
  return currentMinutes >= open && currentMinutes < close;
}

export function formatShopHours(shop: Shop): string {
  const fmt = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    return `${hour12}:${m.toString().padStart(2, "0")} ${period}`;
  };
  return `${fmt(shop.openTime)} – ${fmt(shop.closeTime)}`;
}

/**
 * Straight-line distance in km, to one decimal. The server rounds the same
 * way, so both sides agree on whether an address can be delivered to.
 */
export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(km * 10) / 10;
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** Whether a shop delivers to a place; null when that cannot be known. */
export function deliveryCheck(
  shop: Shop,
  location: LatLng | undefined,
): { km: number; tooFar: boolean } | null {
  if (!location || shop.deliveryRadiusKm === undefined) return null;
  const km = distanceKm(shop, location);
  return { km, tooFar: km > shop.deliveryRadiusKm };
}
