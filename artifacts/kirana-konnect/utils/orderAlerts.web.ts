// Order alerts need the Android app; in a browser they do nothing.
import type { OrderAlertStatus } from "./orderAlerts";

export type { OrderAlertStatus };

export async function setUpOrderAlerts(
  _ask: "if-new" | "always" | "never",
): Promise<OrderAlertStatus> {
  return "unsupported";
}

export async function stopOrderAlerts(): Promise<void> {}

export function onOrderAlert(_callback: () => void): () => void {
  return () => {};
}

export function onOrderAlertTapped(_callback: () => void): () => void {
  return () => {};
}
