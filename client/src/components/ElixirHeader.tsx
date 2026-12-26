import { Link, NavLink } from "react-router-dom";

export function ElixirHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--cream)]/95 backdrop-blur-sm">
      {/* Thin prototype notice strip per DESIGN.md */}
      <div className="border-b border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] px-4 py-1 text-center text-[11px] font-medium text-[var(--ink)]">
        BẢN THỬ NGHIỆM · Dữ liệu demo cục bộ · Đơn giá VND (Asia/Ho_Chi_Minh)
      </div>

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-[var(--ink)] no-underline"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ink)] font-display text-sm font-bold text-[var(--cream)]"
          >
            e
          </span>
          <span className="font-display text-base font-bold tracking-tight">
            Elixir<span className="text-[var(--coral)]">.</span>
          </span>
        </Link>

        <nav aria-label="Điều hướng chính" className="flex items-center gap-5 text-sm font-medium">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `transition-colors ${
                isActive
                  ? "text-[var(--ink)] underline decoration-[var(--coral)] decoration-2 underline-offset-4"
                  : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
              }`
            }
          >
            Trang chủ
          </NavLink>
          <NavLink
            to="/menu"
            className={({ isActive }) =>
              `transition-colors ${
                isActive
                  ? "text-[var(--ink)] underline decoration-[var(--coral)] decoration-2 underline-offset-4"
                  : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
              }`
            }
          >
            Menu
          </NavLink>
          <NavLink
            to="/member"
            className={({ isActive }) =>
              `transition-colors ${
                isActive
                  ? "text-[var(--ink)] underline decoration-[var(--coral)] decoration-2 underline-offset-4"
                  : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
              }`
            }
          >
            Thành viên
          </NavLink>
          <NavLink
            to="/staff/login"
            className={({ isActive }) =>
              `border border-[var(--hairline)] px-2.5 py-1 text-xs uppercase tracking-wider transition-colors ${
                isActive
                  ? "bg-[var(--ink)] text-[var(--cream)]"
                  : "text-[var(--ink)] hover:bg-[var(--stone-tint)]"
              }`
            }
          >
            Nội bộ
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
