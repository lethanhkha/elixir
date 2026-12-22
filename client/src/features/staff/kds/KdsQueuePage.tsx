import type { PreparationQueueResponse } from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function KdsQueuePage() {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ["kds-queue"],
    refetchInterval: 2000,
    queryFn: () =>
      staffFetch<PreparationQueueResponse>("/api/v1/preparation/queue"),
  });

  const startMutation = useMutation({
    mutationFn: (p: { attemptId: string; version: number }) =>
      staffFetch(`/api/v1/attempts/${p.attemptId}/start`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: p.version }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["kds-queue"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const readyMutation = useMutation({
    mutationFn: (p: { attemptId: string; version: number }) =>
      staffFetch(`/api/v1/attempts/${p.attemptId}/ready`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: p.version }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["kds-queue"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const deliverMutation = useMutation({
    mutationFn: (p: { unitId: string; attemptId: string; version: number }) =>
      staffFetch(`/api/v1/units/${p.unitId}/deliver`, {
        method: "POST",
        body: JSON.stringify({
          attemptId: p.attemptId,
          expectedVersion: p.version,
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["kds-queue"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const items = queueQuery.data?.items ?? [];

  return (
    <StaffShell title="S07 · KDS Hàng Đợi Pha Chế">
      {() => (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[var(--slate-muted)]">
            <span>Đang hiển thị {items.length} ly chưa giao</span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <RefreshCw className="h-3 w-3" />
              Tự làm mới 2s
            </span>
          </div>

          {errorMsg && (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
              {errorMsg}
            </div>
          )}

          {items.length === 0 ? (
            <div className="border border-[var(--hairline)] bg-[var(--cream-raised)] p-10 text-center text-sm text-[var(--slate-muted)]">
              Hàng đợi pha chế hiện đang trống.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <div
                  key={item.attemptId}
                  data-testid={`kds-card-${item.publicCode}-${item.unitOrdinal}`}
                  className="flex flex-col justify-between border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                      <span className="font-mono text-sm font-bold">
                        {item.publicCode} · Ly #{item.unitOrdinal}
                      </span>
                      <span
                        className={`px-2 py-0.5 font-mono text-[11px] font-bold ${
                          item.state === "READY"
                            ? "bg-[var(--lime)] text-[var(--ink)]"
                            : item.state === "IN_PROGRESS"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {item.state}
                      </span>
                    </div>

                    <h2 className="mt-3 font-display text-base font-bold">
                      {item.productName} ({item.variantName})
                    </h2>
                    {item.options.length > 0 && (
                      <p className="mt-1 text-xs text-[var(--slate-muted)]">
                        {item.options.join(", ")}
                      </p>
                    )}
                    {item.note && (
                      <p className="mt-1 text-xs italic text-[var(--coral)]">
                        Ghi chú: {item.note}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3">
                    {item.state === "QUEUED" && (
                      <button
                        type="button"
                        onClick={() =>
                          startMutation.mutate({
                            attemptId: item.attemptId,
                            version: item.attemptVersion,
                          })
                        }
                        className="w-full bg-[var(--ink)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
                      >
                        Bắt đầu pha
                      </button>
                    )}

                    {item.state === "IN_PROGRESS" && (
                      <button
                        type="button"
                        onClick={() =>
                          readyMutation.mutate({
                            attemptId: item.attemptId,
                            version: item.attemptVersion,
                          })
                        }
                        className="w-full bg-sky-700 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white"
                      >
                        Sẵn sàng
                      </button>
                    )}

                    {item.state === "READY" && (
                      <button
                        type="button"
                        onClick={() =>
                          deliverMutation.mutate({
                            unitId: item.orderUnitId,
                            attemptId: item.attemptId,
                            version: item.attemptVersion,
                          })
                        }
                        className="w-full bg-[var(--lime)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
                      >
                        Đã giao
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}
