import type {
  OrderDetailStaff,
  PaymentIntentResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function StaffOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [rejectReason, setRejectReason] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ["staff-order-detail", id],
    enabled: Boolean(id),
    refetchInterval: 2000,
    queryFn: () => staffFetch<OrderDetailStaff>(`/api/v1/orders/${id}`),
  });

  const acceptMutation = useMutation({
    mutationFn: (version: number) =>
      staffFetch<OrderDetailStaff>(`/api/v1/orders/${id}/accept`, {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({ expectedVersion: version }),
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
      void queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  const rejectMutation = useMutation({
    mutationFn: (params: { version: number; reason: string }) =>
      staffFetch<OrderDetailStaff>(`/api/v1/orders/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({
          expectedVersion: params.version,
          reason: params.reason,
        }),
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
      void queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  const payCashMutation = useMutation({
    mutationFn: (params: { version: number; tendered: string }) =>
      staffFetch<PaymentIntentResponse>("/api/v1/payment-intents", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          orderId: id,
          method: "CASH",
          expectedVersion: params.version,
          cashTenderedVnd: params.tendered,
        }),
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
      void queryClient.invalidateQueries({ queryKey: ["active-shift"] });
      void queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  return (
    <StaffShell title="S05 · Chi tiết đơn hàng">
      {() => {
        if (orderQuery.isLoading || !orderQuery.data) {
          return (
            <p className="text-sm text-[var(--slate-muted)]">
              Đang tải chi tiết đơn...
            </p>
          );
        }
        const order = orderQuery.data;
        const tenderedVal =
          cashTendered.trim() || order.paymentSummary.remainingVnd;

        return (
          <div className="space-y-6">
            <Link
              to="/staff/orders"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại danh sách</span>
            </Link>

            {actionError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {actionError}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
                  <div>
                    <h2 className="font-mono text-xl font-bold">
                      {order.publicCode}
                    </h2>
                    <p className="text-xs text-[var(--slate-muted)]">
                      {order.channel} · {order.contactName ?? "Khách vãng lai"}
                    </p>
                  </div>
                  <div className="flex gap-2 text-xs font-bold">
                    <span className="bg-stone-200 px-2.5 py-1">
                      {order.admissionStatus}
                    </span>
                    <span className="bg-[var(--ink)] px-2.5 py-1 text-[var(--lime)]">
                      {order.paymentSummary.paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[var(--hairline)]">
                  {order.units.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-semibold">
                          Ly #{u.ordinal} · {u.productName} ({u.variantName})
                        </p>
                        {u.options.length > 0 && (
                          <p className="text-xs text-[var(--slate-muted)]">
                            {u.options.join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold">
                          {formatVnd(BigInt(u.netVnd))}
                        </p>
                        <p className="font-mono text-xs text-[var(--slate-muted)]">
                          {u.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Thao tác quầy
                </h3>

                {order.admissionStatus === "PENDING_ACCEPTANCE" && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={acceptMutation.isPending}
                      onClick={() => acceptMutation.mutate(order.version)}
                      className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
                    >
                      {acceptMutation.isPending
                        ? "Đang tiếp nhận..."
                        : "Tiếp nhận đơn"}
                    </button>

                    <div className="space-y-2 border-t border-[var(--hairline)] pt-3">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Lý do từ chối..."
                        className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={
                          rejectReason.trim().length < 2 ||
                          rejectMutation.isPending
                        }
                        onClick={() =>
                          rejectMutation.mutate({
                            version: order.version,
                            reason: rejectReason.trim(),
                          })
                        }
                        className="w-full border border-[var(--coral)] px-4 py-2 text-xs font-bold uppercase text-[var(--coral)] disabled:opacity-40"
                      >
                        Từ chối đơn
                      </button>
                    </div>
                  </div>
                )}

                {order.admissionStatus !== "REJECTED" &&
                  order.paymentSummary.paymentStatus !== "PAID" && (
                    <div className="space-y-2 border-t border-[var(--hairline)] pt-3">
                      <p className="text-xs font-semibold">
                        Cần thu:{" "}
                        <span className="font-mono font-bold">
                          {formatVnd(BigInt(order.paymentSummary.remainingVnd))}
                        </span>
                      </p>
                      <input
                        type="number"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        placeholder={order.paymentSummary.remainingVnd}
                        className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-1.5 font-mono text-sm"
                      />
                      <button
                        type="button"
                        disabled={payCashMutation.isPending}
                        onClick={() =>
                          payCashMutation.mutate({
                            version: order.version,
                            tendered: tenderedVal,
                          })
                        }
                        className="w-full bg-[var(--lime)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
                      >
                        {payCashMutation.isPending
                          ? "Đang thu tiền..."
                          : "Thu tiền mặt"}
                      </button>
                    </div>
                  )}
              </section>
            </div>
          </div>
        );
      }}
    </StaffShell>
  );
}
