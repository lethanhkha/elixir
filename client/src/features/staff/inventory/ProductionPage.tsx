import type { ProductionBatchResponse } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { InventorySuiteNav } from "./InventorySuiteNav";

export function ProductionPage() {
  const batchesQuery = useQuery({
    queryKey: ["inventory-production"],
    queryFn: () =>
      staffFetch<ProductionBatchResponse[]>("/api/v1/inventory/production"),
  });

  return (
    <StaffShell title="Sổ Mẻ Sơ Chế" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some((r) =>
          ["INVENTORY", "MANAGER", "OWNER"].includes(r),
        );
        if (!allowed) {
          return (
            <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
              Chỉ vai trò Kho (INVENTORY), Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới được truy cập phân hệ kho.
            </div>
          );
        }
        const rows = batchesQuery.data ?? [];
        const failedCount = rows.filter(
          (b) => b.state === "FAILED_ZERO_OUTPUT",
        ).length;

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-xs text-[var(--slate-muted)]">
                <span>
                  Tổng mẻ:{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {rows.length}
                  </strong>
                </span>
                <span>
                  Mẻ hỏng (thu = 0):{" "}
                  <strong className="font-mono text-[var(--coral)]">
                    {failedCount}
                  </strong>
                </span>
              </div>
              <Link
                to="/staff/inventory/production/new"
                className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo mẻ sơ chế
              </Link>
            </div>

            {batchesQuery.isError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(batchesQuery.error as Error).message}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              {batchesQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải mẻ sơ chế...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có mẻ sơ chế nào.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã mẻ</th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        <th className="px-4 py-2.5">Thành phẩm</th>
                        <th className="px-4 py-2.5">Lô ra</th>
                        <th className="px-4 py-2.5 text-right">Thực thu</th>
                        <th className="px-4 py-2.5 text-right">Giá trị xuất</th>
                        <th className="px-4 py-2.5">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((batch) => (
                        <tr key={batch.id} className="hover:bg-[var(--cream)]">
                          <td className="px-4 py-3 font-mono font-bold">
                            <Link
                              to={`/staff/inventory/production/${batch.id}`}
                              className="underline decoration-dotted"
                            >
                              {batch.code}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase ${
                                batch.state === "POSTED"
                                  ? "bg-[var(--lime)] text-[var(--ink)]"
                                  : "bg-[var(--coral)]/15 text-[var(--coral)]"
                              }`}
                            >
                              {batch.state === "POSTED"
                                ? "Đã ghi sổ"
                                : "Mẻ hỏng"}
                            </span>
                          </td>
                          <td className="px-4 py-3">{batch.outputItemName}</td>
                          <td className="px-4 py-3 font-mono">
                            {batch.outputLotCode ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {Number(batch.actualOutputQty).toLocaleString(
                              "vi-VN",
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatVnd(Math.round(Number(batch.totalInputValue)))}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {new Date(batch.occurredAt).toLocaleString("vi-VN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        );
      }}
    </StaffShell>
  );
}
