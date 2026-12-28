import type { StockCountSummary } from "@elixir/contracts";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { InventorySuiteNav } from "./InventorySuiteNav";

const STATE_LABELS: Record<string, string> = {
  COUNTING: "Đang kiểm kê",
  SUBMITTED: "Chờ duyệt chốt",
  POSTED: "Đã chốt",
  CANCELLED: "Đã hủy",
};

export function StockCountsPage() {
  const countsQuery = useQuery({
    queryKey: ["inventory-counts"],
    queryFn: () =>
      staffFetch<StockCountSummary[]>("/api/v1/inventory/counts"),
  });

  return (
    <StaffShell title="Sổ Phiên Kiểm Kê" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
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
        const rows = countsQuery.data ?? [];
        const openCount = rows.filter(
          (r) => r.state === "COUNTING" || r.state === "SUBMITTED",
        ).length;

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-xs text-[var(--slate-muted)]">
                <span>
                  Tổng phiên:{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {rows.length}
                  </strong>
                </span>
                <span>
                  Đang mở:{" "}
                  <strong className="font-mono text-amber-800">
                    {openCount}
                  </strong>
                </span>
              </div>
              <Link
                to="/staff/inventory/counts/new"
                className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Bắt đầu kiểm kê mới
              </Link>
            </div>

            {countsQuery.isError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(countsQuery.error as Error).message}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              {countsQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải phiên kiểm kê...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có phiên kiểm kê nào.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã phiên</th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        <th className="px-4 py-2.5">Ghi chú</th>
                        <th className="px-4 py-2.5 text-right">Số lô</th>
                        <th className="px-4 py-2.5">Tạo lúc</th>
                        <th className="px-4 py-2.5">Chốt lúc</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[var(--cream)]">
                          <td className="px-4 py-3 font-mono font-bold">
                            <Link
                              to={`/staff/inventory/counts/${row.id}`}
                              className="underline decoration-dotted"
                            >
                              {row.code}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase ${
                                row.state === "POSTED"
                                  ? "bg-[var(--lime)] text-[var(--ink)]"
                                  : row.state === "CANCELLED"
                                    ? "bg-stone-200 text-stone-700"
                                    : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {STATE_LABELS[row.state] ?? row.state}
                            </span>
                          </td>
                          <td className="max-w-xs px-4 py-3">
                            {row.note ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {row.lines.length}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {new Date(row.createdAt).toLocaleString("vi-VN")}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {row.postedAt
                              ? new Date(row.postedAt).toLocaleString("vi-VN")
                              : "—"}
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
