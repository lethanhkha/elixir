import type {
  OrderDetailCustomer,
  QuoteResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { guestFetch } from "../../lib/session";
import { useCartStore } from "../menu/cartStore";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { items, clearCart } = useCartStore();
  const [channel, setChannel] = useState<"PICKUP" | "COUNTER" | "DINE_IN">(
    () =>
      window.sessionStorage.getItem("elixir_table_code") ? "DINE_IN" : "PICKUP",
  );
  const [tableCode] = useState(
    () => window.sessionStorage.getItem("elixir_table_code") ?? "",
  );
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | undefined>(undefined);
  const [contactName, setContactName] = useState("");
  const [pickupMinutes, setPickupMinutes] = useState(20);
  const [note, setNote] = useState("");
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const quoteItems = useMemo(
    () =>
      items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
        optionValueIds: item.selectedOptions.map((o) => o.valueId),
      })),
    [items],
  );

  const pickupAtIso = useMemo(
    () =>
      channel === "PICKUP"
        ? new Date(Date.now() + pickupMinutes * 60_000).toISOString()
        : undefined,
    [channel, pickupMinutes],
  );

  const quoteQuery = useQuery({
    queryKey: ["quote", channel, pickupMinutes, quoteItems, appliedPromo, tableCode],
    enabled: items.length > 0,
    queryFn: () =>
      guestFetch<QuoteResponse>("/api/v1/quotes", {
        method: "POST",
        body: JSON.stringify({
          channel,
          tableCode: channel === "DINE_IN" && tableCode ? tableCode : undefined,
          pickupAt: pickupAtIso,
          promoCode: appliedPromo,
          items: quoteItems,
        }),
      }),
  });

  const submitMutation = useMutation({
    mutationFn: async (quote: QuoteResponse) =>
      guestFetch<OrderDetailCustomer>("/api/v1/orders", {
        method: "POST",
        idempotencyKey,
        body: JSON.stringify({
          channel,
          tableCode: channel === "DINE_IN" && tableCode ? tableCode : undefined,
          pickupAt: pickupAtIso,
          promoCode: quote.promoCode ?? undefined,
          contactName: contactName.trim() || undefined,
          note: note.trim() || undefined,
          items: quoteItems,
          quoteHash: quote.quoteHash,
          quoteExpiresAt: quote.expiresAt,
        }),
      }),
    onSuccess: (order) => {
      clearCart();
      navigate(`/orders/${order.id}/payment`, { replace: true });
    },
  });

  if (items.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-4 text-center text-[var(--ink)]">
        <p className="font-display text-lg font-bold">
          Không có món nào để thanh toán
        </p>
        <Link
          to="/menu"
          className="mt-4 bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
        >
          Về thực đơn
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--cream)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại giỏ hàng</span>
          </Link>
          <span className="font-mono text-xs uppercase tracking-widest text-[var(--slate-muted)]">
            Xác nhận đơn
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Xác nhận đặt món</h1>
          <p className="mt-1 text-sm text-[var(--slate-muted)]">
            Giá được xác thực trực tiếp từ máy chủ và tách riêng từng ly khi pha chế.
          </p>
        </div>

        <section className="space-y-4 border border-[var(--hairline)] bg-[var(--cream-raised)] p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
            1. Hình thức nhận món
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setChannel("PICKUP")}
              className={`border p-3 text-left text-sm transition ${
                channel === "PICKUP"
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                  : "border-[var(--hairline)] hover:border-[var(--ink)]"
              }`}
            >
              <p className="font-bold">Tự đến lấy (PICKUP)</p>
              <p className="mt-0.5 text-xs opacity-75">
                Hẹn giờ ghé quầy nhận nhanh
              </p>
            </button>
            <button
              type="button"
              onClick={() => setChannel("COUNTER")}
              className={`border p-3 text-left text-sm transition ${
                channel === "COUNTER"
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                  : "border-[var(--hairline)] hover:border-[var(--ink)]"
              }`}
            >
              <p className="font-bold">Tại quầy (COUNTER)</p>
              <p className="mt-0.5 text-xs opacity-75">
                Thanh toán tiền mặt tại quầy
              </p>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="contact-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Tên người nhận
              </label>
              <input
                id="contact-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ví dụ: Minh Anh"
                className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm outline-none focus:border-[var(--ink)]"
              />
            </div>

            {channel === "PICKUP" && (
              <div>
                <label
                  htmlFor="pickup-minutes"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                >
                  Thời gian nhận dự kiến
                </label>
                <div className="flex items-center gap-2 border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2">
                  <Clock className="h-4 w-4 text-[var(--slate-muted)]" />
                  <select
                    id="pickup-minutes"
                    value={pickupMinutes}
                    onChange={(e) => setPickupMinutes(Number(e.target.value))}
                    className="w-full bg-transparent text-sm outline-none"
                  >
                    <option value={15}>Sau 15 phút</option>
                    <option value={20}>Sau 20 phút</option>
                    <option value={30}>Sau 30 phút</option>
                    <option value={45}>Sau 45 phút</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="order-note"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
            >
              Ghi chú đơn hàng
            </label>
            <input
              id="order-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Đóng gói riêng từng ly"
              className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm outline-none focus:border-[var(--ink)]"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1">
              <label
                htmlFor="promo-code"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mã khuyến mãi (vd: ELIXIR10K)
              </label>
              <input
                id="promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Nhập mã giảm giá"
                className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm uppercase"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setAppliedPromo(promoInput.trim() ? promoInput.trim().toUpperCase() : undefined)
              }
              className="border border-[var(--ink)] bg-[var(--cream)] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[var(--ink)] hover:text-[var(--cream)]"
            >
              Áp dụng
            </button>
          </div>
        </section>

        <section className="space-y-3 border border-[var(--hairline)] bg-[var(--cream-raised)] p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
            2. Chi tiết báo giá từ máy chủ
          </h2>

          {quoteQuery.isLoading && (
            <p className="text-sm text-[var(--slate-muted)]">
              Đang tính báo giá...
            </p>
          )}

          {quoteQuery.isError && (
            <p className="text-sm text-[var(--coral)]">
              {(quoteQuery.error as Error).message}
            </p>
          )}

          {quoteQuery.data && (
            <div className="space-y-2 text-sm">
              {quoteQuery.data.items.map((line, idx) => (
                <div
                  key={`${line.variantId}-${idx}`}
                  className="flex items-start justify-between gap-2 border-b border-[var(--hairline)] pb-2"
                >
                  <div>
                    <p className="font-semibold">
                      {line.quantity}× {line.productName} ({line.variantName})
                    </p>
                    {line.optionLabels.length > 0 && (
                      <p className="text-xs text-[var(--slate-muted)]">
                        {line.optionLabels.join(", ")}
                      </p>
                    )}
                  </div>
                  <span className="font-mono font-bold tabular-nums">
                    {formatVnd(BigInt(line.lineGrossVnd))}
                  </span>
                </div>
              ))}

              {quoteQuery.data.discountTotalVnd !== "0" && (
                <div className="flex items-center justify-between text-sm text-emerald-800">
                  <span>Giảm giá ({quoteQuery.data.promoCode})</span>
                  <span className="font-mono font-bold tabular-nums">
                    -{formatVnd(BigInt(quoteQuery.data.discountTotalVnd))}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 text-base font-bold">
                <span>Tổng thanh toán</span>
                <span className="font-mono text-xl tabular-nums">
                  {formatVnd(BigInt(quoteQuery.data.netTotalVnd))}
                </span>
              </div>
            </div>
          )}
        </section>

        {submitMutation.isError && (
          <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-sm text-[var(--coral)]">
            {(submitMutation.error as Error).message}
          </div>
        )}

        <button
          type="button"
          disabled={!quoteQuery.data || submitMutation.isPending}
          onClick={() => quoteQuery.data && submitMutation.mutate(quoteQuery.data)}
          className="flex w-full items-center justify-center gap-2 bg-[var(--ink)] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)] transition hover:opacity-90 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4 text-[var(--lime)]" />
          <span>
            {submitMutation.isPending ? "Đang gửi đơn..." : "Xác nhận đặt đơn"}
          </span>
        </button>
      </main>
    </div>
  );
}
