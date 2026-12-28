import type { ShiftSummary, StaffMeResponse } from "@elixir/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { Link, NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiFetch, setCsrfToken } from "../../lib/api";
import { fetchStaffMe, staffFetch } from "../../lib/staffApi";

interface StaffShellProps {
  title: string;
  allowedRoles?: string[];
  children: (ctx: {
    me: StaffMeResponse;
    activeShift: ShiftSummary | null;
  }) => ReactNode;
}

interface NavDef {
  to: string;
  label: string;
  end: boolean;
  roles: string[];
}

const ALL_NAV_ITEMS: NavDef[] = [
  {
    to: "/staff",
    label: "Tổng quan",
    end: true,
    roles: ["OWNER", "MANAGER", "CASHIER", "BARISTA", "INVENTORY"],
  },
  {
    to: "/staff/pos",
    label: "POS",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/orders",
    label: "Đơn hàng",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/kds",
    label: "KDS",
    end: false,
    roles: ["OWNER", "MANAGER", "BARISTA"],
  },
  {
    to: "/staff/tables",
    label: "Bàn QR",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/payments",
    label: "Thanh toán",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/shifts",
    label: "Ca làm",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/approvals",
    label: "Phê duyệt",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/catalog",
    label: "Menu",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/inventory",
    label: "Kho",
    end: false,
    roles: ["OWNER", "MANAGER", "INVENTORY"],
  },
  {
    to: "/staff/customers",
    label: "Thành viên",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/promotions",
    label: "Khuyến mãi",
    end: false,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/reports/sales",
    label: "Báo cáo",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/team",
    label: "Nhân sự",
    end: false,
    roles: ["OWNER"],
  },
  {
    to: "/staff/audit",
    label: "Nhật ký",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/settings",
    label: "Cấu hình",
    end: false,
    roles: ["OWNER", "MANAGER"],
  },
];

export function StaffShell({ title, allowedRoles, children }: StaffShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion() ?? false;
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
  const userRoles = me.user.roles;

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !userRoles.some((r) => allowedRoles.includes(r))
  ) {
    return <Navigate to="/403" replace />;
  }

  const activeShift = shiftQuery.data ?? null;
  const navItems = ALL_NAV_ITEMS.filter((item) =>
    item.roles.some((r) => (userRoles as string[]).includes(r)),
  );

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--hairline-strong)] bg-[var(--ink)] text-[var(--cream)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/staff"
              className="font-display text-base font-extrabold tracking-tight"
            >
              ELIXIR <span className="text-[var(--lime)]">OPS</span>
            </Link>
            <nav className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const isActive = item.end
                  ? location.pathname === item.to
                  : location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={`relative px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      isActive
                        ? "text-[var(--ink)]"
                        : "text-[var(--cream)]/80 hover:bg-[var(--cream)]/10"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="staff-nav-active"
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.2,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="absolute inset-0 bg-[var(--lime)]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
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
                {activeShift
                  ? `Ca mở · ${activeShift.registerCode}`
                  : "Chưa mở ca"}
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

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
          <h1 className="font-display text-xl font-bold">{title}</h1>
          <span className="font-mono text-xs text-[var(--slate-muted)]">
            Vai trò: {userRoles.join(", ")}
          </span>
        </div>

        <motion.div
          key={location.pathname}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.18,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          {children({ me, activeShift })}
        </motion.div>
      </main>
    </div>
  );
}
