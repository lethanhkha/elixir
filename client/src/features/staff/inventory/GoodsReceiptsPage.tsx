import type { GoodsReceiptListItem } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { InventorySuiteNav } from "./InventorySuiteNav";

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function GoodsReceiptsPage() {
  const receiptsQuery = useQuery({
    queryKey: ["inventory-receipts"],
    queryFn: () =>
      staffFetch<GoodsReceiptListItem[]>("/api/v1/inventory/receipts"),
  });

  return (
    <StaffShell title="Sổ Phiếu Nhập Kho" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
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
        const rows = receiptsQuery.data ?? [];
        const totalValue = rows.reduce(
          (acc, row) => acc + Number(row.totalValue),
          0,
        );

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-xs text-[var(--slate-muted)]">
                <span>
                  Tổng phiếu:{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {rows.length}
                  </strong>
                </span>
                <span>
                  Tổng giá trị nhập:{" "}
                  <strong className="font-mono text-[var(--ink)]">
                    {formatVnd(Math.round(totalValue))}
                  </strong>
                </span>
              </div>
              <Link
                to="/staff/inventory/receipts/new"
                className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo phiếu nhập
              </Link>
            </div>

            {receiptsQuery.isError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(receiptsQuery.error as Error).message}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              {receiptsQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải phiếu nhập kho...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có phiếu nhập kho nào.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã phiếu</th>
                        <th className="px-4 py-2.5">Nguồn</th>
                        <th className="px-4 py-2.5">Nhà cung cấp</th>
                        <th className="px-4 py-2.5">Người nhận</th>
                        <th className="px-4 py-2.5">Thời gian</th>
                        <th className="px-4 py-2.5 text-right">Số dòng</th>
                        <th className="px-4 py-2.5 text-right">Tổng SL</th>
                        <th className="px-4 py-2.5 text-right">Giá trị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[var(--cream)]">
                          <td className="px-4 py-3 font-mono font-bold">
                            <Link
                              to={`/staff/inventory/receipts/${row.id}`}
                              className="underline decoration-dotted"
                            >
                              {row.documentCode}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            {row.source === "OPENING"
                              ? "Nhập đầu kỳ"
                              : "Nhập từ NCC"}
                          </td>
                          <td className="px-4 py-3">
                            {row.supplierName ?? "—"}
                          </td>
                          <td className="px-4 py-3">{row.receivedByName}</td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {formatDateTime(row.receivedAt)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {row.lineCount}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {Number(row.totalQty).toLocaleString("vi-VN")}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatVnd(Math.round(Number(row.totalValue)))}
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
