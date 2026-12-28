import type { GoodsReceiptDetail } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { GoodsReceiptForm } from "./forms";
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

export function GoodsReceiptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";

  const detailQuery = useQuery({
    queryKey: ["inventory-receipt-detail", id],
    enabled: Boolean(id) && !isNew,
    queryFn: () =>
      staffFetch<GoodsReceiptDetail>(`/api/v1/inventory/receipts/${id}`),
  });

  return (
    <StaffShell
      title={
        isNew
          ? "Tạo Phiếu Nhập Kho"
          : `Chi Tiết Phiếu Nhập Kho`
      }
      allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}
    >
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

        if (isNew) {
          return (
            <div className="space-y-5">
              <InventorySuiteNav />
              <Link
                to="/staff/inventory/receipts"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về sổ phiếu nhập
              </Link>
              <div className="max-w-xl">
                <GoodsReceiptForm />
              </div>
            </div>
          );
        }

        const detail = detailQuery.data;
        return (
          <div className="space-y-5">
            <InventorySuiteNav />
            <Link
              to="/staff/inventory/receipts"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về sổ phiếu nhập
            </Link>

            {detailQuery.isLoading ? (
              <p className="text-sm text-[var(--slate-muted)]">
                Đang tải chi tiết phiếu nhập...
              </p>
            ) : detailQuery.isError ? (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(detailQuery.error as Error).message}
              </div>
            ) : detail ? (
              <>
                <section className="grid gap-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Mã phiếu
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {detail.documentCode}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Nguồn nhập
                    </p>
                    <p className="mt-1">
                      {detail.source === "OPENING"
                        ? "Nhập đầu kỳ"
                        : "Nhập từ nhà cung cấp"}
                    </p>
                    <p className="text-[var(--slate-muted)]">
                      {detail.supplierName ?? "Không ghi nhà cung cấp"}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Người nhận & thời gian
                    </p>
                    <p className="mt-1">{detail.receivedByName}</p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {formatDateTime(detail.receivedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Tổng giá trị
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {formatVnd(Math.round(Number(detail.totalValue)))}
                    </p>
                    <p className="text-[var(--slate-muted)]">
                      {detail.lineCount} dòng ·{" "}
                      {Number(detail.totalQty).toLocaleString("vi-VN")} đơn vị
                    </p>
                  </div>
                  {detail.note && (
                    <p className="text-[var(--slate-muted)] sm:col-span-2 lg:col-span-4">
                      Ghi chú: {detail.note}
                    </p>
                  )}
                </section>

                <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
                  <h2 className="border-b border-[var(--hairline)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Chi tiết lô nhập
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                        <tr>
                          <th className="px-4 py-2.5">Nguyên liệu</th>
                          <th className="px-4 py-2.5">Mã lô</th>
                          <th className="px-4 py-2.5">Hạn dùng</th>
                          <th className="px-4 py-2.5 text-right">Số lượng</th>
                          <th className="px-4 py-2.5 text-right">Giá trị</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--hairline)]">
                        {detail.lines.map((line) => (
                          <tr key={line.id}>
                            <td className="px-4 py-3">
                              <Link
                                to={`/staff/inventory/items/${line.itemId}`}
                                className="font-semibold underline decoration-dotted"
                              >
                                {line.itemName}
                              </Link>
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {line.itemSku} · {line.baseUnit}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono font-bold">
                              {line.lotCode}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {line.expiresAt
                                ? new Date(line.expiresAt).toLocaleDateString(
                                    "vi-VN",
                                  )
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {Number(line.qtyBase).toLocaleString("vi-VN")}{" "}
                              {line.baseUnit}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatVnd(Math.round(Number(line.totalValue)))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : null}
          </div>
        );
      }}
    </StaffShell>
  );
}
