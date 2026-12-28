import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Heart, History, KeyRound, LogOut, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ProductImage } from "../../components/ProductImage";
import { apiFetch } from "../../lib/api";
import { useCartStore } from "../menu/cartStore";

async function accountFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch<{ data: T }>(path, init);
  return res.data;
}

interface MemberProfile {
  customerId: string;
  displayName: string;
  username: string | null;
  isMember: boolean;
  createdAt: string;
}

interface LoyaltyData {
  balancePoints: number;
  entries: Array<{
    id: string;
    orderId: string | null;
    kind: string;
    signedPoints: number;
    note: string | null;
    createdAt: string;
  }>;
}

interface MemberOrderRow {
  id: string;
  publicCode: string;
  channel: string;
  admissionStatus: string;
  unitCount: number;
  totalNetVnd: string;
  createdAt: string;
  items: Array<{ variantId: string; productName: string; variantName: string }>;
}

interface SavedDrinkRow {
  id: string;
  label: string;
  productId: string;
  productName: string;
  imageKey: string | null;
  variantId: string;
  variantLabel: string;
  basePriceVnd: number;
  optionValueIds: string[];
  optionLabels: string[];
  note: string | null;
  warnings: string[];
  canReorder: boolean;
  createdAt: string;
}

function AccountNav() {
  const items = [
    { to: "/account", label: "Tài khoản", end: true },
    { to: "/account/orders", label: "Lịch sử đơn", end: false },
    { to: "/account/drinks", label: "Đồ uống đã lưu", end: false },
    { to: "/account/points", label: "Điểm thưởng", end: false },
  ];
  return (
    <nav className="mb-6 flex flex-wrap gap-1 border-b border-[var(--hairline)] pb-3">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `px-3 py-1.5 text-xs font-semibold uppercase tracking-wider ${
              isActive
                ? "bg-[var(--ink)] text-[var(--cream)]"
                : "border border-[var(--hairline)] text-[var(--slate-muted)] hover:text-[var(--ink)]"
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AccountLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      accountFetch("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    onSuccess: () => navigate("/account"),
    onError: (err) => setError((err as Error).message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C07 · THÀNH VIÊN ELIXIR
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Đăng nhập<span className="text-[var(--coral)]">.</span>
        </h1>
        <form
          onSubmit={onSubmit}
          className="mt-6 space-y-4 border border-[var(--hairline)] bg-[var(--cream)] p-6"
        >
          {error && (
            <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3 py-2 text-xs text-[var(--ink)]">
              {error}
            </p>
          )}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Tên đăng nhập
            </label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Mật khẩu
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-[var(--cream)]"
          >
            {mutation.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
          <div className="flex justify-between pt-2 text-xs">
            <Link to="/account/register" className="underline">
              Đăng ký tài khoản mới
            </Link>
            <Link to="/account/recover" className="underline">
              Quên mật khẩu?
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}

export function AccountRegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      accountFetch<{ recoveryCode: string }>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({ displayName, username, password }),
      }),
    onSuccess: (res) => setRecoveryCode(res.recoveryCode),
    onError: (err) => setError((err as Error).message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C08 · ĐĂNG KÝ THÀNH VIÊN
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Tạo tài khoản<span className="text-[var(--coral)]">.</span>
        </h1>

        {recoveryCode ? (
          <div className="mt-6 space-y-4 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/50 p-6">
            <p className="text-sm font-semibold">
              Lưu lại mã khôi phục một lần của bạn:
            </p>
            <code className="block border border-[var(--ink)] bg-[var(--cream)] p-3 text-center font-mono text-base font-bold">
              {recoveryCode}
            </code>
            <p className="text-xs text-[var(--slate-muted)]">
              Mã này chỉ hiển thị duy nhất một lần và dùng khi bạn cần đặt lại
              mật khẩu.
            </p>
            <button
              type="button"
              onClick={() => navigate("/account")}
              className="w-full bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-[var(--cream)]"
            >
              Vào trang tài khoản
            </button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mt-6 space-y-4 border border-[var(--hairline)] p-6"
          >
            {error && (
              <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3 py-2 text-xs">
                {error}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Họ tên hiển thị
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Tên đăng nhập
              </label>
              <input
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Mật khẩu (tối thiểu 12 ký tự)
              </label>
              <input
                required
                minLength={12}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-[var(--cream)]"
            >
              {mutation.isPending ? "Đang tạo..." : "Đăng ký"}
            </button>
            <p className="text-center text-xs">
              Đã có tài khoản?{" "}
              <Link to="/account/login" className="underline">
                Đăng nhập
              </Link>
            </p>
          </form>
        )}
      </main>
    </div>
  );
}

export function AccountRecoverPage() {
  const [username, setUsername] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      accountFetch("/api/v1/auth/recover", {
        method: "POST",
        body: JSON.stringify({ username, recoveryCode, newPassword }),
      }),
    onSuccess: () => setDone(true),
    onError: (err) => setError((err as Error).message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C09 · KHÔI PHỤC TÀI KHOẢN
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Đặt lại mật khẩu<span className="text-[var(--coral)]">.</span>
        </h1>
        {done ? (
          <div className="mt-6 space-y-4 border border-[var(--hairline-strong)] p-6 text-sm">
            <p>Mật khẩu đã được đặt lại thành công.</p>
            <Link
              to="/account/login"
              className="block w-full bg-[var(--ink)] py-2.5 text-center font-semibold text-[var(--cream)]"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mt-6 space-y-4 border border-[var(--hairline)] p-6"
          >
            {error && (
              <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3 py-2 text-xs">
                {error}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Tên đăng nhập
              </label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Mã khôi phục (1 lần)
              </label>
              <input
                required
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Mật khẩu mới (tối thiểu 12 ký tự)
              </label>
              <input
                required
                minLength={12}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-[var(--cream)]"
            >
              Khôi phục tài khoản
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export function AccountProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRecovery, setNewRecovery] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["me-profile"],
    queryFn: () => accountFetch<MemberProfile>("/api/v1/me/profile"),
    retry: false,
  });

  const changePwdMutation = useMutation({
    mutationFn: () =>
      accountFetch("/api/v1/me/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setMsg("Đã cập nhật mật khẩu thành công.");
    },
    onError: (err) => setMsg((err as Error).message),
  });

  const regenMutation = useMutation({
    mutationFn: () =>
      accountFetch<{ recoveryCode: string }>(
        "/api/v1/me/recovery-code/regenerate",
        { method: "POST" },
      ),
    onSuccess: (res) => setNewRecovery(res.recoveryCode),
  });

  const handleLogout = async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    queryClient.clear();
    navigate("/account/login");
  };

  if (profileQuery.isError) {
    return (
      <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
        <ElixirHeader />
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <h1 className="font-display text-2xl font-bold">
            Bạn chưa đăng nhập thành viên
          </h1>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/account/login"
              className="bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)]"
            >
              Đăng nhập
            </Link>
            <Link
              to="/account/register"
              className="border border-[var(--hairline-strong)] px-5 py-2.5 text-sm font-semibold"
            >
              Đăng ký
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C10 · TÀI KHOẢN CÁ NHÂN
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold">
            {profile?.displayName ?? "Thành viên"}
            <span className="text-[var(--coral)]">.</span>
          </h1>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 border border-[var(--hairline-strong)] px-3 py-1.5 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5" /> Đăng xuất
          </button>
        </div>

        <AccountNav />

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            to="/account/orders"
            className="border border-[var(--hairline)] p-4 hover:bg-[var(--stone-tint)]/40"
          >
            <History className="h-5 w-5 text-[var(--coral)]" />
            <p className="mt-2 font-semibold">Lịch sử mua hàng</p>
            <p className="text-xs text-[var(--slate-muted)]">
              Xem lại đơn và đặt lại nhanh
            </p>
          </Link>
          <Link
            to="/account/drinks"
            className="border border-[var(--hairline)] p-4 hover:bg-[var(--stone-tint)]/40"
          >
            <Heart className="h-5 w-5 text-[var(--coral)]" />
            <p className="mt-2 font-semibold">Đồ uống đã lưu</p>
            <p className="text-xs text-[var(--slate-muted)]">
              Công thức yêu thích của riêng bạn
            </p>
          </Link>
          <Link
            to="/account/points"
            className="border border-[var(--hairline)] p-4 hover:bg-[var(--stone-tint)]/40"
          >
            <Award className="h-5 w-5 text-[var(--coral)]" />
            <p className="mt-2 font-semibold">Điểm thưởng</p>
            <p className="text-xs text-[var(--slate-muted)]">
              Theo dõi sổ điểm minh bạch
            </p>
          </Link>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMsg(null);
              changePwdMutation.mutate();
            }}
            className="space-y-3 border border-[var(--hairline)] p-5"
          >
            <h2 className="font-display text-lg font-bold">Đổi mật khẩu</h2>
            {msg && <p className="text-xs text-[var(--coral)]">{msg}</p>}
            <input
              type="password"
              required
              placeholder="Mật khẩu hiện tại"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={12}
              placeholder="Mật khẩu mới (>= 12 ký tự)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--cream)]"
            >
              Cập nhật mật khẩu
            </button>
          </form>

          <div className="space-y-3 border border-[var(--hairline)] p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold">
              <KeyRound className="h-4 w-4 text-[var(--coral)]" /> Mã khôi phục
            </h2>
            <p className="text-xs text-[var(--slate-muted)]">
              Tạo mã khôi phục mới sẽ vô hiệu hóa mã cũ ngay lập tức.
            </p>
            {newRecovery && (
              <code className="block border border-[var(--ink)] bg-[var(--stone-tint)] p-2.5 text-center font-mono text-sm font-bold">
                {newRecovery}
              </code>
            )}
            <button
              type="button"
              onClick={() => regenMutation.mutate()}
              className="border border-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider"
            >
              Tạo lại mã khôi phục
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export function AccountOrdersPage() {
  const { data } = useQuery({
    queryKey: ["me-orders"],
    queryFn: () => accountFetch<MemberOrderRow[]>("/api/v1/me/orders"),
  });

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C11 · LỊCH SỬ MUA HÀNG
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Đơn hàng của bạn<span className="text-[var(--coral)]">.</span>
        </h1>
        <AccountNav />
        <div className="space-y-3">
          {(data ?? []).length === 0 ? (
            <p className="border border-[var(--hairline)] p-6 text-sm text-[var(--slate-muted)]">
              Chưa có đơn hàng nào gắn với tài khoản này.
            </p>
          ) : (
            (data ?? []).map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--hairline)] p-4"
              >
                <div>
                  <p className="font-mono text-sm font-bold">{o.publicCode}</p>
                  <p className="text-xs text-[var(--slate-muted)]">
                    {o.channel} · {o.unitCount} ly ·{" "}
                    {new Date(o.createdAt).toLocaleString("vi-VN")}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-semibold tabular-nums">
                    {formatVnd(o.totalNetVnd)}
                  </span>
                  <Link
                    to={`/orders/${o.id}`}
                    className="border border-[var(--ink)] px-3 py-1.5 text-xs font-semibold"
                  >
                    Chi tiết
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

export function AccountDrinksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addItem } = useCartStore();
  const { data } = useQuery({
    queryKey: ["me-saved-drinks"],
    queryFn: () => accountFetch<SavedDrinkRow[]>("/api/v1/me/saved-drinks"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      accountFetch(`/api/v1/me/saved-drinks/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["me-saved-drinks"] }),
  });

  const handleReorder = (d: SavedDrinkRow) => {
    addItem({
      productId: d.productId,
      productCode: d.productId.slice(0, 8),
      productName: d.productName,
      variantId: d.variantId,
      variantLabel: d.variantLabel,
      unitPriceVnd: d.basePriceVnd,
      quantity: 1,
      selectedOptions: d.optionValueIds.map((valueId, idx) => ({
        groupName: "Tùy chọn",
        valueId,
        valueName: d.optionLabels[idx] ?? "Tùy chọn",
        extraPriceVnd: 0,
      })),
      imageKey: d.imageKey,
    });
    navigate("/cart");
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C12 · ĐỒ UỐNG ĐÃ LƯU
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Món yêu thích<span className="text-[var(--coral)]">.</span>
        </h1>
        <AccountNav />
        <div className="grid gap-4 sm:grid-cols-2">
          {(data ?? []).length === 0 ? (
            <p className="col-span-full border border-[var(--hairline)] p-6 text-sm text-[var(--slate-muted)]">
              Chưa có đồ uống nào được lưu. Mở menu để chọn món yêu thích.
            </p>
          ) : (
            (data ?? []).map((d) => (
              <div
                key={d.id}
                className="flex gap-3 border border-[var(--hairline)] p-4"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden border border-[var(--hairline)]">
                  <ProductImage
                    imageKey={d.imageKey}
                    name={d.productName}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{d.label}</p>
                  <p className="text-xs text-[var(--slate-muted)]">
                    {d.productName} · {d.variantLabel}
                  </p>
                  {d.warnings.map((w) => (
                    <p key={w} className="mt-1 text-xs text-[var(--coral)]">
                      {w}
                    </p>
                  ))}
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={!d.canReorder}
                      onClick={() => handleReorder(d)}
                      className="bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[var(--cream)] disabled:opacity-40"
                    >
                      Đặt lại
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(d.id)}
                      className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] px-2.5 py-1 text-xs"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

export function AccountPointsPage() {
  const { data } = useQuery({
    queryKey: ["me-loyalty"],
    queryFn: () => accountFetch<LoyaltyData>("/api/v1/me/loyalty"),
  });

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--slate-muted)]">
          C13 · ĐIỂM THƯỞNG
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">
          Sổ điểm Elixir<span className="text-[var(--coral)]">.</span>
        </h1>
        <AccountNav />
        <div className="mb-6 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 p-6">
          <p className="text-xs uppercase tracking-wider text-[var(--slate-muted)]">
            Số dư hiện tại
          </p>
          <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">
            {data?.balancePoints ?? 0} điểm
          </p>
        </div>
        <div className="overflow-x-auto border border-[var(--hairline)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2.5">Loại</th>
                <th className="px-4 py-2.5">Điểm</th>
                <th className="px-4 py-2.5">Ghi chú</th>
                <th className="px-4 py-2.5">Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {(data?.entries ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-6 text-center text-xs text-[var(--slate-muted)]"
                  >
                    Chưa có giao dịch điểm nào.
                  </td>
                </tr>
              ) : (
                (data?.entries ?? []).map((e) => (
                  <tr key={e.id} className="border-b border-[var(--hairline)]">
                    <td className="px-4 py-2.5 font-mono text-xs">{e.kind}</td>
                    <td className="px-4 py-2.5 font-bold tabular-nums">
                      {e.signedPoints > 0 ? `+${e.signedPoints}` : e.signedPoints}
                    </td>
                    <td className="px-4 py-2.5 text-xs">{e.note ?? "—"}</td>
                    <td className="px-4 py-2.5 text-xs text-[var(--slate-muted)]">
                      {new Date(e.createdAt).toLocaleString("vi-VN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
