import type { StockMovementLedgerItem } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";
import { useInventoryItems, useInventoryLots } from "./forms";
import { InventorySuiteNav } from "./InventorySuiteNav";

const MOVEMENT_TYPE_OPTIONS: Array<[string, string]> = [
  ["", "Tất cả loại biến động"],
  ["OPENING", "Nhập đầu kỳ"],
  ["PURCHASE_RECEIPT", "Nhập mua"],
  ["PRODUCTION_IN", "Nhập sơ chế"],
  ["PRODUCTION_OUT", "Xuất sơ chế"],
  ["ORDER_CONSUMPTION", "Xuất pha chế"],
  ["WASTE", "Xuất hủy"],
  ["COUNT_ADJUSTMENT", "Điều chỉnh kiểm kê"],
  ["RETURN", "Hoàn kho"],
];

export function InventoryLedgerPage() {
  const [inventoryItemId, setInventoryItemId] = useState("");
  const [lotId, setLotId] = useState("");
  const [movementType, setMovementType] = useState("");

  const itemsQuery = useInventoryItems();
  const lotsQuery = useInventoryLots();
  const items = itemsQuery.data ?? [];
  const lots = (lotsQuery.data ?? []).filter(
    (lot) => !inventoryItemId || lot.itemId === inventoryItemId,
  );

  const params = new URLSearchParams();
  if (inventoryItemId) params.set("inventoryItemId", inventoryItemId);
  if (lotId) params.set("lotId", lotId);
  if (movementType) params.set("movementType", movementType);
  const queryString = params.toString();
  const url = `/api/v1/inventory/ledger${queryString ? `?${queryString}` : ""}`;

  const ledgerQuery = useQuery({
    queryKey: ["inventory-ledger", queryString],
    queryFn: () => staffFetch<StockMovementLedgerItem[]>(url),
  });

  const rows = ledgerQuery.data ?? [];

  return (
    <StaffShell title="Sổ Biến Động Kho" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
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

        return (
          <div className="space-y-5">
            <InventorySuiteNav />

            <section className="flex flex-wrap items-end gap-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Nguyên liệu
                </span>
                <select
                  aria-label="Lọc theo nguyên liệu"
                  value={inventoryItemId}
                  onChange={(e) => {
                    setInventoryItemId(e.target.value);
                    setLotId("");
                  }}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                >
                  <option value="">Tất cả nguyên liệu</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.sku} — {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Lô
                </span>
                <select
                  aria-label="Lọc theo lô"
                  value={lotId}
                  onChange={(e) => setLotId(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                >
                  <option value="">Tất cả lô</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.code} — {lot.itemName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                  Loại biến động
                </span>
                <select
                  aria-label="Lọc theo loại biến động"
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                  className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2"
                >
                  {MOVEMENT_TYPE_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => {
                  setInventoryItemId("");
                  setLotId("");
                  setMovementType("");
                }}
                className="border border-[var(--hairline-strong)] px-3 py-2 font-bold uppercase"
              >
                Xóa bộ lọc
              </button>

              <span className="ml-auto font-mono text-xs text-[var(--slate-muted)]">
                {rows.length} biến động
              </span>
            </section>

            {ledgerQuery.isError && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {(ledgerQuery.error as Error).message}
              </div>
            )}

            <section className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
              {ledgerQuery.isLoading ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Đang tải sổ biến động kho...
                </p>
              ) : rows.length === 0 ? (
                <p className="p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có biến động nào khớp bộ lọc.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Thời gian</th>
                        <th className="px-4 py-2.5">Chứng từ</th>
                        <th className="px-4 py-2.5">Nguyên liệu</th>
                        <th className="px-4 py-2.5">Lô</th>
                        <th className="px-4 py-2.5 text-right">SL thay đổi</th>
                        <th className="px-4 py-2.5 text-right">Giá trị</th>
                        <th className="px-4 py-2.5">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {rows.map((row) => {
                        const delta = Number(row.qtyDelta);
                        return (
                          <tr key={row.id} className="align-top">
                            <td className="px-4 py-3 font-mono text-[11px]">
                              {new Date(row.occurredAt).toLocaleString("vi-VN")}
                            </td>
                            <td className="px-4 py-3">
                              {row.sourceLink ? (
                                <Link
                                  to={row.sourceLink}
                                  className="font-mono font-bold underline decoration-dotted"
                                >
                                  {row.documentCode}
                                </Link>
                              ) : (
                                <span className="font-mono font-bold">
                                  {row.documentCode}
                                </span>
                              )}
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {row.documentType}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold">{row.itemName}</p>
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {row.itemSku}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono">
                              {row.lotCode}
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono tabular-nums ${
                                delta >= 0
                                  ? "text-emerald-700"
                                  : "text-[var(--coral)]"
                              }`}
                            >
                              {delta > 0 ? "+" : ""}
                              {delta.toLocaleString("vi-VN")} {row.baseUnit}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatVnd(Math.round(Number(row.valueDelta)))}
                            </td>
                            <td className="max-w-xs px-4 py-3 text-[var(--slate-muted)]">
                              {row.documentNote ?? "—"}
                            </td>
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
