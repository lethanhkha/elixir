import type { ProductionBatchDetail } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { ProductionBatchForm } from "./forms";
import { InventorySuiteNav } from "./InventorySuiteNav";

export function ProductionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";

  const detailQuery = useQuery({
    queryKey: ["inventory-production-detail", id],
    enabled: Boolean(id) && !isNew,
    queryFn: () =>
      staffFetch<ProductionBatchDetail>(`/api/v1/inventory/production/${id}`),
  });

  return (
    <StaffShell
      title={
        isNew ? "Tạo Mẻ Sơ Chế" : "Chi Tiết Mẻ Sơ Chế"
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
                to="/staff/inventory/production"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về sổ mẻ sơ chế
              </Link>
              <div className="max-w-xl">
                <ProductionBatchForm />
              </div>
            </div>
          );
        }

        const detail = detailQuery.data;
        return (
          <div className="space-y-5">
            <InventorySuiteNav />
            <Link
              to="/staff/inventory/production"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về sổ mẻ sơ chế
            </Link>

            {detailQuery.isLoading ? (
              <p className="text-sm text-[var(--slate-muted)]">
                Đang tải chi tiết mẻ sơ chế...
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
                      Mã mẻ
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {detail.code}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {detail.documentCode}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Thành phẩm
                    </p>
                    <p className="mt-1">{detail.outputItemName}</p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      Lô ra: {detail.outputLotCode ?? "— (mẻ hỏng)"}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Thực thu & giá trị xuất
                    </p>
                    <p className="mt-1 font-mono">
                      {Number(detail.actualOutputQty).toLocaleString("vi-VN")}{" "}
                      đơn vị
                    </p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {formatVnd(Math.round(Number(detail.totalInputValue)))}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Người thực hiện
                    </p>
                    <p className="mt-1">{detail.actorName}</p>
                    <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                      {new Date(detail.occurredAt).toLocaleString("vi-VN")}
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
                    Nguyên liệu đầu vào
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                        <tr>
                          <th className="px-4 py-2.5">Nguyên liệu</th>
                          <th className="px-4 py-2.5">Lô xuất</th>
                          <th className="px-4 py-2.5 text-right">Số lượng</th>
                          <th className="px-4 py-2.5 text-right">Giá trị</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--hairline)]">
                        {detail.inputs.map((input) => (
                          <tr key={input.id}>
                            <td className="px-4 py-3">
                              <Link
                                to={`/staff/inventory/items/${input.inputItemId}`}
                                className="font-semibold underline decoration-dotted"
                              >
                                {input.inputItemName}
                              </Link>
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {input.inputItemSku}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono font-bold">
                              {input.inputLotCode}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {Number(input.qty).toLocaleString("vi-VN")}{" "}
                              {input.baseUnit}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatVnd(Math.round(Number(input.value)))}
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
