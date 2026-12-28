import type {
  ApprovalResponse,
  OrderDetailStaff,
  PaymentIntentResponse,
  RefundResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { PrintReceiptModal } from "./PrintReceiptModal";

export function StaffOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [rejectReason, setRejectReason] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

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

  const cancelUnitMutation = useMutation({
    mutationFn: async (unitId: string) => {
      const appr = await staffFetch<ApprovalResponse>("/api/v1/approvals", {
        method: "POST",
        body: JSON.stringify({
          action: "UNIT_CANCEL",
          targetId: unitId,
          reason: "Quản lý hủy ly",
        }),
      });
      return staffFetch(`/api/v1/units/${unitId}/cancel`, {
        method: "POST",
        body: JSON.stringify({
          approvalId: appr.id,
          reason: "Quản lý hủy ly",
        }),
      });
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  const remakeUnitMutation = useMutation({
    mutationFn: async (unitId: string) => {
      const appr = await staffFetch<ApprovalResponse>("/api/v1/approvals", {
        method: "POST",
        body: JSON.stringify({
          action: "UNIT_REMAKE",
          targetId: unitId,
          reason: "Làm lại miễn phí",
        }),
      });
      return staffFetch(`/api/v1/units/${unitId}/remakes`, {
        method: "POST",
        body: JSON.stringify({
          approvalId: appr.id,
          reason: "Làm lại miễn phí",
        }),
      });
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
      void queryClient.invalidateQueries({ queryKey: ["kds-queue"] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  const refundMutation = useMutation({
    mutationFn: async (paymentIntentId: string) => {
      const appr = await staffFetch<ApprovalResponse>("/api/v1/approvals", {
        method: "POST",
        body: JSON.stringify({
          action: "REFUND",
          targetId: paymentIntentId,
          reason: "Hoàn tiền theo yêu cầu",
        }),
      });
      return staffFetch<RefundResponse>("/api/v1/refunds", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          paymentIntentId,
          approvalId: appr.id,
          reason: "Hoàn tiền theo yêu cầu",
        }),
      });
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-order-detail", id] });
      void queryClient.invalidateQueries({ queryKey: ["active-shift"] });
    },
    onError: (err) => setActionError((err as Error).message),
  });

  return (
    <StaffShell title="Chi tiết đơn hàng" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const isManager = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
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
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setReceiptOpen(true)}
                      className="inline-flex items-center gap-1.5 border border-[var(--ink)] px-2.5 py-1 uppercase"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      In hóa đơn
                    </button>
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
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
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
                      <div className="flex flex-wrap items-center gap-2 text-right">
                        <div>
                          <p className="font-mono font-bold">
                            {formatVnd(BigInt(u.netVnd))}
                          </p>
                          <p className="font-mono text-xs text-[var(--slate-muted)]">
                            {u.status}
                          </p>
                        </div>
                        {isManager && (
                          <div className="flex gap-1.5 text-[11px] font-bold">
                            {u.status !== "DELIVERED" &&
                              u.status !== "CANCELLED" && (
                                <button
                                  type="button"
                                  onClick={() => cancelUnitMutation.mutate(u.id)}
                                  className="border border-[var(--coral)] px-2 py-1 text-[var(--coral)]"
                                >
                                  Hủy ly
                                </button>
                              )}
                            {u.status !== "PENDING" &&
                              u.status !== "CANCELLED" && (
                                <button
                                  type="button"
                                  onClick={() => remakeUnitMutation.mutate(u.id)}
                                  className="border border-amber-600 px-2 py-1 text-amber-800"
                                >
                                  Làm lại
                                </button>
                              )}
                            <Link
                              to={`/staff/trace/${u.id}`}
                              className="border border-[var(--ink)] px-2 py-1 text-[var(--ink)]"
                            >
                              Truy vết nguồn gốc
                            </Link>
                          </div>
                        )}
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

                {isManager &&
                  order.payments.some((p) => p.state === "CAPTURED") && (
                    <div className="border-t border-[var(--hairline)] pt-3">
                      <button
                        type="button"
                        disabled={refundMutation.isPending}
                        onClick={() => {
                          const p = order.payments.find(
                            (x) => x.state === "CAPTURED",
                          );
                          if (p) refundMutation.mutate(p.id);
                        }}
                        className="w-full border border-[var(--coral)] px-4 py-2 text-xs font-bold uppercase text-[var(--coral)]"
                      >
                        Hoàn tiền đơn
                      </button>
                    </div>
                  )}
              </section>
            </div>

            {receiptOpen && (
              <PrintReceiptModal
                orderId={order.id}
                initialOrder={order}
                onClose={() => setReceiptOpen(false)}
              />
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}
