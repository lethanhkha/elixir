import type {
  PreparationProductAvailability,
  PreparationQueueResponse,
  RemakeUnitProposalResponse,
} from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, RefreshCw, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function KdsQueuePage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [remakeTarget, setRemakeTarget] = useState<string | null>(null);
  const [remakeReason, setRemakeReason] = useState("");

  const queueQuery = useQuery({
    queryKey: ["kds-queue"],
    refetchInterval: 2000,
    queryFn: () =>
      staffFetch<PreparationQueueResponse>("/api/v1/preparation/queue"),
  });

  const productsQuery = useQuery({
    queryKey: ["kds-products"],
    refetchInterval: 10000,
    queryFn: () =>
      staffFetch<PreparationProductAvailability[]>(
        "/api/v1/preparation/products",
      ),
  });

  const invalidateQueue = () => {
    void queryClient.invalidateQueries({ queryKey: ["kds-queue"] });
  };

  const startMutation = useMutation({
    mutationFn: (p: { attemptId: string; version: number }) =>
      staffFetch(`/api/v1/attempts/${p.attemptId}/start`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: p.version }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidateQueue();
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
      invalidateQueue();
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
      invalidateQueue();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const outOfStockMutation = useMutation({
    mutationFn: (p: { productId: string; temporarilyUnavailable: boolean }) =>
      staffFetch<PreparationProductAvailability>(
        `/api/v1/preparation/products/${p.productId}/out-of-stock`,
        {
          method: "POST",
          body: JSON.stringify({
            temporarilyUnavailable: p.temporarilyUnavailable,
          }),
        },
      ),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        res.temporarilyUnavailable
          ? `Đã báo hết món ${res.name}. Món sẽ tạm ẩn khỏi menu công khai.`
          : `Đã mở bán lại ${res.name}.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["kds-products"] });
      void queryClient.invalidateQueries({ queryKey: ["public-menu"] });
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  const remakeProposalMutation = useMutation({
    mutationFn: (p: { unitId: string; reason: string }) =>
      staffFetch<RemakeUnitProposalResponse>(
        `/api/v1/units/${p.unitId}/remake-proposals`,
        {
          method: "POST",
          body: JSON.stringify({ reason: p.reason }),
        },
      ),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(res.message);
      setRemakeTarget(null);
      setRemakeReason("");
      invalidateQueue();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const items = queueQuery.data?.items ?? [];
  const products = productsQuery.data ?? [];

  return (
    <StaffShell title="KDS Hàng Đợi Pha Chế" allowedRoles={["BARISTA", "MANAGER", "OWNER"]}>
      {() => (
        <div className="space-y-4">
          {successMsg && (
            <div className="border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-950">
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
              {errorMsg}
            </div>
          )}

          {products.length > 0 && (
            <section className="space-y-2 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Trạng thái bán món
                </h2>
                <span className="font-mono text-[11px] text-[var(--slate-muted)]">
                  {products.filter((p) => p.temporarilyUnavailable).length}/
                  {products.length} tạm hết
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {products.map((product) => {
                  const out = product.temporarilyUnavailable;
                  return (
                    <div
                      key={product.id}
                      data-testid={`kds-product-${product.code}`}
                      className={`flex items-center gap-2 border px-2.5 py-1.5 text-xs ${
                        out
                          ? "border-[var(--coral)] bg-[var(--coral)]/10"
                          : "border-[var(--hairline-strong)] bg-[var(--cream)]"
                      }`}
                    >
                      <span className="font-semibold">{product.name}</span>
                      {out && (
                        <span className="text-[10px] font-bold uppercase text-[var(--coral)]">
                          Hết món
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={outOfStockMutation.isPending}
                        onClick={() =>
                          outOfStockMutation.mutate({
                            productId: product.id,
                            temporarilyUnavailable: !out,
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase disabled:opacity-40 ${
                          out
                            ? "border border-[var(--ink)]"
                            : "bg-[var(--ink)] text-[var(--lime)]"
                        }`}
                      >
                        {out ? (
                          <>
                            <RotateCcw className="h-3 w-3" />
                            Mở bán lại
                          </>
                        ) : (
                          <>
                            <Ban className="h-3 w-3" />
                            Báo hết món
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="flex items-center justify-between text-xs text-[var(--slate-muted)]">
            <span>Đang hiển thị {items.length} ly chưa giao</span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
              <RefreshCw className="h-3 w-3" />
              Tự làm mới 2s
            </span>
          </div>

          {items.length === 0 ? (
            <div className="border border-[var(--hairline)] bg-[var(--cream-raised)] p-10 text-center text-sm text-[var(--slate-muted)]">
              Hàng đợi pha chế hiện đang trống.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.div
                    layout={!prefersReducedMotion}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.2,
                      ease: [0.16, 1, 0.3, 1],
                    }}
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
                    {item.kind === "REMAKE" && (
                      <p className="mt-1 text-[11px] font-bold uppercase text-amber-800">
                        Làm lại · Lần {item.attemptNo}
                      </p>
                    )}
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

                  <div className="mt-4 space-y-2 pt-3">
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

                    {remakeTarget === item.orderUnitId ? (
                      <div className="space-y-1.5 border border-amber-500 bg-amber-50 p-2">
                        <textarea
                          rows={2}
                          aria-label={`Lý do làm lại ${item.publicCode}-${item.unitOrdinal}`}
                          value={remakeReason}
                          onChange={(e) => setRemakeReason(e.target.value)}
                          placeholder="Lý do đề nghị làm lại (bắt buộc)..."
                          className="w-full border border-amber-400 bg-white px-2 py-1 text-xs"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={
                              remakeReason.trim().length < 2 ||
                              remakeProposalMutation.isPending
                            }
                            onClick={() =>
                              remakeProposalMutation.mutate({
                                unitId: item.orderUnitId,
                                reason: remakeReason.trim(),
                              })
                            }
                            className="flex-1 bg-amber-700 px-2 py-1 text-[11px] font-bold uppercase text-white disabled:opacity-40"
                          >
                            Gửi đề nghị
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRemakeTarget(null);
                              setRemakeReason("");
                            }}
                            className="border border-amber-500 px-2 py-1 text-[11px] font-bold uppercase"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRemakeTarget(item.orderUnitId);
                          setRemakeReason("");
                        }}
                        className="w-full border border-amber-600 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-800"
                      >
                        Đề nghị làm lại
                      </button>
                    )}
                  </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}
