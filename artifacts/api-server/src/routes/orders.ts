import { Router, type IRouter } from "express";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  ORDER_STATUS_TRANSITIONS,
  db,
  ordersTable,
  productsTable,
  shopsTable,
  type OrderItemSnapshot,
  type OrderStatus,
} from "@workspace/db";
import {
  GetOrderResponse,
  ListOrdersQueryParams,
  ListOrdersResponse,
  ListShopOrdersResponse,
  PlaceOrderBody,
  UpdateOrderStatusBody,
} from "@workspace/api-zod";
import { distanceKm } from "../lib/distance";
import { isWithinHours } from "../lib/shopHours";
import {
  callerPhone,
  canManageShop,
  demoShopsVisible,
  normalizePhone,
  requireAuthIfEnabled,
} from "../middlewares/auth";

const router: IRouter = Router();

const FREE_DELIVERY_THRESHOLD = 200;
const DELIVERY_FEE = 30;

/** Weight and volume units the app sends, and how many make a kg or litre. */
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

/**
 * Parses labels like "500 gm", "1.5 kg" or "250 ml" into the kg or litres
 * the catalog price is quoted in.
 */
function parseBaseQuantity(label: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]+)$/i.exec(label.trim());
  if (!match) return null;
  const value = Number(match[1]);
  const unitsPerBase = UNITS_PER_BASE.get(match[2].toLowerCase());
  if (unitsPerBase === undefined || value <= 0) return null;
  return value / unitsPerBase;
}

/** Thrown inside the order transaction to undo it. */
class OutOfStockError extends Error {
  constructor(readonly productId: string) {
    super("Out of stock");
  }
}

const outOfStockMessage = (product: { name: string; stock: number; unit: string }, weighed: boolean) =>
  product.stock <= 0
    ? `${product.name} is out of stock.`
    : `Only ${product.stock}${weighed ? ` ${product.unit}` : ""} left of ${product.name}. Please change your cart.`;

const round2 = (n: number) => Math.round(n * 100) / 100;

router.post("/orders", requireAuthIfEnabled, async (req, res) => {
  const parsed = PlaceOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }
  const body = parsed.data;

  if (body.mode === "delivery" && !body.address?.trim()) {
    res.status(400).json({ message: "Delivery orders require an address" });
    return;
  }

  const [shop] = await db
    .select()
    .from(shopsTable)
    .where(eq(shopsTable.id, body.shopId))
    .limit(1);
  if (!shop || (!shop.ownerPhone && !demoShopsVisible())) {
    res.status(404).json({ message: "Shop not found" });
    return;
  }

  if (!shop.isOpen) {
    res.status(409).json({ message: `${shop.name} is not taking orders right now.` });
    return;
  }

  if (!isWithinHours(shop.openTime, shop.closeTime)) {
    res.status(409).json({ message: `${shop.name} is closed now. It opens at ${shop.openTime}.` });
    return;
  }

  const distance =
    body.mode === "delivery" && body.deliveryLocation
      ? distanceKm(shop, body.deliveryLocation)
      : null;
  if (distance !== null && distance > shop.deliveryRadiusKm) {
    res.status(409).json({
      message: `This address is ${distance} km away. ${shop.name} delivers up to ${shop.deliveryRadiusKm} km.`,
    });
    return;
  }

  const productIds = [...new Set(body.items.map((i) => i.productId))];
  const products = await db
    .select()
    .from(productsTable)
    .where(
      and(
        inArray(productsTable.id, productIds),
        eq(productsTable.shopId, shop.id),
        eq(productsTable.isActive, true),
      ),
    );
  const productById = new Map(products.map((p) => [p.id, p]));

  const items: OrderItemSnapshot[] = [];
  /** Per product: units to take out of stock, or kg/litres asked for. */
  const units = new Map<string, number>();
  const weights = new Map<string, number>();
  for (const item of body.items) {
    const product = productById.get(item.productId);
    if (!product) {
      res.status(404).json({ message: `Product not available: ${item.productId}` });
      return;
    }

    // Prices are always computed server-side from the catalog. Weight-based
    // items derive the line price from the requested weight (e.g. "500 g"
    // at a per-kg catalog price).
    //
    // The app sells anything priced per kg or litre by weight, even if the
    // shopkeeper left the item's weight setting off.
    let price = product.price;
    const weighed =
      product.isWeightBased ||
      (!!item.selectedWeight && UNITS_PER_BASE.has(product.unit.toLowerCase()));
    if (weighed) {
      const baseQuantity = item.selectedWeight ? parseBaseQuantity(item.selectedWeight) : null;
      if (baseQuantity === null) {
        res.status(400).json({
          message: `Weight-based item needs a weight like "500 g": ${product.name}`,
        });
        return;
      }
      price = round2(product.price * baseQuantity);
      weights.set(product.id, (weights.get(product.id) ?? 0) + baseQuantity * item.quantity);
    } else {
      units.set(product.id, (units.get(product.id) ?? 0) + item.quantity);
    }

    items.push({
      productId: product.id,
      name: product.name,
      price,
      unit: product.unit,
      quantity: item.quantity,
      ...(item.selectedWeight ? { selectedWeight: item.selectedWeight } : {}),
      ...(weighed ? {} : { stockTaken: true }),
    });
  }

  // Loose items are only checked: stock is a whole number, so "500 g" cannot
  // be taken out of it. Items sold per g or ml have no clear stock unit.
  for (const [id, weight] of weights) {
    const product = productById.get(id)!;
    const inKgOrLitres = UNITS_PER_BASE.get(product.unit.toLowerCase()) === 1;
    if (product.stock <= 0 || (inKgOrLitres && weight > product.stock + 1e-9)) {
      res.status(409).json({ message: outOfStockMessage(product, true) });
      return;
    }
  }

  const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const deliveryFee =
    body.mode === "delivery" && subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;

  let order: typeof ordersTable.$inferSelect;
  try {
    // All or nothing: two customers cannot both get the last one, and a failed
    // order takes no stock.
    order = await db.transaction(async (tx) => {
      // Always in the same sequence, so that two orders cannot block each other.
      for (const [id, quantity] of [...units].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const taken = await tx
          .update(productsTable)
          .set({ stock: sql`${productsTable.stock} - ${quantity}` })
          .where(and(eq(productsTable.id, id), gte(productsTable.stock, quantity)))
          .returning({ id: productsTable.id });
        if (taken.length === 0) throw new OutOfStockError(id);
      }

      const [order] = await tx
        .insert(ordersTable)
        .values({
          shopId: shop.id,
          shopName: shop.name,
          // A verified login token is the source of truth for identity; the
          // body value is only trusted for anonymous (pre-auth rollout) callers.
          customerPhone: normalizePhone(req.auth?.phone ?? body.customerPhone),
          items,
          total: round2(subtotal + deliveryFee),
          deliveryFee,
          mode: body.mode,
          address: body.address ?? null,
          distanceKm: distance,
          paymentMethod: body.paymentMethod,
        })
        .returning();
      return order;
    });
  } catch (err) {
    if (!(err instanceof OutOfStockError)) throw err;
    const [product] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, err.productId))
      .limit(1);
    res.status(409).json({ message: outOfStockMessage(product, false) });
    return;
  }

  res.status(201).json(GetOrderResponse.parse(order));
});

