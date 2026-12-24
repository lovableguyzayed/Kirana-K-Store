import { desc, eq, inArray } from "drizzle-orm";
import { db, pushTokensTable, type OrderRow } from "@workspace/db";
import { logger } from "./logger";

// Overridable so tests do not reach Expo.
const EXPO_PUSH_URL = process.env["EXPO_PUSH_URL"] ?? "https://exp.host/--/api/v2/push";

/** Must match the notification channel the app creates (utils/orderAlerts.ts). */
const NEW_ORDERS_CHANNEL = "new-orders";

/** Phones alerted per shop; keeps a flood of registrations from being used. */
const MAX_PHONES = 10;

const RETRY_DELAYS_MS = [2_000, 10_000];

/** Expo only knows after a while whether a phone was really reached. */
const RECEIPT_DELAY_MS = 15 * 60 * 1000;

/** Expo's result for one message: a ticket when sent, a receipt later. */
interface PushResult {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

async function callExpo<T>(path: string, body: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let failure: unknown;
    let canRetry = true;
    try {
      const res = await fetch(`${EXPO_PUSH_URL}/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return ((await res.json()) as { data: T }).data;
      failure = new Error(`Expo push ${path} returned ${res.status}: ${await res.text()}`);
      canRetry = res.status === 429 || res.status >= 500;
    } catch (err) {
      failure = err;
    }
    const delay = RETRY_DELAYS_MS[attempt];
    if (!canRetry || delay === undefined) throw failure;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

/** Logs failures, and forgets phones the app was removed from. */
async function handleResults(results: { token: string; result: PushResult }[]): Promise<void> {
  const gone: string[] = [];
  for (const { token, result } of results) {
    if (result.status === "ok") continue;
    if (result.details?.error === "DeviceNotRegistered") gone.push(token);
    else logger.error({ error: result.details?.error, message: result.message }, "Order alert failed");
  }
  if (gone.length > 0) {
    await db.delete(pushTokensTable).where(inArray(pushTokensTable.token, gone));
  }
}

async function checkReceipts(tokenByReceipt: Map<string, string>): Promise<void> {
  const receipts = await callExpo<Record<string, PushResult>>("getReceipts", {
    ids: [...tokenByReceipt.keys()],
  });
  await handleResults(
    Object.entries(receipts).flatMap(([id, result]) => {
      const token = tokenByReceipt.get(id);
      return token ? [{ token, result }] : [];
    }),
  );
}

/**
 * Rings the shop owner's phones for a new order. Never throws: the order is
 * already saved, and the app also polls for new orders while it is open.
 *
 * The text shows on a locked screen, so it leaves out who ordered and where
 * they live.
 */
export async function alertNewOrder(ownerPhone: string, order: OrderRow): Promise<void> {
  try {
    const phones = await db
      .select({ token: pushTokensTable.token })
      .from(pushTokensTable)
      .where(eq(pushTokensTable.phone, ownerPhone))
      .orderBy(desc(pushTokensTable.updatedAt))
      .limit(MAX_PHONES);
    if (phones.length === 0) return;

    const count = order.items.length;
    const tickets = await callExpo<PushResult[]>(
      "send",
      phones.map(({ token }) => ({
        to: token,
        title: `New order: ₹${order.total}`,
        body: `${count} item${count === 1 ? "" : "s"}, ${
          order.mode === "delivery" ? "home delivery" : "pickup"
        }. Tap to accept.`,
        sound: "default",
        priority: "high",
        channelId: NEW_ORDERS_CHANNEL,
        data: { orderId: order.id },
      })),
    );
    // Tickets come back in the order the messages were sent.
    const results = phones.flatMap(({ token }, i) => {
      const result = tickets[i];
      return result ? [{ token, result }] : [];
    });
    await handleResults(results);

    const tokenByReceipt = new Map(
      results.flatMap(({ token, result }) =>
        result.status === "ok" && result.id ? [[result.id, token] as const] : [],
      ),
    );
    if (tokenByReceipt.size === 0) return;
    setTimeout(() => {
      checkReceipts(tokenByReceipt).catch((err) =>
        logger.error({ err }, "Could not check order alert receipts"),
      );
    }, RECEIPT_DELAY_MS).unref();
  } catch (err) {
    logger.error({ err, orderId: order.id }, "Could not send order alert");
  }
}
