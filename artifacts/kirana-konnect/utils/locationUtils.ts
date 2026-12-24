import * as Location from "expo-location";

import type { LatLng } from "@/context/AppContext";

/** The phone geocoder's one-line address for a point, or null if it has none. */
export async function describePlace(latitude: number, longitude: number): Promise<string | null> {
  const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
  if (!place) return null;
  const parts = [place.name, place.street, place.district, place.city, place.postalCode].filter(
    (x): x is string => !!x && x.trim().length > 0,
  );
  return [...new Set(parts)].join(", ") || null;
}

/** The phone's position, or a message saying why it could not be read. */
export async function locateMe(): Promise<
  { location: LatLng; problem?: undefined } | { location?: undefined; problem: string }
> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      return { problem: "Location is turned off for this app. Allow it in your phone's settings." };
    }
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { location: { lat: coords.latitude, lng: coords.longitude } };
  } catch {
    return { problem: "Couldn't find your location. Turn on GPS and try again." };
  }
}
