import type { OrderDetailCustomer, UnitStatus } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { guestFetch } from "../../lib/session";

const UNIT_STATUS_LABEL: Record<UnitStatus, string> = {
  PENDING: "Chờ tiếp nhận",
  QUEUED: "Trong hàng đợi pha",
  IN_PROGRESS: "Đang pha chế",
  READY: "Sẵn sàng nhận",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã hủy",
};

const UNIT_STATUS_STYLE: Record<UnitStatus, string> = {
  PENDING: "bg-stone-200 text-stone-800",
  QUEUED: "bg-amber-100 text-amber-900",
  IN_PROGRESS: "bg-sky-100 text-sky-900",
  READY: "bg-[var(--lime)] text-[var(--ink)]",
  DELIVERED: "bg-emerald-100 text-emerald-900",
  CANCELLED: "bg-rose-100 text-rose-900",
};

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();

  const orderQuery = useQuery({
    queryKey: ["customer-order", id],
    enabled: Boolean(id),
    refetchInterval: 5000,
    queryFn: () => guestFetch<OrderDetailCustomer>(`/api/v1/orders/${id}`),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] text-sm text-[var(--slate-muted)]">
        Đang tải tiến độ đơn hàng...
      </div>
    );
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-4 text-center text-[var(--ink)]">
        <p className="font-display text-lg font-bold text-[var(--coral)]">
          Không tìm thấy đơn hàng hoặc phiên truy cập không hợp lệ.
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

  const order = orderQuery.data;

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--cream)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Thực đơn</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--slate-muted)]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
            <RefreshCw className="h-3 w-3" />
            Tự cập nhật 5s
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--slate-muted)]">
                Đơn hàng ({order.channel})
              </p>
              <h1 className="font-mono text-2xl font-bold">{order.publicCode}</h1>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span
                className={`px-2.5 py-1 ${
                  order.admissionStatus === "ACCEPTED"
                    ? "bg-emerald-100 text-emerald-900"
                    : order.admissionStatus === "REJECTED"
                      ? "bg-rose-100 text-rose-900"
                      : "bg-amber-100 text-amber-900"
                }`}
              >
                {order.admissionStatus === "ACCEPTED"
                  ? "Đã tiếp nhận"
                  : order.admissionStatus === "REJECTED"
                    ? "Đã từ chối"
                    : "Chờ quầy tiếp nhận"}
              </span>

              <span
                className={`px-2.5 py-1 ${
                  order.paymentSummary.paymentStatus === "PAID"
                    ? "bg-[var(--ink)] text-[var(--lime)]"
                    : "bg-stone-200 text-stone-800"
                }`}
              >
                {order.paymentSummary.paymentStatus === "PAID"
                  ? "Đã thanh toán"
                  : "Chưa thanh toán"}
              </span>
            </div>
          </div>

          {order.rejectReason && (
            <p className="mt-3 border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
              Lý do từ chối: {order.rejectReason}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[var(--hairline)] pt-3 text-sm">
            <span className="text-[var(--slate-muted)]">
              Tổng cộng ({order.units.length} ly)
            </span>
            <span className="font-mono text-lg font-bold tabular-nums">
              {formatVnd(BigInt(order.paymentSummary.totalNetVnd))}
            </span>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
            Trạng thái từng ly
          </h2>
          <div className="space-y-3">
            {order.units.map((unit) => (
              <div
                key={unit.id}
                data-testid={`unit-card-${unit.ordinal}`}
                className="flex flex-col gap-2 border border-[var(--hairline)] bg-[var(--cream-raised)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--slate-muted)]">
                      Ly #{unit.ordinal}
                    </span>
                    <p className="font-display text-base font-bold">
                      {unit.productName} ({unit.variantName})
                    </p>
                  </div>
                  {unit.options.length > 0 && (
                    <p className="mt-0.5 text-xs text-[var(--slate-muted)]">
                      {unit.options.join(", ")}
                    </p>
                  )}
                  {unit.note && (
                    <p className="mt-0.5 text-xs italic text-[var(--slate-muted)]">
                      Ghi chú: {unit.note}
                    </p>
                  )}
                </div>

                <span
                  className={`inline-block self-start px-3 py-1 text-xs font-bold uppercase tracking-wider sm:self-center ${UNIT_STATUS_STYLE[unit.status]}`}
                >
                  {UNIT_STATUS_LABEL[unit.status]}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
