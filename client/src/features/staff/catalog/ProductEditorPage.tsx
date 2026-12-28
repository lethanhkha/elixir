import type {
  AdminCategory,
  AdminOptionGroup,
  AdminProduct,
  AdminVariant,
} from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChefHat, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProductImage } from "../../../components/ProductImage";
import { staffFetch, uploadStaffImage } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

type FlavorTone = AdminProduct["flavorTone"];

interface VariantDraft {
  key: string;
  id?: string;
  sizeCode: string;
  label: string;
  basePriceVnd: string;
  active: boolean;
}

const FLAVOR_TONES: Array<{ value: FlavorTone; label: string }> = [
  { value: "mango", label: "Xoài (mango)" },
  { value: "espresso", label: "Cà phê (espresso)" },
  { value: "avocado", label: "Bơ (avocado)" },
  { value: "citrus", label: "Cam chanh (citrus)" },
  { value: "botanical", label: "Thảo mộc (botanical)" },
];

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

function newVariantRow(): VariantDraft {
  return {
    key: crypto.randomUUID(),
    sizeCode: "",
    label: "",
    basePriceVnd: "0",
    active: true,
  };
}

export function ProductEditorPage() {
  const params = useParams<{ id: string }>();
  const isNew = !params.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [code, setCode] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [flavorTone, setFlavorTone] = useState<FlavorTone>("mango");
  const [isConfigurable, setIsConfigurable] = useState(true);
  const [active, setActive] = useState(true);
  const [temporarilyUnavailable, setTemporarilyUnavailable] = useState(false);
  const [sortOrder, setSortOrder] = useState("0");
  const [optionGroupIds, setOptionGroupIds] = useState<string[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([newVariantRow()]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["staff-catalog-categories"],
    queryFn: () =>
      staffFetch<AdminCategory[]>("/api/v1/staff/catalog/categories"),
  });
  const optionGroupsQuery = useQuery({
    queryKey: ["staff-catalog-option-groups"],
    queryFn: () =>
      staffFetch<AdminOptionGroup[]>("/api/v1/staff/catalog/option-groups"),
  });
  const productQuery = useQuery({
    queryKey: ["staff-catalog-product", params.id],
    enabled: !isNew,
    queryFn: () =>
      staffFetch<AdminProduct>(`/api/v1/staff/catalog/products/${params.id}`),
  });

  useEffect(() => {
    const product = productQuery.data;
    if (!product) return;
    setCode(product.code);
    setCategoryId(product.categoryId);
    setName(product.name);
    setDescription(product.description);
    setImageKey(product.imageKey);
    setFlavorTone(product.flavorTone);
    setIsConfigurable(product.isConfigurable);
    setActive(product.active);
    setTemporarilyUnavailable(product.temporarilyUnavailable);
    setSortOrder(String(product.sortOrder));
    setOptionGroupIds(product.optionGroupIds);
    setVariants(
      product.variants.map((variant) => ({
        key: variant.id,
        id: variant.id,
        sizeCode: variant.sizeCode,
        label: variant.label,
        basePriceVnd: String(variant.basePriceVnd),
        active: variant.active,
      })),
    );
  }, [productQuery.data]);

  useEffect(() => {
    if (isNew && !categoryId && categoriesQuery.data?.[0]) {
      setCategoryId(categoriesQuery.data[0].id);
    }
  }, [isNew, categoryId, categoriesQuery.data]);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadStaffImage(file),
    onSuccess: (result) => {
      setUploadError(null);
      setImageKey(result.url);
      setSuccessMsg("Đã tải ảnh món thành công.");
      setErrorMsg(null);
    },
    onError: (err) => {
      setSuccessMsg(null);
      setUploadError((err as Error).message);
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        code: code.trim(),
        categoryId,
        name: name.trim(),
        description: description.trim(),
        imageKey: imageKey?.trim() ? imageKey.trim() : null,
        flavorTone,
        isConfigurable,
        active,
        temporarilyUnavailable,
        sortOrder: Number(sortOrder) || 0,
        optionGroupIds,
        variants: variants.map((variant) => ({
          ...(variant.id ? { id: variant.id } : {}),
          sizeCode: variant.sizeCode.trim(),
          label: variant.label.trim(),
          basePriceVnd: Number(variant.basePriceVnd) || 0,
          active: variant.active,
        })),
      };
      if (isNew) {
        return staffFetch<AdminProduct>("/api/v1/staff/catalog/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      return staffFetch<AdminProduct>(
        `/api/v1/staff/catalog/products/${params.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      );
    },
    onSuccess: (product) => {
      setErrorMsg(null);
      setSuccessMsg(
        isNew
          ? `Đã tạo món ${product.name}. Bạn có thể soạn công thức ngay.`
          : `Đã lưu thay đổi cho ${product.name}.`,
      );
      void queryClient.invalidateQueries({
        queryKey: ["staff-catalog-products"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["staff-catalog-product", product.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["staff-recipes"] });
      if (isNew) {
        navigate(`/staff/catalog/${product.id}`, { replace: true });
      }
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg((err as Error).message);
    },
  });

  const handleFileChange = (file: File | null) => {
    setUploadError(null);
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError("Chỉ chấp nhận ảnh định dạng PNG, JPEG hoặc WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError("Ảnh vượt quá dung lượng tối đa 4MB.");
      return;
    }
    uploadMutation.mutate(file);
  };

  const toggleGroup = (groupId: string) => {
    setOptionGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId],
    );
  };

  const updateVariant = (key: string, patch: Partial<VariantDraft>) => {
    setVariants((prev) =>
      prev.map((variant) =>
        variant.key === key ? { ...variant, ...patch } : variant,
      ),
    );
  };

  return (
    <StaffShell
      title={
        isNew
          ? "Tạo món mới"
          : `Biên tập món ${productQuery.data?.name ?? ""}`.trim()
      }
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {({ me }) => {
        const allowed = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );
        if (!allowed) {
          return (
            <div className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] p-5 text-sm">
              Chỉ Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới được biên tập
              món.
            </div>
          );
        }

        if (!isNew && productQuery.isError) {
          return (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
              {(productQuery.error as Error).message}
            </div>
          );
        }

        const categories = categoriesQuery.data ?? [];
        const optionGroups = optionGroupsQuery.data ?? [];
        const existingProduct = productQuery.data;

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to="/staff/catalog"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về quản lý menu
              </Link>
              {existingProduct ? (
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/staff/recipes/${existingProduct.id}`}
                    className="inline-flex items-center gap-1.5 border border-[var(--hairline-strong)] px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    Soạn công thức
                  </Link>
                </div>
              ) : null}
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

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <section className="hairline-card space-y-4 p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Thông tin cơ bản
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold">
                      Mã món
                      <input
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="DRINK-TRA-MOI"
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm uppercase"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Danh mục
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      >
                        <option value="">Chọn danh mục</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block text-xs font-semibold">
                    Tên món
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Trà xoài"
                      className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold">
                    Mô tả
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      placeholder="Mô tả ngắn về hương vị, nguyên liệu..."
                      className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-xs font-semibold">
                      Tông hương vị
                      <select
                        value={flavorTone}
                        onChange={(e) =>
                          setFlavorTone(e.target.value as FlavorTone)
                        }
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      >
                        {FLAVOR_TONES.map((tone) => (
                          <option key={tone.value} value={tone.value}>
                            {tone.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold">
                      Thứ tự hiển thị
                      <input
                        type="number"
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value)}
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 font-mono text-sm"
                      />
                    </label>
                    <label className="flex items-end gap-2 pb-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={isConfigurable}
                        onChange={(e) => setIsConfigurable(e.target.checked)}
                      />
                      Có tùy chọn (đường/đá/topping)
                    </label>
                  </div>
                </section>

                <section className="hairline-card space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                      Size &amp; giá bán
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => [...prev, newVariantRow()])
                      }
                      className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--ink)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Thêm size
                    </button>
                  </div>
                  <div className="space-y-2">
                    {variants.map((variant) => (
                      <div
                        key={variant.key}
                        className="grid gap-2 border border-[var(--hairline)] bg-[var(--cream)] p-3 sm:grid-cols-[90px_1fr_130px_auto_auto]"
                      >
                        <input
                          value={variant.sizeCode}
                          onChange={(e) =>
                            updateVariant(variant.key, {
                              sizeCode: e.target.value,
                            })
                          }
                          placeholder="Size"
                          aria-label="Mã size"
                          className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs uppercase"
                        />
                        <input
                          value={variant.label}
                          onChange={(e) =>
                            updateVariant(variant.key, {
                              label: e.target.value,
                            })
                          }
                          placeholder="Nhãn hiển thị (Size M)"
                          aria-label="Nhãn size"
                          className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={variant.basePriceVnd}
                          onChange={(e) =>
                            updateVariant(variant.key, {
                              basePriceVnd: e.target.value,
                            })
                          }
                          placeholder="Giá (VND)"
                          aria-label="Giá bán VND"
                          className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs"
                        />
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <input
                            type="checkbox"
                            checked={variant.active}
                            onChange={(e) =>
                              updateVariant(variant.key, {
                                active: e.target.checked,
                              })
                            }
                          />
                          Đang bán
                        </label>
                        {!variant.id && variants.length > 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setVariants((prev) =>
                                prev.filter((v) => v.key !== variant.key),
                              )
                            }
                            aria-label="Xóa size"
                            className="inline-flex items-center justify-center border border-[var(--hairline-strong)] px-2 text-[var(--coral)] hover:border-[var(--coral)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span />
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--slate-muted)]">
                    Size đã có công thức hoặc giao dịch không bị xóa; tắt
                    &quot;Đang bán&quot; để ngừng sử dụng.
                  </p>
                </section>

                <section className="hairline-card space-y-3 p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Nhóm tùy chọn áp dụng
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {optionGroups.map((group) => (
                      <label
                        key={group.id}
                        className="flex items-start gap-2 border border-[var(--hairline)] bg-[var(--cream)] p-2.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={optionGroupIds.includes(group.id)}
                          onChange={() => toggleGroup(group.id)}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="block font-semibold">
                            {group.name}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--slate-muted)]">
                            {group.code} · {group.values.length} giá trị
                          </span>
                        </span>
                      </label>
                    ))}
                    {optionGroups.length === 0 && (
                      <p className="text-xs text-[var(--slate-muted)]">
                        Chưa có nhóm tùy chọn nào trong hệ thống.
                      </p>
                    )}
                  </div>
                </section>
              </div>

              <div className="space-y-6">
                <section className="hairline-card space-y-3 p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Ảnh món
                  </h2>
                  <ProductImage
                    imageKey={imageKey}
                    name={name || "Món mới"}
                    className="aspect-square w-full border border-[var(--hairline)]"
                  />
                  {imageKey && (
                    <p className="break-all font-mono text-[10px] text-[var(--slate-muted)]">
                      {imageKey}
                    </p>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="Chọn ảnh món"
                    className="hidden"
                    onChange={(e) => {
                      handleFileChange(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={uploadMutation.isPending}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 border border-[var(--ink)] px-3 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[var(--ink)] hover:text-[var(--lime)] disabled:opacity-40"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {uploadMutation.isPending
                        ? "Đang tải ảnh..."
                        : "Tải ảnh lên"}
                    </button>
                    {imageKey && (
                      <button
                        type="button"
                        onClick={() => setImageKey(null)}
                        className="border border-[var(--hairline-strong)] px-3 py-2 text-xs font-semibold text-[var(--slate-muted)] hover:border-[var(--coral)] hover:text-[var(--coral)]"
                      >
                        Bỏ ảnh
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--slate-muted)]">
                    PNG, JPEG hoặc WebP, tối đa 4MB. Ảnh xem trước cập nhật ngay
                    sau khi tải lên.
                  </p>
                  {uploadError && (
                    <p className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
                      {uploadError}
                    </p>
                  )}
                </section>

                <section className="hairline-card space-y-3 p-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                    Trạng thái bán
                  </h2>
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                    />
                    Hiển thị trên thực đơn (active)
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={temporarilyUnavailable}
                      onChange={(e) =>
                        setTemporarilyUnavailable(e.target.checked)
                      }
                    />
                    Tạm hết hàng / ngừng bán tạm thời
                  </label>
                  <button
                    type="button"
                    disabled={
                      saveMutation.isPending ||
                      !code.trim() ||
                      !name.trim() ||
                      !categoryId ||
                      variants.length === 0
                    }
                    onClick={() => saveMutation.mutate()}
                    className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                  >
                    {saveMutation.isPending
                      ? "Đang lưu..."
                      : isNew
                        ? "Tạo món"
                        : "Lưu thay đổi"}
                  </button>
                </section>
              </div>
            </div>
          </div>
        );
      }}
    </StaffShell>
  );
}
