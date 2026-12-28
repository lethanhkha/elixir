import { motion, useReducedMotion } from "motion/react";
import { Link, useLocation } from "react-router-dom";

const SUITE_LINKS = [
  { to: "/staff/inventory", label: "Tổng quan kho", end: true },
  { to: "/staff/inventory/receipts", label: "Phiếu nhập" },
  { to: "/staff/inventory/production", label: "Sơ chế" },
  { to: "/staff/inventory/waste", label: "Hủy hàng" },
  { to: "/staff/inventory/counts", label: "Kiểm kê" },
  { to: "/staff/inventory/ledger", label: "Sổ biến động" },
];

export function InventorySuiteNav() {
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion() ?? false;
  return (
    <nav
      aria-label="Phân hệ kho"
      className="flex flex-wrap gap-1.5 border-b border-[var(--hairline-strong)] pb-2"
    >
      {SUITE_LINKS.map((item) => {
        const active = item.end
          ? location.pathname === item.to
          : location.pathname === item.to ||
            location.pathname.startsWith(`${item.to}/`);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`relative border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
              active
                ? "border-[var(--ink)] text-[var(--lime)]"
                : "border-[var(--hairline-strong)] bg-[var(--cream-raised)] text-[var(--ink)] hover:bg-[var(--stone-tint)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="inventory-subnav-active"
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.2,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 bg-[var(--ink)]"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
