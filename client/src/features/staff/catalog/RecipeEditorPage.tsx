import type { RecipeProductDetail, RecipeVersionDto } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Lock, Plus, Send, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

interface ComponentDraft {
  key: string;
  inventoryItemId: string;
  qtyPerUnit: string;
  wastePct: string;
}

function newComponentDraft(): ComponentDraft {
  return {
    key: crypto.randomUUID(),
    inventoryItemId: "",
    qtyPerUnit: "",
    wastePct: "0",
  };
}

function stateLabel(state: RecipeVersionDto["state"]) {
  if (state === "PUBLISHED") return "Đang hiệu lực";
  if (state === "RETIRED") return "Đã thay thế";
  return "Bản nháp";
}

function stateBadgeClass(state: RecipeVersionDto["state"]) {
  if (state === "PUBLISHED") {
    return "border-emerald-600 bg-emerald-50 text-emerald-800";
  }
  if (state === "RETIRED") {
    return "border-[var(--hairline-strong)] bg-[var(--stone-tint)] text-[var(--slate-muted)]";
  }
  return "border-amber-500 bg-amber-50 text-amber-900";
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

export function RecipeEditorPage() {
  const params = useParams<{ id: string }>();
  const productId = params.id ?? "";
  const queryClient = useQueryClient();

  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [notes, setNotes] = useState("");
  const [components, setComponents] = useState<ComponentDraft[]>([
    newComponentDraft(),
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] =
    useState<RecipeVersionDto | null>(null);

  const recipeQuery = useQuery({
    queryKey: ["staff-recipe-detail", productId],
    enabled: Boolean(productId),
    queryFn: () =>
      staffFetch<RecipeProductDetail>(`/api/v1/staff/recipes/${productId}`),
  });

  const detail = recipeQuery.data;

  useEffect(() => {
    if (!detail || detail.variants.length === 0) return;
    setSelectedVariantId((current) => {
      if (current && detail.variants.some((v) => v.id === current)) {
        return current;
      }
      const preferred =
        detail.variants.find((v) => v.activeRecipeVersionId) ??
        detail.variants[0];
      return preferred?.id ?? "";
    });
  }, [detail]);

  useEffect(() => {
    if (!detail || !selectedVariantId) return;
    const versions = detail.versions
      .filter((version) => version.variantId === selectedVariantId)
      .sort((a, b) => b.revision - a.revision);
    const latest = versions[0];
    if (!latest) {
      setNotes("");
      setComponents([newComponentDraft()]);
      return;
    }
    setNotes(latest.notes);
    setComponents(
      latest.components.length > 0
        ? latest.components.map((comp) => ({
            key: comp.id,
            inventoryItemId: comp.inventoryItemId,
            qtyPerUnit: comp.qtyPerUnit,
            wastePct: String(comp.wastePct),
          }))
        : [newComponentDraft()],
    );
  }, [detail, selectedVariantId]);

  const saveDraftMutation = useMutation({
    mutationFn: () =>
      staffFetch<RecipeVersionDto>(
        `/api/v1/staff/recipes/${productId}/draft`,
        {
          method: "POST",
          body: JSON.stringify({
            variantId: selectedVariantId,
            notes: notes.trim(),
            components: components
              .filter((row) => row.inventoryItemId && Number(row.qtyPerUnit) > 0)
              .map((row) => ({
                inventoryItemId: row.inventoryItemId,
                qtyPerUnit: row.qtyPerUnit.trim(),
                wastePct: Number(row.wastePct) || 0,
              })),
          }),
        },
      ),
    onSuccess: (version) => {
      setErrorMsg(null);
      setSuccessMsg(
        `Đã lưu bản nháp phiên bản R${version.revision}. Bạn có thể xuất bản khi sẵn sàng.`,
      );
      void queryClient.invalidateQueries({
        queryKey: ["staff-recipe-detail", productId],
      });
      void queryClient.invalidateQueries({ queryKey: ["staff-recipes"] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg((err as Error).message);
    },
  });

  const publishMutation = useMutation({
    mutationFn: (versionId: string) =>
      staffFetch<RecipeVersionDto>(
        `/api/v1/staff/recipes/${versionId}/publish`,
        { method: "POST" },
      ),
    onSuccess: (version) => {
      setConfirmPublish(null);
      setErrorMsg(null);
      setSuccessMsg(
        `Đã xuất bản phiên bản R${version.revision}. Phiên bản cũ được giữ nguyên và chuyển sang trạng thái đã thay thế.`,
      );
      void queryClient.invalidateQueries({
        queryKey: ["staff-recipe-detail", productId],
      });
      void queryClient.invalidateQueries({ queryKey: ["staff-recipes"] });
      void queryClient.invalidateQueries({
        queryKey: ["staff-catalog-products"],
      });
    },
    onError: (err) => {
      setConfirmPublish(null);
      setSuccessMsg(null);
      setErrorMsg((err as Error).message);
    },
  });

  return (
    <StaffShell
      title={`Công thức & phiên bản${detail ? ` · ${detail.productName}` : ""}`}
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
              công thức.
            </div>
          );
        }

        if (recipeQuery.isLoading) {
          return (
            <p className="text-sm text-[var(--slate-muted)]">
              Đang tải công thức...
            </p>
          );
        }
        if (recipeQuery.isError || !detail) {
          return (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
              {(recipeQuery.error as Error | null)?.message ??
                "Không tìm thấy công thức cho món này."}
            </div>
          );
        }

        const costByItem = new Map(
          detail.costBasis.map((item) => [
            item.inventoryItemId,
            item.unitCostVnd,
          ]),
        );
        const liveEstimatedCost = components.reduce((sum, row) => {
          const qty = Number(row.qtyPerUnit) || 0;
          const waste = Number(row.wastePct) || 0;
          const unitCost = costByItem.get(row.inventoryItemId) ?? 0;
          return sum + qty * (1 + waste / 100) * unitCost;
        }, 0);

        const variantVersions = detail.versions
          .filter((version) => version.variantId === selectedVariantId)
          .sort((a, b) => b.revision - a.revision);
        const selectedVariant = detail.variants.find(
          (v) => v.id === selectedVariantId,
        );
        const activeVersion = variantVersions.find(
          (v) => v.id === selectedVariant?.activeRecipeVersionId,
        );

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to={`/staff/catalog/${detail.productId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về biên tập món
              </Link>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--slate-muted)]">
                <span>{detail.productCode}</span>
                <span>·</span>
                <span>{detail.categoryName}</span>
              </div>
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

            {detail.variants.length === 0 ? (
              <div className="hairline-card p-5 text-sm text-[var(--slate-muted)]">
                Món này chưa có size nào. Hãy thêm size trong màn biên tập món
                trước khi soạn công thức.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5 border-b border-[var(--hairline-strong)] pb-2">
                  {detail.variants.map((variant) => {
                    const isSelected = variant.id === selectedVariantId;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className={`border px-3.5 py-2 text-left text-xs ${
                          isSelected
                            ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--lime)]"
                            : "border-[var(--hairline-strong)] bg-[var(--cream)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <span className="block font-bold">
                          {variant.label} ({variant.sizeCode})
                        </span>
                        <span className="block font-mono text-[10px] opacity-80">
                          {formatVnd(BigInt(variant.basePriceVnd))}
                          {variant.activeRecipeVersionId
                            ? " · đã có công thức"
                            : " · chưa có công thức"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-6 lg:grid-cols-5">
                  <section className="hairline-card space-y-4 p-5 lg:col-span-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                          Soạn bản nháp công thức
                        </h2>
                        <p className="mt-1 font-display text-lg font-bold">
                          {selectedVariant?.label} ({selectedVariant?.sizeCode})
                        </p>
                      </div>
                      <div className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                          Giá vốn ước tính / ly
                        </p>
                        <p className="font-mono text-base font-bold tabular-nums">
                          {formatVnd(Math.round(liveEstimatedCost))}
                        </p>
                      </div>
                    </div>

                    <label className="block text-xs font-semibold">
                      Ghi chú phiên bản
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={2}
                        placeholder="Ví dụ: giảm syrup 5ml, đổi size L sang ly 700ml..."
                        className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2 text-sm"
                      />
                    </label>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                          Thành phần nguyên liệu
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setComponents((prev) => [
                              ...prev,
                              newComponentDraft(),
                            ])
                          }
                          className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--ink)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Thêm nguyên liệu
                        </button>
                      </div>
                      <div className="space-y-2">
                        {components.map((row) => {
                          const item = detail.costBasis.find(
                            (basis) =>
                              basis.inventoryItemId === row.inventoryItemId,
                          );
                          return (
                            <div
                              key={row.key}
                              className="grid gap-2 border border-[var(--hairline)] bg-[var(--cream)] p-3 sm:grid-cols-[1.5fr_100px_90px_auto]"
                            >
                              <select
                                aria-label="Nguyên liệu"
                                value={row.inventoryItemId}
                                onChange={(e) => {
                                  const inventoryItemId = e.target.value;
                                  setComponents((prev) =>
                                    prev.map((r) =>
                                      r.key === row.key
                                        ? { ...r, inventoryItemId }
                                        : r,
                                    ),
                                  );
                                }}
                                className="border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 text-xs"
                              >
                                <option value="">Chọn nguyên liệu</option>
                                {detail.costBasis.map((basis) => (
                                  <option
                                    key={basis.inventoryItemId}
                                    value={basis.inventoryItemId}
                                  >
                                    {basis.name} ({basis.baseUnit}) ·{" "}
                                    {basis.sku}
                                  </option>
                                ))}
                              </select>
                              <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                                Định lượng
                                <input
                                  type="number"
                                  step="0.001"
                                  min={0}
                                  value={row.qtyPerUnit}
                                  onChange={(e) =>
                                    setComponents((prev) =>
                                      prev.map((r) =>
                                        r.key === row.key
                                          ? { ...r, qtyPerUnit: e.target.value }
                                          : r,
                                      ),
                                    )
                                  }
                                  placeholder={item?.baseUnit ?? "SL"}
                                  className="mt-0.5 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs text-[var(--ink)]"
                                />
                              </label>
                              <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                                Hao hụt %
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step="0.1"
                                  value={row.wastePct}
                                  onChange={(e) =>
                                    setComponents((prev) =>
                                      prev.map((r) =>
                                        r.key === row.key
                                          ? { ...r, wastePct: e.target.value }
                                          : r,
                                      ),
                                    )
                                  }
                                  className="mt-0.5 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-2 py-1.5 font-mono text-xs"
                                />
                              </label>
                              <button
                                type="button"
                                disabled={components.length <= 1}
                                onClick={() =>
                                  setComponents((prev) =>
                                    prev.filter((r) => r.key !== row.key),
                                  )
                                }
                                aria-label="Xóa nguyên liệu"
                                className="inline-flex items-center justify-center self-end border border-[var(--hairline-strong)] px-2 py-1.5 text-[var(--coral)] hover:border-[var(--coral)] disabled:opacity-30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3">
                      <p className="text-[11px] text-[var(--slate-muted)]">
                        Giá vốn tạm tính theo đơn giá bình quân các lô FEFO còn
                        khả dụng; giá trị thực tế chốt khi xuất kho pha chế.
                      </p>
                      <button
                        type="button"
                        disabled={
                          saveDraftMutation.isPending ||
                          !selectedVariantId ||
                          components.every(
                            (row) =>
                              !row.inventoryItemId ||
                              !(Number(row.qtyPerUnit) > 0),
                          )
                        }
                        onClick={() => saveDraftMutation.mutate()}
                        className="bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                      >
                        {saveDraftMutation.isPending
                          ? "Đang lưu bản nháp..."
                          : "Lưu bản nháp"}
                      </button>
                    </div>
                  </section>

                  <aside className="space-y-4 lg:col-span-2">
                    <section className="hairline-card space-y-2 p-4">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                        Công thức đang áp dụng
                      </h2>
                      {activeVersion ? (
                        <div className="space-y-1 text-xs">
                          <p className="font-display text-base font-bold">
                            Phiên bản R{activeVersion.revision}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--slate-muted)]">
                            {activeVersion.code}
                          </p>
                          <p className="text-[11px] text-[var(--slate-muted)]">
                            Hiệu lực từ {formatDateTime(activeVersion.effectiveAt)}
                          </p>
                          <p className="font-mono font-bold">
                            {formatVnd(Math.round(activeVersion.estimatedCostVnd))}
                            /ly
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--slate-muted)]">
                          Size này chưa có công thức đã xuất bản.
                        </p>
                      )}
                    </section>

                    <section className="space-y-3">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                        Lịch sử phiên bản (bất biến)
                      </h2>
                      {variantVersions.map((version) => (
                        <article
                          key={version.id}
                          className="hairline-card space-y-2 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-display text-sm font-bold">
                                Phiên bản R{version.revision}
                              </p>
                              <p className="font-mono text-[10px] text-[var(--slate-muted)]">
                                {version.code}
                              </p>
                            </div>
                            <span
                              className={`border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${stateBadgeClass(version.state)}`}
                            >
                              {stateLabel(version.state)}
                            </span>
                          </div>
                          <p className="font-mono text-xs font-bold">
                            {formatVnd(Math.round(version.estimatedCostVnd))}/ly
                          </p>
                          <p className="text-[11px] text-[var(--slate-muted)]">
                            Tạo {formatDateTime(version.createdAt)}
                            {version.effectiveAt
                              ? ` · Hiệu lực ${formatDateTime(version.effectiveAt)}`
                              : ""}
                          </p>
                          {version.notes && (
                            <p className="border-l-2 border-[var(--hairline-strong)] pl-2 text-xs text-[var(--slate-muted)]">
                              {version.notes}
                            </p>
                          )}
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px]">
                              <thead className="border-b border-[var(--hairline)] font-mono uppercase text-[var(--slate-muted)]">
                                <tr>
                                  <th className="py-1 pr-2">Thành phần</th>
                                  <th className="py-1 pr-2 text-right">
                                    Định lượng
                                  </th>
                                  <th className="py-1 text-right">Giá vốn</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--hairline)]">
                                {version.components.map((comp) => (
                                  <tr key={comp.id}>
                                    <td className="py-1 pr-2">
                                      {comp.inventoryItemName}
                                      {comp.wastePct > 0
                                        ? ` (+${comp.wastePct}%)`
                                        : ""}
                                    </td>
                                    <td className="py-1 pr-2 text-right font-mono tabular-nums">
                                      {Number(comp.qtyBase).toLocaleString(
                                        "vi-VN",
                                      )}{" "}
                                      {comp.baseUnit}
                                    </td>
                                    <td className="py-1 text-right font-mono tabular-nums">
                                      {formatVnd(
                                        Math.round(comp.estimatedCostVnd),
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {version.state === "DRAFT" && (
                            <button
                              type="button"
                              onClick={() => setConfirmPublish(version)}
                              className="inline-flex w-full items-center justify-center gap-1.5 bg-[var(--ink)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)]"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Xuất bản phiên bản
                            </button>
                          )}
                          {version.state === "PUBLISHED" && (
                            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--slate-muted)]">
                              <Lock className="h-3 w-3" />
                              Thành phần đã khóa, không thể sửa.
                            </p>
                          )}
                          {version.state === "RETIRED" && (
                            <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--slate-muted)]">
                              <Lock className="h-3 w-3" />
                              Bản lưu lịch sử, đã được thay thế.
                            </p>
                          )}
                        </article>
                      ))}
                      {variantVersions.length === 0 && (
                        <div className="hairline-card p-4 text-xs text-[var(--slate-muted)]">
                          Chưa có phiên bản công thức nào cho size này.
                        </div>
                      )}
                    </section>
                  </aside>
                </div>
              </>
            )}

            {confirmPublish && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/40 p-4"
                role="dialog"
                aria-modal="true"
                aria-label="Xác nhận xuất bản công thức"
              >
                <div className="w-full max-w-md space-y-4 border border-[var(--hairline-strong)] bg-[var(--cream)] p-5">
                  <h2 className="font-display text-lg font-bold">
                    Xác nhận xuất bản phiên bản R{confirmPublish.revision}?
                  </h2>
                  <p className="text-sm text-[var(--slate-muted)]">
                    Sau khi xuất bản, thành phần công thức sẽ được khóa bất biến.
                    Phiên bản đang hiệu lực trước đó sẽ được giữ nguyên làm lịch
                    sử và chuyển sang trạng thái đã thay thế.
                  </p>
                  <ul className="space-y-1 border border-[var(--hairline)] bg-[var(--cream)] p-3 text-xs">
                    {confirmPublish.components.map((comp) => (
                      <li
                        key={comp.id}
                        className="flex justify-between gap-3"
                      >
                        <span>{comp.inventoryItemName}</span>
                        <span className="font-mono">
                          {Number(comp.qtyBase).toLocaleString("vi-VN")}{" "}
                          {comp.baseUnit}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmPublish(null)}
                      className="border border-[var(--hairline-strong)] px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-[var(--ink)]"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={publishMutation.isPending}
                      onClick={() =>
                        publishMutation.mutate(confirmPublish.id)
                      }
                      className="bg-[var(--ink)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                    >
                      {publishMutation.isPending
                        ? "Đang xuất bản..."
                        : "Xác nhận xuất bản"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </StaffShell>
  );
}
