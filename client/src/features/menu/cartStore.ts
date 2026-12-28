import { useEffect, useState } from "react";

export interface CartItem {
  key: string;
  productId: string;
  productCode: string;
  productName: string;
  imageKey?: string | null;
  variantId: string;
  variantLabel: string;
  selectedOptions: Array<{
    groupName: string;
    valueId: string;
    valueName: string;
    extraPriceVnd: number;
  }>;
  unitPriceVnd: number;
  quantity: number;
}

const STORAGE_KEY = "elixir_guest_cart_v1";

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function useCartStore() {
  const [items, setItems] = useState<CartItem[]>(() => readStoredCart());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const addItem = (newItem: Omit<CartItem, "key">) => {
    const optionKey = newItem.selectedOptions
      .map((o) => o.valueId)
      .sort()
      .join("|");
    const key = `${newItem.productId}:${newItem.variantId}:${optionKey}`;

    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + newItem.quantity } : i,
        );
      }
      return [...prev, { ...newItem, key }];
    });
  };

  const updateQuantity = (key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + delta } : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalVnd = items.reduce(
    (sum, i) => sum + i.unitPriceVnd * i.quantity,
    0,
  );

  return {
    items,
    addItem,
    updateQuantity,
    clearCart,
    totalCount,
    totalVnd,
  };
}
