import type { PublicMenuResponse } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Move3d, Pause, Play } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ProductImage } from "../../components/ProductImage";
import { apiFetch } from "../../lib/api";

const ScrollFlight3DStage = lazy(() =>
  import("./ScrollFlight3DStage").then((m) => ({
    default: m.ScrollFlight3DStage,
  })),
);

const TONE_COLOR_MAP: Record<string, string> = {
  mango: "#E3A33E",
  espresso: "#563B2E",
  avocado: "#899D58",
  citrus: "#E88A38",
  botanical: "#5A7A58",
};

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  flavorColor: string;
  flavorName: string;
  badge: string;
  notes: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "mango",
    eyebrow: "TRÀ XOÀI · FLAVOR BURST",
    title: "Bật vị, đổi mood",
    subtitle:
      "Trà nhài ủ lạnh cùng puree xoài cát chín vàng, cân bằng thanh mát giữa ngày.",
    flavorColor: "#E3A33E",
    flavorName: "Mango Amber",
    badge: "Bán chạy · Từ 39.000đ",
    notes: "Puree xoài · Trà nhài · Đá viên trong suốt",
  },
  {
    id: "espresso",
    eyebrow: "CÀ PHÊ SỮA ĐÁ · FLAVOR BURST",
    title: "Đậm cà phê, dịu vị sữa",
    subtitle:
      "Robusta rang mộc chiết xuất chậm hòa cùng sữa đặc béo vừa, gọn gàng tỉnh táo.",
    flavorColor: "#563B2E",
    flavorName: "Roasted Espresso",
    badge: "Đặc trưng · Từ 35.000đ",
    notes: "Robusta rang mộc · Sữa đặc · Đá đập",
  },
  {
    id: "avocado",
    eyebrow: "SINH TỐ BƠ · FLAVOR BURST",
    title: "Mịn bơ, vị quen thuộc",
    subtitle:
      "Bơ sáp Đắk Lắk xay mịn cùng sữa tươi thanh trùng, giữ nguyên độ béo tự nhiên.",
    flavorColor: "#899D58",
    flavorName: "Creamy Avocado",
    badge: "Tươi mỗi ngày · Từ 45.000đ",
    notes: "Bơ sáp · Sữa tươi · Ít ngọt",
  },
];

interface CraftChapter {
  number: string;
  title: string;
  image: string;
  alt: string;
  body: string;
  detail: string;
}

const CRAFT_CHAPTERS: CraftChapter[] = [
  {
    number: "01 / 03",
    title: "Nguyên liệu tuyển chọn",
    image: "/images/brand/craft-ingredients.jpg",
    alt: "Trái cây tươi và nguyên liệu pha chế được tuyển chọn tại Elixir",
    body: "Trà nhài, robusta rang mộc và trái cây theo mùa được chọn lọc mỗi sáng từ nhà vườn quen thuộc, giữ trọn hương vị tự nhiên.",
    detail: "Nguồn gốc rõ ràng · Hương vị nguyên bản",
  },
  {
    number: "02 / 03",
    title: "Sơ chế tươi & FEFO mỗi ngày",
    image: "/images/brand/craft-preparation.jpg",
    alt: "Nhân viên Elixir sơ chế trái cây tươi tại quầy pha chế",
    body: "Trái cây được sơ chế ngay trong ngày, nguyên liệu luân chuyển theo nguyên tắc FEFO để mỗi ly luôn tươi mới và an toàn.",
    detail: "Sơ chế tại quầy · Kiểm soát hạn dùng",
  },
  {
    number: "03 / 03",
    title: "Pha chế chuẩn định lượng",
    image: "/images/brand/craft-bar.jpg",
    alt: "Nhân viên pha chế đồ uống theo công thức chuẩn tại quầy bar Elixir",
    body: "Mỗi ly được pha theo công thức chuẩn, cân định lượng từng thành phần để vị đồng nhất ở mọi lần thưởng thức.",
    detail: "Công thức chuẩn · Phục vụ tận tâm",
  },
];

