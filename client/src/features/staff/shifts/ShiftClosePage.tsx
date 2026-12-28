import type { ShiftSummary } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function ShiftClosePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [actualCash, setActualCash] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const closeMutation = useMutation({
    mutationFn: (version: number) =>
      staffFetch<ShiftSummary>(`/api/v1/shifts/${id}/close`, {
        method: "POST",
        body: JSON.stringify({
          actualCashVnd: actualCash.trim(),
          reason: reason.trim() || undefined,
          expectedVersion: version,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["active-shift"] });
      navigate("/staff/shifts", { replace: true });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  return (
    <StaffShell title="Đối Chiếu & Đóng Ca" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ me, activeShift }) => {
        if (!activeShift || activeShift.id !== id) {
          return (
            <p className="text-sm text-[var(--slate-muted)]">
              Ca làm việc này không còn ở trạng thái mở.
            </p>
          );
        }

        const canClose = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
        const expected = BigInt(activeShift.expectedCashVnd);
        const actual = /^\d+$/.test(actualCash.trim())
          ? BigInt(actualCash.trim())
          : null;
        const variance = actual !== null ? actual - expected : null;

        return (
          <div className="max-w-lg space-y-5 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-6">
            <div>
              <p className="font-mono text-xs text-[var(--slate-muted)]">
                Quầy {activeShift.registerCode}
              </p>
              <p className="mt-1 text-sm">
                Tiền sổ sách dự kiến:{" "}
                <strong className="font-mono text-lg">
                  {formatVnd(expected)}
                </strong>
              </p>
            </div>

            {errorMsg && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="actual-cash"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Tiền mặt thực đếm (VND)
              </label>
              <input
                id="actual-cash"
                type="number"
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                placeholder={activeShift.expectedCashVnd}
                className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-base font-bold"
              />
            </div>

            {variance !== null && (
              <p className="text-xs">
                Chênh lệch:{" "}
                <strong className="font-mono">
                  {variance >= 0n ? "+" : "-"}
                  {formatVnd(variance >= 0n ? variance : -variance)}
                </strong>
              </p>
            )}

            <div>
              <label
                htmlFor="close-reason"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Ghi chú chốt ca
              </label>
              <input
                id="close-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ghi chú nếu có chênh lệch..."
                className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm"
              />
            </div>

            {!canClose && (
              <p className="border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                Chỉ Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới có quyền phê duyệt đóng ca.
              </p>
            )}

            <button
              type="button"
              disabled={!canClose || actual === null || closeMutation.isPending}
              onClick={() => closeMutation.mutate(activeShift.version)}
              className="w-full bg-[var(--ink)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
            >
              {closeMutation.isPending
                ? "Đang chốt ca..."
                : "Xác nhận đóng ca"}
            </button>
          </div>
        );
      }}
    </StaffShell>
  );
}
