import type { ShiftSummary, StaffMeResponse } from "@elixir/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { apiFetch, setCsrfToken } from "../../lib/api";
import { fetchStaffMe, staffFetch } from "../../lib/staffApi";

interface StaffShellProps {
  title: string;
  children: (ctx: {
    me: StaffMeResponse;
    activeShift: ShiftSummary | null;
  }) => ReactNode;
}

export function StaffShell({ title, children }: StaffShellProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ["staff-me"],
    queryFn: fetchStaffMe,
    retry: false,
  });

  const shiftQuery = useQuery({
    queryKey: ["active-shift"],
    enabled: Boolean(meQuery.data),
    refetchInterval: 10_000,
    queryFn: () => staffFetch<ShiftSummary | null>("/api/v1/shifts/active"),
  });

  useEffect(() => {
    if (meQuery.isError) {
      navigate("/staff/login", { replace: true });
    }
  }, [meQuery.isError, navigate]);

  const handleLogout = async () => {
    try {
      await apiFetch("/api/v1/staff/auth/logout", { method: "POST" });
    } finally {
      setCsrfToken(null);
      queryClient.clear();
      navigate("/staff/login", { replace: true });
    }
  };

  if (meQuery.isLoading || !meQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] text-sm text-[var(--slate-muted)]">
        Đang xác thực phiên làm việc...
      </div>
    );
  }

  const me = meQuery.data;
  const activeShift = shiftQuery.data ?? null;

  const navItems = [
    { to: "/staff", label: "Tổng quan", end: true },
    { to: "/staff/pos", label: "POS", end: false },
    { to: "/staff/orders", label: "Đơn hàng", end: false },
    { to: "/staff/kds", label: "KDS Pha chế", end: false },
    { to: "/staff/tables", label: "Bàn QR", end: false },
    { to: "/staff/shifts", label: "Ca làm việc", end: false },
    { to: "/staff/payments", label: "Thanh toán", end: false },
    { to: "/staff/approvals", label: "Phê duyệt", end: false },
    { to: "/staff/catalog", label: "Menu", end: false },
    { to: "/staff/inventory", label: "Kho FEFO", end: false },
    { to: "/staff/inventory/items", label: "Nguyên liệu", end: false },
    { to: "/staff/suppliers", label: "Nhà cung cấp", end: false },
    { to: "/staff/promotions", label: "Khuyến mãi", end: false },
    { to: "/staff/reports", label: "Báo cáo", end: false },
  ];

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--hairline-strong)] bg-[var(--ink)] text-[var(--cream)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-5">
            <Link
              to="/staff"
              className="font-display text-base font-extrabold tracking-tight"
            >
              ELIXIR <span className="text-[var(--lime)]">OPS</span>
            </Link>
            <nav className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                      isActive
                        ? "bg-[var(--lime)] text-[var(--ink)]"
                        : "text-[var(--cream)]/80 hover:bg-[var(--cream)]/10"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <Link
              to="/staff/shifts"
              className="inline-flex items-center gap-2 border border-[var(--cream)]/20 px-2.5 py-1"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  activeShift ? "bg-[#D8E84F]" : "bg-stone-500"
                }`}
              />
              <span>
                {activeShift ? `Ca mở · ${activeShift.registerCode}` : "Chưa mở ca"}
              </span>
            </Link>

            <span className="hidden font-semibold sm:inline">
              {me.user.displayName}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 border border-[var(--cream)]/25 px-2.5 py-1 text-xs font-semibold hover:bg-[var(--cream)]/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
          <h1 className="font-display text-xl font-bold">{title}</h1>
          <span className="font-mono text-xs text-[var(--slate-muted)]">
            Vai trò: {me.user.roles.join(", ")}
          </span>
        </div>

        {children({ me, activeShift })}
      </main>
    </div>
  );
}
