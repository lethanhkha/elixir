import type {
  ApprovalResponse,
  GoodsReceiptResponse,
  InventoryItemSummary,
  LotSummary,
  ProductionBatchResponse,
  StockCountSummary,
  WasteResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

type InvTab = "STOCK" | "PRODUCTION" | "WASTE" | "COUNTS";

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<InvTab>("STOCK");

  // Goods receipt state
  const [itemId, setItemId] = useState("");
  const [qtyBase, setQtyBase] = useState("500");
  const [totalValue, setTotalValue] = useState("25000");
  const [supplierName, setSupplierName] = useState("");
  const [note, setNote] = useState("");

  // Production state
  const [prodInputLotId, setProdInputLotId] = useState("");
  const [prodInputQty, setProdInputQty] = useState("500");
  const [prodOutputItemId, setProdOutputItemId] = useState("");
  const [prodOutputQty, setProdOutputQty] = useState("300");

  // Waste state
  const [wasteLotId, setWasteLotId] = useState("");
  const [wasteQty, setWasteQty] = useState("50");
  const [wasteReason, setWasteReason] = useState("Hư hỏng bảo quản");

  // Count state
  const [countLotId, setCountLotId] = useState("");
  const [countInputs, setCountInputs] = useState<Record<string, string>>({});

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

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-lots"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-production"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-counts"] });
  };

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
      refreshAll();
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  const productionMutation = useMutation({
    mutationFn: (p: { inLotId: string; outItemId: string }) =>
      staffFetch<ProductionBatchResponse>("/api/v1/inventory/production", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          inputs: [{ lotId: p.inLotId, qty: prodInputQty.trim() }],
          outputItemId: p.outItemId,
          actualOutputQty: prodOutputQty.trim(),
          note: "Sơ chế từ giao diện kho",
        }),
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã ghi mẻ sơ chế ${res.code} (${res.state}${res.outputLotCode ? ` · lô ${res.outputLotCode}` : ""}).`,
      );
      refreshAll();
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  const wasteMutation = useMutation({
    mutationFn: async (targetLotId: string) => {
      const appr = await staffFetch<ApprovalResponse>("/api/v1/approvals", {
        method: "POST",
        body: JSON.stringify({
          action: "WASTE",
          targetId: targetLotId,
          reason: wasteReason.trim(),
        }),
      });
      return staffFetch<WasteResponse>("/api/v1/inventory/waste", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          lotId: targetLotId,
          qty: wasteQty.trim(),
          approvalId: appr.id,
          reason: wasteReason.trim(),
        }),
      });
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã hủy ${Number(res.wastedQty)} từ ${res.lotCode} (tổn thất ${formatVnd(Math.round(Number(res.lossValue)))}).`,
      );
      refreshAll();
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  const startCountMutation = useMutation({
    mutationFn: (targetLotId: string) =>
      staffFetch<StockCountSummary>("/api/v1/inventory/counts", {
        method: "POST",
        body: JSON.stringify({
          lotIds: [targetLotId],
          note: "Kiểm kê kho",
        }),
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(`Đã khóa lô & bắt đầu phiên kiểm kê ${res.code}.`);
      refreshAll();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const submitCountMutation = useMutation({
    mutationFn: (p: { countId: string; lotId: string; countedQty: string }) =>
      staffFetch<StockCountSummary>(`/api/v1/inventory/counts/${p.countId}/submit`, {
        method: "POST",
        body: JSON.stringify({
          lines: [{ lotId: p.lotId, countedQty: p.countedQty }],
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg("Đã ghi nhận số lượng kiểm đếm.");
      refreshAll();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const postCountMutation = useMutation({
    mutationFn: async (countId: string) => {
      const appr = await staffFetch<ApprovalResponse>("/api/v1/approvals", {
        method: "POST",
        body: JSON.stringify({
          action: "STOCK_COUNT_POST",
          targetId: countId,
          reason: "Duyệt chốt kiểm kê",
        }),
      });
      return staffFetch<StockCountSummary>(
        `/api/v1/inventory/counts/${countId}/post`,
        {
          method: "POST",
          body: JSON.stringify({ approvalId: appr.id }),
        },
      );
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(`Đã chốt phiên kiểm kê ${res.code} & mở khóa lô.`);
      refreshAll();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const cancelCountMutation = useMutation({
    mutationFn: (countId: string) =>
      staffFetch<StockCountSummary>(`/api/v1/inventory/counts/${countId}/cancel`, {
        method: "POST",
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg("Đã hủy phiên kiểm kê và mở khóa lô.");
      refreshAll();
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  return (
    <StaffShell title="S16–S22 · Kho Nguyên Liệu, Sơ Chế, Hủy & Kiểm Kê">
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
        const unreservedLots = availableLots.filter(
          (l) => Number(l.reservedQty) === 0,
        );
        const selectedItemId = itemId || items[0]?.id || "";
        const selectedProdInLot =
          prodInputLotId ||
          availableLots.find((l) => l.code === "LOT-MANGO-01")?.id ||
          availableLots[0]?.id ||
          "";
        const selectedProdOutItem =
          prodOutputItemId ||
          items.find((i) => i.sku === "INV-PUREE-MANGO")?.id ||
          items[0]?.id ||
          "";
        const selectedWasteLot = wasteLotId || availableLots[0]?.id || "";
        const selectedCountLot =
          countLotId || unreservedLots[0]?.id || availableLots[0]?.id || "";

        return (
          <div className="space-y-5">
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
                  onClick={() => {
                    setTab(k);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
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

                  <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                    <div className="flex items-center gap-2">
                      <PackagePlus className="h-4 w-4" />
                      <h2 className="text-xs font-bold uppercase tracking-wider">
                        Tạo phiếu nhập kho
                      </h2>
                    </div>
                    <select
                      value={selectedItemId}
                      onChange={(e) => setItemId(e.target.value)}
                      className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs font-semibold"
                    >
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.baseUnit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      aria-label="Số lượng nhập"
                      value={qtyBase}
                      onChange={(e) => setQtyBase(e.target.value)}
                      placeholder="Số lượng nhập"
                      className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                    />
                    <input
                      type="number"
                      aria-label="Tổng giá trị lô"
                      value={totalValue}
                      onChange={(e) => setTotalValue(e.target.value)}
                      placeholder="Tổng giá trị (VND)"
                      className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                    />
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

                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Chi tiết lô tồn kho (ưu tiên FEFO)
                  </h2>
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
                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider">
                    Tạo mẻ sơ chế mới (S19)
                  </h2>
                  <select
                    aria-label="Lô đầu vào"
                    value={selectedProdInLot}
                    onChange={(e) => setProdInputLotId(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                  >
                    {availableLots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code} — {l.itemName} ({Number(l.availableQty)} {l.baseUnit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Lượng xuất sơ chế"
                    value={prodInputQty}
                    onChange={(e) => setProdInputQty(e.target.value)}
                    placeholder="Lượng nguyên liệu xuất"
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                  />
                  <select
                    aria-label="Nguyên liệu đầu ra"
                    value={selectedProdOutItem}
                    onChange={(e) => setProdOutputItemId(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                  >
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.baseUnit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Lượng thực thu"
                    value={prodOutputQty}
                    onChange={(e) => setProdOutputQty(e.target.value)}
                    placeholder="Lượng thực thu (0 = mẻ hỏng)"
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                  />
                  <button
                    type="button"
                    disabled={
                      !selectedProdInLot ||
                      !selectedProdOutItem ||
                      productionMutation.isPending
                    }
                    onClick={() =>
                      productionMutation.mutate({
                        inLotId: selectedProdInLot,
                        outItemId: selectedProdOutItem,
                      })
                    }
                    className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                  >
                    Chốt mẻ sơ chế
                  </button>
                </section>

                <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Lịch sử mẻ sơ chế
                  </h2>
                  <div className="divide-y divide-[var(--hairline)] text-xs">
                    {(prodQuery.data ?? []).map((b) => (
                      <div key={b.id} className="flex justify-between py-2.5">
                        <div>
                          <p className="font-mono font-bold">
                            {b.code} · {b.state}
                          </p>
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
              <div className="max-w-md space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider">
                  Hủy nguyên liệu hư hỏng (S20)
                </h2>
                <select
                  aria-label="Lô cần hủy"
                  value={selectedWasteLot}
                  onChange={(e) => setWasteLotId(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                >
                  {availableLots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} — {l.itemName} ({Number(l.availableQty)} {l.baseUnit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Số lượng hủy"
                  value={wasteQty}
                  onChange={(e) => setWasteQty(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                />
                <input
                  type="text"
                  aria-label="Lý do hủy"
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={!selectedWasteLot || wasteMutation.isPending}
                  onClick={() => wasteMutation.mutate(selectedWasteLot)}
                  className="w-full bg-[var(--coral)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-40"
                >
                  Duyệt & Hủy nguyên liệu
                </button>
              </div>
            )}

            {tab === "COUNTS" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4">
                  <select
                    aria-label="Lô cần kiểm kê"
                    value={selectedCountLot}
                    onChange={(e) => setCountLotId(e.target.value)}
                    className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                  >
                    {unreservedLots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code} — {l.itemName} ({Number(l.remainingQty)} {l.baseUnit})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedCountLot || startCountMutation.isPending}
                    onClick={() => startCountMutation.mutate(selectedCountLot)}
                    className="bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                  >
                    Bắt đầu kiểm kê
                  </button>
                </div>

                <div className="space-y-3">
                  {(countsQuery.data ?? []).map((cnt) => (
                    <div
                      key={cnt.id}
                      data-testid={`stock-count-${cnt.code}`}
                      className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold">
                          {cnt.code} · {cnt.state}
                        </span>
                        <div className="flex gap-2">
                          {cnt.state === "SUBMITTED" && (
                            <button
                              type="button"
                              onClick={() => postCountMutation.mutate(cnt.id)}
                              className="bg-[var(--ink)] px-3 py-1 font-bold text-[var(--lime)]"
                            >
                              Duyệt & Chốt kiểm kê
                            </button>
                          )}
                          {(cnt.state === "COUNTING" ||
                            cnt.state === "SUBMITTED") && (
                            <button
                              type="button"
                              onClick={() => cancelCountMutation.mutate(cnt.id)}
                              className="border border-[var(--coral)] px-3 py-1 font-bold text-[var(--coral)]"
                            >
                              Hủy phiên
                            </button>
                          )}
                        </div>
                      </div>
                      {cnt.lines.map((line) => {
                        const key = `${cnt.id}:${line.lotId}`;
                        const val =
                          countInputs[key] ??
                          line.countedQty ??
                          line.snapshotQty;
                        return (
                          <div
                            key={line.lotId}
                            className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2"
                          >
                            <span>
                              <strong>{line.lotCode}</strong> ({line.itemName}) ·
                              Sổ: {Number(line.snapshotQty)} {line.baseUnit}
                            </span>
                            {cnt.state === "COUNTING" ||
                            cnt.state === "SUBMITTED" ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  aria-label={`Thực đếm ${line.lotCode}`}
                                  value={val}
                                  onChange={(e) =>
                                    setCountInputs((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  className="w-28 border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1 font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    submitCountMutation.mutate({
                                      countId: cnt.id,
                                      lotId: line.lotId,
                                      countedQty: val,
                                    })
                                  }
                                  className="border border-[var(--ink)] px-3 py-1 font-bold"
                                >
                                  Gửi số đếm
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono">
                                Đếm: {Number(line.countedQty ?? line.snapshotQty)}{" "}
                                (Lệch: {Number(line.qtyVariance ?? 0)})
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}
