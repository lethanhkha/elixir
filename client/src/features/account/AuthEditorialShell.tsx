import { Award, Heart, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { MemberPassCard } from "./MemberPassCard";

export interface AuthEditorialShellProps {
  mode: "login" | "register" | "recover";
  title: string;
  subtitle: string;
  previewName?: string;
  previewUsername?: string;
  drinkImage?: string;
  drinkAlt?: string;
  children: ReactNode;
}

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
  drinkImage = "/images/hero-3d/espresso.png",
  drinkAlt = "Ly đồ uống thủ công Elixir",
  children,
}: AuthEditorialShellProps) {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left column: Atmospheric bar counter & live interactive pass preview */}
        <section
          aria-label="Không gian thành viên Elixir Flavor Club"
          className="relative flex flex-col justify-between overflow-hidden bg-[#181A17] p-6 text-[#F5F1E8] sm:p-8 lg:col-span-7 lg:p-11"
        >
          {/* Real studio bar background with warm dark scrim for guaranteed readability */}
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

          <div className="relative z-10 max-w-lg">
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
          </div>

          {/* Centerpiece: Interactive Member Pass + real cutout drink */}
          <div className="relative z-10 my-8 flex items-center lg:my-10">
            <div className="w-full max-w-md">
              <MemberPassCard
                displayName={previewName}
                username={previewUsername}
                points={mode === "register" ? 0 : 85}
                previewMode={mode === "register"}
              />
            </div>

            <img
              src={drinkImage}
              alt={drinkAlt}
              className="pointer-events-none -ml-10 hidden h-72 w-auto shrink-0 select-none object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.45)] sm:block lg:h-80 xl:-ml-6 xl:h-[22rem]"
            />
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
                className={`-mb-px border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  mode === "login"
                    ? "border-[var(--ink)] text-[var(--ink)]"
                    : "border-transparent text-[var(--slate-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Đăng nhập
              </Link>
              <Link
                to="/account/register"
                role="tab"
                aria-selected={mode === "register"}
                className={`-mb-px border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  mode === "register"
                    ? "border-[var(--ink)] text-[var(--ink)]"
                    : "border-transparent text-[var(--slate-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Đăng ký thành viên
              </Link>
            </div>
          )}

          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              {title}
              <span className="text-[var(--coral)]">.</span>
            </h1>
            <p className="mt-2 text-sm text-[var(--slate-muted)]">{subtitle}</p>
          </div>

          <div className="mt-7">{children}</div>
        </section>
      </div>
    </main>
  );
}
