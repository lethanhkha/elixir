import { Award, Heart, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type PointerEvent, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";
import { MemberPassCard } from "./MemberPassCard";

export interface AuthEditorialShellProps {
  mode: "login" | "register" | "recover";
  title: string;
  subtitle: string;
  previewName?: string;
  previewUsername?: string;
  readyHighlight?: boolean;
  drinkImage?: string;
  drinkAlt?: string;
  children: ReactNode;
}

const ARRIVAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const PERKS = [
  {
    icon: Award,
    title: "1 điểm / 10.000đ",
    body: "Tự động cộng điểm khi hoàn tất giao ly tại quầy hoặc đặt trước.",
  },
  {
    icon: Heart,
    title: "Tủ công thức riêng",
    body: "Lưu sẵn mức đường, lượng đá và topping bạn thích để đặt lại ngay.",
  },
  {
    icon: Sparkles,
    title: "Đặc quyền thành viên",
    body: "Theo dõi lịch sử đơn hàng và tích lũy hạng thẻ minh bạch.",
  },
];

export function AuthEditorialShell({
  mode,
  title,
  subtitle,
  previewName = "",
  previewUsername = "",
  readyHighlight = false,
  drinkImage = "/images/hero-3d/espresso.png",
  drinkAlt = "Ly đồ uống thủ công Elixir",
  children,
}: AuthEditorialShellProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const onCounterMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  };

  const onCounterLeave = () => setParallax({ x: 0, y: 0 });

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left column: Atmospheric bar counter & dual-plane parallax pass + drink */}
        <section
          aria-label="Không gian thành viên Elixir Flavor Club"
          onPointerMove={onCounterMove}
          onPointerLeave={onCounterLeave}
          className="relative flex flex-col justify-between overflow-hidden bg-[#181A17] p-6 text-[#F5F1E8] sm:p-8 lg:col-span-7 lg:p-11"
        >
          <img
            src="/images/brand/craft-bar.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#181A17]/90 via-[#181A17]/75 to-[#2A2018]/90"
          />

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: ARRIVAL_EASE }}
            className="relative z-10 max-w-lg"
          >
            <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#F5F1E8] sm:text-3xl lg:text-4xl">
              {mode === "register"
                ? "Sở hữu thẻ vị riêng của bạn"
                : mode === "recover"
                  ? "Khôi phục quyền truy cập an toàn"
                  : "Trở lại quầy pha chế Elixir"}
              <span className="text-[var(--coral)]">.</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#E6DFD2]/80 sm:text-[15px]">
              {mode === "register"
                ? "Tên hiển thị của bạn sẽ xuất hiện ngay trên thẻ thành viên khi bạn nhập ở khung bên phải."
                : mode === "recover"
                  ? "Sử dụng mã khôi phục một lần được cấp khi đăng ký để đặt lại mật khẩu mới nhanh chóng."
                  : "Đăng nhập để xem sổ điểm tích lũy, đặt lại ly đồ uống yêu thích và theo dõi đơn hàng."}
            </p>
          </motion.div>

          {/* Centerpiece: Dual-plane parallax Member Pass + real cutout drink */}
          <div className="relative z-10 my-8 flex items-center lg:my-10">
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : { x: parallax.x * 6, y: parallax.y * 4 }
              }
              transition={{ type: "spring", stiffness: 160, damping: 24, mass: 0.4 }}
              className="w-full max-w-md"
            >
              <MemberPassCard
                displayName={previewName}
                username={previewUsername}
                points={mode === "register" ? 0 : 85}
                previewMode={mode === "register"}
                readyHighlight={readyHighlight}
              />
            </motion.div>

            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : { x: -parallax.x * 12, y: -parallax.y * 8 }
              }
              transition={{ type: "spring", stiffness: 130, damping: 22, mass: 0.5 }}
              className="-ml-10 hidden shrink-0 sm:block xl:-ml-6"
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={drinkImage}
                  src={drinkImage}
                  alt={drinkAlt}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: 16, scale: 0.96 }
                  }
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: -12, scale: 0.97 }
                  }
                  transition={{ duration: 0.32, ease: ARRIVAL_EASE }}
                  className="pointer-events-none h-72 w-auto select-none object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.45)] lg:h-80 xl:h-[22rem]"
                />
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Bottom perks strip */}
          <div className="relative z-10 grid gap-4 border-t border-[#F5F1E8]/15 pt-6 sm:grid-cols-3">
            {PERKS.map((perk) => {
              const Icon = perk.icon;
              return (
                <div key={perk.title} className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-[#F2D399]">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold tracking-wide text-[#F5F1E8]">
                      {perk.title}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#E6DFD2]/75">
                    {perk.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right column: Clean warm-paper authentication form */}
        <section className="flex flex-col justify-center border border-[var(--hairline)] bg-[var(--cream)] p-6 sm:p-8 lg:col-span-5 lg:p-11">
          {mode !== "recover" && (
            <div
              role="tablist"
              aria-label="Chuyển đổi đăng nhập và đăng ký"
              className="mb-8 flex gap-6 border-b border-[var(--hairline)]"
            >
              <Link
                to="/account/login"
                role="tab"
                aria-selected={mode === "login"}
                className={`relative pb-3 text-sm font-semibold transition-colors ${
                  mode === "login"
                    ? "text-[var(--ink)]"
                    : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Đăng nhập
                {mode === "login" && (
                  <motion.span
                    layoutId="auth-tab-underline"
                    transition={{ duration: 0.28, ease: ARRIVAL_EASE }}
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--ink)]"
                  />
                )}
              </Link>
              <Link
                to="/account/register"
                role="tab"
                aria-selected={mode === "register"}
                className={`relative pb-3 text-sm font-semibold transition-colors ${
                  mode === "register"
                    ? "text-[var(--ink)]"
                    : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Đăng ký thành viên
                {mode === "register" && (
                  <motion.span
                    layoutId="auth-tab-underline"
                    transition={{ duration: 0.28, ease: ARRIVAL_EASE }}
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--ink)]"
                  />
                )}
              </Link>
            </div>
          )}

          <motion.div
            key={mode}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: ARRIVAL_EASE }}
          >
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              {title}
              <span className="text-[var(--coral)]">.</span>
            </h1>
            <p className="mt-2 text-sm text-[var(--slate-muted)]">{subtitle}</p>
          </motion.div>

          <div className="mt-7">{children}</div>
        </section>
      </div>
    </main>
  );
}
