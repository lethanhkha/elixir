import type {
  PaymentIntentLedgerItem,
  VerifyPaymentIntentResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { PrintReceiptModal } from "../orders/PrintReceiptModal";

const STATE_LABELS: Record<string, string> = {
  PENDING: "Đang chờ",
  CAPTURED: "Đã thu",
  FAILED: "Thất bại",
  EXPIRED: "Hết hạn",
  RECONCILING: "Đang đối soát",
  NEEDS_REVIEW: "Cần kiểm tra",
};

const STATE_STYLES: Record<string, string> = {
  CAPTURED: "bg-[var(--lime)] text-[var(--ink)]",
  PENDING: "bg-amber-100 text-amber-900",
  FAILED: "bg-[var(--coral)]/15 text-[var(--coral)]",
  EXPIRED: "bg-stone-200 text-stone-700",
  RECONCILING: "bg-sky-100 text-sky-900",
  NEEDS_REVIEW: "bg-amber-200 text-amber-950",
};

const METHOD_LABELS: Record<string, string> = {
  CASH: "Tiền mặt",
  MOCK: "Cổng MOCK",
  VNPAY: "VNPAY",
};

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PaymentsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyResults, setVerifyResults] = useState<
    Record<string, VerifyPaymentIntentResponse>
  >({});
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (statusFilter) params.set("status", statusFilter);
  if (providerFilter) params.set("provider", providerFilter);
  if (fromFilter) params.set("from", new Date(fromFilter).toISOString());
  if (toFilter) params.set("to", new Date(toFilter).toISOString());
  const queryString = params.toString();
  const queryUrl = `/api/v1/payment-intents${queryString ? `?${queryString}` : ""}`;

  const ledgerQuery = useQuery({
    queryKey: ["payment-intents-ledger", queryString],
    refetchInterval: 5000,
    queryFn: () => staffFetch<PaymentIntentLedgerItem[]>(queryUrl),
  });

  const verifyMutation = useMutation({
    mutationFn: (intentId: string) =>
      staffFetch<VerifyPaymentIntentResponse>(
        `/api/v1/payment-intents/${intentId}/verify`,
        { method: "POST" },
      ),
    onSuccess: (res) => {
      setErrorMsg(null);
      setVerifyResults((prev) => ({ ...prev, [res.intent.id]: res }));
      void queryClient.invalidateQueries({
        queryKey: ["payment-intents-ledger"],
      });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const rows = ledgerQuery.data ?? [];

  return (
    <StaffShell title="Sổ Giao Dịch & Đối Soát Thanh Toán" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some((r) =>
          ["CASHIER", "MANAGER", "OWNER"].includes(r),
        );
        if (!allowed) {
          return (
            <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
              Chỉ thu ngân, quản lý hoặc chủ quán mới được xem sổ giao dịch.
            </div>
          );
        }

        return (
          <div className="space-y-5">
            <section className="flex flex-wrap items-end gap-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Trạng thái
                </span>
                <select
                  aria-label="Lọc trạng thái giao dịch"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                >
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(STATE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Phương thức
                </span>
                <select
                  aria-label="Lọc phương thức thanh toán"
                  value={providerFilter}
                  onChange={(e) => setProviderFilter(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                >
                  <option value="">Tất cả phương thức</option>
                  <option value="CASH">Tiền mặt</option>
                  <option value="MOCK">Cổng MOCK</option>
                  <option value="VNPAY">VNPAY</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Từ ngày
                </span>
                <input
                  type="date"
                  aria-label="Lọc từ ngày"
                  value={fromFilter}
                  onChange={(e) => setFromFilter(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Đến ngày
                </span>
                <input
                  type="date"
                  aria-label="Lọc đến ngày"
                  value={toFilter}
                  onChange={(e) => setToFilter(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter("");
                  setProviderFilter("");
                  setFromFilter("");
                  setToFilter("");
                  setErrorMsg(null);
                }}
                className="border border-[var(--hairline-strong)] px-3 py-2 font-bold uppercase"
              >
                Xóa bộ lọc
              </button>

              <Link
                to="/staff/orders"
                className="ml-auto border border-[var(--ink)] px-3 py-2 font-bold uppercase"
              >
                Mở danh sách đơn
              </Link>
            </section>

            {errorMsg && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Giao dịch gần đây
                </h2>
                <span className="font-mono text-xs text-[var(--slate-muted)]">
                  {rows.length} giao dịch
                </span>
              </div>

              {ledgerQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải sổ giao dịch...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có giao dịch nào khớp bộ lọc.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2">Thời gian</th>
                        <th className="px-4 py-2">Đơn hàng</th>
                        <th className="px-4 py-2">Phương thức</th>
                        <th className="px-4 py-2">Trạng thái</th>
                        <th className="px-4 py-2 text-right">Số tiền</th>
                        <th className="px-4 py-2 text-right">Đã thu</th>
                        <th className="px-4 py-2">Mã giao dịch</th>
                        <th className="px-4 py-2">Ca làm việc</th>
                        <th className="px-4 py-2 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((row) => {
                        const verified = verifyResults[row.id];
                        return (
                          <tr key={row.id} className="align-top">
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {formatDateTime(row.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <Link
                                to={`/staff/orders/${row.orderId}`}
                                className="font-mono font-bold underline decoration-dotted hover:text-[var(--coral)]"
                              >
                                {row.orderPublicCode}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              {METHOD_LABELS[row.method] ?? row.method}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  STATE_STYLES[row.state] ??
                                  "bg-stone-200 text-stone-700"
                                }`}
                              >
                                {STATE_LABELS[row.state] ?? row.state}
                              </span>
                              {verified && (
                                <p
                                  className={`mt-1 max-w-xs text-[10px] font-semibold ${
                                    verified.verified
                                      ? "text-emerald-700"
                                      : "text-amber-800"
                                  }`}
                                >
                                  {verified.message} ({verified.providerStatus})
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatVnd(BigInt(row.amountVnd))}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatVnd(BigInt(row.capturedVnd))}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {row.txnRef}
                            </td>
                            <td className="px-4 py-3">
                              {row.shiftId ? (
                                <Link
                                  to={`/staff/shifts?shiftId=${row.shiftId}`}
                                  className="font-mono text-[11px] underline decoration-dotted"
                                >
                                  {row.shiftId.slice(0, 8)}
                                </Link>
                              ) : (
                                <span className="text-[var(--slate-muted)]">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-col items-stretch gap-1.5">
                                <button
                                  type="button"
                                  disabled={verifyMutation.isPending}
                                  onClick={() => verifyMutation.mutate(row.id)}
                                  className="inline-flex items-center justify-center gap-1 border border-[var(--ink)] px-2.5 py-1 text-[11px] font-bold uppercase disabled:opacity-40"
                                >
                                  <ShieldCheck className="h-3 w-3" />
                                  Đối soát
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReceiptOrderId(row.orderId)}
                                  className="inline-flex items-center justify-center gap-1 border border-[var(--hairline-strong)] px-2.5 py-1 text-[11px] font-bold uppercase"
                                >
                                  <Printer className="h-3 w-3" />
                                  In hóa đơn
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <PrintReceiptModal
              orderId={receiptOrderId}
              onClose={() => setReceiptOrderId(null)}
            />
          </div>
        );
      }}
    </StaffShell>
  );
}
