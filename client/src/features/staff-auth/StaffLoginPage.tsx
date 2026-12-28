import type { StaffMeResponse } from "@elixir/contracts";
import { Boxes, Coffee, CreditCard, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ApiClientError, apiFetch, setCsrfToken } from "../../lib/api";

const OPS_ROLES = [
  { icon: CreditCard, label: "Thu ngân", desc: "POS đa tab, bàn & QR, ca tiền" },
  { icon: Coffee, label: "Pha chế", desc: "Hàng đợi KDS từng ly thời gian thực" },
  { icon: Boxes, label: "Kho FEFO", desc: "Nhập lô, sơ chế, hủy & kiểm kê" },
  { icon: ShieldCheck, label: "Quản lý / Chủ quán", desc: "Báo cáo COGS, phê duyệt & nhân sự" },
];

export function StaffLoginPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<StaffMeResponse>("/api/v1/staff/auth/me")
      .then((res) => {
        if (!active) return;
        setCsrfToken(res.csrfToken);
        navigate("/staff", { replace: true });
      })
      .catch(() => {
        // Not logged in
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<StaffMeResponse>("/api/v1/staff/auth/login", {
        method: "POST",
        body: JSON.stringify({ login, password }),
      });
      setCsrfToken(res.csrfToken);
      navigate("/staff", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể kết nối máy chủ.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />

      <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 lg:py-14">
        <div className="grid items-stretch gap-6 lg:grid-cols-12">
          {/* Left: Atmospheric operations overview */}
          <section className="relative hidden flex-col justify-between overflow-hidden bg-[#181A17] p-8 text-[#F5F1E8] lg:col-span-6 lg:flex lg:p-10">
            <img
              src="/images/brand/craft-bar.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-22"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#181A17]/92 via-[#181A17]/78 to-[#262018]/92"
            />

            <div className="relative z-10">
              <p className="font-display text-lg font-extrabold tracking-tight">
                ELIXIR <span className="text-[var(--lime)]">OPS</span>
              </p>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight">
                Trung tâm vận hành quầy pha chế
                <span className="text-[var(--coral)]">.</span>
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#E6DFD2]/80">
                Mọi phân hệ POS, KDS, kho FEFO và báo cáo doanh thu được đồng bộ
                theo quyền hạn của từng vai trò.
              </p>
            </div>

            <div className="relative z-10 mt-8 grid gap-3 border-t border-[#F5F1E8]/15 pt-6 sm:grid-cols-2">
              {OPS_ROLES.map((role) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.label}
                    className="border border-[#F5F1E8]/12 bg-[#F5F1E8]/5 p-3.5"
                  >
                    <Icon className="h-4 w-4 text-[var(--lime)]" />
                    <p className="mt-2 text-xs font-bold text-[#F5F1E8]">
                      {role.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#E6DFD2]/72">
                      {role.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Login form */}
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="hairline-card flex flex-col justify-center p-6 sm:p-9 lg:col-span-6"
          >
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              Đăng nhập nhân viên<span className="text-[var(--coral)]">.</span>
            </h1>
            <p className="mt-2 text-xs text-[var(--slate-muted)] sm:text-sm">
              Khu vực dành cho thu ngân, pha chế, phụ trách kho và quản lý chi
              nhánh Elixir.
            </p>

            {errorMessage && (
              <motion.div
                key={errorMessage}
                role="alert"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 0 }}
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, x: [0, -6, 6, -4, 4, 0] }
                }
                transition={{ duration: 0.28 }}
                className="mt-4 border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]"
              >
                {errorMessage}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="staff-login"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="staff-login"
                  name="login"
                  type="text"
                  autoComplete="username"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="vd: cashier, barista, owner"
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="staff-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3.5 py-2.5 pr-11 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Che ký tự" : "Hiển thị ký tự"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--slate-muted)] hover:text-[var(--ink)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-all hover:opacity-90 active:scale-[0.985] disabled:opacity-60"
              >
                {submitting ? "Đang xác thực..." : "Đăng nhập nội bộ →"}
              </button>
            </form>

            <div className="mt-6 border-t border-[var(--hairline)] pt-4 text-xs text-[var(--slate-muted)]">
              <p className="font-semibold text-[var(--ink)]">
                Tài khoản vận hành nội bộ:
              </p>
              <p className="mt-1">
                <code>owner</code> / <code>manager</code> / <code>cashier</code>{" "}
                / <code>barista</code> / <code>inventory</code> · Mật khẩu:{" "}
                <code>ElixirDemo#2026</code>
              </p>
              <Link
                to="/"
                className="mt-3 inline-block font-semibold text-[var(--ink)] hover:underline"
              >
                ← Quay về trang khách hàng
              </Link>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
}
