import type { OrderDetailStaff } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Printer, X } from "lucide-react";
import { staffFetch } from "../../../lib/staffApi";

interface PrintReceiptModalProps {
  orderId: string | null;
  onClose: () => void;
  initialOrder?: OrderDetailStaff | null;
}

const PAYMENT_STATE_LABELS: Record<string, string> = {
  PENDING: "Đang chờ",
  CAPTURED: "Đã thu",
  FAILED: "Thất bại",
  EXPIRED: "Hết hạn",
  RECONCILING: "Đang đối soát",
  NEEDS_REVIEW: "Cần kiểm tra",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Tiền mặt",
  MOCK: "Cổng MOCK",
  VNPAY: "VNPAY",
};

export function PrintReceiptModal({
  orderId,
  onClose,
  initialOrder,
}: PrintReceiptModalProps) {
  const orderQuery = useQuery({
    queryKey: ["staff-order-receipt", orderId],
    enabled: Boolean(orderId) && !initialOrder,
    queryFn: () =>
      staffFetch<OrderDetailStaff>(`/api/v1/orders/${orderId}`),
  });

  if (!orderId) return null;
  const order = initialOrder ?? orderQuery.data ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="In hóa đơn"
    >
      <div className="w-full max-w-lg border border-[var(--hairline-strong)] bg-[var(--cream-raised)] shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-[var(--hairline)] px-5 py-3">
          <h2 className="font-display text-base font-bold">
            Xem trước hóa đơn
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại in"
            className="border border-[var(--hairline-strong)] p-1.5 hover:bg-[var(--cream)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {!order ? (
            <p className="py-8 text-center text-sm text-[var(--slate-muted)]">
              Đang tải hóa đơn...
            </p>
          ) : (
            <div className="print-receipt-area mx-auto max-w-sm bg-white p-5 font-mono text-[12px] leading-relaxed text-black">
              <div className="text-center">
                <p className="font-display text-2xl font-extrabold tracking-tight">
                  ELIXIR
                </p>
                <p className="text-[10px] uppercase tracking-[0.25em]">
                  Trà trái cây &amp; trà sữa thủ công
                </p>
                <p className="mt-2 text-[10px]">
                  Phiếu tạm tính · {order.publicCode}
                </p>
              </div>

              <div className="my-3 border-t border-dashed border-black/60" />

              <div className="space-y-0.5 text-[11px]">
                <p>
                  Mã đơn: <strong>{order.publicCode}</strong>
                </p>
                <p>
                  Kênh:{" "}
                  {order.channel === "DINE_IN"
                    ? "Tại bàn"
                    : order.channel === "PICKUP"
                      ? "Đặt trước"
                      : "Tại quầy"}
                </p>
                <p>Khách: {order.contactName ?? "Khách vãng lai"}</p>
                <p>
                  Thời gian:{" "}
                  {new Date(order.createdAt).toLocaleString("vi-VN")}
                </p>
                <p>Trạng thái đơn: {order.admissionStatus}</p>
              </div>

              <div className="my-3 border-t border-dashed border-black/60" />

              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-black/40 text-left">
                    <th className="py-1">Món</th>
                    <th className="py-1 text-right">SL</th>
                    <th className="py-1 text-right">T.Tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {order.units.map((u) => (
                    <tr key={u.id} className="align-top">
                      <td className="py-1 pr-2">
                        <p className="font-bold">
                          #{u.ordinal} {u.productName}
                        </p>
                        <p className="text-[10px]">{u.variantName}</p>
                        {u.options.length > 0 && (
                          <p className="text-[10px]">
                            {u.options.join(", ")}
                          </p>
                        )}
                        {u.note && (
                          <p className="text-[10px] italic">Ghi chú: {u.note}</p>
                        )}
                        {u.status === "CANCELLED" && (
                          <p className="text-[10px] font-bold">[ĐÃ HỦY]</p>
                        )}
                      </td>
                      <td className="py-1 text-right">1</td>
                      <td className="py-1 text-right">
                        {formatVnd(BigInt(u.netVnd))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="my-3 border-t border-dashed border-black/60" />

              <div className="space-y-1 text-[12px]">
                <div className="flex justify-between">
                  <span>Tổng tiền hàng</span>
                  <span>{formatVnd(BigInt(order.paymentSummary.totalNetVnd))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Đã thanh toán</span>
                  <span>{formatVnd(BigInt(order.paymentSummary.paidVnd))}</span>
                </div>
                <div className="flex justify-between border-t border-black/40 pt-1 text-[13px] font-bold">
                  <span>
                    {BigInt(order.paymentSummary.remainingVnd) > 0n
                      ? "Còn phải thu"
                      : "Đã thu đủ"}
                  </span>
                  <span>
                    {formatVnd(BigInt(order.paymentSummary.remainingVnd))}
                  </span>
                </div>
              </div>

              {order.payments.length > 0 && (
                <>
                  <div className="my-3 border-t border-dashed border-black/60" />
                  <div className="space-y-1 text-[11px]">
                    <p className="font-bold uppercase">Giao dịch thanh toán</p>
                    {order.payments.map((p) => (
                      <div key={p.id} className="flex justify-between gap-2">
                        <span>
                          {PAYMENT_METHOD_LABELS[p.method] ?? p.method} ·{" "}
                          {PAYMENT_STATE_LABELS[p.state] ?? p.state}
                        </span>
                        <span>{formatVnd(BigInt(p.amountVnd))}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="my-3 border-t border-dashed border-black/60" />
              <p className="text-center text-[10px]">
                Cảm ơn bạn đã ghé Elixir. Hẹn gặp lại!
              </p>
            </div>
          )}
        </div>

        <div className="no-print flex justify-end gap-2 border-t border-[var(--hairline)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-[var(--hairline-strong)] px-4 py-2 text-xs font-bold uppercase"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={!order}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" />
            In hóa đơn
          </button>
        </div>
      </div>
    </div>
  );
}
