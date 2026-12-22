import { formatVnd } from "@elixir/domain";
import { ShoppingBag, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { CartItem } from "./cartStore";

interface QuickCartBarProps {
  items: CartItem[];
  totalCount: number;
  totalVnd: number;
  onUpdateQty: (key: string, delta: number) => void;
  onClear: () => void;
}

export function QuickCartBar({
  items,
  totalCount,
  totalVnd,
  onUpdateQty,
  onClear,
}: QuickCartBarProps) {
  const [expanded, setExpanded] = useState(false);

  if (totalCount === 0) {
    return null;
  }

  return (
    <div
      data-testid="quick-cart-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--hairline-strong)] bg-[var(--ink)] text-[var(--cream)]"
    >
      {expanded && (
        <div className="mx-auto max-h-72 max-w-4xl overflow-y-auto border-b border-[var(--cream)]/15 px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cream)]/75">
              M02 · Giỏ hàng tạm ({totalCount} ly)
            </span>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 text-xs text-[var(--coral)] hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa giỏ</span>
            </button>
          </div>
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 border border-[var(--cream)]/15 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {item.productName} ({item.variantLabel})
                  </p>
                  {item.selectedOptions.length > 0 && (
                    <p className="truncate text-[var(--cream)]/70">
                      {item.selectedOptions.map((o) => o.valueName).join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.key, -1)}
                    aria-label={`Giảm ${item.productName}`}
                    className="border border-[var(--cream)]/25 px-2 py-0.5 font-bold"
                  >
                    -
                  </button>
                  <span className="tabular-nums font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.key, 1)}
                    aria-label={`Tăng ${item.productName}`}
                    className="border border-[var(--cream)]/25 px-2 py-0.5 font-bold"
                  >
                    +
                  </button>
                  <span className="ml-2 w-20 text-right tabular-nums font-bold">
                    {formatVnd(item.unitPriceVnd * item.quantity)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex items-center gap-2.5 text-left"
        >
          <ShoppingBag className="h-4 w-4 text-[var(--lime)]" />
          <div>
            <p className="text-xs text-[var(--cream)]/75">
              {totalCount} món trong giỏ
            </p>
            <p className="tabular-nums text-sm font-bold">
              {formatVnd(totalVnd)}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="border border-[var(--cream)]/30 bg-[var(--cream)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
          >
            {expanded ? "Thu gọn giỏ" : "Xem giỏ hàng"}
          </button>
          <Link
            to="/cart"
            className="bg-[var(--lime)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
          >
            Đặt món →
          </Link>
        </div>
      </div>
    </div>
  );
}
