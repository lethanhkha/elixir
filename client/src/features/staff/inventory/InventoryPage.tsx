import type {
  GoodsReceiptResponse,
  InventoryItemSummary,
  LotSummary,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [itemId, setItemId] = useState("");
  const [qtyBase, setQtyBase] = useState("500");
  const [totalValue, setTotalValue] = useState("25000");
  const [supplierName, setSupplierName] = useState("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const itemsQuery = useQuery({
    queryKey: ["inventory-items"],
    queryFn: () => staffFetch<InventoryItemSummary[]>("/api/v1/inventory/items"),
  });

  const lotsQuery = useQuery({
    queryKey: ["inventory-lots"],
    queryFn: () => staffFetch<LotSummary[]>("/api/v1/inventory/lots"),
  });

  const receiptMutation = useMutation({
    mutationFn: (selectedItemId: string) =>
      staffFetch<GoodsReceiptResponse>("/api/v1/inventory/receipts", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          source: "SUPPLIER",
          supplierName: supplierName.trim() || undefined,
          note: note.trim() || undefined,
          lines: [
            {
              itemId: selectedItemId,
              qtyBase: qtyBase.trim(),
              totalValue: totalValue.trim(),
              expiresAt: new Date(
                Date.now() + 30 * 24 * 60 * 60 * 1000,
              ).toISOString(),
            },
          ],
        }),
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã nhập kho thành công (${res.documentCode} · lô ${res.lotsCreated[0]?.code ?? ""}).`,
      );
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      void queryClient.invalidateQueries({ queryKey: ["inventory-lots"] });
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  return (
    <StaffShell title="S16–S17 · Kho Nguyên Liệu & Lô FEFO">
      {({ me }) => {
        const allowed = me.user.roles.some((r) =>
          ["INVENTORY", "MANAGER", "OWNER"].includes(r),
        );
        if (!allowed) {
          return (
            <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
              Chỉ vai trò Kho (INVENTORY), Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới được xem và nhập kho.
            </div>
          );
        }

        const items = itemsQuery.data ?? [];
        const lots = lotsQuery.data ?? [];
        const selectedItemId = itemId || items[0]?.id || "";

        return (
          <div className="space-y-6">
            {errorMsg && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-950">
                {successMsg}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Items Summary */}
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
                            <p className="font-semibold">{item.name}</p>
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
                            {item.isLowStock && (
                              <span className="ml-1.5 bg-rose-100 px-1 py-0.5 text-[10px] text-rose-900">
                                THẤP
                              </span>
                            )}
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

              {/* Goods Receipt Form */}
              <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                <div className="flex items-center gap-2">
                  <PackagePlus className="h-4 w-4" />
                  <h2 className="text-xs font-bold uppercase tracking-wider">
                    Tạo phiếu nhập kho
                  </h2>
                </div>

                <label className="block text-xs font-semibold text-[var(--slate-muted)]">
                  Nguyên liệu
                  <select
                    value={selectedItemId}
                    onChange={(e) => setItemId(e.target.value)}
                    className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs font-semibold text-[var(--ink)]"
                  >
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.baseUnit})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[var(--slate-muted)]">
                  Số lượng nhập (đơn vị gốc)
                  <input
                    type="number"
                    aria-label="Số lượng nhập"
                    value={qtyBase}
                    onChange={(e) => setQtyBase(e.target.value)}
                    className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm text-[var(--ink)]"
                  />
                </label>

                <label className="block text-xs font-semibold text-[var(--slate-muted)]">
                  Tổng giá trị lô (VND)
                  <input
                    type="number"
                    aria-label="Tổng giá trị lô"
                    value={totalValue}
                    onChange={(e) => setTotalValue(e.target.value)}
                    className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm text-[var(--ink)]"
                  />
                </label>

                <input
                  type="text"
                  placeholder="Nhà cung cấp (tùy chọn)"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  placeholder="Ghi chú phiếu nhập..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                />

                <button
                  type="button"
                  disabled={!selectedItemId || receiptMutation.isPending}
                  onClick={() => receiptMutation.mutate(selectedItemId)}
                  className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                >
                  {receiptMutation.isPending
                    ? "Đang ghi sổ nhập..."
                    : "Xác nhận nhập kho"}
                </button>
              </section>
            </div>

            {/* FEFO Lots Table */}
            <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                Chi tiết lô tồn kho (ưu tiên FEFO — hạn sớm xuất trước)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Mã lô</th>
                      <th className="py-2 pr-3">Nguyên liệu</th>
                      <th className="py-2 pr-3">Hạn dùng</th>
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
                        <td className="py-2 pr-3 font-mono">
                          {lot.expiresAt
                            ? new Date(lot.expiresAt).toLocaleDateString("vi-VN")
                            : "Không HSD"}
                          {lot.isExpired && (
                            <span className="ml-1.5 bg-rose-100 px-1 py-0.5 text-[10px] font-bold text-rose-900">
                              HẾT HẠN
                            </span>
                          )}
                        </td>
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
        );
      }}
    </StaffShell>
  );
}
