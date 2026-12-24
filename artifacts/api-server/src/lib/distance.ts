interface Point {
  lat: number;
  lng: number;
}

/**
 * Straight-line distance in km, to one decimal. The app rounds the same way,
 * so both sides agree on whether an address is within a shop's delivery area.
 */
export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(km * 10) / 10;
}
