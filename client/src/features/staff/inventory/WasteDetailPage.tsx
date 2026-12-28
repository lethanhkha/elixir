import type { WasteDocumentDetail } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { WasteForm } from "./forms";
import { InventorySuiteNav } from "./InventorySuiteNav";

export function WasteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";

  const detailQuery = useQuery({
    queryKey: ["inventory-waste-detail", id],
    enabled: Boolean(id) && !isNew,
    queryFn: () =>
      staffFetch<WasteDocumentDetail>(`/api/v1/inventory/waste/${id}`),
  });

  return (
    <StaffShell
      title={isNew ? "Tạo Phiếu Hủy Hàng" : "Chi Tiết Phiếu Hủy Hàng"}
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
                to="/staff/inventory/waste"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về sổ hủy hàng
              </Link>
              <WasteForm />
            </div>
          );
        }

        const detail = detailQuery.data;
        return (
          <div className="space-y-5">
            <InventorySuiteNav />
            <Link
              to="/staff/inventory/waste"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về sổ hủy hàng
            </Link>

            {detailQuery.isLoading ? (
              <p className="text-sm text-[var(--slate-muted)]">
                Đang tải chi tiết phiếu hủy...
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
                      Mã chứng từ
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {detail.documentCode}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {detail.state === "POSTED" ? "Đã ghi sổ" : "Nháp"}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Lý do hủy
                    </p>
                    <p className="mt-1">{detail.reason ?? "—"}</p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Sản lượng hủy
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {Number(detail.totalQty).toLocaleString("vi-VN")}
                    </p>
                    <p className="text-[var(--slate-muted)]">
                      {detail.lineCount} dòng
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Tổn thất
                    </p>
                    <p className="mt-1 font-mono text-base font-bold text-[var(--coral)]">
                      {formatVnd(Math.round(Number(detail.lossValue)))}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {new Date(
                        detail.postedAt ?? detail.createdAt,
                      ).toLocaleString("vi-VN")}
                    </p>
                  </div>
                </section>

                <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
                  <h2 className="border-b border-[var(--hairline)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Chi tiết lô hủy
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                        <tr>
                          <th className="px-4 py-2.5">Dòng</th>
                          <th className="px-4 py-2.5">Nguyên liệu</th>
                          <th className="px-4 py-2.5">Mã lô</th>
                          <th className="px-4 py-2.5 text-right">Số lượng hủy</th>
                          <th className="px-4 py-2.5 text-right">Tổn thất</th>
                          <th className="px-4 py-2.5">Thời gian</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--hairline)]">
                        {detail.lines.map((line) => (
                          <tr key={line.id}>
                            <td className="px-4 py-3 font-mono">{line.lineNo}</td>
                            <td className="px-4 py-3">
                              <Link
                                to={`/staff/inventory/items/${line.itemId}`}
                                className="font-semibold underline decoration-dotted"
                              >
                                {line.itemName}
                              </Link>
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {line.itemSku}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono font-bold">
                              {line.lotCode}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {Number(line.qty).toLocaleString("vi-VN")}{" "}
                              {line.baseUnit}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--coral)]">
                              {formatVnd(Math.round(Number(line.lossValue)))}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {new Date(line.occurredAt).toLocaleString("vi-VN")}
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
