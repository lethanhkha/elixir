import type {
  OrderDetailCustomer,
  PaymentIntentResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, CreditCard, Store } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { guestFetch } from "../../lib/session";

export function PaymentStatusPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [payError, setPayError] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ["customer-order", id],
    enabled: Boolean(id),
    queryFn: () => guestFetch<OrderDetailCustomer>(`/api/v1/orders/${id}`),
  });

  const mockPayMutation = useMutation({
    mutationFn: (order: OrderDetailCustomer) =>
      guestFetch<PaymentIntentResponse>("/api/v1/payment-intents", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          orderId: order.id,
          method: "MOCK",
          expectedVersion: order.version,
        }),
      }),
    onSuccess: (payment) => {
      if (payment.redirectUrl) {
        navigate(payment.redirectUrl);
      } else {
        navigate(`/orders/${id}`);
      }
    },
    onError: (e) => setPayError((e as Error).message),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] text-sm text-[var(--slate-muted)]">
        Đang tải thông tin thanh toán...
      </div>
    );
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-4 text-center text-[var(--ink)]">
        <p className="font-display text-lg font-bold text-[var(--coral)]">
          Không tìm thấy đơn hàng hoặc bạn không có quyền truy cập.
        </p>
        <Link
          to="/menu"
          className="mt-4 bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
        >
          Quay lại thực đơn
        </Link>
      </div>
    );
  }

  const order = orderQuery.data;
  const isPaid = order.paymentSummary.paymentStatus === "PAID";

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="border-b border-[var(--hairline)] bg-[var(--cream)]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="font-display text-lg font-bold">
            ELIXIR
          </Link>
          <span className="font-mono text-xs uppercase tracking-widest text-[var(--slate-muted)]">
            C05 · Thanh toán
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10">
        <div className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-6">
          <div className="flex items-center gap-3">
            {isPaid ? (
              <CheckCircle2 className="h-7 w-7 text-emerald-700" />
            ) : (
              <Clock className="h-7 w-7 text-amber-700" />
            )}
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--slate-muted)]">
                Mã đơn hàng
              </p>
              <h1 className="font-mono text-2xl font-bold">{order.publicCode}</h1>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-y border-[var(--hairline)] py-4 text-sm">
            <div>
              <p className="text-xs text-[var(--slate-muted)]">Tổng đơn</p>
              <p className="font-mono text-lg font-bold tabular-nums">
                {formatVnd(BigInt(order.paymentSummary.totalNetVnd))}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--slate-muted)]">Trạng thái thu tiền</p>
              <p className="font-semibold">
                {isPaid ? "Đã thanh toán" : "Chờ thanh toán tại quầy"}
              </p>
            </div>
          </div>

          {!isPaid && (
            <div className="mt-5 space-y-4">
              {payError && (
                <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                  {payError}
                </div>
              )}

              <button
                type="button"
                disabled={mockPayMutation.isPending}
                onClick={() => mockPayMutation.mutate(order)}
                className="flex w-full items-center justify-center gap-2 bg-[var(--lime)] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[var(--ink)] transition hover:opacity-90 disabled:opacity-50"
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  {mockPayMutation.isPending
                    ? "Đang khởi tạo cổng thanh toán..."
                    : "Thanh toán trực tuyến (VNPAY / QR)"}
                </span>
              </button>

              <div className="flex items-start gap-3 border border-[var(--hairline)] bg-[var(--cream)] p-4 text-sm">
                <Store className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink)]" />
                <div>
                  <p className="font-semibold">Hoặc thanh toán tiền mặt tại quầy</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--slate-muted)]">
                    Đọc mã đơn <strong className="text-[var(--ink)]">{order.publicCode}</strong> cho thu ngân để thanh toán tiền mặt trực tiếp.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to={`/orders/${order.id}`}
              className="flex-1 bg-[var(--ink)] px-5 py-3 text-center text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
            >
              Theo dõi tiến độ pha chế →
            </Link>
            <Link
              to="/menu"
              className="border border-[var(--hairline-strong)] px-5 py-3 text-center text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
            >
              Đặt thêm món
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
