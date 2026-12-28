import type { StaffMeResponse } from "@elixir/contracts";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ApiClientError, apiFetch, setCsrfToken } from "../../lib/api";

export function StaffLoginPage() {
  const navigate = useNavigate();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // If already authenticated, redirect to /staff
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

      <main className="mx-auto max-w-md px-4 py-12">
        <div className="hairline-card p-6 sm:p-8">
          <p className="eyebrow">S01 · CỔNG NỘI BỘ</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">
            Đăng nhập nhân viên<span className="text-[var(--coral)]">.</span>
          </h1>
          <p className="mt-2 text-xs text-[var(--slate-muted)]">
            Khu vực dành cho thu ngân, pha chế, phụ trách kho và quản lý chi nhánh Elixir.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 border border-[var(--coral-wash-border)] bg-[var(--coral-wash-bg)] px-3 py-2.5 text-xs font-medium text-[var(--ink)]"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
                className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mật khẩu
              </label>
              <input
                id="staff-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-3 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Đang xác thực..." : "Đăng nhập nội bộ →"}
            </button>
          </form>

          <div className="mt-6 border-t border-[var(--hairline)] pt-4 text-xs text-[var(--slate-muted)]">
            <p className="font-semibold text-[var(--ink)]">Tài khoản vận hành nội bộ:</p>
            <p className="mt-1">
              <code>owner</code> / <code>manager</code> / <code>cashier</code> /{" "}
              <code>barista</code> / <code>inventory</code> · Mật khẩu:{" "}
              <code>ElixirDemo#2026</code>
            </p>
            <Link
              to="/"
              className="mt-3 inline-block font-semibold text-[var(--ink)] hover:underline"
            >
              ← Quay về trang khách hàng
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
