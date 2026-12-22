import { useState } from "react";

export interface PosDraftItem {
  key: string;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  optionValueIds: string[];
  optionLabels: string[];
  unitPriceVnd: number;
  quantity: number;
}

export type PosTabStatus = "DRAFT" | "AWAITING_PAYMENT" | "PAID";

export interface PosTab {
  id: string;
  number: number;
  status: PosTabStatus;
  channel: "COUNTER" | "PICKUP";
  contactName: string;
  items: PosDraftItem[];
  submittedOrderId: string | null;
  submittedOrderVersion: number | null;
  publicCode: string | null;
  totalNetVnd: string | null;
  changeVnd: string | null;
}

function createTab(number: number): PosTab {
  return {
    id: crypto.randomUUID(),
    number,
    status: "DRAFT",
    channel: "COUNTER",
    contactName: "",
    items: [],
    submittedOrderId: null,
    submittedOrderVersion: null,
    publicCode: null,
    totalNetVnd: null,
    changeVnd: null,
  };
}

export function usePosTabsStore() {
  const [tabs, setTabs] = useState<PosTab[]>(() => [createTab(1)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]!.id);
  const [nextNumber, setNextNumber] = useState(2);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]!;

  const addNewTab = () => {
    const tab = createTab(nextNumber);
    setNextNumber((n) => n + 1);
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
  };

  const closeTab = (tabId: string) => {
    setTabs((prev) => {
      if (prev.length <= 1) {
        const fresh = createTab(nextNumber);
        setNextNumber((n) => n + 1);
        setActiveTabId(fresh.id);
        return [fresh];
      }
      const filtered = prev.filter((t) => t.id !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(filtered[filtered.length - 1]!.id);
      }
      return filtered;
    });
  };

  const updateActiveTab = (updater: (tab: PosTab) => PosTab) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? updater(t) : t)),
    );
  };

  const addItemToActiveTab = (item: Omit<PosDraftItem, "key" | "quantity">) => {
    const optKey = [...item.optionValueIds].sort().join("|");
    const key = `${item.variantId}:${optKey}`;
    updateActiveTab((tab) => {
      if (tab.status !== "DRAFT") return tab;
      const existing = tab.items.find((i) => i.key === key);
      if (existing) {
        return {
          ...tab,
          items: tab.items.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + 1 } : i,
          ),
        };
      }
      return {
        ...tab,
        items: [...tab.items, { ...item, key, quantity: 1 }],
      };
    });
  };

  const updateItemQty = (key: string, delta: number) => {
    updateActiveTab((tab) => {
      if (tab.status !== "DRAFT") return tab;
      return {
        ...tab,
        items: tab.items
          .map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + delta } : i,
          )
          .filter((i) => i.quantity > 0),
      };
    });
  };

  return {
    tabs,
    activeTab,
    setActiveTabId,
    addNewTab,
    closeTab,
    updateActiveTab,
    addItemToActiveTab,
    updateItemQty,
  };
}
