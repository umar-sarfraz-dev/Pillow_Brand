import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CART_STORAGE_KEY = "pillow_cart_v1";

export interface CartItem {
  key: string;
  slug: string;
  name: string;
  variantId?: string;
  variantLabel?: string;
  imageUrl?: string;
  unitPriceMinor: number;
  currency: string;
  quantity: number;
}

export interface AddToCartInput {
  slug: string;
  name: string;
  variantId?: string;
  variantLabel?: string;
  imageUrl?: string;
  unitPriceMinor: number;
  currency: string;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalMinor: number;
  currency: string;
  isAdmin: boolean;
  userRole: string | null;
  addItem: (input: AddToCartInput) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function buildCartItemKey(slug: string, variantId?: string) {
  return variantId ? `${slug}::${variantId}` : slug;
}

function readStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        typeof item === "object" &&
        item !== null &&
        typeof item.key === "string" &&
        typeof item.slug === "string" &&
        typeof item.name === "string" &&
        typeof item.unitPriceMinor === "number" &&
        Number.isSafeInteger(item.unitPriceMinor) &&
        typeof item.currency === "string" &&
        typeof item.quantity === "number" &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity >= 1,
    );
  } catch {
    return [];
  }
}

export function CartProvider({
  children,
  userRole = null,
}: {
  children: React.ReactNode;
  userRole?: string | null;
}) {
  const isAdmin = userRole === "admin";
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setItems(readStoredCart());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addItem = useCallback((input: AddToCartInput) => {
    if (isAdmin) return;
    const key = buildCartItemKey(input.slug, input.variantId);
    const qtyToAdd = Math.max(1, Math.min(99, Math.trunc(input.quantity)));

    setItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? {
                ...item,
                name: input.name,
                variantLabel: input.variantLabel,
                imageUrl: input.imageUrl,
                unitPriceMinor: input.unitPriceMinor,
                currency: input.currency,
                quantity: Math.min(99, item.quantity + qtyToAdd),
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          key,
          slug: input.slug,
          name: input.name,
          ...(input.variantId ? { variantId: input.variantId } : {}),
          ...(input.variantLabel ? { variantLabel: input.variantLabel } : {}),
          ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
          unitPriceMinor: input.unitPriceMinor,
          currency: input.currency,
          quantity: qtyToAdd,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    const clamped = Math.max(0, Math.min(99, Math.trunc(quantity)));
    setItems((prev) =>
      clamped <= 0
        ? prev.filter((item) => item.key !== key)
        : prev.map((item) =>
            item.key === key ? { ...item, quantity: clamped } : item,
          ),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalMinor = items.reduce(
      (sum, item) => sum + item.unitPriceMinor * item.quantity,
      0,
    );
    const currency = items[0]?.currency ?? "PKR";

    return {
      items,
      itemCount,
      subtotalMinor,
      currency,
      isAdmin,
      userRole,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [items, isAdmin, userRole, addItem, updateQuantity, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

const FALLBACK_CART: CartContextValue = {
  items: [],
  itemCount: 0,
  subtotalMinor: 0,
  currency: "PKR",
  isAdmin: false,
  userRole: null,
  addItem: () => {},
  updateQuantity: () => {},
  removeItem: () => {},
  clearCart: () => {},
};

export function useCart() {
  return useContext(CartContext) ?? FALLBACK_CART;
}
