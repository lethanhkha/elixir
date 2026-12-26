import type { LoyaltySummary, MemberAuthResponse } from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, LogOut } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";

export function MemberPortalPage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"REGISTER" | "LOGIN">("REGISTER");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loyaltyQuery = useQuery({
    queryKey: ["member-loyalty"],
    retry: false,
    queryFn: async () => {
      const res = await fetch("/api/v1/me/loyalty", { credentials: "include" });
      if (!res.ok) throw new Error("NOT_LOGGED_IN");
      const json = (await res.json()) as { data: LoyaltySummary };
      return json.data;
    },
  });

  const authMutation = useMutation({
    mutationFn: async () => {
      const url =
        mode === "REGISTER" ? "/api/v1/auth/register" : "/api/v1/auth/login";
      const body =
        mode === "REGISTER"
          ? { username, password, displayName }
          : { username, password };
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const payload = (await res.json().catch(() => null)) as
        | { data: MemberAuthResponse }
        | { error: { message: string } }
        | null;
      if (!res.ok) {
        throw new Error(
          payload && "error" in payload
            ? payload.error.message
            : "Xác thực thất bại.",
        );
      }
      return (payload as { data: MemberAuthResponse }).data;
    },
    onSuccess: (data) => {
      setErrorMsg(null);
      if (data.recoveryCode) setRecoveryCode(data.recoveryCode);
      void queryClient.invalidateQueries({ queryKey: ["member-loyalty"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setRecoveryCode(null);
    queryClient.removeQueries({ queryKey: ["member-loyalty"] });
    void queryClient.invalidateQueries({ queryKey: ["member-loyalty"] });
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-xl px-4 py-10">
        {recoveryCode && (
          <div
            data-testid="member-recovery-code"
            className="mb-6 border-2 border-[var(--ink)] bg-amber-50 p-4 text-xs text-amber-950"
          >
            <p className="font-bold uppercase">
              Mã khôi phục (chỉ hiển thị 1 lần duy nhất)
            </p>
            <p className="mt-1 font-mono text-base font-bold">{recoveryCode}</p>
            <p className="mt-1">
              Vui lòng lưu lại mã này. Hệ thống chỉ lưu bản băm bảo mật.
            </p>
          </div>
        )}

        {loyaltyQuery.data ? (
          <div className="space-y-6 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs uppercase text-[var(--slate-muted)]">
                  Thành viên Elixir
                </p>
                <h1 className="font-display text-2xl font-bold">
                  {loyaltyQuery.data.displayName}
                </h1>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-3 py-1.5 text-xs font-bold"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>

            <div className="flex items-center gap-3 bg-[var(--ink)] p-5 text-[var(--cream)]">
              <Award className="h-8 w-8 text-[var(--lime)]" />
              <div>
                <p className="text-xs text-[var(--cream)]/75">Điểm tích lũy</p>
                <p
                  data-testid="member-points"
                  className="font-mono text-2xl font-bold text-[var(--lime)]"
                >
                  {loyaltyQuery.data.balancePoints} điểm
                </p>
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                Lịch sử tích điểm (1 điểm / 10.000đ khi giao ly)
              </h2>
              {loyaltyQuery.data.entries.length === 0 ? (
                <p className="text-xs text-[var(--slate-muted)]">
                  Chưa có giao dịch điểm nào.
                </p>
              ) : (
                <div className="divide-y divide-[var(--hairline)] text-xs">
                  {loyaltyQuery.data.entries.map((e) => (
                    <div key={e.id} className="flex justify-between py-2">
                      <span>{e.note ?? e.kind}</span>
                      <span className="font-mono font-bold">
                        {e.signedPoints > 0 ? `+${e.signedPoints}` : e.signedPoints}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/menu"
              className="block bg-[var(--lime)] px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
            >
              Đặt món tích điểm →
            </Link>
          </div>
        ) : (
          <div className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-6">
            <div className="mb-5 grid grid-cols-2 border border-[var(--hairline-strong)] text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setMode("REGISTER");
                  setErrorMsg(null);
                }}
                className={`py-2.5 ${mode === "REGISTER" ? "bg-[var(--ink)] text-[var(--lime)]" : ""}`}
              >
                Đăng ký thành viên
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("LOGIN");
                  setErrorMsg(null);
                }}
                className={`py-2.5 ${mode === "LOGIN" ? "bg-[var(--ink)] text-[var(--lime)]" : ""}`}
              >
                Đăng nhập
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                authMutation.mutate();
              }}
              className="space-y-4"
            >
              {mode === "REGISTER" && (
                <div>
                  <label
                    htmlFor="member-display"
                    className="mb-1 block text-xs font-semibold uppercase text-[var(--slate-muted)]"
                  >
                    Tên hiển thị
                  </label>
                  <input
                    id="member-display"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Nguyễn Minh Anh"
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="member-username"
                  className="mb-1 block text-xs font-semibold uppercase text-[var(--slate-muted)]"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="member-username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="member-password"
                  className="mb-1 block text-xs font-semibold uppercase text-[var(--slate-muted)]"
                >
                  Mật khẩu (tối thiểu 12 ký tự)
                </label>
                <input
                  id="member-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={authMutation.isPending}
                className="w-full bg-[var(--ink)] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-50"
              >
                {mode === "REGISTER" ? "Tạo tài khoản thành viên" : "Đăng nhập"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
