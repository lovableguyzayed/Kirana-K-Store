import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import {
  ApiError,
  createProduct as apiCreateProduct,
  deleteProduct as apiDeleteProduct,
  getMyShop as apiGetMyShop,
  getOrder as apiGetOrder,
  listOrders as apiListOrders,
  listShopInventory as apiListShopInventory,
  listShopOrders as apiListShopOrders,
  listShopProducts as apiListShopProducts,
  listShops as apiListShops,
  placeOrder as apiPlaceOrder,
  registerShop as apiRegisterShop,
  setExtraHeadersGetter,
  updateOrderStatus as apiUpdateOrderStatus,
  updateProduct as apiUpdateProduct,
  updateShop as apiUpdateShop,
  type Order as ApiOrder,
  type Product as ApiProduct,
  type ProductInput,
  type ProductUpdate,
  type RegisterShopRequest,
  type UpdateShopRequest,
  type Shop as ApiShop,
} from "@workspace/api-client-react";

import { baseQuantity, maxQuantity, priceForWeight } from "@/utils/orderUtils";
import { distanceKm, formatDistance } from "@/utils/shopUtils";
import { supabase } from "@/utils/supabase";

export interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  image?: string;
  shopId: string;
  shopName: string;
  category: string;
  stock: number;
  description?: string;
  isWeightBased?: boolean;
  isActive?: boolean;
}

export interface CartItem extends Product {
  quantity: number;
  selectedWeight?: string;
}

export interface Shop {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  distance: string;
  openTime: string;
  closeTime: string;
  isOpen: boolean;
  categories: string[];
  image?: string;
  ownerName?: string;
  /** Missing only when an older server sent the shop. */
  deliveryRadiusKm?: number;
  /** Kilometres from the customer; set once their location is known. */
  distanceKm?: number;
}

export interface Order {
  id: string;
  shopId: string;
  shopName: string;
  items: CartItem[];
  /** What the customer pays, delivery fee included (same as the API). */
  total: number;
  deliveryFee: number;
  status: "pending" | "accepted" | "packed" | "out_for_delivery" | "delivered" | "rejected";
  mode: "pickup" | "delivery";
  address?: string;
  /** Shop to delivery address; missing if the customer shared no location. */
  distanceKm?: number;
  customerPhone?: string;
  paymentMethod: "cod" | "upi";
  placedAt: string;
}

export interface AppUser {
  phone: string;
  role: "customer" | "shopkeeper";
  shopId?: string;
  shopName?: string;
  ownerName?: string;
}

export type CatalogStatus = "loading" | "ready" | "error";

interface CartOptions {
  selectedWeight?: string;
  priceOverride?: number;
  quantity?: number;
}

interface AppContextType {
  cart: CartItem[];
  orders: Order[];
  shops: Shop[];
  userLocation: LatLng | null;
  setUserLocation: (loc: LatLng | null) => void;
  /** "error" means nothing could be loaded; there is no offline catalog. */
  catalogStatus: CatalogStatus;
  reloadCatalog: () => Promise<void>;
  /** Rereads the shops, e.g. whether they are open. Keeps the old list on failure. */
  refreshShops: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  /** True when the last orders request failed, so the list may be out of date. */
  ordersLoadFailed: boolean;
  refreshOrder: (orderId: string) => Promise<void>;
  getProductsByShop: (shopId: string) => Product[];
  getProductById: (productId: string) => Product | undefined;
  deliveryMode: "pickup" | "delivery";
  isShopkeeper: boolean;
  currentUser: AppUser | null;
  setCurrentUser: (user: AppUser | null) => void;
  shopProducts: Record<string, Product[]>;
  addProduct: (shopId: string, product: Omit<Product, "id" | "shopId" | "shopName">) => Promise<void>;
  updateProduct: (shopId: string, productId: string, updates: Partial<Product>) => Promise<void>;
  deleteProduct: (shopId: string, productId: string) => Promise<void>;
  toggleProductActive: (shopId: string, productId: string) => Promise<void>;
  refreshInventory: (shopId: string) => Promise<void>;
  /**
   * Rereads one shop's products as customers see them, e.g. what is in stock.
   * Null if the server could not be reached.
   */
  refreshProducts: (shopId: string) => Promise<Product[] | null>;
  lookupMyShop: (phone: string) => Promise<Shop | null>;
  registerShop: (input: RegisterShopRequest) => Promise<Shop>;
  updateShop: (shopId: string, changes: UpdateShopRequest) => Promise<void>;
  cartShopId: string | null;
  addToCart: (product: Product, opts?: CartOptions) => void;
  replaceCart: (product: Product, opts?: CartOptions) => void;
  /** Makes a cart item exactly one of the given weight. */
  setCartWeight: (productId: string, selectedWeight: string, price: number) => void;
  /**
   * Replaces the cart with a past order's items at today's prices. Returns the
   * names of items that are no longer available, or not in that quantity.
   */
  reorder: (order: Order) => Promise<{ added: number; unavailable: string[] }>;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  setDeliveryMode: (mode: "pickup" | "delivery") => void;
  placeOrder: (
    address: { address: string; location?: LatLng } | null,
    paymentMethod: "cod" | "upi",
  ) => Promise<Order>;
  /** False if the change could not be saved; the old status is then restored. */
  updateOrderStatus: (orderId: string, status: Order["status"]) => Promise<boolean>;
  cartTotal: number;
  cartCount: number;
}

