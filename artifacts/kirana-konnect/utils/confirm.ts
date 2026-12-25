import { Alert, Platform } from "react-native";

interface ConfirmOptions {
  title: string;
  message: string;
  /** Label of the button that goes ahead. */
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
}

/** Asks before doing something that cannot be undone. */
export function confirm({ title, message, confirmLabel, cancelLabel = "Go back", onConfirm }: ConfirmOptions) {
  // Alert does nothing in a browser.
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

/** A cart holds one shop's items, so adding from another shop empties it. */
export function confirmNewCart(productName: string, onConfirm: () => void) {
  confirm({
    title: "Start a new cart?",
    message: `Your cart has items from another shop. Adding "${productName}" will remove them.`,
    confirmLabel: "Start new cart",
    onConfirm,
  });
}
