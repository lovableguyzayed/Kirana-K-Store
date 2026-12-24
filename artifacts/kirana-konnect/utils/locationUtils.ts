import * as Location from "expo-location";

/** The phone geocoder's one-line address for a point, or null if it has none. */
export async function describePlace(latitude: number, longitude: number): Promise<string | null> {
  const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
  if (!place) return null;
  const parts = [place.name, place.street, place.district, place.city, place.postalCode].filter(
    (x): x is string => !!x && x.trim().length > 0,
  );
  return [...new Set(parts)].join(", ") || null;
}