function HeroArtwork({
  slide,
  reducedMotion,
  flightEnabled,
}: {
  slide: HeroSlide;
  reducedMotion: boolean;
  flightEnabled: boolean;
}) {
  return (
    <div
      data-cup-slot="hero"
      className="relative flex h-[320px] cursor-grab select-none flex-col items-center justify-end border border-[var(--hairline)] bg-[var(--stone-tint)]/35 p-5 active:cursor-grabbing sm:h-[420px]"
      aria-label={`Khu vực tương tác 3D ${slide.flavorName}`}
    >
      <div
        className="pointer-events-none absolute inset-4 border border-[var(--hairline)]"
        aria-hidden="true"
      />
      {reducedMotion ? (
        <div
          className="relative m-auto flex h-44 w-44 items-center justify-center rounded-full border border-[var(--ink)]/20 shadow-none sm:h-52 sm:w-52"
          style={{
            background: `radial-gradient(circle at 32% 28%, #FFFDF8 0%, ${slide.flavorColor} 58%, #232720 140%)`,
          }}
        >
          <span className="relative max-w-[74%] border border-[var(--cream)]/60 bg-[var(--ink)]/85 px-2.5 py-1 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--cream)]">
            {slide.flavorName}
          </span>
        </div>
      ) : (
        <>
          {!flightEnabled && (
            <div className="pointer-events-none flex h-full w-full items-center justify-center">
              <Suspense
                fallback={
                  <div
                    className="h-36 w-36 rounded-full border border-[var(--ink)]/20"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, #FFFDF8 0%, ${slide.flavorColor} 58%, #232720 140%)`,
                    }}
                  />
                }
              >
                <ScrollFlight3DStage
                  flavorColor={slide.flavorColor}
                  flavorName={slide.flavorName}
                  toneId={slide.id}
                  flightEnabled={false}
                />
              </Suspense>
            </div>
          )}
          <div className="pointer-events-none flex items-center gap-2 text-[11px] font-medium text-[var(--slate-muted)]">
            <Move3d className="h-3.5 w-3.5 text-[var(--coral)]" />
            <span>Di chuột hoặc kéo nghiêng 3D · {slide.notes}</span>
          </div>
        </>
      )}
    </div>
  );
}

function CraftChapterRow({
  chapter,
  index,
  reducedMotion,
}: {
  chapter: CraftChapter;
  index: number;
  reducedMotion: boolean;
}) {
  const rowRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: rowRef,
    offset: ["start end", "end start"],
  });
  const imageY = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ["0%", "0%"] : ["-6%", "6%"],
  );

  const copyDelayBase = reducedMotion ? 0 : index * 0.04;

  const reveal = (step: number) => ({
    initial: reducedMotion ? false : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.35 },
    transition: {
      duration: 0.68,
      ease: EDITORIAL_EASE,
      delay: copyDelayBase + step * 0.09,
    },
  });

  return (
    <article
      ref={rowRef}
      data-story-chapter={index + 1}
      className="space-y-4 border-t border-[var(--hairline)] pt-8"
      aria-label={`${chapter.number} ${chapter.title}`}
    >
      <div className="relative overflow-hidden border border-[var(--hairline)] bg-[var(--stone-tint)]">
        <motion.img
          src={chapter.image}
          alt={chapter.alt}
          loading="lazy"
          decoding="async"
          style={{ y: imageY }}
          className="h-60 w-full scale-[1.12] object-cover sm:h-72"
        />
        <span className="pointer-events-none absolute left-4 top-4 border border-[var(--cream)]/60 bg-[var(--ink)]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--cream)]">
          {chapter.number}
        </span>
      </div>

      <div>
        <motion.p {...reveal(0)} className="eyebrow">
          {chapter.number} · ELIXIR CRAFT
        </motion.p>
        <motion.h3
          {...reveal(1)}
          className="mt-2 font-display text-2xl font-extrabold leading-tight text-[var(--ink)] sm:text-3xl"
        >
          {chapter.title}
          <span className="text-[var(--coral)]">.</span>
        </motion.h3>
        <motion.p
          {...reveal(2)}
          className="mt-3 text-[15px] leading-relaxed text-[var(--slate-muted)]"
        >
          {chapter.body}
        </motion.p>
        <motion.p
          {...reveal(3)}
          className="mt-4 inline-flex border border-[var(--hairline)] bg-[var(--stone-tint)]/65 px-3 py-1.5 text-xs font-medium text-[var(--ink)]"
        >
          {chapter.detail}
        </motion.p>
      </div>
    </article>
  );
}

