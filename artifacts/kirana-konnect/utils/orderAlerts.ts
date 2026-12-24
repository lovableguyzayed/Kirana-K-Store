import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";

import { registerPushToken, removePushToken } from "@workspace/api-client-react";

/**
 * - on: this phone rings for new orders
 * - off: permission not given yet; it can be asked for
 * - blocked: permission refused; only the phone's settings can change it
 * - failed: allowed, but this phone could not be registered
 * - unsupported: not a phone (see orderAlerts.web.ts)
 */
export type OrderAlertStatus = "on" | "off" | "blocked" | "failed" | "unsupported";

/**
 * Must match the server (lib/push.ts). Android fixes a channel's sound when
 * the channel is first created: a different sound needs a new channel id.
 */
const CHANNEL_ID = "new-orders";
const TOKEN_KEY = "kk_push_token";

// Ring even while the app is open; the shopkeeper may not be looking at it.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Makes this phone ring for the signed-in shopkeeper's new orders. `ask` says
 * when to show the system's permission question: only if it was never
 * answered, whenever the system still allows it, or never.
 */
export async function setUpOrderAlerts(
  ask: "if-new" | "always" | "never",
): Promise<OrderAlertStatus> {
  try {
    // Android 13 shows the permission question only once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "New orders",
      importance: Notifications.AndroidImportance.MAX,
      sound: "new_order.wav",
      vibrationPattern: [0, 600, 300, 600, 300, 600],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });

    let permission = await Notifications.getPermissionsAsync();
    const mayAsk =
      ask === "always" || (ask === "if-new" && permission.status === "undetermined");
    if (!permission.granted && permission.canAskAgain && mayAsk) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return permission.canAskAgain ? "off" : "blocked";

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await registerPushToken({ token });
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return "on";
  } catch {
    return "failed";
  }
}

/**
 * Stops this phone ringing after a shopkeeper signs out. If the server cannot
 * be reached the token is kept, so the next app start tries again.
 */
export async function stopOrderAlerts(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await removePushToken({ token });
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // Tried again on the next start.
  }
}

/** Runs when an alert arrives while the app is open. Returns an unsubscribe. */
export function onOrderAlert(callback: () => void): () => void {
  const sub = Notifications.addNotificationReceivedListener(callback);
  return () => sub.remove();
}

/**
 * Runs when an alert is tapped, including the tap that started the app.
 * Returns an unsubscribe.
 */
export function onOrderAlertTapped(callback: () => void): () => void {
  const handle = () => {
    Notifications.clearLastNotificationResponse();
    callback();
  };
  if (Notifications.getLastNotificationResponse()) handle();
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
