import { formatVnd } from "@elixir/domain";
import { ArrowLeft, ShoppingBag, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ProductImage } from "../../components/ProductImage";
import { useCartStore } from "../menu/cartStore";

export function CartPage() {
  const navigate = useNavigate();
  const { items, totalCount, totalVnd, updateQuantity, clearCart } =
    useCartStore();

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--cream)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại thực đơn</span>
          </Link>
          <span className="font-mono text-xs uppercase tracking-widest text-[var(--slate-muted)]">
            Giỏ hàng
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">
              Giỏ hàng của bạn
            </h1>
            <p className="mt-1 text-sm text-[var(--slate-muted)]">
              Kiểm tra lại từng món và tùy chỉnh trước khi xác nhận báo giá.
            </p>
          </div>
          {totalCount > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--coral)] hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa toàn bộ</span>
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="border border-[var(--hairline)] bg-[var(--cream-raised)] p-10 text-center">
            <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-[var(--slate-muted)]" />
            <p className="font-display text-lg font-semibold">
              Giỏ hàng đang trống
            </p>
            <p className="mt-1 text-sm text-[var(--slate-muted)]">
              Hãy chọn một ly đồ uống yêu thích từ thực đơn Elixir.
            </p>
            <Link
              to="/menu"
              className="mt-5 inline-block bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
            >
              Khám phá thực đơn
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-[var(--hairline)] border border-[var(--hairline)] bg-[var(--cream-raised)]">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ProductImage
                      imageKey={item.imageKey}
                      name={item.productName}
                      className="h-14 w-14 shrink-0 border border-[var(--hairline)]"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold">
                        {item.productName}
                      </p>
                      <p className="text-xs text-[var(--slate-muted)]">
                        Size {item.variantLabel} ·{" "}
                        {formatVnd(item.unitPriceVnd)}/ly
                      </p>
                      {item.selectedOptions.length > 0 && (
                        <p className="mt-1 text-xs text-[var(--ink)]/80">
                          Tùy chọn:{" "}
                          {item.selectedOptions
                            .map((o) => o.valueName)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="inline-flex items-center border border-[var(--hairline-strong)]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, -1)}
                        aria-label={`Giảm ${item.productName}`}
                        className="px-3 py-1 text-sm font-bold hover:bg-[var(--ink)]/5"
                      >
                        -
                      </button>
                      <span className="min-w-8 text-center font-mono text-sm font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, 1)}
                        aria-label={`Tăng ${item.productName}`}
                        className="px-3 py-1 text-sm font-bold hover:bg-[var(--ink)]/5"
                      >
                        +
                      </button>
                    </div>
                    <span className="w-24 text-right font-mono text-sm font-bold tabular-nums">
                      {formatVnd(item.unitPriceVnd * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-[var(--hairline-strong)] bg-[var(--ink)] p-5 text-[var(--cream)]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[var(--cream)]/75">
                  Tạm tính ({totalCount} ly)
                </span>
                <span className="font-mono text-xl font-bold tabular-nums text-[var(--lime)]">
                  {formatVnd(totalVnd)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/checkout")}
                className="mt-4 w-full bg-[var(--lime)] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[var(--ink)] transition hover:opacity-90"
              >
                Tiếp tục đặt món →
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