function CraftStorySection({
  reducedMotion,
  activeChapter,
}: {
  reducedMotion: boolean;
  activeChapter: number;
}) {
  const current = CRAFT_CHAPTERS[activeChapter - 1] ?? CRAFT_CHAPTERS[0]!;
  return (
    <section
      aria-label="Câu chuyện pha chế Elixir"
      className="mt-16 scroll-mt-28"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--hairline)] pb-4">
        <div>
          <p className="eyebrow">ELIXIR · CRAFT STORY</p>
          <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Từ nguyên liệu đến ly nước<span className="text-[var(--coral)]">.</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm text-[var(--slate-muted)]">
          Ba chương ngắn về cách Elixir giữ trọn vị tươi ngon trong từng ly phục
          vụ mỗi ngày.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Dedicated Sticky Empty 3D Showcase Pedestal — 0px overlap with text */}
        <div className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
          <div className="flex h-[460px] flex-col justify-between border border-[var(--hairline)] bg-[var(--stone-tint)]/35 p-4">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--slate-muted)]">
              <span>Bệ trưng bày 3D</span>
              <span className="tabular-nums text-[var(--coral)]">
                {current.number}
              </span>
            </div>
            <div
              data-cup-slot="story"
              aria-hidden="true"
              className="pointer-events-none flex-1"
            />
            <div className="border-t border-[var(--hairline)] pt-3">
              <p className="font-display text-sm font-bold text-[var(--ink)]">
                {current.title}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--slate-muted)]">
                {current.detail}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-12 lg:col-span-7">
          {CRAFT_CHAPTERS.map((chapter, index) => (
            <CraftChapterRow
              key={chapter.number}
              chapter={chapter}
              index={index}
              reducedMotion={reducedMotion}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHoverOrFocus, setIsHoverOrFocus] = useState(false);
  const [flightEnabled, setFlightEnabled] = useState(true);
  const [activeChapter, setActiveChapter] = useState(1);
  const [hoveredFlavor, setHoveredFlavor] = useState<{
    color: string;
    name: string;
    tone: string;
    price?: number;
  } | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  const effectivePaused = prefersReducedMotion || isPaused || isHoverOrFocus;

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
    );
  }, []);

  useEffect(() => {
    if (effectivePaused) return;
    const timer = window.setInterval(goNext, 8000);
    return () => window.clearInterval(timer);
  }, [effectivePaused, goNext]);

  const { data: menu, isLoading } = useQuery({
    queryKey: ["public-menu"],
    queryFn: () => apiFetch<PublicMenuResponse>("/api/v1/catalog/menu"),
  });

  const slide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0]!;
  const stageColor = hoveredFlavor?.color ?? slide.flavorColor;
  const stageName = hoveredFlavor?.name ?? slide.flavorName;
  const stageTone = hoveredFlavor?.tone ?? slide.id;

  return (
    <div className="relative min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      {/* Full-viewport fixed Three.js Scroll-Flight 3D Stage (desktop >= 1024px) */}
      {!prefersReducedMotion && flightEnabled && (
        <Suspense fallback={null}>
          <ScrollFlight3DStage
            flavorColor={stageColor}
            flavorName={stageName}
            toneId={stageTone}
            flightEnabled={flightEnabled}
            onActiveChapterChange={setActiveChapter}
          />
        </Suspense>
      )}

      <ElixirHeader />

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:pt-10">
        {/* C01 Single Full-Width Flavor Burst Hero */}
        <section
          ref={heroRef}
          aria-label="Chiến dịch nổi bật Elixir Flavor Burst"
          tabIndex={0}
          onMouseEnter={() => setIsHoverOrFocus(true)}
          onMouseLeave={() => setIsHoverOrFocus(false)}
          onFocusCapture={() => setIsHoverOrFocus(true)}
          onBlurCapture={() => setIsHoverOrFocus(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") goNext();
            if (e.key === "ArrowLeft") goPrev();
          }}
          className="hairline-card relative overflow-hidden p-5 sm:p-8"
        >
          {/* Dynamic ambient color-shifting wash behind the hero */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            aria-hidden="true"
            data-testid="hero-ambient-wash"
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={slide.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.95,
                  ease: "easeOut",
                }}
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(58% 78% at 10% 14%, ${slide.flavorColor}33 0%, ${slide.flavorColor}12 38%, transparent 72%), radial-gradient(52% 72% at 92% 88%, ${slide.flavorColor}2B 0%, ${slide.flavorColor}0D 42%, transparent 74%)`,
                }}
              />
            </AnimatePresence>
          </div>

          <div className="relative z-10">
            <div className="grid items-center gap-8 md:grid-cols-12">
              <div className="md:col-span-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slide.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
                  >
                    <p className="eyebrow mb-3">{slide.eyebrow}</p>
                    <h1 className="font-display text-4xl font-extrabold leading-[1.08] text-[var(--ink)] sm:text-5xl">
                      {slide.title}
                      <span className="text-[var(--coral)]">.</span>
                    </h1>
                    <p className="mt-4 max-w-md text-[15px] text-[var(--slate-muted)]">
                      {slide.subtitle}
                    </p>
                    <div className="mt-5 inline-flex items-center gap-2 border border-[var(--hairline)] bg-[var(--stone-tint)] px-3 py-1 text-xs font-medium">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: slide.flavorColor }}
                      />
                      <span>{slide.badge}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to="/menu"
                    className="inline-flex items-center gap-2 bg-[var(--ink)] px-5 py-3 text-sm font-semibold text-[var(--cream)] no-underline transition-opacity hover:opacity-90"
                  >
                    <span>Đặt món ngay</span>
                    <span className="text-[var(--coral)]" aria-hidden="true">
                      →
                    </span>
                  </Link>
                  <a
                    href="#product-shelves"
                    className="inline-flex items-center gap-2 border border-[var(--hairline)] bg-[var(--cream)] px-5 py-3 text-sm font-medium text-[var(--ink)] no-underline hover:bg-[var(--stone-tint)]"
                  >
                    Xem 5 nhóm đồ uống
                  </a>
                </div>
              </div>

              <div className="md:col-span-6">
                <HeroArtwork
                  slide={slide}
                  reducedMotion={prefersReducedMotion}
                  flightEnabled={flightEnabled}
                />
              </div>
            </div>

            {/* Slide Control Bar per DESIGN.md section 6 */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--hairline)] pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Slide trước"
                  className="inline-flex h-9 w-9 items-center justify-center border border-[var(--hairline)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Slide tiếp theo"
                  className="inline-flex h-9 w-9 items-center justify-center border border-[var(--hairline)] bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <span className="ml-2 tabular-nums text-xs font-semibold text-[var(--slate-muted)]">
                  0{activeIndex + 1} / 0{HERO_SLIDES.length}
                </span>
              </div>

              <div className="flex items-center gap-2" role="tablist" aria-label="Chọn slide">
                {HERO_SLIDES.map((s, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Slide ${idx + 1}: ${s.eyebrow}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-2 transition-all ${
                        isActive
                          ? "w-7 bg-[var(--coral)]"
                          : "w-2 bg-[var(--ink)]/20 hover:bg-[var(--ink)]/40"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {!prefersReducedMotion && (
                  <button
                    type="button"
                    onClick={() => setFlightEnabled((v) => !v)}
                    className="hidden items-center gap-1.5 border border-[var(--hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--stone-tint)] lg:inline-flex"
                  >
                    <Move3d className="h-3.5 w-3.5 text-[var(--coral)]" />
                    <span>
                      {flightEnabled ? "3D bay theo cuộn: Bật" : "3D bay theo cuộn: Tắt"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  disabled={prefersReducedMotion}
                  className="inline-flex items-center gap-1.5 border border-[var(--hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--stone-tint)] disabled:opacity-60"
                >
                  {effectivePaused ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        {prefersReducedMotion ? "Tự chuyển đã tắt" : "Tiếp tục"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Tạm dừng</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Chapter Scroll-Driven Craft Storytelling */}
        <CraftStorySection
          reducedMotion={prefersReducedMotion}
          activeChapter={activeChapter}
        />

        {/* 5 Product Shelves with Sticky 3D Tasting Pedestal */}
        <section id="product-shelves" className="mt-16 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--hairline)] pb-4">
            <div>
              <p className="eyebrow">ELIXIR · PHA CHÚT KHÁC BIỆT</p>
              <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                5 nhóm đồ uống tại quầy<span className="text-[var(--coral)]">.</span>
              </h2>
              <p className="mt-1 text-xs text-[var(--slate-muted)]">
                Di chuột vào từng món để xem ly 3D bên phải đổi vị trực tiếp.
              </p>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)] no-underline hover:underline"
            >
              <span>Mở toàn bộ menu</span>
              <span className="text-[var(--coral)]" aria-hidden="true">
                →
              </span>
            </Link>
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              {isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((k) => (
                    <div
                      key={k}
                      className="hairline-card h-28 animate-pulse bg-[var(--stone-tint)]/50 p-5"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-8">
                  {menu?.categories.map((cat) => (
                    <div key={cat.id} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold">
                          {cat.name}
                        </h3>
                        <Link
                          to={`/menu#${cat.code}`}
                          className="text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)] hover:text-[var(--ink)]"
                        >
                          Xem nhóm →
                        </Link>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {cat.products.map((prod) => {
                          const minPrice = Math.min(
                            ...prod.variants.map((v) => v.basePriceVnd),
                          );
                          return (
                            <Link
                              key={prod.id}
                              to={`/menu?product=${encodeURIComponent(prod.id)}`}
                              onMouseEnter={() =>
                                setHoveredFlavor({
                                  color:
                                    TONE_COLOR_MAP[prod.flavorTone] ?? "#E3A33E",
                                  name: prod.name,
                                  tone: prod.flavorTone,
                                  price: minPrice,
                                })
                              }
                              onMouseLeave={() => setHoveredFlavor(null)}
                              onFocus={() =>
                                setHoveredFlavor({
                                  color:
                                    TONE_COLOR_MAP[prod.flavorTone] ?? "#E3A33E",
                                  name: prod.name,
                                  tone: prod.flavorTone,
                                  price: minPrice,
                                })
                              }
                              onBlur={() => setHoveredFlavor(null)}
                              className="hairline-card group flex items-center justify-between gap-4 p-4 text-[var(--ink)] no-underline transition-colors hover:bg-[var(--stone-tint)]/45"
                            >
                              <ProductImage
                                imageKey={prod.imageKey}
                                name={prod.name}
                                className="h-20 w-20 shrink-0 overflow-hidden border border-[var(--hairline)]"
                                imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-display text-base font-bold">
                                    {prod.name}
                                  </h4>
                                  {prod.temporarilyUnavailable && (
                                    <span className="border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ink)]">
                                      Tạm hết
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-[var(--slate-muted)]">
                                  {prod.description}
                                </p>
                              </div>
                              <span className="shrink-0 tabular-nums text-sm font-bold">
                                {formatVnd(minPrice)}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Dedicated Sticky Empty 3D Tasting Pedestal — 0px overlap with menu cards */}
            <aside className="hidden lg:sticky lg:top-24 lg:col-span-4 lg:block">
              <div className="flex h-[460px] flex-col justify-between border border-[var(--hairline)] bg-[var(--stone-tint)]/35 p-4">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--slate-muted)]">
                  <span>Xem trước hương vị</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stageColor }}
                  />
                </div>
                <div
                  data-cup-slot="shelves"
                  aria-hidden="true"
                  className="pointer-events-none flex-1"
                />
                <div className="flex items-end justify-between border-t border-[var(--hairline)] pt-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-[var(--ink)]">
                      {stageName}
                    </p>
                    <p className="text-[11px] text-[var(--slate-muted)]">
                      Rê chuột vào món để đổi vị
                    </p>
                  </div>
                  {hoveredFlavor?.price !== undefined && (
                    <span className="shrink-0 tabular-nums text-sm font-bold text-[var(--coral)]">
                      {formatVnd(hoveredFlavor.price)}
                    </span>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Finale CTA landing stage for the floating 3D cup */}
        <section
          aria-label="Khám phá thực đơn Elixir"
          className="hairline-card mt-20 grid items-center gap-6 bg-[var(--stone-tint)]/40 p-8 md:grid-cols-12"
        >
          <div className="md:col-span-7">
            <p className="eyebrow">ELIXIR · SẴN SÀNG PHỤC VỤ</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
              Chọn vị của bạn hôm nay<span className="text-[var(--coral)]">.</span>
            </h2>
            <p className="mt-3 max-w-md text-sm text-[var(--slate-muted)]">
              Đặt trước lấy ngay hoặc quét mã QR tại bàn. Tùy chỉnh mức đường,
              đá và topping theo đúng gu của riêng bạn.
            </p>
            <Link
              to="/menu"
              className="mt-6 inline-flex items-center gap-2 bg-[var(--ink)] px-6 py-3 text-sm font-semibold text-[var(--cream)] no-underline transition-opacity hover:opacity-90"
            >
              <span>Khám phá toàn bộ Menu</span>
              <span className="text-[var(--coral)]" aria-hidden="true">
                →
              </span>
            </Link>
          </div>
          <div className="hidden md:col-span-5 lg:block">
            <div
              data-cup-slot="finale"
              aria-hidden="true"
              className="pointer-events-none h-[340px] border border-[var(--hairline)] bg-[var(--cream)]/50"
            />
          </div>
        </section>
      </main>
    </div>
  );
}
