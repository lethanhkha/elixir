import type { InventoryItemSummary } from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Pencil, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

type BaseUnit = InventoryItemSummary["baseUnit"];
type ItemKind = InventoryItemSummary["kind"];

const BASE_UNITS: Array<{ value: BaseUnit; label: string }> = [
  { value: "G", label: "Gram (g)" },
  { value: "ML", label: "Mililit (ml)" },
  { value: "UNIT", label: "Cái / phần (unit)" },
];

const ITEM_KINDS: Array<{ value: ItemKind; label: string }> = [
  { value: "RAW", label: "Nguyên liệu thô" },
  { value: "SEMI_FINISHED", label: "Bán thành phẩm" },
  { value: "PACKAGING", label: "Bao bì" },
  { value: "BOTTLED", label: "Đóng chai" },
];

const KIND_LABELS: Record<string, string> = {
  RAW: "Thô",
  SEMI_FINISHED: "Bán thành phẩm",
  PACKAGING: "Bao bì",
  BOTTLED: "Đóng chai",
};

interface ItemFormState {
  id?: string;
  sku: string;
  name: string;
  baseUnit: BaseUnit;
  kind: ItemKind;
  lowStockThreshold: string;
  perishable: boolean;
  active: boolean;
}

function emptyForm(): ItemFormState {
  return {
    sku: "",
    name: "",
    baseUnit: "G",
    kind: "RAW",
    lowStockThreshold: "0",
    perishable: true,
    active: true,
  };
}

function formatQty(value: string) {
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return num.toLocaleString("vi-VN", { maximumFractionDigits: 3 });
}