const AppContext = createContext<AppContextType | null>(null);

export const isWeightBased = (product: Product): boolean =>
  product.isWeightBased === true || ["kg", "g", "gram", "litre", "liter", "ml"].includes(product.unit.toLowerCase());

export interface WeightOption {
  label: string;
  multiplier: number;
}

export const getWeightOptions = (unit: string): WeightOption[] => {
  const u = unit.toLowerCase();
  if (u === "kg" || u === "g" || u === "gram") {
    return [
      { label: "250 g", multiplier: 0.25 },
      { label: "500 g", multiplier: 0.5 },
      { label: "1 kg", multiplier: 1 },
      { label: "2 kg", multiplier: 2 },
    ];
  }
  if (u === "litre" || u === "liter" || u === "ml") {
    return [
      { label: "250 ml", multiplier: 0.25 },
      { label: "500 ml", multiplier: 0.5 },
      { label: "1 L", multiplier: 1 },
      { label: "2 L", multiplier: 2 },
    ];
  }
  return [];
};

/** Sample orders that older versions of the app wrote to every phone. */
const SAMPLE_ORDER_IDS = new Set(["o001", "o002", "o003"]);

// ---------------------------------------------------------------------------
// API → app-model mapping. The bundled mock catalog above stays as the
// offline/demo fallback; when the backend is reachable it replaces it.
// ---------------------------------------------------------------------------

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Distance is measured from the customer's real location. Without it we
 * show no distance rather than a misleading one.
 */
function withDistance(shop: Shop, from: LatLng | null): Shop {
  if (!from) return shop;
  const km = distanceKm(from, shop);
  return { ...shop, distanceKm: km, distance: formatDistance(km) };
}

function apiShopToApp(s: ApiShop): Shop {
  return {
    id: s.id,
    name: s.name,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    rating: s.rating,
    distance: "",
    openTime: s.openTime,
    closeTime: s.closeTime,
    isOpen: s.isOpen,
    deliveryRadiusKm: s.deliveryRadiusKm,
    categories: s.categories,
    image: s.image ?? undefined,
    ownerName: s.ownerName ?? undefined,
  };
}

function apiProductToApp(p: ApiProduct): Product {
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    unit: p.unit,
    image: p.image ?? undefined,
    shopId: p.shopId,
    shopName: p.shopName,
    category: p.category,
    stock: p.stock,
    description: p.description ?? undefined,
    isWeightBased: p.isWeightBased,
    isActive: p.isActive,
  };
}

function productToApiInput(p: Omit<Product, "id" | "shopId" | "shopName">): ProductInput {
  return {
    name: p.name,
    price: p.price,
    unit: p.unit,
    category: p.category,
    stock: p.stock,
    ...(p.description ? { description: p.description } : {}),
    isWeightBased: p.isWeightBased ?? false,
    isActive: p.isActive ?? true,
  };
}

