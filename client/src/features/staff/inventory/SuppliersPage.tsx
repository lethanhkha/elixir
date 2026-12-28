import type { SupplierDetail, SupplierDto } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Truck,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

interface SupplierFormState {
  id?: string;
  code: string;
  displayName: string;
  contactNote: string;
  active: boolean;
}

function emptyForm(): SupplierFormState {
  return {
    code: "",
    displayName: "",
    contactNote: "",
    active: true,
  };
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SuppliersPage() {
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState<SupplierFormState>(emptyForm);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const suppliersQuery = useQuery({
    queryKey: ["inventory-suppliers"],
    queryFn: () => staffFetch<SupplierDto[]>("/api/v1/inventory/suppliers"),
  });

  const detailQuery = useQuery({
    queryKey: ["inventory-supplier-detail", expandedId],
    enabled: Boolean(expandedId),
    queryFn: () =>
      staffFetch<SupplierDetail>(`/api/v1/inventory/suppliers/${expandedId}`),
  });

  const suppliers = suppliersQuery.data ?? [];

  const openCreate = () => {
    setForm(emptyForm());
    setErrorMsg(null);
    setSuccessMsg(null);
    setDrawerOpen(true);
  };

  const openEdit = (supplier: SupplierDto) => {
    setForm({
      id: supplier.id,
      code: supplier.code,
      displayName: supplier.displayName,
      contactNote: supplier.contactNote ?? "",
      active: supplier.active,
    });
    setErrorMsg(null);
    setSuccessMsg(null);
    setDrawerOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        code: form.code.trim(),
        displayName: form.displayName.trim(),
        contactNote: form.contactNote.trim() ? form.contactNote.trim() : null,
        active: form.active,
      };
      if (form.id) {
        return staffFetch<SupplierDto>(
          `/api/v1/inventory/suppliers/${form.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
      }
      return staffFetch<SupplierDto>("/api/v1/inventory/suppliers", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (supplier) => {
      setErrorMsg(null);
      setSuccessMsg(
        form.id
          ? `Đã cập nhật nhà cung cấp ${supplier.displayName}.`
          : `Đã thêm nhà cung cấp ${supplier.displayName}.`,
      );
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["inventory-suppliers"] });
      void queryClient.invalidateQueries({
        queryKey: ["inventory-supplier-detail", supplier.id],
      });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg((err as Error).message);
    },
  });

  return (
    <StaffShell title="Nhà cung cấp & phiếu nhập" allowedRoles={["INVENTORY", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some(
          (r) => r === "INVENTORY" || r === "MANAGER" || r === "OWNER",
        );
        if (!allowed) {
          return (
            <div className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] p-5 text-sm">
              Chỉ nhân viên Kho (INVENTORY), Quản lý (MANAGER) hoặc Chủ quán
              (OWNER) mới được quản lý nhà cung cấp.
            </div>
          );
        }

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/staff/inventory/items"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về danh mục nguyên liệu
              </Link>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm nhà cung cấp
              </button>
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

            <section className="space-y-3">
              {suppliersQuery.isLoading && (
                <div className="hairline-card p-5 text-sm text-[var(--slate-muted)]">
                  Đang tải danh sách nhà cung cấp...
                </div>
              )}
              {suppliersQuery.isError && (
                <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
                  {(suppliersQuery.error as Error).message}
                </div>
              )}
              {!suppliersQuery.isLoading &&
                !suppliersQuery.isError &&
                suppliers.length === 0 && (
                  <div className="hairline-card p-6 text-center text-sm text-[var(--slate-muted)]">
                    Chưa có nhà cung cấp nào. Thêm nhà cung cấp đầu tiên để theo
                    dõi lịch sử nhập hàng.
                  </div>
                )}
              {suppliers.map((supplier) => {
                const expanded = expandedId === supplier.id;
                const detail =
                  expanded && detailQuery.data?.id === supplier.id
                    ? detailQuery.data
                    : null;
                return (
                  <article key={supplier.id} className="hairline-card">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expanded ? null : supplier.id)
                        }
                        aria-expanded={expanded}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left"
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center border border-[var(--hairline-strong)]">
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-bold">
                              {supplier.displayName}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--slate-muted)]">
                              {supplier.code}
                            </span>
                            <span
                              className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                supplier.active
                                  ? "border-emerald-600 text-emerald-700"
                                  : "border-[var(--hairline-strong)] text-[var(--slate-muted)]"
                              }`}
                            >
                              {supplier.active ? "Đang hợp tác" : "Đang ẩn"}
                            </span>
                          </span>
                          <span className="mt-1 block text-xs text-[var(--slate-muted)]">
                            {supplier.contactNote || "Chưa có ghi chú liên hệ"}
                          </span>
                        </span>
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 border border-[var(--hairline)] bg-[var(--stone-tint)] px-2 py-1 font-mono text-[11px]">
                          <Truck className="h-3.5 w-3.5" />
                          {supplier.receiptCount} phiếu nhập
                        </span>
                        <button
                          type="button"
                          onClick={() => openEdit(supplier)}
                          aria-label={`Sửa nhà cung cấp ${supplier.displayName}`}
                          className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                        >
                          <Pencil className="h-3 w-3" />
                          Sửa
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="border-t border-[var(--hairline)] bg-[var(--cream)] p-4">
                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                          Lịch sử phiếu nhập hàng
                        </h3>
                        {detailQuery.isLoading && (
                          <p className="text-xs text-[var(--slate-muted)]">
                            Đang tải lịch sử nhập hàng...
                          </p>
                        )}
                        {detailQuery.isError && (
                          <p className="text-xs text-[var(--coral)]">
                            {(detailQuery.error as Error).message}
                          </p>
                        )}
                        {detail && detail.receipts.length === 0 && (
                          <p className="text-xs text-[var(--slate-muted)]">
                            Nhà cung cấp này chưa có phiếu nhập nào.
                          </p>
                        )}
                        {detail && detail.receipts.length > 0 && (
                          <div className="overflow-x-auto border border-[var(--hairline)] bg-[var(--cream)]">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                                <tr>
                                  <th className="px-3 py-2">Mã chứng từ</th>
                                  <th className="px-3 py-2">Thời điểm nhập</th>
                                  <th className="px-3 py-2">Người nhận</th>
                                  <th className="px-3 py-2 text-right">
                                    Số dòng
                                  </th>
                                  <th className="px-3 py-2 text-right">
                                    Tổng giá trị
                                  </th>
                                  <th className="px-3 py-2">Ghi chú</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--hairline)]">
                                {detail.receipts.map((receipt) => (
                                  <tr key={receipt.id}>
                                    <td className="px-3 py-2 font-mono font-bold">
                                      {receipt.documentCode}
                                    </td>
                                    <td className="px-3 py-2 font-mono text-[11px]">
                                      {formatDateTime(receipt.receivedAt)}
                                    </td>
                                    <td className="px-3 py-2">
                                      {receipt.receivedByName}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                                      {receipt.lineCount}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                                      {formatVnd(
                                        Math.round(
                                          Number(receipt.totalValue),
                                        ),
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-[var(--slate-muted)]">
                                      {receipt.note || "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </section>

            {drawerOpen && (
              <div
                className="fixed inset-0 z-40 flex justify-end bg-[var(--ink)]/35"
                role="dialog"
                aria-modal="true"
                aria-label={
                  form.id ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp mới"
                }
              >
                <aside className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--hairline-strong)] bg-[var(--cream)] p-5">
                  <div className="mb-4 flex items-center justify-between border-b border-[var(--hairline-strong)] pb-3">
                    <h2 className="font-display text-lg font-bold">
                      {form.id ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp mới"}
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
                      Mã nhà cung cấp
                      <input
                        value={form.code}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, code: e.target.value }))
                        }
                        placeholder="NCC-CAFE-DALAT"
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm uppercase"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Tên nhà cung cấp
                      <input
                        value={form.displayName}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            displayName: e.target.value,
                          }))
                        }
                        placeholder="Cà phê Đà Lạt Xanh"
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Ghi chú liên hệ
                      <textarea
                        value={form.contactNote}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            contactNote: e.target.value,
                          }))
                        }
                        rows={3}
                        placeholder="Số điện thoại, người phụ trách, lịch giao hàng..."
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, active: e.target.checked }))
                        }
                      />
                      Đang hợp tác
                    </label>
                    <button
                      type="button"
                      disabled={
                        saveMutation.isPending ||
                        !form.code.trim() ||
                        !form.displayName.trim()
                      }
                      onClick={() => saveMutation.mutate()}
                      className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                    >
                      {saveMutation.isPending
                        ? "Đang lưu..."
                        : form.id
                          ? "Lưu thay đổi"
                          : "Tạo nhà cung cấp"}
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
