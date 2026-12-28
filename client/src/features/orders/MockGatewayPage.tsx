import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

export function MockGatewayPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const intentId = params.get("intentId") ?? "";
  const txnRef = params.get("txnRef") ?? "";
  const orderId = params.get("orderId") ?? "";

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerKey] = useState(() => `mock-ui-${crypto.randomUUID()}`);

  const sendOutcome = async (outcome: "SUCCEEDED" | "FAILED") => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/integrations/mock-payment/notify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intentId,
          txnRef,
          outcome,
          providerRequestKey: `${providerKey}-${outcome}`,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(err?.error?.message ?? "Không thể gửi kết quả thanh toán.");
      }
      if (orderId) {
        await queryClient.invalidateQueries({
          queryKey: ["customer-order", orderId],
        });
      }
      navigate(orderId ? `/orders/${orderId}` : "/menu", { replace: true });
    } catch (e) {
      setErrorMsg((e as Error).message);
      setBusy(false);
    }
  };

  if (!intentId || !txnRef) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-4 text-center text-[var(--ink)]">
        <p className="font-display text-lg font-bold">
          Thiếu thông tin giao dịch thanh toán.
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
    <div className="min-h-screen bg-[var(--cream)] px-4 py-12 text-[var(--ink)]">
      <div className="mx-auto max-w-md border-2 border-[var(--ink)] bg-[var(--cream-raised)] p-6">
        <div className="flex items-center gap-2 border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>XÁC NHẬN THANH TOÁN TRỰC TUYẾN</span>
        </div>

        <h1 className="mt-4 font-display text-xl font-bold">
          Xác nhận kết quả thanh toán
        </h1>
        <p className="mt-1 text-xs text-[var(--slate-muted)]">
          Cổng xác nhận nội bộ khi chưa cấu hình kết nối VNPAY trực tiếp. Kết quả được gửi dưới dạng IPN chống lặp tới máy chủ Elixir.
        </p>

        <div className="mt-4 space-y-1 border-y border-[var(--hairline)] py-3 font-mono text-xs">
          <p>
            <span className="text-[var(--slate-muted)]">TxnRef:</span> {txnRef}
          </p>
          <p>
            <span className="text-[var(--slate-muted)]">Intent:</span>{" "}
            {intentId.slice(0, 12)}...
          </p>
        </div>

        {errorMsg && (
          <div className="mt-4 border border-[var(--coral)] bg-[var(--coral)]/10 p-2.5 text-xs text-[var(--coral)]">
            {errorMsg}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => sendOutcome("SUCCEEDED")}
            className="flex w-full items-center justify-center gap-2 bg-[var(--ink)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Xác nhận thanh toán thành công</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => sendOutcome("FAILED")}
            className="flex w-full items-center justify-center gap-2 border border-[var(--coral)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--coral)] disabled:opacity-50"
          >
            <XCircle className="h-4 w-4" />
            <span>Xác nhận thanh toán thất bại</span>
          </button>
        </div>
      </div>
    </div>
  );
}
