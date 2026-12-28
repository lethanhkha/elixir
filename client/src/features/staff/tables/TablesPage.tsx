import type {
  OrderDetailStaff,
  SplitOrderResponse,
  StaffOrderListItem,
  TableWithSession,
  TransferTableSessionResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QrCode, Split, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  buildQrSvg,
  downloadQrPng,
  downloadQrSvg,
} from "../../../lib/qr";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg border border-[var(--hairline-strong)] bg-[var(--cream-raised)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-3">
          <h2 className="font-display text-base font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="border border-[var(--hairline-strong)] p-1.5 hover:bg-[var(--cream)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function TablesPage() {
  const queryClient = useQueryClient();
  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Transfer modal state
  const [transferTable, setTransferTable] = useState<TableWithSession | null>(
    null,
  );
  const [transferTargetId, setTransferTargetId] = useState("");
  const [transferNote, setTransferNote] = useState("");

  // QR modal state
  const [qrTable, setQrTable] = useState<TableWithSession | null>(null);

  // Split order modal state
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitOrderId, setSplitOrderId] = useState("");
  const [splitUnitIds, setSplitUnitIds] = useState<string[]>([]);

  const tablesQuery = useQuery({
    queryKey: ["staff-tables"],
    refetchInterval: 4000,
    queryFn: () => staffFetch<TableWithSession[]>("/api/v1/tables"),
  });

  const ordersForSplitQuery = useQuery({
    queryKey: ["staff-orders-for-split"],
    enabled: splitOpen,
    queryFn: () => staffFetch<StaffOrderListItem[]>("/api/v1/orders"),
  });

  const splitOrderDetailQuery = useQuery({
    queryKey: ["split-order-detail", splitOrderId],
    enabled: splitOpen && Boolean(splitOrderId),
    queryFn: () =>
      staffFetch<OrderDetailStaff>(`/api/v1/orders/${splitOrderId}`),
  });

  const invalidateTables = () => {
    void queryClient.invalidateQueries({ queryKey: ["staff-tables"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
  };

  const openMutation = useMutation({
    mutationFn: (tableId: string) =>
      staffFetch("/api/v1/table-sessions", {
        method: "POST",
        body: JSON.stringify({ tableId }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg(null);
      invalidateTables();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const transferMutation = useMutation({
    mutationFn: (p: {
      sessionId: string;
      targetTableId: string;
      note?: string;
    }) =>
      staffFetch<TransferTableSessionResponse>(
        `/api/v1/table-sessions/${p.sessionId}/transfer`,
        {
          method: "POST",
          body: JSON.stringify({
            targetTableId: p.targetTableId,
            ...(p.note?.trim() ? { note: p.note.trim() } : {}),
          }),
        },
      ),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã chuyển bàn${res.movedOrderIds.length > 0 ? ` cùng ${res.movedOrderIds.length} đơn đang mở` : ""}.`,
      );
      setTransferTable(null);
      setTransferNote("");
      setTransferTargetId("");
      invalidateTables();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const closeMutation = useMutation({
    mutationFn: (p: { sessionId: string; version: number }) =>
      staffFetch(`/api/v1/table-sessions/${p.sessionId}/close`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: p.version }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidateTables();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const splitMutation = useMutation({
    mutationFn: (p: { orderId: string; unitIds: string[] }) =>
      staffFetch<SplitOrderResponse>(`/api/v1/orders/${p.orderId}/split`, {
        method: "POST",
        body: JSON.stringify({ unitIds: p.unitIds }),
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã tách ly sang đơn mới ${res.newOrder.publicCode}. Đơn gốc còn ${res.sourceOrder.units.length} ly.`,
      );
      setSplitOpen(false);
      setSplitOrderId("");
      setSplitUnitIds([]);
      invalidateTables();
      void queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const tables = tablesQuery.data ?? [];
  const freeTables = tables.filter((t) => !t.openSession);
  const splitDetail = splitOrderDetailQuery.data;
  const activeSourceUnits =
    splitDetail?.units.filter((u) => u.status !== "CANCELLED") ?? [];

  const openTransferModal = (table: TableWithSession) => {
    setErrorMsg(null);
    setTransferTable(table);
    setTransferTargetId(freeTables[0]?.id ?? "");
    setTransferNote("");
  };

  const toggleSplitUnit = (unitId: string) => {
    setSplitUnitIds((prev) =>
      prev.includes(unitId)
        ? prev.filter((id) => id !== unitId)
        : [...prev, unitId],
    );
  };

  return (
    <StaffShell title="Sơ Đồ 8 Bàn, QR & Phiên Bàn" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {() => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--slate-muted)]">
              Quản lý phiên bàn, chuyển bàn kèm đơn, tách đơn theo ly và in mã
              QR tại bàn.
            </p>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSplitOpen(true);
              }}
              className="inline-flex items-center gap-1.5 border border-[var(--ink)] bg-[var(--cream-raised)] px-3 py-1.5 text-xs font-bold uppercase tracking-wider"
            >
              <Split className="h-3.5 w-3.5" />
              Tách đơn theo ly
            </button>
          </div>

          {errorMsg && (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-950">
              {successMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tables.map((t) => {
              const occupied = Boolean(t.openSession);
              const targetId = moveTargets[t.id] ?? freeTables[0]?.id ?? "";
              const qrUrl = `${window.location.origin}/table/${t.qrPublicId}`;
              return (
                <div
                  key={t.id}
                  data-testid={`table-card-${t.code}`}
                  className={`space-y-3 border p-4 ${
                    occupied
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline-strong)] bg-[var(--cream-raised)] text-[var(--ink)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-lg font-bold">{t.code}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                        occupied
                          ? "bg-[var(--lime)] text-[var(--ink)]"
                          : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {occupied ? "Đang mở" : "Trống"}
                    </span>
                  </div>
                  <p className="text-xs opacity-75">{t.label}</p>

                  {!occupied ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => openMutation.mutate(t.id)}
                        className="w-full bg-[var(--ink)] px-3 py-2 text-xs font-bold uppercase text-[var(--lime)]"
                      >
                        Mở phiên
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {freeTables.length > 0 && (
                        <div className="flex gap-1.5">
                          <select
                            aria-label={`Chuyển ${t.code} sang`}
                            value={targetId}
                            onChange={(e) =>
                              setMoveTargets((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            className="flex-1 bg-[var(--cream)] px-2 py-1 text-[var(--ink)]"
                          >
                            {freeTables.map((ft) => (
                              <option key={ft.id} value={ft.id}>
                                {ft.code}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              transferMutation.mutate({
                                sessionId: t.openSession!.id,
                                targetTableId: targetId,
                              })
                            }
                            className="border border-[var(--cream)]/40 px-2.5 py-1 font-bold"
                          >
                            Chuyển bàn
                          </button>
                        </div>
                      )}
                      {freeTables.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openTransferModal(t)}
                          className="w-full border border-[var(--cream)]/30 px-2 py-1 text-[11px] font-semibold"
                        >
                          Đổi bàn kèm ghi chú
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          closeMutation.mutate({
                            sessionId: t.openSession!.id,
                            version: t.openSession!.version,
                          })
                        }
                        className="w-full bg-[var(--coral)] px-3 py-1.5 font-bold uppercase text-white"
                      >
                        Đóng phiên
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setQrTable({ ...t })}
                    className={`inline-flex w-full items-center justify-center gap-1.5 border px-2 py-1.5 text-[11px] font-bold uppercase ${
                      occupied
                        ? "border-[var(--cream)]/35 text-[var(--cream)]"
                        : "border-[var(--hairline-strong)]"
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Mã QR
                  </button>
                  <p className="truncate font-mono text-[10px] opacity-60">
                    {qrUrl}
                  </p>
                </div>
              );
            })}
          </div>

          {transferTable && (
            <ModalShell
              title={`Chuyển bàn ${transferTable.code}`}
              onClose={() => setTransferTable(null)}
            >
              <div className="space-y-4 text-xs">
                <label className="block space-y-1">
                  <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Bàn trống đích
                  </span>
                  <select
                    aria-label="Chọn bàn trống đích"
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                  >
                    {freeTables.map((ft) => (
                      <option key={ft.id} value={ft.id}>
                        {ft.code} — {ft.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Ghi chú (tùy chọn)
                  </span>
                  <input
                    type="text"
                    aria-label="Ghi chú chuyển bàn"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="Ví dụ: Khách xin đổi sang bàn gần cửa sổ"
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                  />
                </label>

                <p className="text-[11px] text-[var(--slate-muted)]">
                  Toàn bộ đơn đang mở của phiên bàn hiện tại sẽ được chuyển sang
                  bàn đích.
                </p>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTransferTable(null)}
                    className="border border-[var(--hairline-strong)] px-4 py-2 font-bold uppercase"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={
                      !transferTargetId ||
                      !transferTable.openSession ||
                      transferMutation.isPending
                    }
                    onClick={() => {
                      if (!transferTable.openSession) return;
                      transferMutation.mutate({
                        sessionId: transferTable.openSession.id,
                        targetTableId: transferTargetId,
                        note: transferNote,
                      });
                    }}
                    className="bg-[var(--ink)] px-4 py-2 font-bold uppercase text-[var(--lime)] disabled:opacity-40"
                  >
                    Xác nhận chuyển bàn
                  </button>
                </div>
              </div>
            </ModalShell>
          )}

          {qrTable && (
            <ModalShell
              title={`Mã QR · ${qrTable.code}`}
              onClose={() => setQrTable(null)}
            >
              {(() => {
                const url = `${window.location.origin}/table/${qrTable.qrPublicId}`;
                const svg = buildQrSvg(url);
                return (
                  <div className="space-y-4 text-xs">
                    <div className="flex justify-center border border-[var(--hairline)] bg-white p-4">
                      <div
                        className="h-56 w-56"
                        dangerouslySetInnerHTML={{ __html: svg }}
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                        {url}
                      </p>
                      <Link
                        to={`/table/${qrTable.qrPublicId}`}
                        className="text-xs font-bold underline decoration-dotted"
                      >
                        Mở trang gọi món tại bàn
                      </Link>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadQrSvg(url, `qr-ban-${qrTable.code}.svg`)
                        }
                        className="border border-[var(--ink)] px-3 py-2 font-bold uppercase"
                      >
                        Tải SVG
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void downloadQrPng(
                            url,
                            `qr-ban-${qrTable.code}.png`,
                          ).catch((e: Error) => setErrorMsg(e.message));
                        }}
                        className="bg-[var(--ink)] px-3 py-2 font-bold uppercase text-[var(--lime)]"
                      >
                        Tải PNG
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="border border-[var(--hairline-strong)] px-3 py-2 font-bold uppercase"
                      >
                        In QR
                      </button>
                    </div>
                  </div>
                );
              })()}
            </ModalShell>
          )}

          {splitOpen && (
            <ModalShell
              title="Tách đơn theo ly"
              onClose={() => {
                setSplitOpen(false);
                setSplitOrderId("");
                setSplitUnitIds([]);
              }}
            >
              <div className="space-y-4 text-xs">
                <label className="block space-y-1">
                  <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Chọn đơn hàng
                  </span>
                  <select
                    aria-label="Chọn đơn cần tách"
                    value={splitOrderId}
                    onChange={(e) => {
                      setSplitOrderId(e.target.value);
                      setSplitUnitIds([]);
                    }}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                  >
                    <option value="">— Chọn đơn —</option>
                    {(ordersForSplitQuery.data ?? [])
                      .filter((o) => o.admissionStatus !== "REJECTED")
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.publicCode} · {o.unitCount} ly ·{" "}
                          {formatVnd(BigInt(o.totalNetVnd))} ({o.admissionStatus})
                        </option>
                      ))}
                  </select>
                </label>

                {splitOrderDetailQuery.isLoading && (
                  <p className="text-[var(--slate-muted)]">
                    Đang tải chi tiết đơn...
                  </p>
                )}

                {splitDetail && (
                  <div className="space-y-2">
                    <p className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Chọn ly cần tách sang đơn mới
                    </p>
                    <div className="max-h-64 space-y-1.5 overflow-y-auto border border-[var(--hairline)] p-2">
                      {splitDetail.units.map((u) => {
                        const disabled = u.status === "CANCELLED";
                        return (
                          <label
                            key={u.id}
                            className={`flex items-center justify-between gap-2 border border-[var(--hairline)] px-2 py-1.5 ${
                              disabled ? "opacity-40" : ""
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                disabled={disabled}
                                checked={splitUnitIds.includes(u.id)}
                                onChange={() => toggleSplitUnit(u.id)}
                              />
                              <span>
                                Ly #{u.ordinal} · {u.productName} (
                                {u.variantName})
                              </span>
                            </span>
                            <span className="font-mono">
                              {formatVnd(BigInt(u.netVnd))} · {u.status}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-[var(--slate-muted)]">
                      Đơn gốc phải còn ít nhất 1 ly chưa hủy. Tổng tiền và ưu
                      đãi được bảo toàn theo từng ly.
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSplitOpen(false);
                      setSplitOrderId("");
                      setSplitUnitIds([]);
                    }}
                    className="border border-[var(--hairline-strong)] px-4 py-2 font-bold uppercase"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={
                      !splitOrderId ||
                      splitUnitIds.length === 0 ||
                      splitUnitIds.length >= activeSourceUnits.length ||
                      splitMutation.isPending
                    }
                    onClick={() =>
                      splitMutation.mutate({
                        orderId: splitOrderId,
                        unitIds: splitUnitIds,
                      })
                    }
                    className="bg-[var(--ink)] px-4 py-2 font-bold uppercase text-[var(--lime)] disabled:opacity-40"
                  >
                    {splitMutation.isPending
                      ? "Đang tách đơn..."
                      : "Xác nhận tách đơn"}
                  </button>
                </div>
              </div>
            </ModalShell>
          )}
        </div>
      )}
    </StaffShell>
  );
}
