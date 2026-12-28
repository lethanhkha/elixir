import type { ShiftSummary } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function ShiftPage() {
  const queryClient = useQueryClient();
  const [openingCash, setOpeningCash] = useState("500000");
  const [entryKind, setEntryKind] = useState<"OTHER_IN" | "OTHER_OUT">(
    "OTHER_IN",
  );
  const [entryAmount, setEntryAmount] = useState("");
  const [entryReason, setEntryReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openMutation = useMutation({
    mutationFn: () =>
      staffFetch<ShiftSummary>("/api/v1/shifts", {
        method: "POST",
        body: JSON.stringify({
          registerCode: "MAIN",
          openingCashVnd: openingCash.trim(),
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["active-shift"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const cashEntryMutation = useMutation({
    mutationFn: (shiftId: string) =>
      staffFetch<ShiftSummary>(`/api/v1/shifts/${shiftId}/cash-entries`, {
        method: "POST",
        body: JSON.stringify({
          kind: entryKind,
          amountVnd: entryAmount.trim(),
          reason: entryReason.trim(),
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setEntryAmount("");
      setEntryReason("");
      void queryClient.invalidateQueries({ queryKey: ["active-shift"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  return (
    <StaffShell title="Quản Lý Ca & Két Tiền Mặt" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ activeShift }) => (
        <div className="space-y-6">
          {errorMsg && (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
              {errorMsg}
            </div>
          )}

          {!activeShift ? (
            <div className="max-w-md border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-6">
              <h2 className="font-display text-lg font-bold">Mở ca làm việc</h2>
              <p className="mt-1 text-xs text-[var(--slate-muted)]">
                Mỗi quầy chỉ có tối đa một ca đang mở tại một thời điểm.
              </p>

              <div className="mt-4 space-y-3">
                <label
                  htmlFor="opening-cash"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                >
                  Tiền mặt đầu ca (VND)
                </label>
                <input
                  id="opening-cash"
                  type="number"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm font-bold"
                />
                <button
                  type="button"
                  disabled={openMutation.isPending}
                  onClick={() => openMutation.mutate()}
                  className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
                >
                  {openMutation.isPending ? "Đang mở ca..." : "Mở ca ngay"}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              <section className="space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3">
                  <div>
                    <p className="font-mono text-xs text-[var(--slate-muted)]">
                      Quầy {activeShift.registerCode} · ĐANG MỞ
                    </p>
                    <p className="font-mono text-2xl font-bold">
                      {formatVnd(BigInt(activeShift.expectedCashVnd))}
                    </p>
                    <p className="text-xs text-[var(--slate-muted)]">
                      Tiền dự kiến trong két (Đầu ca:{" "}
                      {formatVnd(BigInt(activeShift.openingCashVnd))})
                    </p>
                  </div>
                  <Link
                    to={`/staff/shifts/${activeShift.id}/close`}
                    className="bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                  >
                    Đối chiếu & Đóng ca →
                  </Link>
                </div>

                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Sổ thu chi tiền mặt trong ca
                </h3>
                <div className="divide-y divide-[var(--hairline)] text-xs">
                  {activeShift.entries.map((e) => (
                    <div
                      key={e.id}
                      className="flex items-center justify-between py-2"
                    >
                      <div>
                        <span className="font-mono font-bold">{e.kind}</span>
                        <span className="ml-2 text-[var(--slate-muted)]">
                          {e.reason}
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums">
                        {formatVnd(BigInt(e.signedAmountVnd))}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Ghi thu / chi khác
                </h3>
                <select
                  value={entryKind}
                  onChange={(e) =>
                    setEntryKind(e.target.value as "OTHER_IN" | "OTHER_OUT")
                  }
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs font-semibold"
                >
                  <option value="OTHER_IN">Thu thêm tiền mặt (OTHER_IN)</option>
                  <option value="OTHER_OUT">Chi tiền mặt (OTHER_OUT)</option>
                </select>
                <input
                  type="number"
                  placeholder="Số tiền (VND)"
                  value={entryAmount}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                />
                <input
                  type="text"
                  placeholder="Lý do (bắt buộc)"
                  value={entryReason}
                  onChange={(e) => setEntryReason(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={
                    !entryAmount ||
                    entryReason.trim().length < 2 ||
                    cashEntryMutation.isPending
                  }
                  onClick={() => cashEntryMutation.mutate(activeShift.id)}
                  className="w-full border border-[var(--ink)] bg-[var(--cream)] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[var(--ink)] hover:text-[var(--cream)] disabled:opacity-40"
                >
                  Ghi chứng từ
                </button>
              </section>
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}