router.get("/orders", requireAuthIfEnabled, async (req, res) => {
  const parsed = ListOrdersQueryParams.safeParse(req.query);
  const phone = req.auth?.phone ?? (parsed.success ? parsed.data.phone : "");
  if (!phone.trim()) {
    res.status(400).json({ message: "phone query parameter is required" });
    return;
  }

  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.customerPhone, normalizePhone(phone)))
    .orderBy(desc(ordersTable.placedAt));

  res.json(ListOrdersResponse.parse(orders));
});

router.get("/orders/:orderId", async (req, res) => {
  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, req.params.orderId))
    .limit(1);

  if (!order) {
    res.status(404).json({ message: "Order not found" });
    return;
  }

  res.json(GetOrderResponse.parse(order));
});

router.patch<{ orderId: string }>("/orders/:orderId/status", requireAuthIfEnabled, async (req, res) => {
  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid status" });
    return;
  }
  const nextStatus = parsed.data.status as OrderStatus;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, req.params.orderId))
    .limit(1);
  if (!order) {
    res.status(404).json({ message: "Order not found" });
    return;
  }

  if (!ORDER_STATUS_TRANSITIONS[order.status].includes(nextStatus)) {
    res.status(400).json({
      message: `Cannot change status from "${order.status}" to "${nextStatus}"`,
    });
    return;
  }

  // The shop's owner drives the lifecycle; the order's own customer may
  // only cancel while it is still pending.
  const [shop] = await db
    .select({ ownerPhone: shopsTable.ownerPhone })
    .from(shopsTable)
    .where(eq(shopsTable.id, order.shopId))
    .limit(1);
  const isOwner = !!shop && canManageShop(shop, req);
  const isCustomerCancel =
    order.status === "pending" &&
    nextStatus === "rejected" &&
    callerPhone(req) === order.customerPhone;
  if (!isOwner && !isCustomerCancel) {
    res.status(403).json({ message: "Not allowed to update this order" });
    return;
  }

  const updated = await db.transaction(async (tx) => {
    // Only from the status checked above: the shop and the customer may act at
    // the same moment, and stock must go back only once.
    const [row] = await tx
      .update(ordersTable)
      .set({ status: nextStatus })
      .where(and(eq(ordersTable.id, order.id), eq(ordersTable.status, order.status)))
      .returning();
    if (row && nextStatus === "rejected") {
      const taken = row.items.filter((i) => i.stockTaken);
      for (const item of taken.sort((a, b) => (a.productId < b.productId ? -1 : 1))) {
        await tx
          .update(productsTable)
          .set({ stock: sql`${productsTable.stock} + ${item.quantity}` })
          .where(eq(productsTable.id, item.productId));
      }
    }
    return row;
  });
  if (!updated) {
    res.status(409).json({ message: "This order has just changed. Please look at it again." });
    return;
  }

  res.json(GetOrderResponse.parse(updated));
});

router.get<{ shopId: string }>("/shops/:shopId/orders", requireAuthIfEnabled, async (req, res) => {
  const [shop] = await db
    .select({ id: shopsTable.id, ownerPhone: shopsTable.ownerPhone })
    .from(shopsTable)
    .where(eq(shopsTable.id, req.params.shopId))
    .limit(1);
  if (!shop) {
    res.status(404).json({ message: "Shop not found" });
    return;
  }
  // Orders carry customers' phones and addresses — owner only.
  if (!canManageShop(shop, req)) {
    res.status(403).json({ message: "Not allowed to view this shop's orders" });
    return;
  }

  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.shopId, shop.id))
    .orderBy(desc(ordersTable.placedAt));

  res.json(ListShopOrdersResponse.parse(orders));
});

export default router;
