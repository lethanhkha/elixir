import type { UnitTraceResponse } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function UnitTracePage() {
  const { unitId } = useParams<{ unitId: string }>();

  const traceQuery = useQuery({
    queryKey: ["unit-trace", unitId],
    enabled: Boolean(unitId),
    queryFn: () =>
      staffFetch<UnitTraceResponse>(`/api/v1/reports/trace/units/${unitId}`),
  });

  return (
    <StaffShell title="Truy Vết Nguồn Gốc Ly Bán" allowedRoles={["MANAGER", "OWNER"]}>
      {({ me }) => {
        const isAllowed = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
        if (!isAllowed) {
          return (
            <div className="border border-rose-300 bg-rose-50 p-5 text-sm text-rose-950">
              Chỉ Quản lý hoặc Chủ quán mới có quyền xem truy vết giá vốn & lô nguồn.
            </div>
          );
        }

        if (traceQuery.isLoading) {
          return (
            <p className="text-sm text-[var(--slate-muted)]">
              Đang truy vết chuỗi chứng từ...
            </p>
          );
        }

        if (traceQuery.isError || !traceQuery.data) {
          return (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
              Không tìm thấy dữ liệu truy vết cho ly này.
            </div>
          );
        }

        const trace = traceQuery.data;

        return (
          <div className="space-y-6">
            <Link
              to={`/staff/orders/${trace.orderId}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại đơn {trace.publicCode}</span>
            </Link>

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
              <p className="font-mono text-xs text-[var(--slate-muted)]">
                Đơn {trace.publicCode} · Ly #{trace.ordinal}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold">
                {trace.productName} ({trace.variantName})
              </h2>
              <p className="mt-1 font-mono text-xs">
                Trạng thái: <strong>{trace.status}</strong>
              </p>
            </section>

            <div className="space-y-4">
              {trace.attempts.map((attempt) => (
                <section
                  key={attempt.attemptId}
                  data-testid={`trace-attempt-${attempt.attemptNo}`}
                  className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5"
                >
                  <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                    <span className="font-mono text-sm font-bold">
                      Lần pha #{attempt.attemptNo} · {attempt.kind}
                    </span>
                    <span className="bg-stone-200 px-2 py-0.5 font-mono text-xs font-bold">
                      {attempt.state}
                    </span>
                  </div>

                  {attempt.movements.length === 0 ? (
                    <p className="text-xs text-[var(--slate-muted)]">
                      Chưa ghi nhận xuất kho nguyên liệu cho lần pha này.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {attempt.movements.map((mov) => (
                        <div
                          key={mov.movementId}
                          className="border-l-2 border-[var(--ink)] bg-[var(--cream)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold">
                              {mov.lotCode} · {mov.itemName} ({mov.itemSku})
                            </span>
                            <span className="font-mono tabular-nums">
                              {mov.qtyDelta} ·{" "}
                              {formatVnd(Math.round(Number(mov.valueDelta)))}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-[11px] text-[var(--slate-muted)]">
                            Chứng từ xuất: {mov.documentCode}
                          </p>

                          {mov.productionBatch && (
                            <div className="mt-2 border border-dashed border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-2.5">
                              <p className="font-mono text-[11px] font-bold">
                                ↳ Sinh từ mẻ sơ chế {mov.productionBatch.code} (
                                {mov.productionBatch.state})
                              </p>
                              <ul className="mt-1 space-y-0.5 text-[11px] text-[var(--slate-muted)]">
                                {mov.productionBatch.inputs.map((inp, idx) => (
                                  <li key={idx}>
                                    • {inp.inputLotCode} ({inp.inputItemName}):{" "}
                                    {Number(inp.qty).toLocaleString("vi-VN")} (
                                    {formatVnd(Math.round(Number(inp.value)))})
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </div>
        );
      }}
    </StaffShell>
  );
}
