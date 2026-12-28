import type { InventoryItemDetail } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, AlertTriangle, Clock, PackageCheck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

const KIND_LABELS: Record<string, string> = {
  RAW: "Nguyên liệu thô",
  SEMI_FINISHED: "Bán thành phẩm",
  PACKAGING: "Bao bì",
  BOTTLED: "Đóng chai",
};

const LOT_STATE_LABELS: Record<string, string> = {
  AVAILABLE: "Khả dụng",
  BLOCKED: "Tạm khóa",
  COUNTING: "Đang kiểm kê",
};

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  OPENING: "Nhập đầu kỳ",
  PURCHASE_RECEIPT: "Nhập mua",
  PRODUCTION_IN: "Nhập sơ chế",
  PRODUCTION_OUT: "Xuất sơ chế",
  ORDER_CONSUMPTION: "Xuất pha chế",
  WASTE: "Xuất hủy",
  COUNT_ADJUSTMENT: "Điều chỉnh kiểm kê",
  RETURN: "Hoàn kho",
};

function formatQty(value: string) {
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return num.toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function InventoryItemDetailPage() {
  const params = useParams<{ id: string }>();
  const itemId = params.id ?? "";

  const detailQuery = useQuery({
    queryKey: ["inventory-item-detail", itemId],
    enabled: Boolean(itemId),
    queryFn: () =>
      staffFetch<InventoryItemDetail>(`/api/v1/inventory/items/${itemId}`),
  });

  const detail = detailQuery.data;

  return (
    <StaffShell
      title={`Tồn kho nguyên liệu${detail ? ` · ${detail.name}` : ""}`}
      allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}
    >
      {() => {
        if (detailQuery.isLoading) {
          return (
            <p className="text-sm text-[var(--slate-muted)]">
              Đang tải thông tin tồn kho...
            </p>
          );
        }
        if (detailQuery.isError || !detail) {
          return (
            <div className="space-y-4">
              <Link
                to="/staff/inventory/items"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về danh mục nguyên liệu
              </Link>
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
                {(detailQuery.error as Error | null)?.message ??
                  "Không tìm thấy nguyên liệu."}
              </div>
            </div>
          );
        }

        const activeLots = detail.lots.filter(
          (lot) => Number(lot.remainingQty) > 0,
        );

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to="/staff/inventory/items"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về danh mục nguyên liệu
              </Link>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--slate-muted)]">
                <span>{detail.sku}</span>
                <span>·</span>
                <span>{KIND_LABELS[detail.kind] ?? detail.kind}</span>
                <span>·</span>
                <span>
                  {detail.perishable ? "Có hạn sử dụng" : "Không hạn dùng"}
                </span>
                {!detail.active && (
                  <>
                    <span>·</span>
                    <span>Đang ẩn</span>
                  </>
                )}
              </div>
            </div>

            {detail.isLowStock && (
              <div className="flex items-start gap-2 border border-[var(--coral)] bg-[var(--coral-wash-bg)] p-3 text-xs text-[var(--coral)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Tồn khả dụng hiện tại ({formatQty(detail.availableQty)}{" "}
                  {detail.baseUnit}) đang ở dưới hoặc bằng ngưỡng cảnh báo (
                  {formatQty(detail.lowStockThreshold)} {detail.baseUnit}).
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="hairline-card p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Tổng tồn (on-hand)
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatQty(detail.onHandQty)}
                  <span className="ml-1 text-sm font-normal text-[var(--slate-muted)]">
                    {detail.baseUnit}
                  </span>
                </p>
              </div>
              <div className="hairline-card p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Đã giữ chỗ
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatQty(detail.reservedQty)}
                  <span className="ml-1 text-sm font-normal text-[var(--slate-muted)]">
                    {detail.baseUnit}
                  </span>
                </p>
              </div>
              <div className="hairline-card p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  <PackageCheck className="h-3.5 w-3.5" />
                  Khả dụng
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatQty(detail.availableQty)}
                  <span className="ml-1 text-sm font-normal text-[var(--slate-muted)]">
                    {detail.baseUnit}
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-[var(--slate-muted)]">
                  Ngưỡng cảnh báo: {formatQty(detail.lowStockThreshold)}{" "}
                  {detail.baseUnit}
                </p>
              </div>
              {detail.canViewCosts && (
                <div className="hairline-card p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Giá trị tồn còn lại
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {formatVnd(
                      Math.round(Number(detail.totalRemainingValue ?? "0")),
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--slate-muted)]">
                    Theo giá vốn các lô hiện có
                  </p>
                </div>
              )}
            </div>

            <section className="hairline-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--hairline-strong)] px-4 py-3">
                <h2 className="font-display text-base font-bold">
                  Các lô tồn kho (FEFO)
                </h2>
                <span className="font-mono text-[11px] text-[var(--slate-muted)]">
                  {activeLots.length} lô còn hàng / {detail.lots.length} lô
                </span>
              </div>
              {detail.lots.length === 0 ? (
                <p className="p-5 text-sm text-[var(--slate-muted)]">
                  Nguyên liệu này chưa có lô tồn kho nào.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã lô</th>
                        <th className="px-4 py-2.5">Nhập kho</th>
                        <th className="px-4 py-2.5">Hạn dùng</th>
                        <th className="px-4 py-2.5 text-right">Còn lại</th>
                        <th className="px-4 py-2.5 text-right">Giữ chỗ</th>
                        <th className="px-4 py-2.5 text-right">Khả dụng</th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        {detail.canViewCosts && (
                          <>
                            <th className="px-4 py-2.5 text-right">
                              Đơn giá vốn
                            </th>
                            <th className="px-4 py-2.5 text-right">
                              Giá trị còn lại
                            </th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {detail.lots.map((lot) => (
                        <tr key={lot.id}>
                          <td className="px-4 py-3 font-mono font-bold">
                            {lot.code}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {formatDateTime(lot.receivedAt)}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            {lot.expiresAt
                              ? formatDateTime(lot.expiresAt)
                              : "Không hạn"}
                            {lot.isExpired && (
                              <span className="ml-1.5 border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-1 py-0.5 text-[9px] font-bold uppercase text-[var(--coral)]">
                                Hết hạn
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatQty(lot.remainingQty)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatQty(lot.reservedQty)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                            {formatQty(lot.availableQty)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                lot.isExpired
                                  ? "border-[var(--coral)] text-[var(--coral)]"
                                  : lot.state === "AVAILABLE"
                                    ? "border-emerald-600 text-emerald-700"
                                    : "border-[var(--hairline-strong)] text-[var(--slate-muted)]"
                              }`}
                            >
                              {LOT_STATE_LABELS[lot.state] ?? lot.state}
                            </span>
                          </td>
                          {detail.canViewCosts && (
                            <>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {formatVnd(
                                  Math.round(Number(lot.unitCostVnd ?? 0)),
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {formatVnd(
                                  Math.round(
                                    Number(lot.remainingValue ?? "0"),
                                  ),
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="hairline-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--hairline-strong)] px-4 py-3">
                <h2 className="flex items-center gap-1.5 font-display text-base font-bold">
                  <Clock className="h-4 w-4" />
                  Biến động kho gần đây
                </h2>
                <span className="font-mono text-[11px] text-[var(--slate-muted)]">
                  50 giao dịch mới nhất
                </span>
              </div>
              {detail.recentMovements.length === 0 ? (
                <p className="p-5 text-sm text-[var(--slate-muted)]">
                  Chưa có giao dịch kho nào cho nguyên liệu này.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Thời điểm</th>
                        <th className="px-4 py-2.5">Chứng từ</th>
                        <th className="px-4 py-2.5">Loại</th>
                        <th className="px-4 py-2.5">Lô</th>
                        <th className="px-4 py-2.5 text-right">Biến động SL</th>
                        {detail.canViewCosts && (
                          <th className="px-4 py-2.5 text-right">
                            Biến động giá trị
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {detail.recentMovements.map((movement) => {
                        const qty = Number(movement.qtyDelta);
                        return (
                          <tr key={movement.id}>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {formatDateTime(movement.occurredAt)}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold">
                              {movement.documentCode}
                            </td>
                            <td className="px-4 py-3 text-[var(--slate-muted)]">
                              {MOVEMENT_TYPE_LABELS[movement.documentType] ??
                                movement.documentType}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {movement.lotCode}
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                                qty >= 0 ? "text-emerald-700" : "text-[var(--coral)]"
                              }`}
                            >
                              {qty >= 0 ? "+" : ""}
                              {formatQty(movement.qtyDelta)}
                            </td>
                            {detail.canViewCosts && (
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {formatVnd(
                                  Math.round(Number(movement.valueDelta ?? "0")),
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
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
