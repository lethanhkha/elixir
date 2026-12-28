import type { WasteDocumentListItem } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { InventorySuiteNav } from "./InventorySuiteNav";

export function WastePage() {
  const wasteQuery = useQuery({
    queryKey: ["inventory-waste"],
    queryFn: () =>
      staffFetch<WasteDocumentListItem[]>("/api/v1/inventory/waste"),
  });

  return (
    <StaffShell title="Sổ Hủy Hàng" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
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
        const rows = wasteQuery.data ?? [];
        const totalLoss = rows.reduce(
          (acc, row) => acc + Number(row.lossValue),
          0,
        );

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-xs text-[var(--slate-muted)]">
                <span>
                  Tổng chứng từ:{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {rows.length}
                  </strong>
                </span>
                <span>
                  Tổng tổn thất:{" "}
                  <strong className="font-mono text-[var(--coral)]">
                    {formatVnd(Math.round(totalLoss))}
                  </strong>
                </span>
              </div>
              <Link
                to="/staff/inventory/waste/new"
                className="inline-flex items-center gap-1.5 bg-[var(--coral)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo phiếu hủy
              </Link>
            </div>

            {wasteQuery.isError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(wasteQuery.error as Error).message}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              {wasteQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải sổ hủy hàng...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có chứng từ hủy hàng nào.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã chứng từ</th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        <th className="px-4 py-2.5">Lý do</th>
                        <th className="px-4 py-2.5 text-right">Số dòng</th>
                        <th className="px-4 py-2.5 text-right">Tổng SL</th>
                        <th className="px-4 py-2.5 text-right">Tổn thất</th>
                        <th className="px-4 py-2.5">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[var(--cream)]">
                          <td className="px-4 py-3 font-mono font-bold">
                            <Link
                              to={`/staff/inventory/waste/${row.id}`}
                              className="underline decoration-dotted"
                            >
                              {row.documentCode}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase ${
                                row.state === "POSTED"
                                  ? "bg-[var(--lime)] text-[var(--ink)]"
                                  : "bg-stone-200 text-stone-700"
                              }`}
                            >
                              {row.state === "POSTED" ? "Đã ghi sổ" : "Nháp"}
                            </span>
                          </td>
                          <td className="max-w-xs px-4 py-3">
                            {row.reason ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {row.lineCount}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {Number(row.totalQty).toLocaleString("vi-VN")}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--coral)]">
                            {formatVnd(Math.round(Number(row.lossValue)))}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {new Date(
                              row.postedAt ?? row.createdAt,
                            ).toLocaleString("vi-VN")}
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