function productToApiUpdate(u: Partial<Product>): ProductUpdate {
  const update: ProductUpdate = {};
  if (u.name !== undefined) update.name = u.name;
  if (u.price !== undefined) update.price = u.price;
  if (u.unit !== undefined) update.unit = u.unit;
  if (u.category !== undefined) update.category = u.category;
  if (u.stock !== undefined) update.stock = u.stock;
  if (u.description !== undefined) update.description = u.description;
  if (u.isWeightBased !== undefined) update.isWeightBased = u.isWeightBased;
  if (u.isActive !== undefined) update.isActive = u.isActive;
  return update;
}

function apiOrderToApp(o: ApiOrder): Order {
  return {
    id: o.id,
    shopId: o.shopId,
    shopName: o.shopName,
    items: o.items.map((it) => ({
      id: it.productId,
      name: it.name,
      price: it.price,
      unit: it.unit,
      quantity: it.quantity,
      selectedWeight: it.selectedWeight,
      shopId: o.shopId,
      shopName: o.shopName,
      category: "",
      stock: 0,
    })),
    total: o.total,
    deliveryFee: o.deliveryFee,
    status: o.status,
    mode: o.mode,
    address: o.address ?? undefined,
    distanceKm: o.distanceKm ?? undefined,
    customerPhone: o.customerPhone,
    paymentMethod: o.paymentMethod,
    placedAt: typeof o.placedAt === "string" ? o.placedAt : new Date(o.placedAt).toISOString(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const shopsWithDistance = useMemo(
    () => shops.map((s) => withDistance(s, userLocation)),
    [shops, userLocation],
  );
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>("loading");
  const isLive = catalogStatus === "ready";
  const [ordersLoadFailed, setOrdersLoadFailed] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<"pickup" | "delivery">("delivery");
  const [currentUser, setCurrentUserState] = useState<AppUser | null>(null);
  const [shopProducts, setShopProducts] = useState<Record<string, Product[]>>({});

  const isShopkeeper = currentUser?.role === "shopkeeper";

  // Load the catalog from the backend. A failed reload keeps what is already
  // on screen; a failed first load is reported so screens can offer a retry.
  const reloadCatalog = useCallback(async () => {
    setCatalogStatus((prev) => (prev === "ready" ? prev : "loading"));
    try {
      const apiShops = await apiListShops();
      const productEntries = await Promise.all(
        apiShops.map(
          async (s) =>
            [s.id, (await apiListShopProducts(s.id)).map(apiProductToApp)] as const,
        ),
      );
      setShops(apiShops.map(apiShopToApp));
      setShopProducts(Object.fromEntries(productEntries));
      setCatalogStatus("ready");
    } catch {
      setCatalogStatus((prev) => (prev === "ready" ? prev : "error"));
    }
  }, []);

  useEffect(() => {
    reloadCatalog();
  }, [reloadCatalog]);

  const refreshShops = useCallback(async () => {
    if (catalogStatus !== "ready") return;
    try {
      const latest = await apiListShops();
      // A shop that is new here also needs its products.
      if (latest.some((s) => !shopProducts[s.id])) await reloadCatalog();
      else setShops(latest.map(apiShopToApp));
    } catch {
      // Keep what is on screen.
    }
  }, [catalogStatus, shopProducts, reloadCatalog]);

  // Coming back to the app is a good moment to retry a failed load, or to see
  // which shops have opened or closed since.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (catalogStatus === "error") reloadCatalog();
      else refreshShops();
    });
    return () => sub.remove();
  }, [catalogStatus, reloadCatalog, refreshShops]);

  useEffect(() => {
    AsyncStorage.getItem("kk_cart").then((val) => {
      if (val) setCart(JSON.parse(val));
    });
    AsyncStorage.getItem("kk_orders").then((val) => {
      if (val) {
        const saved: Order[] = JSON.parse(val);
        setOrders(saved.filter((o) => !SAMPLE_ORDER_IDS.has(o.id)));
      }
    });
    AsyncStorage.getItem("kk_user").then((val) => {
      if (val) setCurrentUserState(JSON.parse(val));
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem("kk_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    AsyncStorage.setItem("kk_orders", JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    if (currentUser) {
      AsyncStorage.setItem("kk_user", JSON.stringify(currentUser));
    } else {
      AsyncStorage.removeItem("kk_user");
    }
  }, [currentUser]);

  const setCurrentUser = useCallback((user: AppUser | null) => {
    setCurrentUserState(user);
    // Logging out must also end the Supabase session; otherwise its token
    // would keep being attached to API requests.
    if (!user) {
      supabase.auth.signOut().catch(() => {});
    }
  }, []);

  // Identify the signed-in user to the API before real SMS login is live
  // (the server ignores this header once REQUIRE_AUTH is on; a verified
  // login token always takes precedence). A layout effect, because those run
  // before every ordinary effect, including those of the screens below: their
  // first request is refused without it.
  useLayoutEffect(() => {
    setExtraHeadersGetter(() =>
      currentUser ? { "x-demo-phone": currentUser.phone } : null,
    );
  }, [currentUser]);

  // Pull the signed-in user's orders from the backend (customer: their
  // history; shopkeeper: the shop's incoming orders).
  // Status changes on their way to the server, per order: `saved` is what the
  // server last confirmed. `count` tells a refresh that a change was made
  // while it was loading, so its answer is already out of date.
  const statusChanges = useRef({
    count: 0,
    pending: new Map<string, { last: Promise<unknown>; saved?: Order["status"] }>(),
  });
  /** Call before loading orders; the result says whether to use what came. */
  const watchStatusChanges = () => {
    const changes = statusChanges.current;
    const before = changes.count;
    return () => changes.pending.size === 0 && changes.count === before;
  };

  const refreshOrders = useCallback(async () => {
    if (!currentUser) return;
    const isCurrent = watchStatusChanges();
    try {
      const apiOrders =
        currentUser.role === "shopkeeper" && currentUser.shopId
          ? await apiListShopOrders(currentUser.shopId)
          : await apiListOrders({ phone: currentUser.phone });
      if (isCurrent()) setOrders(apiOrders.map(apiOrderToApp));
      setOrdersLoadFailed(false);
    } catch {
      // Keep whatever we have locally, but let screens say it may be stale.
      setOrdersLoadFailed(true);
    }
  }, [currentUser]);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  // Re-fetch a single order (used by the tracking screen to poll status).
  const refreshOrder = useCallback(async (orderId: string) => {
    const isCurrent = watchStatusChanges();
    try {
      const apiOrder = await apiGetOrder(orderId);
      if (!isCurrent()) return;
      setOrders((prev) =>
        prev.map((o) => (o.id === apiOrder.id ? apiOrderToApp(apiOrder) : o)),
      );
    } catch {
      // Offline — the next poll tries again.
    }
  }, []);

  // Shopkeepers see their full inventory, including hidden products.
  const refreshInventory = useCallback(async (shopId: string) => {
    try {
      const products = await apiListShopInventory(shopId);
      setShopProducts((prev) => ({ ...prev, [shopId]: products.map(apiProductToApp) }));
    } catch {
      // Offline — keep the local copy.
    }
  }, []);

  useEffect(() => {
    if (isLive && currentUser?.role === "shopkeeper" && currentUser.shopId) {
      refreshInventory(currentUser.shopId);
    }
  }, [isLive, currentUser, refreshInventory]);

  const refreshProducts = useCallback(async (shopId: string) => {
    try {
      const products = (await apiListShopProducts(shopId)).map(apiProductToApp);
      setShopProducts((prev) => ({ ...prev, [shopId]: products }));
      return products;
    } catch {
      return null; // keep what is on screen
    }
  }, []);

  const setLocalProducts = useCallback(
    (shopId: string, update: (products: Product[]) => Product[]) => {
      setShopProducts((prev) => ({ ...prev, [shopId]: update(prev[shopId] ?? []) }));
    },
    [],
  );

  // Inventory writes go to the server so customers see them. Edits are
  // applied optimistically; on failure the server copy is restored and the
  // error is rethrown for the screen to report.
  const addProduct = useCallback(
    async (shopId: string, product: Omit<Product, "id" | "shopId" | "shopName">) => {
      const created = await apiCreateProduct(shopId, productToApiInput(product));
      setLocalProducts(shopId, (list) => [...list, apiProductToApp(created)]);
    },
    [setLocalProducts],
  );

  const updateProduct = useCallback(
    async (shopId: string, productId: string, updates: Partial<Product>) => {
      setLocalProducts(shopId, (list) =>
        list.map((p) => (p.id === productId ? { ...p, ...updates } : p)),
      );
      try {
        const saved = await apiUpdateProduct(productId, productToApiUpdate(updates));
        setLocalProducts(shopId, (list) =>
          list.map((p) => (p.id === productId ? apiProductToApp(saved) : p)),
        );
      } catch (err) {
        await refreshInventory(shopId);
        throw err;
      }
    },
    [setLocalProducts, refreshInventory],
  );

  const deleteProduct = useCallback(
    async (shopId: string, productId: string) => {
      setLocalProducts(shopId, (list) => list.filter((p) => p.id !== productId));
      try {
        await apiDeleteProduct(productId);
      } catch (err) {
        await refreshInventory(shopId);
        throw err;
      }
    },
    [setLocalProducts, refreshInventory],
  );

  const toggleProductActive = useCallback(
    async (shopId: string, productId: string) => {
      const current = (shopProducts[shopId] ?? []).find((p) => p.id === productId);
      if (!current) return;
      await updateProduct(shopId, productId, { isActive: current.isActive === false });
    },
    [shopProducts, updateProduct],
  );

  // Shopkeeper onboarding. lookupMyShop runs before the user is signed in
  // to the app, so it passes the phone explicitly.
  const lookupMyShop = useCallback(async (phone: string): Promise<Shop | null> => {
    try {
      return apiShopToApp(await apiGetMyShop({ headers: { "x-demo-phone": phone } }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }, []);

  const registerShop = useCallback(async (input: RegisterShopRequest): Promise<Shop> => {
    const shop = apiShopToApp(await apiRegisterShop(input));
    setShops((prev) => [...prev.filter((s) => s.id !== shop.id), shop]);
    setShopProducts((prev) => ({ ...prev, [shop.id]: [] }));
    return shop;
  }, []);

  const updateShop = useCallback(async (shopId: string, changes: UpdateShopRequest) => {
    const shop = apiShopToApp(await apiUpdateShop(shopId, changes));
    setShops((prev) => prev.map((s) => (s.id === shop.id ? shop : s)));
  }, []);

  const addToCart = useCallback(
    (product: Product, opts?: CartOptions) => {
      setCart((prev) => {
        if (prev.length > 0 && prev[0].shopId !== product.shopId) {
          return prev;
        }
        const existing = prev.find((i) => i.id === product.id);
        if (existing) {
          if (opts?.selectedWeight && opts.selectedWeight !== existing.selectedWeight) {
            return prev.map((i) =>
              i.id === product.id
                ? { ...i, selectedWeight: opts.selectedWeight, price: opts.priceOverride ?? product.price, quantity: 1 }
                : i
            );
          }
          return prev.map((i) =>
            i.id === product.id ? { ...i, quantity: i.quantity + (opts?.quantity ?? 1) } : i,
          );
        }
        return [
          ...prev,
          {
            ...product,
            price: opts?.priceOverride ?? product.price,
            quantity: opts?.quantity ?? 1,
            selectedWeight: opts?.selectedWeight,
          },
        ];
      });
    },
    []
  );

  const replaceCart = useCallback(
    (product: Product, opts?: CartOptions) => {
      setCart([
        {
          ...product,
          price: opts?.priceOverride ?? product.price,
          quantity: opts?.quantity ?? 1,
          selectedWeight: opts?.selectedWeight,
        },
      ]);
    },
    []
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== productId));
    } else {
      setCart((prev) => prev.map((i) => (i.id === productId ? { ...i, quantity } : i)));
    }
  }, []);

  const setCartWeight = useCallback((productId: string, selectedWeight: string, price: number) => {
    setCart((prev) =>
      prev.map((i) => (i.id === productId ? { ...i, selectedWeight, price, quantity: 1 } : i)),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const reorder = useCallback(
    async (order: Order) => {
      const products = (await refreshProducts(order.shopId)) ?? shopProducts[order.shopId];
      const unavailable: string[] = [];
      const items = order.items.flatMap((past): CartItem[] => {
        const product = products?.find((p) => p.id === past.id && p.isActive !== false);
        const quantity = product
          ? Math.min(past.quantity, maxQuantity(product, past.selectedWeight))
          : 0;
        if (!product || quantity < past.quantity) unavailable.push(past.name);
        if (!product || quantity === 0) return [];
        const weight = past.selectedWeight ? baseQuantity(past.selectedWeight) : null;
        return [
          {
            ...product,
            quantity,
            selectedWeight: past.selectedWeight,
            price: weight ? priceForWeight(weight, product.price) : product.price,
          },
        ];
      });
      if (items.length > 0) setCart(items);
      return { added: items.length, unavailable };
    },
    [shopProducts, refreshProducts],
  );

  const placeOrder = useCallback(
    async (
      address: { address: string; location?: LatLng } | null,
      paymentMethod: "cod" | "upi",
    ): Promise<Order> => {
      // The order goes to the shop the items came from, never to whichever
      // shop page was opened last.
      const cartShop = cart[0];
      if (!cartShop) {
        throw new Error("placeOrder: cart is empty");
      }

      if (!currentUser) {
        throw new Error("placeOrder: not signed in");
      }

      // An order exists only once the server has it. There is deliberately no
      // local fallback: the shop would never see such an order.
      const apiOrder = await apiPlaceOrder({
        shopId: cartShop.shopId,
        customerPhone: currentUser.phone,
        mode: deliveryMode,
        ...(deliveryMode === "delivery" && address
          ? { address: address.address, deliveryLocation: address.location }
          : {}),
        paymentMethod,
        items: cart.map((i) => ({
          productId: i.id,
          quantity: i.quantity,
          ...(i.selectedWeight ? { selectedWeight: i.selectedWeight } : {}),
        })),
      });
      const newOrder = apiOrderToApp(apiOrder);
      setOrders((prev) => [newOrder, ...prev]);
      setCart([]);
      refreshProducts(cartShop.shopId); // stock has gone down
      return newOrder;
    },
    [cart, deliveryMode, currentUser, refreshProducts]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: Order["status"]) => {
      const changes = statusChanges.current;
      const setStatus = (next: Order["status"]) =>
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: next } : o)));

      // Show it at once, then save it. Changes to one order are sent one after
      // the other, as the server refuses to skip a step.
      const change = changes.pending.get(orderId) ?? {
        last: Promise.resolve(),
        saved: orders.find((o) => o.id === orderId)?.status,
      };
      const request = change.last.then(() => apiUpdateOrderStatus(orderId, { status }));
      const done = request.catch(() => {});
      change.last = done;
      changes.pending.set(orderId, change);
      setStatus(status);

      /** True if nothing newer is waiting for this order. */
      const finish = () => {
        if (change.last !== done) return false;
        changes.pending.delete(orderId);
        changes.count += 1;
        return true;
      };
      try {
        const updated = apiOrderToApp(await request);
        change.saved = updated.status;
        if (finish()) setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        return true;
      } catch {
        // Not saved: undo it, then fetch the server's version. If that fails
        // too, the shopkeeper's screens show that orders are out of date.
        if (finish()) {
          if (change.saved) setStatus(change.saved);
          refreshOrders();
        }
        return false;
      }
    },
    [orders, refreshOrders]
  );

  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartShopId = cart.length > 0 ? cart[0].shopId : null;

  const getProductsByShopCtx = useCallback(
    (shopId: string) => shopProducts[shopId] ?? [],
    [shopProducts],
  );

  const getProductByIdCtx = useCallback(
    (productId: string) => {
      for (const products of Object.values(shopProducts)) {
        const found = products.find((p) => p.id === productId);
        if (found) return found;
      }
      return undefined;
    },
    [shopProducts],
  );

  return (
    <AppContext.Provider
      value={{
        cart,
        orders,
        shops: shopsWithDistance,
        userLocation,
        setUserLocation,
        catalogStatus,
        reloadCatalog,
        refreshShops,
        refreshOrders,
        ordersLoadFailed,
        refreshOrder,
        getProductsByShop: getProductsByShopCtx,
        getProductById: getProductByIdCtx,
        deliveryMode,
        isShopkeeper,
        currentUser,
        setCurrentUser,
        shopProducts,
        addProduct,
        updateProduct,
        deleteProduct,
        toggleProductActive,
        refreshInventory,
        refreshProducts,
        lookupMyShop,
        registerShop,
        updateShop,
        cartShopId,
        addToCart,
        replaceCart,
        setCartWeight,
        reorder,
        removeFromCart,
        updateQuantity,
        clearCart,
        setDeliveryMode,
        placeOrder,
        updateOrderStatus,
        cartTotal,
        cartCount,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
