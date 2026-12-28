import type {
  ProductionBatchResponse,
  StockCountSummary,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Clock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import {
  GoodsReceiptForm,
  ProductionBatchForm,
  StockCountCard,
  StockCountCreateForm,
  useInventoryItems,
  useInventoryLots,
  WasteForm,
} from "./forms";
import { InventorySuiteNav } from "./InventorySuiteNav";

type InvTab = "STOCK" | "PRODUCTION" | "WASTE" | "COUNTS";

export function InventoryPage() {
  const [tab, setTab] = useState<InvTab>("STOCK");

  const itemsQuery = useInventoryItems();
  const lotsQuery = useInventoryLots();
  const prodQuery = useQuery({
    queryKey: ["inventory-production"],
    enabled: tab === "PRODUCTION",
    queryFn: () =>
      staffFetch<ProductionBatchResponse[]>("/api/v1/inventory/production"),
  });
  const countsQuery = useQuery({
    queryKey: ["inventory-counts"],
    enabled: tab === "COUNTS",
    queryFn: () =>
      staffFetch<StockCountSummary[]>("/api/v1/inventory/counts"),
  });

  return (
    <StaffShell title="S18–S27 · Tổng Quan Kho, Nhập, Sơ Chế, Hủy & Kiểm Kê">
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

        const items = itemsQuery.data ?? [];
        const lots = lotsQuery.data ?? [];
        const availableLots = lots.filter((l) => l.state === "AVAILABLE");
        const lowStockItems = items.filter(
          (item) =>
            item.isLowStock ||
            Number(item.totalAvailableQty) <= Number(item.lowStockThreshold),
        );
        const now = Date.now();
        const expiringSoonLots = lots.filter((l) => {
          if (!l.expiresAt) return false;
          const remaining = new Date(l.expiresAt).getTime() - now;
          return l.isExpired || (remaining > 0 && remaining <= 7 * 86400000);
        });

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <div className="grid gap-3 md:grid-cols-2">
              <section className="space-y-2 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <AlertTriangle className="h-4 w-4 text-[var(--coral)]" />
                  Cảnh báo sắp hết hàng
                </div>
                {lowStockItems.length === 0 ? (
                  <p className="text-xs text-[var(--slate-muted)]">
                    Chưa có nguyên liệu nào dưới ngưỡng cảnh báo.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {lowStockItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span>
                          {item.name} ·{" "}
                          <span className="font-mono">
                            còn {Number(item.totalAvailableQty).toLocaleString("vi-VN")}{" "}
                            {item.baseUnit}
                          </span>
                        </span>
                        <Link
                          to={`/staff/inventory/items/${item.id}`}
                          className="font-bold underline decoration-dotted"
                        >
                          Xem lô
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-2 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <Clock className="h-4 w-4 text-amber-700" />
                  Lô sắp hết hạn / quá hạn
                </div>
                {expiringSoonLots.length === 0 ? (
                  <p className="text-xs text-[var(--slate-muted)]">
                    Không có lô nào hết hạn trong 7 ngày tới.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {expiringSoonLots.map((lot) => (
                      <li
                        key={lot.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="font-mono">
                          {lot.code} · {lot.itemName}
                        </span>
                        <span className="text-[var(--coral)]">
                          {lot.expiresAt
                            ? new Date(lot.expiresAt).toLocaleDateString("vi-VN")
                            : "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-[var(--hairline-strong)] pb-2">
              {(
                [
                  ["STOCK", "Tồn kho & Nhập kho (S16–S17)"],
                  ["PRODUCTION", "Sơ chế (S19)"],
                  ["WASTE", "Hủy hàng (S20)"],
                  ["COUNTS", "Kiểm kê (S21–S22)"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`border px-3.5 py-2 text-xs font-bold ${
                    tab === k
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--lime)]"
                      : "border-[var(--hairline-strong)] bg-[var(--cream-raised)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "STOCK" && (
              <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-3">
                  <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Tổng hợp tồn kho theo nguyên liệu
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                          <tr>
                            <th className="py-2 pr-3">Nguyên liệu</th>
                            <th className="py-2 pr-3 text-right">Tồn sổ</th>
                            <th className="py-2 pr-3 text-right">Đang giữ</th>
                            <th className="py-2 pr-3 text-right">Khả dụng</th>
                            <th className="py-2 text-right">Giá trị</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--hairline)]">
                          {items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2.5 pr-3">
                                <Link
                                  to={`/staff/inventory/items/${item.id}`}
                                  className="font-semibold underline decoration-dotted"
                                >
                                  {item.name}
                                </Link>
                                <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                  {item.sku} · {item.baseUnit}
                                </p>
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                                {Number(item.totalRemainingQty).toLocaleString("vi-VN")}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-800">
                                {Number(item.totalReservedQty).toLocaleString("vi-VN")}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">
                                {Number(item.totalAvailableQty).toLocaleString("vi-VN")}
                              </td>
                              <td className="py-2.5 text-right font-mono tabular-nums">
                                {formatVnd(Math.round(Number(item.totalRemainingValue)))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <GoodsReceiptForm />
                </div>

                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Chi tiết lô tồn kho (ưu tiên FEFO)
                    </h2>
                    <Link
                      to="/staff/inventory/receipts"
                      className="text-[11px] font-bold uppercase underline decoration-dotted"
                    >
                      Xem lịch sử phiếu nhập (S19)
                    </Link>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                        <tr>
                          <th className="py-2 pr-3">Mã lô</th>
                          <th className="py-2 pr-3">Nguyên liệu</th>
                          <th className="py-2 pr-3">Trạng thái</th>
                          <th className="py-2 pr-3 text-right">Còn lại</th>
                          <th className="py-2 pr-3 text-right">Đang giữ</th>
                          <th className="py-2 text-right">Giá trị còn</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--hairline)]">
                        {lots.map((lot) => (
                          <tr key={lot.id}>
                            <td className="py-2 pr-3 font-mono font-bold">
                              {lot.code}
                            </td>
                            <td className="py-2 pr-3">{lot.itemName}</td>
                            <td className="py-2 pr-3 font-mono">{lot.state}</td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums">
                              {Number(lot.remainingQty).toLocaleString("vi-VN")}{" "}
                              {lot.baseUnit}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono tabular-nums">
                              {Number(lot.reservedQty).toLocaleString("vi-VN")}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums">
                              {formatVnd(Math.round(Number(lot.remainingValue)))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {tab === "PRODUCTION" && (
              <div className="grid gap-6 lg:grid-cols-3">
                <ProductionBatchForm />

                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Lịch sử mẻ sơ chế
                    </h2>
                    <Link
                      to="/staff/inventory/production"
                      className="text-[11px] font-bold uppercase underline decoration-dotted"
                    >
                      Mở sổ sơ chế (S21)
                    </Link>
                  </div>
                  <div className="divide-y divide-[var(--hairline)] text-xs">
                    {(prodQuery.data ?? []).map((b) => (
                      <div key={b.id} className="flex justify-between py-2.5">
                        <div>
                          <Link
                            to={`/staff/inventory/production/${b.id}`}
                            className="font-mono font-bold underline decoration-dotted"
                          >
                            {b.code} · {b.state}
                          </Link>
                          <p className="text-[var(--slate-muted)]">
                            {b.outputItemName} · Thu{" "}
                            {Number(b.actualOutputQty).toLocaleString("vi-VN")}{" "}
                            {b.outputLotCode ? `→ ${b.outputLotCode}` : "(mẻ hỏng)"}
                          </p>
                        </div>
                        <span className="font-mono font-bold">
                          {formatVnd(Math.round(Number(b.totalInputValue)))}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {tab === "WASTE" && (
              <div className="grid gap-6 lg:grid-cols-3">
                <WasteForm />
                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Chứng từ hủy hàng gần đây
                    </h2>
                    <Link
                      to="/staff/inventory/waste"
                      className="text-[11px] font-bold uppercase underline decoration-dotted"
                    >
                      Mở sổ hủy hàng (S23)
                    </Link>
                  </div>
                  <p className="text-xs text-[var(--slate-muted)]">
                    Theo dõi mã chứng từ, lý do, sản lượng và tổn thất tại trang
                    Hủy hàng.
                  </p>
                </section>
              </div>
            )}

            {tab === "COUNTS" && (
              <div className="space-y-5">
                <StockCountCreateForm />

                <div className="space-y-3">
                  {(countsQuery.data ?? []).map((cnt) => (
                    <div key={cnt.id} className="space-y-1.5">
                      <div className="flex justify-end">
                        <Link
                          to={`/staff/inventory/counts/${cnt.id}`}
                          className="text-[11px] font-bold uppercase underline decoration-dotted"
                        >
                          Mở phiếu kiểm kê {cnt.code} (S26)
                        </Link>
                      </div>
                      <StockCountCard count={cnt} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[var(--hairline)] pt-3 text-[11px] font-bold uppercase">
              <Link
                to="/staff/inventory/ledger"
                className="border border-[var(--ink)] px-3 py-1.5"
              >
                Sổ biến động kho (S27)
              </Link>
              <Link
                to="/staff/inventory/items"
                className="border border-[var(--hairline-strong)] px-3 py-1.5"
              >
                Danh mục nguyên liệu
              </Link>
            </div>
          </div>
        );
      }}
    </StaffShell>
  );
}
