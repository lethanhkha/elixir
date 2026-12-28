import type { StockCountSummary } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { StockCountCard, StockCountCreateForm } from "./forms";
import { InventorySuiteNav } from "./InventorySuiteNav";

export function StockCountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = id === "new";

  const detailQuery = useQuery({
    queryKey: ["inventory-count-detail", id],
    enabled: Boolean(id) && !isNew,
    queryFn: () =>
      staffFetch<StockCountSummary>(`/api/v1/inventory/counts/${id}`),
    refetchInterval: 4000,
  });

  return (
    <StaffShell
      title={isNew ? "Bắt Đầu Kiểm Kê" : "Chi Tiết Phiên Kiểm Kê"}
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
                to="/staff/inventory/counts"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về sổ kiểm kê
              </Link>
              <p className="max-w-xl text-xs text-[var(--slate-muted)]">
                Chọn một lô khả dụng chưa bị giữ để khóa lô và mở phiên kiểm
                kê. Sau khi gửi số đếm, quản lý có thể duyệt và chốt phiên.
              </p>
              <div className="max-w-xl">
                <StockCountCreateForm
                  onCreated={(count) =>
                    navigate(`/staff/inventory/counts/${count.id}`)
                  }
                />
              </div>
            </div>
          );
        }

        const detail = detailQuery.data;
        return (
          <div className="space-y-5">
            <InventorySuiteNav />
            <Link
              to="/staff/inventory/counts"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase underline decoration-dotted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về sổ kiểm kê
            </Link>

            {detailQuery.isLoading ? (
              <p className="text-sm text-[var(--slate-muted)]">
                Đang tải phiên kiểm kê...
              </p>
            ) : detailQuery.isError ? (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(detailQuery.error as Error).message}
              </div>
            ) : detail ? (
              <>
                <section className="grid gap-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Mã phiên
                    </p>
                    <p className="mt-1 font-mono text-base font-bold">
                      {detail.code}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Ghi chú
                    </p>
                    <p className="mt-1">{detail.note ?? "—"}</p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-[var(--slate-muted)]">
                      Tạo lúc
                    </p>
                    <p className="mt-1 font-mono">
                      {new Date(detail.createdAt).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  {detail.lines.some((l) => l.qtyVariance !== null) && (
                    <div className="sm:col-span-3">
                      <p className="font-bold uppercase text-[var(--slate-muted)]">
                        Tổng chênh lệch giá trị (tạm tính)
                      </p>
                      <p className="mt-1 font-mono font-bold">
                        {formatVnd(
                          Math.round(
                            detail.lines.reduce(
                              (acc, line) =>
                                acc + Number(line.valueAdjustment ?? 0),
                              0,
                            ),
                          ),
                        )}
                      </p>
                    </div>
                  )}
                </section>

                <StockCountCard count={detail} />
              </>
            ) : null}
          </div>
        );
      }}
    </StaffShell>
  );
}