export function InventoryItemsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState<ItemFormState>(emptyForm);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const itemsQuery = useQuery({
    queryKey: ["inventory-items"],
    queryFn: () =>
      staffFetch<InventoryItemSummary[]>("/api/v1/inventory/items"),
  });

  const items = itemsQuery.data ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (KIND_LABELS[item.kind] ?? item.kind).toLowerCase().includes(q),
    );
  }, [items, search]);

  const openCreate = () => {
    setForm(emptyForm());
    setErrorMsg(null);
    setSuccessMsg(null);
    setDrawerOpen(true);
  };

  const openEdit = (item: InventoryItemSummary) => {
    setForm({
      id: item.id,
      sku: item.sku,
      name: item.name,
      baseUnit: item.baseUnit,
      kind: item.kind,
      lowStockThreshold: item.lowStockThreshold,
      perishable: item.perishable,
      active: item.active,
    });
    setErrorMsg(null);
    setSuccessMsg(null);
    setDrawerOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        baseUnit: form.baseUnit,
        kind: form.kind,
        lowStockThreshold: form.lowStockThreshold.trim() || "0",
        perishable: form.perishable,
        active: form.active,
      };
      if (form.id) {
        return staffFetch<InventoryItemSummary>(
          `/api/v1/inventory/items/${form.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
      }
      return staffFetch<InventoryItemSummary>("/api/v1/inventory/items", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (item) => {
      setErrorMsg(null);
      setSuccessMsg(
        form.id
          ? `Đã cập nhật nguyên liệu ${item.name}.`
          : `Đã thêm nguyên liệu ${item.name} vào danh mục.`,
      );
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["inventory-items"] });
      void queryClient.invalidateQueries({
        queryKey: ["inventory-item-detail", item.id],
      });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg((err as Error).message);
    },
  });

  return (
    <StaffShell title="Danh mục nguyên liệu" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some(
          (r) => r === "INVENTORY" || r === "MANAGER" || r === "OWNER",
        );
        if (!allowed) {
          return (
            <div className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] p-5 text-sm">
              Chỉ nhân viên Kho (INVENTORY), Quản lý (MANAGER) hoặc Chủ quán
              (OWNER) mới được quản lý nguyên liệu.
            </div>
          );
        }

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/staff/inventory"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về vận hành kho
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/staff/suppliers"
                  className="border border-[var(--hairline-strong)] px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                >
                  Nhà cung cấp
                </Link>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm nguyên liệu
                </button>
              </div>
            </div>

            {successMsg && (
              <div className="border border-emerald-500 bg-emerald-50 p-3 text-xs text-emerald-950">
                {successMsg}
              </div>
            )}
            {errorMsg && !drawerOpen && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="relative w-full max-w-sm">
                <span className="sr-only">Tìm nguyên liệu theo mã hoặc tên</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--slate-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo mã SKU, tên hoặc nhóm..."
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] py-2 pl-9 pr-3 text-sm"
                />
              </label>
              <p className="font-mono text-xs text-[var(--slate-muted)]">
                {filtered.length} / {items.length} nguyên liệu
              </p>
            </div>

            <section className="hairline-card overflow-hidden">
              {itemsQuery.isLoading ? (
                <p className="p-5 text-sm text-[var(--slate-muted)]">
                  Đang tải danh mục nguyên liệu...
                </p>
              ) : itemsQuery.isError ? (
                <p className="p-5 text-sm text-[var(--coral)]">
                  {(itemsQuery.error as Error).message}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">SKU</th>
                        <th className="px-4 py-2.5">Tên nguyên liệu</th>
                        <th className="px-4 py-2.5">Nhóm</th>
                        <th className="px-4 py-2.5">Đơn vị</th>
                        <th className="px-4 py-2.5 text-right">
                          Tồn khả dụng
                        </th>
                        <th className="px-4 py-2.5 text-right">
                          Ngưỡng cảnh báo
                        </th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        <th className="px-4 py-2.5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {filtered.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-[var(--stone-tint)]/50"
                        >
                          <td className="px-4 py-3 font-mono font-bold">
                            {item.sku}
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              to={`/staff/inventory/items/${item.id}`}
                              className="font-semibold underline-offset-2 hover:underline"
                            >
                              {item.name}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-[var(--slate-muted)]">
                            {KIND_LABELS[item.kind] ?? item.kind}
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {item.baseUnit}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatQty(item.totalAvailableQty)}
                            {item.isLowStock && (
                              <span className="ml-2 border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--coral)]">
                                Sắp hết
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--slate-muted)]">
                            {formatQty(item.lowStockThreshold)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {!item.active && (
                                <span className="border border-[var(--hairline-strong)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--slate-muted)]">
                                  Đang ẩn
                                </span>
                              )}
                              {item.perishable && (
                                <span className="border border-[var(--hairline)] bg-[var(--stone-tint)] px-1.5 py-0.5 text-[10px]">
                                  Có hạn dùng
                                </span>
                              )}
                              {!item.perishable && (
                                <span className="border border-[var(--hairline)] px-1.5 py-0.5 text-[10px] text-[var(--slate-muted)]">
                                  Không hạn
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/staff/inventory/items/${item.id}`}
                                aria-label={`Xem tồn kho ${item.name}`}
                                className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2 py-1 text-[10px] font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                              >
                                Chi tiết
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                aria-label={`Sửa ${item.name}`}
                                className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2 py-1 text-[10px] font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                              >
                                <Pencil className="h-3 w-3" />
                                Sửa
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {!itemsQuery.isLoading &&
                !itemsQuery.isError &&
                filtered.length === 0 && (
                  <p className="p-5 text-center text-sm text-[var(--slate-muted)]">
                    {items.length === 0
                      ? "Chưa có nguyên liệu nào trong danh mục."
                      : "Không có nguyên liệu khớp từ khóa tìm kiếm."}
                  </p>
                )}
            </section>

            {drawerOpen && (
              <div
                className="fixed inset-0 z-40 flex justify-end bg-[var(--ink)]/35"
                role="dialog"
                aria-modal="true"
                aria-label={
                  form.id ? "Sửa nguyên liệu" : "Thêm nguyên liệu mới"
                }
              >
                <aside className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--hairline-strong)] bg-[var(--cream)] p-5">
                  <div className="mb-4 flex items-center justify-between border-b border-[var(--hairline-strong)] pb-3">
                    <h2 className="font-display text-lg font-bold">
                      {form.id ? "Sửa nguyên liệu" : "Thêm nguyên liệu mới"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Đóng bảng nhập"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[var(--hairline-strong)] hover:bg-[var(--stone-tint)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {errorMsg && drawerOpen && (
                    <div className="mb-3 border border-[var(--coral)] bg-[var(--coral)]/10 p-2.5 text-xs text-[var(--coral)]">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-3">
                    <label className="block text-xs font-semibold">
                      Mã SKU
                      <input
                        value={form.sku}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, sku: e.target.value }))
                        }
                        placeholder="NL-CAFE-ROBUSTA"
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm uppercase"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Tên nguyên liệu
                      <input
                        value={form.name}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="Cà phê Robusta rang xay"
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs font-semibold">
                        Đơn vị cơ bản
                        <select
                          value={form.baseUnit}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              baseUnit: e.target.value as BaseUnit,
                            }))
                          }
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                        >
                          {BASE_UNITS.map((unit) => (
                            <option key={unit.value} value={unit.value}>
                              {unit.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold">
                        Nhóm nguyên liệu
                        <select
                          value={form.kind}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              kind: e.target.value as ItemKind,
                            }))
                          }
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                        >
                          {ITEM_KINDS.map((kind) => (
                            <option key={kind.value} value={kind.value}>
                              {kind.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="block text-xs font-semibold">
                      Ngưỡng tồn thấp
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={form.lowStockThreshold}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            lowStockThreshold: e.target.value,
                          }))
                        }
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={form.perishable}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            perishable: e.target.checked,
                          }))
                        }
                      />
                      Có hạn sử dụng (theo dõi lô FEFO)
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, active: e.target.checked }))
                        }
                      />
                      Đang sử dụng
                    </label>
                    <button
                      type="button"
                      disabled={
                        saveMutation.isPending ||
                        !form.sku.trim() ||
                        !form.name.trim()
                      }
                      onClick={() => saveMutation.mutate()}
                      className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                    >
                      {saveMutation.isPending
                        ? "Đang lưu..."
                        : form.id
                          ? "Lưu thay đổi"
                          : "Tạo nguyên liệu"}
                    </button>
                  </div>
                </aside>
              </div>
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}
