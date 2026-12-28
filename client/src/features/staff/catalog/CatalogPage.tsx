import type {
  AdminCategory,
  AdminOptionGroup,
  AdminOptionValue,
  AdminProduct,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChefHat, Plus, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ProductImage } from "../../../components/ProductImage";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

type CatalogTab = "products" | "categories" | "option-groups";
type DrawerKind = "category" | "option-group" | null;

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Đóng bảng nhập"
      className="inline-flex h-8 w-8 items-center justify-center border border-[var(--hairline-strong)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

export function CatalogPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<CatalogTab>("products");
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Category form
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catSortOrder, setCatSortOrder] = useState("0");
  const [catActive, setCatActive] = useState(true);

  // Option group form
  const [ogCode, setOgCode] = useState("");
  const [ogName, setOgName] = useState("");
  const [ogMin, setOgMin] = useState("0");
  const [ogMax, setOgMax] = useState("1");
  const [ogActive, setOgActive] = useState(true);
  const [ogValues, setOgValues] = useState<
    Array<{
      code: string;
      name: string;
      extraPriceVnd: string;
      isDefault: boolean;
    }>
  >([{ code: "", name: "", extraPriceVnd: "0", isDefault: false }]);

  const productsQuery = useQuery({
    queryKey: ["staff-catalog-products"],
    queryFn: () => staffFetch<AdminProduct[]>("/api/v1/staff/catalog/products"),
  });
  const categoriesQuery = useQuery({
    queryKey: ["staff-catalog-categories"],
    queryFn: () => staffFetch<AdminCategory[]>("/api/v1/staff/catalog/categories"),
  });
  const optionGroupsQuery = useQuery({
    queryKey: ["staff-catalog-option-groups"],
    queryFn: () => staffFetch<AdminOptionGroup[]>("/api/v1/staff/catalog/option-groups"),
  });

  const refreshCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: ["staff-catalog-products"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-catalog-categories"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-catalog-option-groups"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-recipes"] });
  };

  const showError = (msg: string) => {
    setSuccessMsg(null);
    setErrorMsg(msg);
  };
  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
  };

  const toggleProductMutation = useMutation({
    mutationFn: (input: {
      id: string;
      patch: Partial<Pick<AdminProduct, "active" | "temporarilyUnavailable">>;
    }) =>
      staffFetch<AdminProduct>(`/api/v1/staff/catalog/products/${input.id}`, {
        method: "PATCH",
        body: JSON.stringify(input.patch),
      }),
    onSuccess: (product) => {
      showSuccess(
        product.temporarilyUnavailable
          ? `Đã tạm ngừng bán ${product.name}.`
          : product.active
            ? `Đã mở bán ${product.name}.`
            : `Đã ẩn ${product.name} khỏi thực đơn.`,
      );
      refreshCatalog();
    },
    onError: (err) => showError((err as Error).message),
  });

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      staffFetch<AdminCategory>("/api/v1/staff/catalog/categories", {
        method: "POST",
        body: JSON.stringify({
          code: catCode.trim(),
          name: catName.trim(),
          sortOrder: Number(catSortOrder) || 0,
          active: catActive,
        }),
      }),
    onSuccess: (cat) => {
      showSuccess(`Đã tạo danh mục ${cat.name}.`);
      setCatCode("");
      setCatName("");
      setCatSortOrder("0");
      setCatActive(true);
      setDrawer(null);
      refreshCatalog();
    },
    onError: (err) => showError((err as Error).message),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: (input: { id: string; active: boolean }) =>
      staffFetch<AdminCategory>(`/api/v1/staff/catalog/categories/${input.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: input.active }),
      }),
    onSuccess: (cat) => {
      showSuccess(
        cat.active
          ? `Đã bật danh mục ${cat.name}.`
          : `Đã ẩn danh mục ${cat.name}.`,
      );
      refreshCatalog();
    },
    onError: (err) => showError((err as Error).message),
  });

  const createOptionGroupMutation = useMutation({
    mutationFn: () =>
      staffFetch<AdminOptionGroup>("/api/v1/staff/catalog/option-groups", {
        method: "POST",
        body: JSON.stringify({
          code: ogCode.trim(),
          name: ogName.trim(),
          minChoices: Number(ogMin) || 0,
          maxChoices: Number(ogMax) || 1,
          active: ogActive,
          values: ogValues
            .filter((v) => v.code.trim() && v.name.trim())
            .map((v, idx) => ({
              code: v.code.trim(),
              name: v.name.trim(),
              extraPriceVnd: Number(v.extraPriceVnd) || 0,
              isDefault: v.isDefault,
              sortOrder: idx + 1,
              active: true,
            })),
        }),
      }),
    onSuccess: (group) => {
      showSuccess(`Đã tạo nhóm tùy chọn ${group.name}.`);
      setOgCode("");
      setOgName("");
      setOgMin("0");
      setOgMax("1");
      setOgActive(true);
      setOgValues([{ code: "", name: "", extraPriceVnd: "0", isDefault: false }]);
      setDrawer(null);
      refreshCatalog();
    },
    onError: (err) => showError((err as Error).message),
  });

  const addOptionValueMutation = useMutation({
    mutationFn: (input: {
      groupId: string;
      code: string;
      name: string;
      extraPriceVnd: number;
    }) =>
      staffFetch<AdminOptionValue>(
        `/api/v1/staff/catalog/option-groups/${input.groupId}/values`,
        {
          method: "POST",
          body: JSON.stringify({
            code: input.code,
            name: input.name,
            extraPriceVnd: input.extraPriceVnd,
            active: true,
          }),
        },
      ),
    onSuccess: (value) => {
      showSuccess(`Đã thêm giá trị ${value.name}.`);
      refreshCatalog();
    },
    onError: (err) => showError((err as Error).message),
  });

  return (
    <StaffShell title="Quản lý menu & tùy chọn" allowedRoles={["MANAGER", "OWNER"]}>
      {({ me }) => {
        const allowed = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
        if (!allowed) {
          return (
            <div className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] p-5 text-sm text-[var(--ink)]">
              Chỉ Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới được quản lý
              menu và công thức.
            </div>
          );
        }

        const products = productsQuery.data ?? [];
        const categories = categoriesQuery.data ?? [];
        const optionGroups = optionGroupsQuery.data ?? [];

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline-strong)] pb-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["products", "Món"],
                    ["categories", "Danh mục"],
                    ["option-groups", "Nhóm tùy chọn"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTab(key);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className={`border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                      tab === key
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--lime)]"
                        : "border-[var(--hairline-strong)] bg-[var(--cream)] hover:border-[var(--ink)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "products" && (
                <Link
                  to="/staff/catalog/new"
                  className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm món mới
                </Link>
              )}
              {tab === "categories" && (
                <button
                  type="button"
                  onClick={() => setDrawer("category")}
                  className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm danh mục
                </button>
              )}
              {tab === "option-groups" && (
                <button
                  type="button"
                  onClick={() => setDrawer("option-group")}
                  className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm nhóm tùy chọn
                </button>
              )}
            </div>

            {errorMsg && (
              <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="border border-emerald-500 bg-emerald-50 p-3 text-xs text-emerald-950">
                {successMsg}
              </div>
            )}

            {tab === "products" && (
              <div className="grid gap-4">
                {products.map((product) => (
                  <article
                    key={product.id}
                    className="hairline-card grid gap-4 p-4 sm:grid-cols-[96px_1fr_auto]"
                  >
                    <ProductImage
                      imageKey={product.imageKey}
                      name={product.name}
                      className="h-24 w-24 border border-[var(--hairline)]"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-bold">
                          {product.name}
                        </h2>
                        <span className="font-mono text-[10px] text-[var(--slate-muted)]">
                          {product.code}
                        </span>
                        <span className="border border-[var(--hairline-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                          {product.categoryName}
                        </span>
                        {!product.active && (
                          <span className="border border-[var(--hairline-strong)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--slate-muted)]">
                            Đã ẩn
                          </span>
                        )}
                        {product.temporarilyUnavailable && (
                          <span className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--coral)]">
                            Tạm hết
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--slate-muted)]">
                        {product.description || "Chưa có mô tả"}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        {product.variants.map((variant) => (
                          <span
                            key={variant.id}
                            className="border border-[var(--hairline)] bg-[var(--stone-tint)] px-2 py-0.5 font-mono"
                          >
                            {variant.sizeCode}:{" "}
                            {formatVnd(BigInt(variant.basePriceVnd))}
                            {!variant.active ? " (ẩn)" : ""}
                          </span>
                        ))}
                      </div>
                      <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                        Công thức đã xuất bản: {product.publishedRecipeCount}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:w-44">
                      <button
                        type="button"
                        disabled={toggleProductMutation.isPending}
                        onClick={() =>
                          toggleProductMutation.mutate({
                            id: product.id,
                            patch: {
                              temporarilyUnavailable:
                                !product.temporarilyUnavailable,
                            },
                          })
                        }
                        className={`border px-3 py-2 text-xs font-bold uppercase tracking-wider ${
                          product.temporarilyUnavailable
                            ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--lime)]"
                            : "border-[var(--coral)] text-[var(--coral)] hover:bg-[var(--coral-wash-bg)]"
                        }`}
                      >
                        {product.temporarilyUnavailable
                          ? "Mở bán lại"
                          : "Tạm ngừng bán"}
                      </button>
                      <Link
                        to={`/staff/catalog/${product.id}`}
                        className="border border-[var(--hairline-strong)] px-3 py-2 text-center text-xs font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                      >
                        Biên tập món
                      </Link>
                      <Link
                        to={`/staff/recipes/${product.id}`}
                        className="inline-flex items-center justify-center gap-1.5 border border-[var(--hairline-strong)] px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                      >
                        <ChefHat className="h-3.5 w-3.5" />
                        Công thức
                      </Link>
                    </div>
                  </article>
                ))}
                {products.length === 0 && !productsQuery.isLoading && (
                  <div className="hairline-card p-6 text-center text-sm text-[var(--slate-muted)]">
                    Chưa có món nào trong thực đơn.
                  </div>
                )}
              </div>
            )}

            {tab === "categories" && (
              <section className="hairline-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Mã</th>
                        <th className="px-4 py-2.5">Tên danh mục</th>
                        <th className="px-4 py-2.5 text-right">Thứ tự</th>
                        <th className="px-4 py-2.5 text-right">Số món</th>
                        <th className="px-4 py-2.5 text-right">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {categories.map((cat) => (
                        <tr key={cat.id}>
                          <td className="px-4 py-3 font-mono font-bold">
                            {cat.code}
                          </td>
                          <td className="px-4 py-3 font-semibold">{cat.name}</td>
                          <td className="px-4 py-3 text-right font-mono">
                            {cat.sortOrder}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {cat.productCount}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                updateCategoryMutation.mutate({
                                  id: cat.id,
                                  active: !cat.active,
                                })
                              }
                              className={`border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                cat.active
                                  ? "border-emerald-600 text-emerald-700"
                                  : "border-[var(--hairline-strong)] text-[var(--slate-muted)]"
                              }`}
                            >
                              {cat.active ? "Đang hoạt động" : "Đang ẩn"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === "option-groups" && (
              <div className="grid gap-4 lg:grid-cols-2">
                {optionGroups.map((group) => (
                  <section
                    key={group.id}
                    className="hairline-card space-y-3 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-bold">
                          {group.name}
                        </h2>
                        <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                          {group.code} · chọn {group.minChoices}–{group.maxChoices}
                        </p>
                      </div>
                      <span
                        className={`border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          group.active
                            ? "border-emerald-600 text-emerald-700"
                            : "border-[var(--hairline-strong)] text-[var(--slate-muted)]"
                        }`}
                      >
                        {group.active ? "Đang hoạt động" : "Đang ẩn"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.values.map((value) => (
                        <span
                          key={value.id}
                          className="border border-[var(--hairline)] bg-[var(--stone-tint)] px-2 py-1 text-[11px]"
                        >
                          {value.name}
                          {value.extraPriceVnd > 0
                            ? ` · +${formatVnd(BigInt(value.extraPriceVnd))}`
                            : ""}
                          {value.isDefault ? " · mặc định" : ""}
                        </span>
                      ))}
                      {group.values.length === 0 && (
                        <span className="text-xs text-[var(--slate-muted)]">
                          Chưa có giá trị.
                        </span>
                      )}
                    </div>
                    <OptionValueAdder
                      groupId={group.id}
                      pending={addOptionValueMutation.isPending}
                      onAdd={(payload) =>
                        addOptionValueMutation.mutate({
                          groupId: group.id,
                          ...payload,
                        })
                      }
                    />
                  </section>
                ))}
                {optionGroups.length === 0 && !optionGroupsQuery.isLoading && (
                  <div className="hairline-card p-6 text-center text-sm text-[var(--slate-muted)]">
                    Chưa có nhóm tùy chọn nào.
                  </div>
                )}
              </div>
            )}

            {drawer && (
              <div
                className="fixed inset-0 z-40 flex justify-end bg-[var(--ink)]/35"
                role="dialog"
                aria-modal="true"
                aria-label={
                  drawer === "category"
                    ? "Tạo danh mục mới"
                    : "Tạo nhóm tùy chọn mới"
                }
              >
                <aside className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--hairline-strong)] bg-[var(--cream)] p-5">
                  <div className="mb-4 flex items-center justify-between border-b border-[var(--hairline-strong)] pb-3">
                    <h2 className="font-display text-lg font-bold">
                      {drawer === "category"
                        ? "Danh mục mới"
                        : "Nhóm tùy chọn mới"}
                    </h2>
                    <CloseButton onClick={() => setDrawer(null)} />
                  </div>

                  {drawer === "category" ? (
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold">
                        Mã danh mục
                        <input
                          value={catCode}
                          onChange={(e) => setCatCode(e.target.value)}
                          placeholder="CAT-TRA-MOI"
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm uppercase"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Tên danh mục
                        <input
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          placeholder="Trà trái cây"
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Thứ tự hiển thị
                        <input
                          type="number"
                          value={catSortOrder}
                          onChange={(e) => setCatSortOrder(e.target.value)}
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={catActive}
                          onChange={(e) => setCatActive(e.target.checked)}
                        />
                        Đang hoạt động
                      </label>
                      <button
                        type="button"
                        disabled={
                          !catCode.trim() ||
                          !catName.trim() ||
                          createCategoryMutation.isPending
                        }
                        onClick={() => createCategoryMutation.mutate()}
                        className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                      >
                        {createCategoryMutation.isPending
                          ? "Đang lưu..."
                          : "Tạo danh mục"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold">
                        Mã nhóm
                        <input
                          value={ogCode}
                          onChange={(e) => setOgCode(e.target.value)}
                          placeholder="OPT-TOPPING"
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm uppercase"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Tên nhóm
                        <input
                          value={ogName}
                          onChange={(e) => setOgName(e.target.value)}
                          placeholder="Topping"
                          className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-xs font-semibold">
                          Chọn tối thiểu
                          <input
                            type="number"
                            min={0}
                            value={ogMin}
                            onChange={(e) => setOgMin(e.target.value)}
                            className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Chọn tối đa
                          <input
                            type="number"
                            min={1}
                            value={ogMax}
                            onChange={(e) => setOgMax(e.target.value)}
                            className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm"
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={ogActive}
                          onChange={(e) => setOgActive(e.target.checked)}
                        />
                        Đang hoạt động
                      </label>
                      <div className="space-y-2 border-t border-[var(--hairline)] pt-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                          Giá trị ban đầu
                        </p>
                        {ogValues.map((value, idx) => (
                          <div
                            key={idx}
                            className="space-y-2 border border-[var(--hairline)] bg-[var(--cream)] p-2.5"
                          >
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={value.code}
                                onChange={(e) =>
                                  setOgValues((prev) =>
                                    prev.map((v, i) =>
                                      i === idx
                                        ? { ...v, code: e.target.value }
                                        : v,
                                    ),
                                  )
                                }
                                placeholder="Mã (TOP-CHIA)"
                                className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs uppercase"
                              />
                              <input
                                value={value.name}
                                onChange={(e) =>
                                  setOgValues((prev) =>
                                    prev.map((v, i) =>
                                      i === idx
                                        ? { ...v, name: e.target.value }
                                        : v,
                                    ),
                                  )
                                }
                                placeholder="Tên hiển thị"
                                className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 text-xs"
                              />
                            </div>
                            <div className="flex items-center gap-3">
                              <input
                                type="number"
                                value={value.extraPriceVnd}
                                onChange={(e) =>
                                  setOgValues((prev) =>
                                    prev.map((v, i) =>
                                      i === idx
                                        ? {
                                            ...v,
                                            extraPriceVnd: e.target.value,
                                          }
                                        : v,
                                    ),
                                  )
                                }
                                placeholder="Phụ thu (VND)"
                                className="w-32 border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs"
                              />
                              <label className="flex items-center gap-1.5 text-[11px]">
                                <input
                                  type="checkbox"
                                  checked={value.isDefault}
                                  onChange={(e) =>
                                    setOgValues((prev) =>
                                      prev.map((v, i) =>
                                        i === idx
                                          ? {
                                              ...v,
                                              isDefault: e.target.checked,
                                            }
                                          : v,
                                      ),
                                    )
                                  }
                                />
                                Mặc định
                              </label>
                              {ogValues.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOgValues((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    )
                                  }
                                  className="ml-auto text-[11px] font-semibold text-[var(--coral)]"
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setOgValues((prev) => [
                              ...prev,
                              {
                                code: "",
                                name: "",
                                extraPriceVnd: "0",
                                isDefault: false,
                              },
                            ])
                          }
                          className="border border-[var(--hairline-strong)] px-3 py-1.5 text-[11px] font-semibold hover:border-[var(--ink)]"
                        >
                          + Thêm giá trị
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={
                          !ogCode.trim() ||
                          !ogName.trim() ||
                          createOptionGroupMutation.isPending
                        }
                        onClick={() => createOptionGroupMutation.mutate()}
                        className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                      >
                        {createOptionGroupMutation.isPending
                          ? "Đang lưu..."
                          : "Tạo nhóm tùy chọn"}
                      </button>
                    </div>
                  )}
                </aside>
              </div>
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}

function OptionValueAdder({
  groupId,
  pending,
  onAdd,
}: {
  groupId: string;
  pending: boolean;
  onAdd: (payload: {
    code: string;
    name: string;
    extraPriceVnd: number;
  }) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("0");

  return (
    <div className="grid gap-2 border-t border-[var(--hairline)] pt-3 sm:grid-cols-[1fr_1.4fr_90px_auto]">
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        aria-label={`Mã giá trị mới cho nhóm ${groupId}`}
        placeholder="Mã giá trị"
        className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-2 py-1.5 font-mono text-xs uppercase"
      />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={`Tên giá trị mới cho nhóm ${groupId}`}
        placeholder="Tên giá trị"
        className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-2 py-1.5 text-xs"
      />
      <input
        type="number"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        aria-label={`Phụ thu giá trị mới cho nhóm ${groupId}`}
        placeholder="Phụ thu"
        className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-2 py-1.5 font-mono text-xs"
      />
      <button
        type="button"
        disabled={!code.trim() || !name.trim() || pending}
        onClick={() => {
          onAdd({
            code: code.trim(),
            name: name.trim(),
            extraPriceVnd: Number(price) || 0,
          });
          setCode("");
          setName("");
          setPrice("0");
        }}
        className="border border-[var(--ink)] px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:bg-[var(--ink)] hover:text-[var(--lime)] disabled:opacity-40"
      >
        Thêm
      </button>
    </div>
  );
}
