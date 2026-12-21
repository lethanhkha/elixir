import type { StaffMeResponse } from "@elixir/contracts";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { apiFetch, setCsrfToken } from "../../lib/api";

export function StaffHomePlaceholder() {
  const navigate = useNavigate();
  const [me, setMe] = useState<StaffMeResponse["user"] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<StaffMeResponse>("/api/v1/staff/auth/me")
      .then((res) => {
        if (!active) return;
        setCsrfToken(res.csrfToken);
        setMe(res.user);
      })
      .catch(() => {
        if (!active) return;
        navigate("/staff/login", { replace: true });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await apiFetch("/api/v1/staff/auth/logout", { method: "POST" });
    } finally {
      setCsrfToken(null);
      navigate("/staff/login", { replace: true });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
        <ElixirHeader />
        <main className="mx-auto max-w-4xl px-4 py-12 text-sm text-[var(--slate-muted)]">
          Đang kiểm tra phiên làm việc...
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="hairline-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--lime)]" />
              <p className="eyebrow">S02 · TỔNG QUAN NỘI BỘ (PHIÊN A1)</p>
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold">
              Xin chào, {me?.displayName}
              <span className="text-[var(--coral)]">.</span>
            </h1>
            <p className="mt-1 text-xs text-[var(--slate-muted)]">
              Tài khoản: <strong>{me?.login}</strong> · Vai trò:{" "}
              <strong>{me?.roles.join(", ")}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="border border-[var(--hairline-strong)] bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--cream)] hover:opacity-90"
          >
            Đăng xuất
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="hairline-card p-5">
            <p className="eyebrow">GIAI ĐOẠN TIẾP THEO · A2</p>
            <h2 className="mt-1 font-display text-lg font-bold">
              POS Multi-tab (S03) & KDS (S07)
            </h2>
            <p className="mt-1.5 text-xs text-[var(--slate-muted)]">
              Sẽ được nối trực tiếp ở Giai đoạn 2 (Lát cắt A2) trên cùng phiên xác thực và DB PostgreSQL 16 này.
            </p>
          </div>

          <div className="hairline-card p-5">
            <p className="eyebrow">KHÁCH HÀNG</p>
            <h2 className="mt-1 font-display text-lg font-bold">
              Xem giao diện Menu thực tế
            </h2>
            <p className="mt-1.5 text-xs text-[var(--slate-muted)]">
              Kiểm tra 5 nhóm / 10 món đang phục vụ từ API công khai.
            </p>
            <Link
              to="/menu"
              className="mt-3 inline-block text-xs font-semibold text-[var(--ink)] underline decoration-[var(--coral)] underline-offset-4"
            >
              Mở /menu →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
