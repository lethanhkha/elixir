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

export function useInventoryItems() {
  return useQuery({
    queryKey: ["inventory-items"],
    queryFn: () => staffFetch<InventoryItemSummary[]>("/api/v1/inventory/items"),
  });
}

export function useInventoryLots() {
  return useQuery({
    queryKey: ["inventory-lots"],
    queryFn: () => staffFetch<LotSummary[]>("/api/v1/inventory/lots"),
  });
}

function useRefreshInventory() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-lots"] });
    void queryClient.invalidateQueries({
      queryKey: ["inventory-production"],
    });
    void queryClient.invalidateQueries({ queryKey: ["inventory-counts"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-receipts"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-waste"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-ledger"] });
  };
}

export function GoodsReceiptForm({ onDone }: { onDone?: () => void } = {}) {
  const refreshAll = useRefreshInventory();
  const itemsQuery = useInventoryItems();
  const items = itemsQuery.data ?? [];

  const [itemId, setItemId] = useState("");
  const [qtyBase, setQtyBase] = useState("500");
  const [totalValue, setTotalValue] = useState("25000");
  const [supplierName, setSupplierName] = useState("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedItemId = itemId || items[0]?.id || "";

  const receiptMutation = useMutation({
    mutationFn: (selectedItem: string) =>
      staffFetch<GoodsReceiptResponse>("/api/v1/inventory/receipts", {
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({
          source: "SUPPLIER",
          supplierName: supplierName.trim() || undefined,
          note: note.trim() || undefined,
          lines: [
            {
              itemId: selectedItem,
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
      onDone?.();
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  return (
    <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
      <div className="flex items-center gap-2">
        <PackagePlus className="h-4 w-4" />
        <h2 className="text-xs font-bold uppercase tracking-wider">
          Tạo phiếu nhập kho
        </h2>
      </div>
      {errorMsg && (
        <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="border border-emerald-400 bg-emerald-50 p-2 text-xs text-emerald-950">
          {successMsg}
        </div>
      )}
      <select
        aria-label="Nguyên liệu nhập kho"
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
  );
}

export function ProductionBatchForm() {
  const refreshAll = useRefreshInventory();
  const itemsQuery = useInventoryItems();
  const lotsQuery = useInventoryLots();
  const items = itemsQuery.data ?? [];
  const lots = lotsQuery.data ?? [];
  const availableLots = lots.filter((l) => l.state === "AVAILABLE");

  const [prodInputLotId, setProdInputLotId] = useState("");
  const [prodInputQty, setProdInputQty] = useState("500");
  const [prodOutputItemId, setProdOutputItemId] = useState("");
  const [prodOutputQty, setProdOutputQty] = useState("300");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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

  return (
    <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
      <h2 className="text-xs font-bold uppercase tracking-wider">
        Tạo mẻ sơ chế mới (S19)
      </h2>
      {errorMsg && (
        <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="border border-emerald-400 bg-emerald-50 p-2 text-xs text-emerald-950">
          {successMsg}
        </div>
      )}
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
  );
}

export function WasteForm() {
  const refreshAll = useRefreshInventory();
  const lotsQuery = useInventoryLots();
  const lots = lotsQuery.data ?? [];
  const availableLots = lots.filter((l) => l.state === "AVAILABLE");
  const selectedWasteLot =
    availableLots.find((l) => l.code === "LOT-MANGO-01")?.id ??
    availableLots[0]?.id ??
    "";

  const [wasteLotId, setWasteLotId] = useState("");
  const [wasteQty, setWasteQty] = useState("50");
  const [wasteReason, setWasteReason] = useState("Hư hỏng bảo quản");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeWasteLot = wasteLotId || selectedWasteLot;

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

  return (
    <section className="max-w-md space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
      <h2 className="text-xs font-bold uppercase tracking-wider">
        Hủy nguyên liệu hư hỏng (S20)
      </h2>
      {errorMsg && (
        <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="border border-emerald-400 bg-emerald-50 p-2 text-xs text-emerald-950">
          {successMsg}
        </div>
      )}
      <select
        aria-label="Lô cần hủy"
        value={activeWasteLot}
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
        disabled={!activeWasteLot || wasteMutation.isPending}
        onClick={() => wasteMutation.mutate(activeWasteLot)}
        className="w-full bg-[var(--coral)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-40"
      >
        Duyệt & Hủy nguyên liệu
      </button>
    </section>
  );
}

export function StockCountCreateForm({
  onCreated,
}: {
  onCreated?: (count: StockCountSummary) => void;
} = {}) {
  const refreshAll = useRefreshInventory();
  const lotsQuery = useInventoryLots();
  const lots = lotsQuery.data ?? [];
  const availableLots = lots.filter((l) => l.state === "AVAILABLE");
  const unreservedLots = availableLots.filter(
    (l) => Number(l.reservedQty) === 0,
  );
  const [countLotId, setCountLotId] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedCountLot =
    countLotId || unreservedLots[0]?.id || availableLots[0]?.id || "";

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
      onCreated?.(res);
    },
    onError: (e) => {
      setSuccessMsg(null);
      setErrorMsg((e as Error).message);
    },
  });

  return (
    <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4">
      {errorMsg && (
        <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="border border-emerald-400 bg-emerald-50 p-2 text-xs text-emerald-950">
          {successMsg}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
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
    </section>
  );
}

export function StockCountCard({ count }: { count: StockCountSummary }) {
  const refreshAll = useRefreshInventory();
  const [countInputs, setCountInputs] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const submitCountMutation = useMutation({
    mutationFn: (p: { countId: string; lotId: string; countedQty: string }) =>
      staffFetch<StockCountSummary>(
        `/api/v1/inventory/counts/${p.countId}/submit`,
        {
          method: "POST",
          body: JSON.stringify({
            lines: [{ lotId: p.lotId, countedQty: p.countedQty }],
          }),
        },
      ),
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
    <div
      data-testid={`stock-count-${count.code}`}
      className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-4 text-xs"
    >
      {errorMsg && (
        <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-[var(--coral)]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="border border-emerald-400 bg-emerald-50 p-2 text-emerald-950">
          {successMsg}
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="font-mono font-bold">
          {count.code} · {count.state}
        </span>
        <div className="flex gap-2">
          {count.state === "SUBMITTED" && (
            <button
              type="button"
              onClick={() => postCountMutation.mutate(count.id)}
              className="bg-[var(--ink)] px-3 py-1 font-bold text-[var(--lime)]"
            >
              Duyệt & Chốt kiểm kê
            </button>
          )}
          {(count.state === "COUNTING" || count.state === "SUBMITTED") && (
            <button
              type="button"
              onClick={() => cancelCountMutation.mutate(count.id)}
              className="border border-[var(--coral)] px-3 py-1 font-bold text-[var(--coral)]"
            >
              Hủy phiên
            </button>
          )}
        </div>
      </div>
      {count.lines.map((line) => {
        const key = `${count.id}:${line.lotId}`;
        const val = countInputs[key] ?? line.countedQty ?? line.snapshotQty;
        return (
          <div
            key={line.lotId}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2"
          >
            <span>
              <strong>{line.lotCode}</strong> ({line.itemName}) · Sổ:{" "}
              {Number(line.snapshotQty)} {line.baseUnit}
            </span>
            {count.state === "COUNTING" || count.state === "SUBMITTED" ? (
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
                      countId: count.id,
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
                Đếm: {Number(line.countedQty ?? line.snapshotQty)} (Lệch:{" "}
                {Number(line.qtyVariance ?? 0)})
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
