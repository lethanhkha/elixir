import type { FlavorTone, PublicProduct } from "@elixir/contracts";
import { calculateUnitPriceVnd, formatVnd } from "@elixir/domain";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ProductImage } from "../../components/ProductImage";
import type { CartItem } from "./cartStore";

interface DrinkCustomizerSheetProps {
  product: PublicProduct;
  onClose: () => void;
  onConfirm: (item: Omit<CartItem, "key">) => void;
}

const FLAVOR_NOTES: Record<
  FlavorTone,
  { label: string; notes: string[] }
> = {
  mango: {
    label: "Hương xoài chín",
    notes: ["Xoài cát chín vàng", "Hậu vị ngọt dịu", "Thơm mát"],
  },
  espresso: {
    label: "Cà phê rang mộc",
    notes: ["Robusta đậm vị", "Sữa béo nhẹ", "Hậu vị rang mộc"],
  },
  avocado: {
    label: "Bơ sáp béo mịn",
    notes: ["Bơ sáp Đắk Lắk", "Sữa tươi thanh trùng", "Ngọt tự nhiên"],
  },
  citrus: {
    label: "Cam chanh tươi mát",
    notes: ["Chua ngọt cân bằng", "Hương cam chanh", "Sảng khoái"],
  },
  botanical: {
    label: "Thảo mộc dịu nhẹ",
    notes: ["Hương thảo mộc", "Thanh mát", "Hậu vị nhẹ"],
  },
};

export function DrinkCustomizerSheet({
  product,
  onClose,
  onConfirm,
}: DrinkCustomizerSheetProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? "",
  );
  const [quantity, setQuantity] = useState(1);

  const [selectedByGroup, setSelectedByGroup] = useState<
    Record<string, string[]>
  >(() => {
    const init: Record<string, string[]> = {};
    for (const g of product.optionGroups) {
      const def = g.values.find((v) => v.isDefault);
      init[g.id] =
        def
          ? [def.id]
          : g.minChoices > 0 && g.values[0]
            ? [g.values[0].id]
            : [];
    }
    return init;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const flavor = FLAVOR_NOTES[product.flavorTone] ?? FLAVOR_NOTES.botanical;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0]!;

  const selectedOptions = useMemo(() => {
    const result: CartItem["selectedOptions"] = [];
    for (const g of product.optionGroups) {
      const chosenIds = selectedByGroup[g.id] ?? [];
      for (const v of g.values) {
        if (chosenIds.includes(v.id)) {
          result.push({
            groupName: g.name,
            valueId: v.id,
            valueName: v.name,
            extraPriceVnd: v.extraPriceVnd,
          });
        }
      }
    }
    return result;
  }, [product.optionGroups, selectedByGroup]);

  const unitPriceVnd = Number(
    calculateUnitPriceVnd(
      BigInt(activeVariant.basePriceVnd),
      selectedOptions.map((o) => BigInt(o.extraPriceVnd)),
    ),
  );

  const toggleOption = (groupId: string, valueId: string, maxChoices: number) => {
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? [];
      if (maxChoices === 1) {
        return { ...prev, [groupId]: [valueId] };
      }
      if (current.includes(valueId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== valueId) };
      }
      if (current.length >= maxChoices) {
        return prev;
      }
      return { ...prev, [groupId]: [...current, valueId] };
    });
  };

  const handleSubmit = () => {
    onConfirm({
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      imageKey: product.imageKey,
      variantId: activeVariant.id,
      variantLabel: activeVariant.label,
      selectedOptions,
      unitPriceVnd,
      quantity,
    });
    onClose();
  };

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.22, ease: "easeOut" }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--ink)]/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customizer-title"
    >
      <motion.div
        initial={
          reducedMotion ? false : { opacity: 0, y: 34, scale: 0.985 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={
          reducedMotion ? undefined : { opacity: 0, y: 26, scale: 0.99 }
        }
        transition={{
          duration: reducedMotion ? 0 : 0.4,
          ease: [0.22, 1, 0.36, 1],
        }}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[var(--hairline-strong)] bg-[var(--cream)] p-5 sm:p-6"
      >
        {/* Product image preview */}
        <div className="relative mb-4 overflow-hidden border border-[var(--hairline)] bg-[var(--stone-tint)]">
          <ProductImage
            imageKey={product.imageKey}
            name={product.name}
            className="h-44 w-full sm:h-52"
            imgClassName="transition-transform duration-700 ease-out hover:scale-[1.03]"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--ink)]/60 via-[var(--ink)]/5 to-transparent"
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
            <span className="border border-[var(--cream)]/50 bg-[var(--ink)]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--cream)]">
              {flavor.label}
            </span>
            <span className="shrink-0 border border-[var(--cream)]/40 bg-[var(--cream)]/90 px-2 py-1 text-[10px] font-semibold text-[var(--ink)]">
              {product.variants.length} kích cỡ
            </span>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
          <div>
            <p className="eyebrow">M01 · TÙY CHỈNH MÓN</p>
            <h2
              id="customizer-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {product.name}
            </h2>
            <p className="mt-1 text-xs text-[var(--slate-muted)]">
              {product.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tùy chỉnh"
            className="border border-[var(--hairline)] p-1.5 hover:bg-[var(--stone-tint)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Flavor notes */}
        <div className="mt-4 border border-[var(--hairline)] bg-[var(--stone-tint)]/60 px-3.5 py-3">
          <p className="eyebrow">Ghi chú hương vị</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {flavor.notes.map((note) => (
              <span
                key={note}
                className="border border-[var(--hairline)] bg-[var(--cream)] px-2 py-1 text-[11px] font-medium text-[var(--ink)]"
              >
                {note}
              </span>
            ))}
          </div>
        </div>

        {/* Size selection */}
        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
            Chọn kích cỡ
          </p>
          <div className="grid grid-cols-2 gap-2">
            {product.variants.map((v) => {
              const active = v.id === activeVariant.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`flex items-center justify-between border px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                  }`}
                >
                  <span>{v.label}</span>
                  <span className="tabular-nums font-bold">
                    {formatVnd(v.basePriceVnd)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Option groups */}
        <div className="mt-5 space-y-4">
          {product.optionGroups.map((group) => (
            <div key={group.id}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                {group.name}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.values.map((val) => {
                  const chosen = (selectedByGroup[group.id] ?? []).includes(
                    val.id,
                  );
                  return (
                    <button
                      key={val.id}
                      type="button"
                      onClick={() =>
                        toggleOption(group.id, val.id, group.maxChoices)
                      }
                      className={`border px-3 py-2 text-xs font-medium transition-colors ${
                        chosen
                          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                          : "border-[var(--hairline)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                      }`}
                    >
                      {val.name}
                      {val.extraPriceVnd > 0 && (
                        <span className="ml-1.5 tabular-nums opacity-85">
                          +{formatVnd(val.extraPriceVnd)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Quantity + Confirm */}
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-[var(--hairline)] pt-4">
          <div className="flex items-center border border-[var(--hairline)]">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Giảm số lượng"
              className="px-3 py-2 text-sm font-bold hover:bg-[var(--stone-tint)]"
            >
              -
            </button>
            <span className="w-8 text-center tabular-nums text-sm font-bold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              aria-label="Tăng số lượng"
              className="px-3 py-2 text-sm font-bold hover:bg-[var(--stone-tint)]"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] hover:opacity-90"
          >
            Thêm vào giỏ ·{" "}
            <span className="tabular-nums">
              {formatVnd(unitPriceVnd * quantity)}
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
