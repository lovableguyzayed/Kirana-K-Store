import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { LatLng, useApp } from "@/context/AppContext";

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  /** Where it is, if the customer shared their location there. */
  location?: LatLng;
}

const storageKey = (phone: string) => `kk_addresses_${phone}`;

/**
 * The signed-in user's delivery addresses, kept on this phone and most
 * recently used first. Stored per phone number, so people sharing a handset
 * do not see each other's addresses.
 */
export function useSavedAddresses() {
  const { currentUser } = useApp();
  const phone = currentUser?.phone;
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Reload on focus: checkout and profile both edit the same list.
  useFocusEffect(
    useCallback(() => {
      if (!phone) return;
      let cancelled = false;
      AsyncStorage.getItem(storageKey(phone))
        .then((val) => (val ? (JSON.parse(val) as SavedAddress[]) : []))
        .catch(() => [])
        .then((list) => {
          if (cancelled) return;
          setAddresses(list);
          setLoaded(true);
        });
      return () => {
        cancelled = true;
      };
    }, [phone]),
  );

  const persist = (next: SavedAddress[]) => {
    setAddresses(next);
    if (phone) AsyncStorage.setItem(storageKey(phone), JSON.stringify(next)).catch(() => {});
  };

  /** Adds an address, or updates the one with the given id. */
  const saveAddress = (fields: Omit<SavedAddress, "id">, id?: string) => {
    if (id) {
      persist(addresses.map((a) => (a.id === id ? { ...fields, id } : a)));
    } else {
      persist([{ ...fields, id: `a${Date.now().toString(36)}` }, ...addresses]);
    }
  };

  const removeAddress = (id: string) => persist(addresses.filter((a) => a.id !== id));

  /** Moves an address to the front so it is preselected next time. */
  const markAddressUsed = (id: string) => {
    const used = addresses.find((a) => a.id === id);
    if (used) persist([used, ...addresses.filter((a) => a.id !== id)]);
  };

  return { addresses, loaded, saveAddress, removeAddress, markAddressUsed };
}

export const addressIcon = (label: string): "home" | "briefcase" | "map-pin" =>
  label === "Home" ? "home" : label === "Work" ? "briefcase" : "map-pin";
