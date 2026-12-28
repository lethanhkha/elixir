import type {
  OrderDetailCustomer,
  OrderDetailStaff,
  PaymentIntentResponse,
  PublicMenuResponse,
  QuoteResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Plus, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ProductImage } from "../../../components/ProductImage";
import { apiFetch } from "../../../lib/api";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { usePosTabsStore } from "./posTabsStore";

export function PosPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const queryClient = useQueryClient();
  const {
    tabs,
    activeTab,
    setActiveTabId,
    addNewTab,
    closeTab,
    updateActiveTab,
    addItemToActiveTab,
    updateItemQty,
  } = usePosTabsStore();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [cashTenderedInput, setCashTenderedInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const menuQuery = useQuery({
    queryKey: ["public-menu"],
    queryFn: () => apiFetch<PublicMenuResponse>("/api/v1/catalog/menu"),
  });

  const categories = menuQuery.data?.categories ?? [];
  const visibleProducts = categories.flatMap((c) =>
    selectedCategoryId === "ALL" || selectedCategoryId === c.id
      ? c.products
      : [],
  );

  const draftTotalVnd = activeTab.items.reduce(
    (sum, i) => sum + i.unitPriceVnd * i.quantity,
    0,
  );

  const handleSubmitAndAccept = async () => {
    if (activeTab.items.length === 0) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const quoteItems = activeTab.items.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
        optionValueIds: i.optionValueIds,
      }));
      const quote = await staffFetch<QuoteResponse>("/api/v1/quotes", {
        method: "POST",
        body: JSON.stringify({
          channel: activeTab.channel,
          items: quoteItems,
        }),
      });

      const created = await staffFetch<OrderDetailCustomer>("/api/v1/orders", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          channel: activeTab.channel,
          contactName: activeTab.contactName.trim() || undefined,
          items: quoteItems,
          quoteHash: quote.quoteHash,
          quoteExpiresAt: quote.expiresAt,
        }),
      });

      const accepted = await staffFetch<OrderDetailStaff>(
        `/api/v1/orders/${created.id}/accept`,
        {
          method: "POST",
          idempotencyKey: crypto.randomUUID(),
          body: JSON.stringify({ expectedVersion: created.version }),
        },
      );

      updateActiveTab((tab) => ({
        ...tab,
        status: "AWAITING_PAYMENT",
        submittedOrderId: accepted.id,
        submittedOrderVersion: accepted.version,
        publicCode: accepted.publicCode,
        totalNetVnd: accepted.paymentSummary.totalNetVnd,
      }));
      setCashTenderedInput(accepted.paymentSummary.totalNetVnd);
      await queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCollectCash = async () => {
    if (
      !activeTab.submittedOrderId ||
      activeTab.submittedOrderVersion === null
    ) {
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const payment = await staffFetch<PaymentIntentResponse>(
        "/api/v1/payment-intents",
        {
          method: "POST",
          idempotencyKey: crypto.randomUUID(),
          body: JSON.stringify({
            orderId: activeTab.submittedOrderId,
            method: "CASH",
            expectedVersion: activeTab.submittedOrderVersion,
            cashTenderedVnd: cashTenderedInput.trim() || undefined,
          }),
        },
      );

      updateActiveTab((tab) => ({
        ...tab,
        status: "PAID",
        changeVnd: payment.changeVnd,
      }));
      await queryClient.invalidateQueries({ queryKey: ["active-shift"] });
      await queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <StaffShell title="POS Đa Tab Tại Quầy" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ activeShift }) => (
        <div className="space-y-4">
          {!activeShift && (
            <div className="flex items-center justify-between border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span>
                  Chưa có ca làm việc đang mở. Vui lòng mở ca trước khi thu tiền mặt.
                </span>
              </div>
              <Link to="/staff/shifts" className="font-bold underline">
                Mở ca ngay →
              </Link>
            </div>
          )}

          {/* Multi-tab order bar */}
          <div
            data-testid="pos-tab-bar"
            className="flex flex-wrap items-center gap-1.5 border-b border-[var(--hairline-strong)] pb-2"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab.id;
              const statusSuffix =
                tab.status === "AWAITING_PAYMENT"
                  ? " · Chờ TT"
                  : tab.status === "PAID"
                    ? " · Đã thu"
                    : "";
              return (
                <div
                  key={tab.id}
                  className={`relative inline-flex items-center border text-xs font-bold transition-colors ${
                    isActive
                      ? "border-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline-strong)] bg-[var(--cream-raised)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="pos-tab-active"
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute inset-0 bg-[var(--ink)]"
                    />
                  )}
                  <button
                    type="button"
                    data-testid={`pos-tab-${tab.number}`}
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setErrorMsg(null);
                      setCashTenderedInput(tab.totalNetVnd ?? "");
                    }}
                    className="relative z-10 px-3 py-2"
                  >
                    Đơn #{tab.number}
                    {statusSuffix}
                  </button>
                  <button
                    type="button"
                    aria-label={`Đóng Đơn #${tab.number}`}
                    onClick={() => closeTab(tab.id)}
                    className="relative z-10 px-2 py-2 opacity-60 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addNewTab}
              className="inline-flex items-center gap-1 border border-dashed border-[var(--ink)] px-3 py-2 text-xs font-bold hover:bg-[var(--ink)]/5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Đơn mới</span>
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Menu */}
            <section className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId("ALL")}
                  className={`border px-3 py-1 text-xs font-semibold ${
                    selectedCategoryId === "ALL"
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline)] bg-[var(--cream-raised)]"
                  }`}
                >
                  Tất cả
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`border px-3 py-1 text-xs font-semibold ${
                      selectedCategoryId === cat.id
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                        : "border-[var(--hairline)] bg-[var(--cream-raised)]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {visibleProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-start gap-3 border border-[var(--hairline)] bg-[var(--cream-raised)] p-3"
                  >
                    <ProductImage
                      imageKey={product.imageKey}
                      name={product.name}
                      className="h-14 w-14 shrink-0 border border-[var(--hairline)]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-bold">
                        {product.name}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {product.variants.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            disabled={activeTab.status !== "DRAFT"}
                            onClick={() =>
                              addItemToActiveTab({
                                productId: product.id,
                                productName: product.name,
                                variantId: v.id,
                                variantLabel: `${v.sizeCode}`,
                                optionValueIds: [],
                                optionLabels: [],
                                unitPriceVnd: Number(v.basePriceVnd),
                              })
                            }
                            className="border border-[var(--hairline-strong)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--ink)] hover:text-[var(--cream)] disabled:opacity-40"
                          >
                            {v.sizeCode} · {formatVnd(BigInt(v.basePriceVnd))}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Right: Active Tab Ticket */}
            <section className="space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4 lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Đơn #{activeTab.number}
                  </h2>
                  {activeTab.publicCode && (
                    <p className="font-mono text-xs text-[var(--slate-muted)]">
                      Mã đơn: {activeTab.publicCode}
                    </p>
                  )}
                </div>
                <span className="font-mono text-xs font-bold uppercase">
                  {activeTab.status}
                </span>
              </div>

              {activeTab.status === "DRAFT" && (
                <div>
                  <label
                    htmlFor="pos-contact-name"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                  >
                    Tên khách (tùy chọn)
                  </label>
                  <input
                    id="pos-contact-name"
                    type="text"
                    value={activeTab.contactName}
                    onChange={(e) =>
                      updateActiveTab((tab) => ({
                        ...tab,
                        contactName: e.target.value,
                      }))
                    }
                    placeholder="Khách tại quầy"
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-1.5 text-sm"
                  />
                </div>
              )}

              <div className="max-h-64 space-y-2 overflow-y-auto">
                {activeTab.items.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--slate-muted)]">
                    Chưa có món trong tab này. Chọn món ở danh sách bên trái.
                  </p>
                ) : (
                  activeTab.items.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between border-b border-[var(--hairline)] pb-2 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          {item.productName} ({item.variantLabel})
                        </p>
                        <p className="text-[var(--slate-muted)]">
                          {formatVnd(item.unitPriceVnd)}/ly
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {activeTab.status === "DRAFT" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.key, -1)}
                              className="border border-[var(--hairline-strong)] px-2 py-0.5 font-bold"
                            >
                              -
                            </button>
                            <span className="font-mono font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.key, 1)}
                              className="border border-[var(--hairline-strong)] px-2 py-0.5 font-bold"
                            >
                              +
                            </button>
                          </>
                        ) : (
                          <span className="font-mono font-bold">
                            ×{item.quantity}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--hairline)] pt-3 font-bold">
                <span>Tổng cộng</span>
                <span className="font-mono text-lg tabular-nums">
                  {formatVnd(
                    activeTab.totalNetVnd
                      ? BigInt(activeTab.totalNetVnd)
                      : draftTotalVnd,
                  )}
                </span>
              </div>

              {errorMsg && (
                <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2.5 text-xs text-[var(--coral)]">
                  {errorMsg}
                </div>
              )}

              {activeTab.status === "DRAFT" && (
                <button
                  type="button"
                  disabled={activeTab.items.length === 0 || busy}
                  onClick={handleSubmitAndAccept}
                  className="w-full bg-[var(--ink)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--cream)] disabled:opacity-40"
                >
                  {busy ? "Đang xử lý..." : "Gửi & Tiếp nhận đơn →"}
                </button>
              )}

              {activeTab.status === "AWAITING_PAYMENT" && (
                <div className="space-y-3 border-t border-[var(--hairline)] pt-3">
                  <label
                    htmlFor="pos-cash-tendered"
                    className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                  >
                    Tiền khách đưa (VND)
                  </label>
                  <input
                    id="pos-cash-tendered"
                    type="number"
                    value={cashTenderedInput}
                    onChange={(e) => setCashTenderedInput(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm font-bold"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCollectCash}
                    className="w-full bg-[var(--lime)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--ink)] disabled:opacity-50"
                  >
                    {busy ? "Đang thu tiền..." : "Xác nhận thu tiền mặt"}
                  </button>
                </div>
              )}

              {activeTab.status === "PAID" && (
                <div className="border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Đã thu tiền mặt hoàn tất</span>
                  </div>
                  {activeTab.changeVnd !== null && (
                    <p className="mt-1">
                      Tiền thừa trả khách:{" "}
                      <strong>{formatVnd(BigInt(activeTab.changeVnd))}</strong>
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
