import type { PublicMenuResponse, PublicProduct } from "@elixir/contracts";
import { formatVnd, normalizeVietnameseSearch } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ProductImage } from "../../components/ProductImage";
import { apiFetch } from "../../lib/api";
import { DrinkCustomizerSheet } from "./DrinkCustomizerSheet";
import { QuickCartBar } from "./QuickCartBar";
import { useCartStore } from "./cartStore";

export function MenuPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [searchQuery, setSearchQuery] = useState("");
  const [customizingProduct, setCustomizingProduct] =
    useState<PublicProduct | null>(null);
  const [activeCategoryCode, setActiveCategoryCode] = useState<string | null>(
    null,
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const productParam = searchParams.get("product");
  const cart = useCartStore();

  const { data: menu, isLoading, isError } = useQuery({
    queryKey: ["public-menu"],
    queryFn: () => apiFetch<PublicMenuResponse>("/api/v1/catalog/menu"),
  });

  const normalizedQuery = normalizeVietnameseSearch(searchQuery);

  const filteredCategories = useMemo(() => {
    if (!menu) return [];
    if (!normalizedQuery) return menu.categories;
    return menu.categories
      .map((cat) => ({
        ...cat,
        products: cat.products.filter((p) => {
          const haystack = normalizeVietnameseSearch(
            `${p.name} ${p.description} ${cat.name}`,
          );
          return haystack.includes(normalizedQuery);
        }),
      }))
      .filter((cat) => cat.products.length > 0);
  }, [menu, normalizedQuery]);

  // Auto-open M01 when arriving from a product link (?product=<id>)
  useEffect(() => {
    if (!menu || !productParam) return;
    const match = menu.categories
      .flatMap((cat) => cat.products)
      .find((p) => p.id === productParam);
    if (!match) return;
    setCustomizingProduct((prev) => (prev?.id === match.id ? prev : match));
  }, [menu, productParam]);

  const closeCustomizer = useCallback(() => {
    setCustomizingProduct(null);
    if (searchParams.has("product")) {
      const next = new URLSearchParams(searchParams);
      next.delete("product");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Keep the active category highlight valid when the visible list changes
  useEffect(() => {
    if (filteredCategories.length === 0) return;
    setActiveCategoryCode((prev) =>
      prev && filteredCategories.some((cat) => cat.code === prev)
        ? prev
        : (filteredCategories[0]?.code ?? null),
    );
  }, [filteredCategories]);

  // Scroll spy for the sticky category jump bar
  useEffect(() => {
    if (filteredCategories.length === 0) return;
    if (typeof IntersectionObserver === "undefined") return;
    const sections = filteredCategories
      .map((cat) => document.getElementById(cat.code))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top,
          );
        if (visible[0]) setActiveCategoryCode(visible[0].target.id);
      },
      { rootMargin: "-180px 0px -55% 0px", threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [filteredCategories]);

  const handleQuickAdd = (product: PublicProduct) => {
    if (product.temporarilyUnavailable) return;
    if (product.isConfigurable) {
      setCustomizingProduct(product);
      return;
    }
    const firstVariant = product.variants[0];
    if (!firstVariant) return;
    cart.addItem({
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      imageKey: product.imageKey,
      variantId: firstVariant.id,
      variantLabel: firstVariant.label,
      selectedOptions: [],
      unitPriceVnd: firstVariant.basePriceVnd,
      quantity: 1,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />

      <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-6 lg:px-10">
        <div className="border-b border-[var(--hairline)] pb-4">
          <p className="eyebrow">MENU ĐỒ UỐNG</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold">
            Chọn món tại Elixir<span className="text-[var(--coral)]">.</span>
          </h1>
        </div>

        {/* Search & Sticky Category Jump Bar */}
        <div className="sticky top-[82px] z-20 -mx-4 border-b border-[var(--hairline)] bg-[var(--cream)]/95 px-4 py-3 backdrop-blur-sm">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--slate-muted)]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm món không dấu (vd: tra xoai, ca phe)..."
              aria-label="Tìm kiếm đồ uống"
              className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] py-2.5 pl-9 pr-9 text-sm text-[var(--ink)] placeholder:text-[var(--slate-muted)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--slate-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {menu && menu.categories.length > 0 && (
            <nav
              aria-label="Nhảy nhanh nhóm đồ uống"
              className="mt-2.5 flex gap-2 overflow-x-auto pb-1"
            >
              {menu.categories.map((cat) => {
                const isActive = activeCategoryCode === cat.code;
                return (
                  <a
                    key={cat.id}
                    href={`#${cat.code}`}
                    onClick={() => setActiveCategoryCode(cat.code)}
                    aria-current={isActive ? "true" : undefined}
                    className={`relative shrink-0 overflow-hidden border px-3 py-1 text-xs font-semibold no-underline transition-colors ${
                      isActive
                        ? "border-[var(--ink)] text-[var(--cream)]"
                        : "border-[var(--hairline)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-category-indicator"
                        aria-hidden="true"
                        className="absolute inset-0 z-0 bg-[var(--ink)]"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : {
                                type: "spring",
                                stiffness: 420,
                                damping: 34,
                                mass: 0.7,
                              }
                        }
                      />
                    )}
                    <span className="relative z-10">{cat.name}</span>
                  </a>
                );
              })}
            </nav>
          )}
        </div>

        {/* Menu List */}
        {isLoading && (
          <div className="mt-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="hairline-card h-28 animate-pulse bg-[var(--stone-tint)]/60"
              />
            ))}
          </div>
        )}

        {isError && (
          <div className="mt-6 border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] p-4 text-sm">
            Không tải được thực đơn từ máy chủ. Vui lòng thử lại sau.
          </div>
        )}

        {!isLoading && !isError && filteredCategories.length === 0 && (
          <div className="mt-8 border border-[var(--hairline)] p-6 text-center text-sm text-[var(--slate-muted)]">
            Không tìm thấy món phù hợp với từ khóa "{searchQuery}".
          </div>
        )}

        <div className="mt-6 space-y-10">
          {filteredCategories.map((cat) => (
            <section
              key={cat.id}
              id={cat.code}
              className="scroll-mt-44 space-y-3"
            >
              <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
                <h2 className="font-display text-xl font-bold">{cat.name}</h2>
                <span className="text-xs text-[var(--slate-muted)]">
                  {cat.products.length} món
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                {cat.products.map((prod) => {
                  const basePrice = prod.variants[0]?.basePriceVnd ?? 0;
                  return (
                    <article
                      key={prod.id}
                      data-testid={`product-card-${prod.code}`}
                      className={`hairline-card group flex flex-col justify-between gap-4 p-4 ${
                        prod.temporarilyUnavailable ? "opacity-65" : ""
                      }`}
                    >
                      <div>
                        <ProductImage
                          imageKey={prod.imageKey}
                          name={prod.name}
                          className="mb-3 aspect-[4/3] w-full overflow-hidden border border-[var(--hairline)]"
                          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-base font-bold">
                            {prod.name}
                          </h3>
                          <span className="shrink-0 tabular-nums text-sm font-bold">
                            {formatVnd(basePrice)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--slate-muted)]">
                          {prod.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3">
                        <span className="text-[11px] font-medium text-[var(--slate-muted)]">
                          {prod.isConfigurable
                            ? `${prod.variants.length} kích cỡ · Tùy chỉnh`
                            : (prod.variants[0]?.label ?? "Đóng chai")}
                        </span>

                        {prod.temporarilyUnavailable ? (
                          <span className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)]">
                            Tạm hết
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(prod)}
                            className="inline-flex items-center gap-1.5 bg-[var(--ink)] px-3 py-1.5 text-xs font-semibold text-[var(--cream)] hover:opacity-90"
                          >
                            {prod.isConfigurable && (
                              <SlidersHorizontal className="h-3 w-3 text-[var(--coral)]" />
                            )}
                            <span>
                              {prod.isConfigurable ? "Chọn món" : "+ Thêm nhanh"}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>

      <AnimatePresence>
        {customizingProduct && (
          <DrinkCustomizerSheet
            key={customizingProduct.id}
            product={customizingProduct}
            onClose={closeCustomizer}
            onConfirm={(item) => cart.addItem(item)}
          />
        )}
      </AnimatePresence>

      <QuickCartBar
        items={cart.items}
        totalCount={cart.totalCount}
        totalVnd={cart.totalVnd}
        onUpdateQty={cart.updateQuantity}
        onClear={cart.clearCart}
      />
    </div>
  );
}
