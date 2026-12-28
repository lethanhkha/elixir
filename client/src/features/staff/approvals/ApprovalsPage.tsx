import type { ApprovalQueueItem, ApprovalStatus } from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

const ACTION_LABELS: Record<string, string> = {
  WASTE: "Hủy nguyên liệu",
  STOCK_COUNT_POST: "Chốt kiểm kê",
  UNIT_CANCEL: "Hủy ly",
  UNIT_REMAKE: "Làm lại ly",
  REFUND: "Hoàn tiền",
};

const STATUS_LABELS: Record<ApprovalStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

const STATUS_STYLES: Record<ApprovalStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  APPROVED: "bg-[var(--lime)] text-[var(--ink)]",
  REJECTED: "bg-[var(--coral)]/15 text-[var(--coral)]",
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

export function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState<ApprovalStatus>("PENDING");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [decision, setDecision] = useState<{
    item: ApprovalQueueItem;
    kind: "APPROVE" | "REJECT";
    note: string;
  } | null>(null);

  const approvalsQuery = useQuery({
    queryKey: ["approvals-queue", statusTab],
    refetchInterval: 5000,
    queryFn: () =>
      staffFetch<ApprovalQueueItem[]>(
        `/api/v1/approvals?status=${statusTab}`,
      ),
  });

  const approveMutation = useMutation({
    mutationFn: (p: { id: string; note: string }) =>
      staffFetch<ApprovalQueueItem>(`/api/v1/approvals/${p.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ note: p.note.trim() || undefined }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setDecision(null);
      void queryClient.invalidateQueries({ queryKey: ["approvals-queue"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const rejectMutation = useMutation({
    mutationFn: (p: { id: string; reason: string }) =>
      staffFetch<ApprovalQueueItem>(`/api/v1/approvals/${p.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: p.reason.trim() }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setDecision(null);
      void queryClient.invalidateQueries({ queryKey: ["approvals-queue"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const items = approvalsQuery.data ?? [];

  return (
    <StaffShell title="Hàng Đợi Phê Duyệt" allowedRoles={["MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
        if (!allowed) {
          return (
            <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
              Chỉ quản lý hoặc chủ quán mới được xử lý hàng đợi phê duyệt.
            </div>
          );
        }

        const queryError = approvalsQuery.isError
          ? (approvalsQuery.error as Error).message
          : null;

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--hairline-strong)] pb-2">
              {(["PENDING", "APPROVED", "REJECTED"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setStatusTab(status);
                    setErrorMsg(null);
                    setDecision(null);
                  }}
                  className={`border px-3.5 py-2 text-xs font-bold uppercase tracking-wider ${
                    statusTab === status
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--lime)]"
                      : "border-[var(--hairline-strong)] bg-[var(--cream-raised)]"
                  }`}
                >
                  {STATUS_LABELS[status]}
                </button>
              ))}
            </div>

            {(errorMsg || queryError) && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg ?? queryError}
              </div>
            )}

            {approvalsQuery.isLoading ? (
              <p className="text-sm text-[var(--slate-muted)]">
                Đang tải hàng đợi phê duyệt...
              </p>
            ) : items.length === 0 ? (
              <div className="border border-[var(--hairline)] bg-[var(--cream-raised)] p-10 text-center text-sm text-[var(--slate-muted)]">
                Không có đề nghị nào ở trạng thái{" "}
                {STATUS_LABELS[statusTab].toLowerCase()}.
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <article
                    key={item.id}
                    data-testid={`approval-card-${item.id}`}
                    className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--hairline)] pb-2">
                      <div>
                        <p className="font-mono text-[11px] uppercase text-[var(--slate-muted)]">
                          {ACTION_LABELS[item.action] ?? item.action} ·{" "}
                          {item.target.type}
                        </p>
                        <h2 className="font-display text-base font-bold">
                          {item.target.label}
                        </h2>
                        {item.target.reference && (
                          <p className="font-mono text-xs text-[var(--slate-muted)]">
                            {item.target.reference}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          STATUS_STYLES[item.status]
                        }`}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <p className="font-bold text-[var(--slate-muted)]">
                          Người đề nghị
                        </p>
                        <p>{item.requesterName}</p>
                        <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                          {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-[var(--slate-muted)]">
                          Người xử lý
                        </p>
                        <p>{item.approverName ?? "Chưa có"}</p>
                        <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                          {formatDateTime(item.decidedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="text-xs">
                      <p className="font-bold text-[var(--slate-muted)]">
                        Lý do đề nghị
                      </p>
                      <p className="mt-0.5 border-l-2 border-[var(--ink)] pl-2">
                        {item.reason}
                      </p>
                    </div>

                    {item.decisionNote && (
                      <div className="text-xs">
                        <p className="font-bold text-[var(--slate-muted)]">
                          Ghi chú xử lý
                        </p>
                        <p className="mt-0.5 border-l-2 border-[var(--coral)] pl-2">
                          {item.decisionNote}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 text-xs">
                      <div className="text-[var(--slate-muted)]">
                        {item.consumedAt
                          ? `Đã sử dụng lúc ${formatDateTime(item.consumedAt)}`
                          : "Chưa sử dụng"}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {item.target.link && (
                          <Link
                            to={item.target.link}
                            className="inline-flex items-center gap-1 border border-[var(--ink)] px-2.5 py-1.5 font-bold uppercase"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Xem đối tượng
                          </Link>
                        )}
                        {item.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDecision({
                                  item,
                                  kind: "APPROVE",
                                  note: "",
                                })
                              }
                              className="inline-flex items-center gap-1 bg-[var(--ink)] px-2.5 py-1.5 font-bold uppercase text-[var(--lime)]"
                            >
                              <Check className="h-3 w-3" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDecision({
                                  item,
                                  kind: "REJECT",
                                  note: "",
                                })
                              }
                              className="inline-flex items-center gap-1 border border-[var(--coral)] px-2.5 py-1.5 font-bold uppercase text-[var(--coral)]"
                            >
                              <X className="h-3 w-3" />
                              Từ chối
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {decision && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
                role="dialog"
                aria-modal="true"
                aria-label={
                  decision.kind === "APPROVE"
                    ? "Xác nhận phê duyệt"
                    : "Xác nhận từ chối"
                }
              >
                <div className="w-full max-w-md space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                  <h2 className="font-display text-lg font-bold">
                    {decision.kind === "APPROVE"
                      ? "Xác nhận phê duyệt đề nghị?"
                      : "Xác nhận từ chối đề nghị?"}
                  </h2>
                  <p className="text-xs text-[var(--slate-muted)]">
                    {decision.item.target.label} ·{" "}
                    {ACTION_LABELS[decision.item.action] ??
                      decision.item.action}
                  </p>
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      {decision.kind === "APPROVE"
                        ? "Ghi chú duyệt (tùy chọn)"
                        : "Lý do từ chối (bắt buộc)"}
                    </span>
                    <textarea
                      rows={3}
                      value={decision.note}
                      onChange={(e) =>
                        setDecision((prev) =>
                          prev ? { ...prev, note: e.target.value } : prev,
                        )
                      }
                      className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDecision(null)}
                      className="border border-[var(--hairline-strong)] px-4 py-2 text-xs font-bold uppercase"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={
                        approveMutation.isPending ||
                        rejectMutation.isPending ||
                        (decision.kind === "REJECT" &&
                          decision.note.trim().length < 2)
                      }
                      onClick={() => {
                        if (decision.kind === "APPROVE") {
                          approveMutation.mutate({
                            id: decision.item.id,
                            note: decision.note,
                          });
                        } else {
                          rejectMutation.mutate({
                            id: decision.item.id,
                            reason: decision.note,
                          });
                        }
                      }}
                      className={`px-4 py-2 text-xs font-bold uppercase disabled:opacity-40 ${
                        decision.kind === "APPROVE"
                          ? "bg-[var(--ink)] text-[var(--lime)]"
                          : "bg-[var(--coral)] text-white"
                      }`}
                    >
                      {decision.kind === "APPROVE"
                        ? "Xác nhận duyệt"
                        : "Xác nhận từ chối"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}
