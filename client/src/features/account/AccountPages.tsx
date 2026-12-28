import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Eye,
  EyeOff,
  Heart,
  History,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";
import { ProductImage } from "../../components/ProductImage";
import { apiFetch } from "../../lib/api";
import { useCartStore } from "../menu/cartStore";
import { AuthEditorialShell } from "./AuthEditorialShell";
import { MemberPassCard, getMemberTier } from "./MemberPassCard";

const ARRIVAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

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

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Chào buổi sáng";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function formatChannelLabel(channel: string): string {
  if (channel === "DINE_IN" || channel === "QR_TABLE") return "Tại bàn";
  if (channel === "TAKEAWAY" || channel === "PICKUP") return "Mang đi";
  if (channel === "POS") return "Tại quầy";
  return "Trực tuyến";
}

function formatLedgerKind(kind: string): string {
  if (kind === "EARN") return "Tích điểm đơn hàng";
  if (kind === "REDEEM") return "Đổi ưu đãi";
  if (kind === "REVERSAL") return "Điều chỉnh / Hoàn điểm";
  if (kind === "ADJUST") return "Điều chỉnh thủ công";
  return kind;
}

function PasswordStrengthMeter({ value }: { value: string }) {
  const len = value.length;
  const pct = Math.min(100, Math.round((len / 12) * 100));
  const ok = len >= 12;
  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className={ok ? "font-medium text-emerald-700" : "text-[var(--slate-muted)]"}>
          {ok ? "Mật khẩu đạt độ dài an toàn" : "Tối thiểu 12 ký tự để bảo mật tài khoản"}
        </span>
        <span className={`font-mono tabular-nums ${ok ? "font-semibold text-emerald-700" : "text-[var(--slate-muted)]"}`}>
          {len}/12
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden bg-[var(--ink)]/10">
        <div
          className={`h-full transition-all duration-300 ${ok ? "bg-emerald-600" : "bg-[var(--coral)]"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  return (
    <motion.p
      key={message}
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 0 }}
      animate={
        prefersReducedMotion
          ? { opacity: 1 }
          : { opacity: 1, x: [0, -6, 6, -4, 4, 0] }
      }
      transition={{ duration: 0.28, ease: ARRIVAL_EASE }}
      className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]"
    >
      {message}
    </motion.p>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--stone-tint)] active:scale-[0.985]"
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.15 }}
            className="inline-flex items-center gap-1.5 text-emerald-700"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Đã sao chép</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.15 }}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Sao chép mã</span>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

function RecoveryTicket({
  code,
  onContinue,
}: {
  code: string;
  onContinue: () => void;
}) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  return (
    <div className="space-y-5">
      <motion.div
        initial={
          prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, clipPath: "inset(0 0 100% 0)", y: -8 }
        }
        animate={
          prefersReducedMotion
            ? { opacity: 1 }
            : { opacity: 1, clipPath: "inset(0 0 0% 0)", y: 0 }
        }
        transition={{ duration: 0.48, ease: ARRIVAL_EASE }}
        className="relative border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/55 p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--ink)] text-[var(--cream)]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-base font-bold text-[var(--ink)]">
              Mã khôi phục một lần của bạn
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--slate-muted)]">
              Hãy lưu mã này ở nơi an toàn. Mã chỉ hiển thị duy nhất một lần và
              dùng để đặt lại mật khẩu khi cần.
            </p>
          </div>
        </div>

        <div className="my-5 border-y border-dashed border-[var(--hairline-strong)] py-4">
          <code className="block text-center font-mono text-lg font-bold tracking-wider text-[var(--ink)]">
            {code}
          </code>
          <div className="mt-3 flex justify-center">
            <CopyCodeButton code={code} />
          </div>
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="group inline-flex w-full items-center justify-center gap-2 bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-all hover:opacity-90 active:scale-[0.985]"
        >
          <span>Vào trang tài khoản</span>
          <ArrowRight className="h-4 w-4 text-[var(--coral)] transition-transform group-hover:translate-x-0.5" />
        </button>
      </motion.div>
    </div>
  );
}

function MemberPortalHero({
  pageTitle,
  pageSubtitle,
  children,
}: {
  pageTitle?: string;
  pageSubtitle?: string;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["me-profile"],
    queryFn: () => accountFetch<MemberProfile>("/api/v1/me/profile"),
    retry: false,
  });

  const loyaltyQuery = useQuery({
    queryKey: ["me-loyalty"],
    queryFn: () => accountFetch<LoyaltyData>("/api/v1/me/loyalty"),
    retry: false,
  });

  const ordersQuery = useQuery({
    queryKey: ["me-orders"],
    queryFn: () => accountFetch<MemberOrderRow[]>("/api/v1/me/orders"),
    retry: false,
  });

  const drinksQuery = useQuery({
    queryKey: ["me-saved-drinks"],
    queryFn: () => accountFetch<SavedDrinkRow[]>("/api/v1/me/saved-drinks"),
    retry: false,
  });

  const handleLogout = async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    queryClient.clear();
    navigate("/account/login");
  };

  const profile = profileQuery.data;
  const points = loyaltyQuery.data?.balancePoints ?? 0;
  const ordersCount = ordersQuery.data?.length;
  const drinksCount = drinksQuery.data?.length;

  const navItems = [
    { to: "/account", label: "Tổng quan", end: true, count: undefined },
    { to: "/account/orders", label: "Lịch sử đơn", end: false, count: ordersCount },
    { to: "/account/drinks", label: "Đồ uống đã lưu", end: false, count: drinksCount },
    { to: "/account/points", label: "Điểm thưởng", end: false, count: points },
  ];

  return (
    <>
      <section className="w-full border-b border-[var(--hairline)] bg-[var(--stone-tint)]/35">
        <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-10 lg:pt-10">
          <div className="grid items-center gap-8 pb-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl lg:text-5xl">
                {pageTitle ?? `${getTimeGreeting()}, ${profile?.displayName ?? "bạn"}`}
                <span className="text-[var(--coral)]">.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--slate-muted)] sm:text-[15px]">
                {pageSubtitle ??
                  "Theo dõi điểm tích lũy, đặt lại món yêu thích chỉ với một chạm và quản lý đơn hàng của bạn."}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/menu"
                  className="inline-flex items-center gap-2 bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)] no-underline transition-opacity hover:opacity-90"
                >
                  <span>Đặt món tích điểm</span>
                  <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 border border-[var(--hairline-strong)] bg-[var(--cream)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--stone-tint)]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <MemberPassCard
                displayName={profile?.displayName ?? "Thành viên Elixir"}
                username={profile?.username}
                points={points}
                memberSince={profile?.createdAt}
              />
            </div>
          </div>

          <nav
            aria-label="Điều hướng tài khoản thành viên"
            className="flex gap-1 overflow-x-auto border-t border-[var(--hairline)] pt-0"
          >
            {navItems.map((item) => {
              const isCurrent = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={`relative inline-flex shrink-0 items-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
                    isCurrent
                      ? "text-[var(--ink)]"
                      : "text-[var(--slate-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="bg-[var(--ink)]/8 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--ink)]">
                      {item.count}
                    </span>
                  )}
                  {isCurrent && (
                    <motion.span
                      layoutId="member-nav-underline"
                      transition={{ duration: 0.28, ease: ARRIVAL_EASE }}
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--ink)]"
                    />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </section>

      {children}
    </>
  );
}

export function AccountLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      <AuthEditorialShell
        mode="login"
        title="Đăng nhập"
        subtitle="Chào mừng trở lại. Nhập thông tin để mở thẻ thành viên và đơn hàng của bạn."
        drinkImage="/images/hero-3d/espresso.png"
        drinkAlt="Ly cà phê sữa đá Elixir"
      >
        <form onSubmit={onSubmit} className="space-y-5">
          {error && <ErrorBanner message={error} />}

          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
            >
              Tên đăng nhập
            </label>
            <input
              id="login-username"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ví dụ: minhanh"
              className="mt-1.5 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mật khẩu
              </label>
              <Link
                to="/account/recover"
                className="text-xs font-medium text-[var(--slate-muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                required
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu của bạn"
                className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 pr-11 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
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
            disabled={mutation.isPending}
            className="group inline-flex w-full items-center justify-center gap-2 bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-all hover:opacity-90 active:scale-[0.985] disabled:opacity-60"
          >
            <span>{mutation.isPending ? "Đang đăng nhập..." : "Đăng nhập"}</span>
            <ArrowRight className="h-4 w-4 text-[var(--coral)] transition-transform group-hover:translate-x-0.5" />
          </button>

          <p className="pt-1 text-center text-xs text-[var(--slate-muted)]">
            Chưa có thẻ Elixir?{" "}
            <Link
              to="/account/register"
              className="font-semibold text-[var(--ink)] underline underline-offset-4"
            >
              Đăng ký tài khoản mới
            </Link>
          </p>
        </form>
      </AuthEditorialShell>
    </div>
  );
}

export function AccountRegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      <AuthEditorialShell
        mode="register"
        title="Tạo tài khoản"
        subtitle="Mở thẻ thành viên Elixir miễn phí để tích điểm và lưu công thức yêu thích."
        previewName={displayName}
        previewUsername={username}
        readyHighlight={password.length >= 12}
        drinkImage="/images/hero-3d/mango.png"
        drinkAlt="Ly trà xoài Elixir"
      >
        {recoveryCode ? (
          <RecoveryTicket
            code={recoveryCode}
            onContinue={() => navigate("/account")}
          />
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]">
                {error}
              </p>
            )}

            <div>
              <label
                htmlFor="reg-display-name"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Họ tên hiển thị
              </label>
              <input
                id="reg-display-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nguyễn Minh Anh"
                className="mt-1.5 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-username"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Tên đăng nhập
              </label>
              <input
                id="reg-username"
                required
                minLength={3}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="minhanh"
                className="mt-1.5 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mật khẩu
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-password"
                  required
                  minLength={12}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 12 ký tự"
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 pr-11 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--slate-muted)] hover:text-[var(--ink)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <PasswordStrengthMeter value={password} />
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="group mt-2 inline-flex w-full items-center justify-center gap-2 bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-all hover:opacity-90 active:scale-[0.985] disabled:opacity-60"
            >
              <span>{mutation.isPending ? "Đang tạo..." : "Đăng ký"}</span>
              <ArrowRight className="h-4 w-4 text-[var(--coral)] transition-transform group-hover:translate-x-0.5" />
            </button>

            <p className="pt-1 text-center text-xs text-[var(--slate-muted)]">
              Đã có tài khoản?{" "}
              <Link
                to="/account/login"
                className="font-semibold text-[var(--ink)] underline underline-offset-4"
              >
                Đăng nhập
              </Link>
            </p>
          </form>
        )}
      </AuthEditorialShell>
    </div>
  );
}

export function AccountRecoverPage() {
  const [username, setUsername] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      <AuthEditorialShell
        mode="recover"
        title="Đặt lại mật khẩu"
        subtitle="Nhập tên đăng nhập và mã khôi phục ELX-REC để mở lại tài khoản của bạn."
        drinkImage="/images/hero-3d/botanical.png"
        drinkAlt="Ly cold brew cam sả Elixir"
      >
        {done ? (
          <div className="space-y-5 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/45 p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <p className="text-sm font-medium text-[var(--ink)]">
                Mật khẩu đã được đặt lại thành công. Bạn có thể đăng nhập bằng
                mật khẩu mới ngay bây giờ.
              </p>
            </div>
            <Link
              to="/account/login"
              className="inline-flex w-full items-center justify-center gap-2 bg-[var(--ink)] py-3 text-sm font-semibold text-[var(--cream)] no-underline"
            >
              <span>Đăng nhập ngay</span>
              <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]">
                {error}
              </p>
            )}
            <div>
              <label
                htmlFor="rec-username"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Tên đăng nhập
              </label>
              <input
                id="rec-username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1.5 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
            </div>
            <div>
              <label
                htmlFor="rec-code"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mã khôi phục (1 lần)
              </label>
              <input
                id="rec-code"
                required
                placeholder="ELX-REC-XXXX-XXXX"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                className="mt-1.5 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 font-mono text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
            </div>
            <div>
              <label
                htmlFor="rec-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]"
              >
                Mật khẩu mới
              </label>
              <div className="relative mt-1.5">
                <input
                  id="rec-password"
                  required
                  minLength={12}
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 pr-11 text-sm outline-none transition-colors focus:border-[var(--ink)] focus:bg-[var(--cream)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--slate-muted)] hover:text-[var(--ink)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <PasswordStrengthMeter value={newPassword} />
            </div>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--cream)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {mutation.isPending ? "Đang khôi phục..." : "Khôi phục tài khoản"}
            </button>
            <p className="pt-1 text-center text-xs">
              <Link
                to="/account/login"
                className="font-medium text-[var(--slate-muted)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                ← Quay lại đăng nhập
              </Link>
            </p>
          </form>
        )}
      </AuthEditorialShell>
    </div>
  );
}

export function AccountProfilePage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const navigate = useNavigate();
  const { addItem } = useCartStore();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [newRecovery, setNewRecovery] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const profileQuery = useQuery({
    queryKey: ["me-profile"],
    queryFn: () => accountFetch<MemberProfile>("/api/v1/me/profile"),
    retry: false,
  });

  const ordersQuery = useQuery({
    queryKey: ["me-orders"],
    queryFn: () => accountFetch<MemberOrderRow[]>("/api/v1/me/orders"),
    enabled: Boolean(profileQuery.data),
    retry: false,
  });

  const drinksQuery = useQuery({
    queryKey: ["me-saved-drinks"],
    queryFn: () => accountFetch<SavedDrinkRow[]>("/api/v1/me/saved-drinks"),
    enabled: Boolean(profileQuery.data),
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
      setMsg({ text: "Đã cập nhật mật khẩu thành công.", ok: true });
    },
    onError: (err) => setMsg({ text: (err as Error).message, ok: false }),
  });

  const regenMutation = useMutation({
    mutationFn: () =>
      accountFetch<{ recoveryCode: string }>(
        "/api/v1/me/recovery-code/regenerate",
        { method: "POST" },
      ),
    onSuccess: (res) => setNewRecovery(res.recoveryCode),
  });

  if (profileQuery.isError) {
    const showcases = [
      {
        title: "Tích điểm mỗi lần ghé quầy",
        body: "Cứ mỗi 10.000đ trên đơn hàng hoàn tất, điểm tự động ghi vào sổ minh bạch.",
        image: "/images/products/tra-xoai.jpg",
      },
      {
        title: "Lưu công thức đúng gu",
        body: "Ghi nhớ mức đường, đá và topping quen thuộc để đặt lại chỉ trong một chạm.",
        image: "/images/products/ca-phe-sua-da.jpg",
      },
      {
        title: "Theo dõi đơn & thăng hạng",
        body: "Xem lại lịch sử mua hàng, thăng từ Khách mới lên Hội viên Vàng.",
        image: "/images/products/sinh-to-bo.jpg",
      },
    ];

    return (
      <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
        <ElixirHeader />
        <main className="w-full">
          <section className="w-full border-b border-[var(--hairline)] bg-[#181A17] text-[#F5F1E8]">
            <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-16">
              <div className="lg:col-span-6">
                <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl">
                  Elixir Flavor Club<span className="text-[var(--coral)]">.</span>
                </h1>
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#E6DFD2]/80">
                  Mở thẻ thành viên miễn phí để tích điểm 1 điểm / 10.000đ, lưu
                  sẵn ly đồ uống yêu thích và theo dõi toàn bộ đơn hàng của bạn.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to="/account/register"
                    className="inline-flex items-center gap-2 bg-[var(--cream)] px-6 py-3 text-sm font-semibold text-[var(--ink)] no-underline transition-opacity hover:opacity-90"
                  >
                    <span>Đăng ký thành viên</span>
                    <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
                  </Link>
                  <Link
                    to="/account/login"
                    className="inline-flex items-center gap-2 border border-[#F5F1E8]/35 px-6 py-3 text-sm font-semibold text-[#F5F1E8] no-underline transition-colors hover:bg-[#F5F1E8]/10"
                  >
                    <span>Đăng nhập</span>
                  </Link>
                </div>
              </div>

              <div className="flex items-center justify-center lg:col-span-6 lg:justify-end">
                <div className="w-full max-w-md">
                  <MemberPassCard
                    displayName="Tên của bạn"
                    username="thanhvien"
                    points={120}
                    previewMode
                  />
                </div>
                <img
                  src="/images/hero-3d/citrus.png"
                  alt="Ly trà cam chanh dây Elixir"
                  className="pointer-events-none -ml-10 hidden h-80 w-auto shrink-0 select-none object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.45)] sm:block"
                />
              </div>
            </div>
          </section>

          <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">
              Đặc quyền dành riêng cho thành viên
              <span className="text-[var(--coral)]">.</span>
            </h2>
            <div className="mt-7 grid gap-6 md:grid-cols-3">
              {showcases.map((s, idx) => (
                <motion.article
                  key={s.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.36,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.06, 0.18),
                    ease: ARRIVAL_EASE,
                  }}
                  className="group overflow-hidden border border-[var(--hairline)] bg-[var(--cream)]"
                >
                  <div className="overflow-hidden">
                    <img
                      src={s.image}
                      alt={s.title}
                      className="h-56 w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-lg font-bold">{s.title}</h3>
                    <p className="mt-1.5 text-sm text-[var(--slate-muted)]">
                      {s.body}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          </section>
        </main>
      </div>
    );
  }

  const featuredDrink = drinksQuery.data?.[0];
  const recentOrders = (ordersQuery.data ?? []).slice(0, 3);

  const reorderFeatured = (d: SavedDrinkRow) => {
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
      <MemberPortalHero>
        <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-10">
          {/* Bento overview: Favorite drink + Recent orders */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="flex flex-col justify-between border border-[var(--hairline)] bg-[var(--cream)] p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold">
                    <Heart className="h-5 w-5 text-[var(--coral)]" />
                    Món tủ của bạn
                  </h2>
                  <Link
                    to="/account/drinks"
                    className="text-xs font-semibold text-[var(--slate-muted)] hover:text-[var(--ink)]"
                  >
                    Xem tất cả →
                  </Link>
                </div>

                {featuredDrink ? (
                  <div className="mt-5 flex gap-4">
                    <div className="h-28 w-28 shrink-0 overflow-hidden border border-[var(--hairline)]">
                      <ProductImage
                        imageKey={featuredDrink.imageKey}
                        name={featuredDrink.productName}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-bold">
                        {featuredDrink.label}
                      </p>
                      <p className="text-sm text-[var(--slate-muted)]">
                        {featuredDrink.productName} · {featuredDrink.variantLabel}
                      </p>
                      {featuredDrink.optionLabels.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {featuredDrink.optionLabels.map((lbl) => (
                            <span
                              key={lbl}
                              className="bg-[var(--stone-tint)] px-2 py-0.5 text-[11px] font-medium"
                            >
                              {lbl}
                            </span>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={!featuredDrink.canReorder}
                        onClick={() => reorderFeatured(featuredDrink)}
                        className="mt-4 inline-flex items-center gap-2 bg-[var(--ink)] px-4 py-2 text-xs font-semibold text-[var(--cream)] disabled:opacity-40"
                      >
                        <span>Đặt lại ngay</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--coral)]" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 border border-dashed border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 p-6">
                    <p className="text-sm text-[var(--slate-muted)]">
                      Bạn chưa lưu công thức đồ uống nào. Lưu món yêu thích ngay
                      khi chọn trên thực đơn để đặt lại nhanh hơn.
                    </p>
                    <Link
                      to="/menu"
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)] underline underline-offset-4"
                    >
                      <span>Mở thực đơn Elixir</span>
                      <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
                    </Link>
                  </div>
                )}
              </div>
            </section>

            <section className="border border-[var(--hairline)] bg-[var(--cream)] p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold">
                  <History className="h-5 w-5 text-[var(--coral)]" />
                  Đơn hàng gần đây
                </h2>
                <Link
                  to="/account/orders"
                  className="text-xs font-semibold text-[var(--slate-muted)] hover:text-[var(--ink)]"
                >
                  Xem tất cả →
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="mt-5 border border-dashed border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 p-6 text-sm text-[var(--slate-muted)]">
                  Chưa có đơn hàng nào gắn với tài khoản này. Ghé thực đơn để
                  đặt ly đầu tiên của bạn.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[var(--hairline)]">
                  {recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div>
                        <p className="font-mono text-sm font-bold">
                          {o.publicCode}
                        </p>
                        <p className="text-xs text-[var(--slate-muted)]">
                          {formatChannelLabel(o.channel)} · {o.unitCount} ly ·{" "}
                          {new Date(o.createdAt).toLocaleString("vi-VN")}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-semibold tabular-nums">
                          {formatVnd(o.totalNetVnd)}
                        </span>
                        <Link
                          to={`/orders/${o.id}`}
                          className="border border-[var(--hairline-strong)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--stone-tint)]"
                        >
                          Chi tiết
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Account security row */}
          <div className="grid gap-6 md:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setMsg(null);
                changePwdMutation.mutate();
              }}
              className="space-y-4 border border-[var(--hairline)] bg-[var(--cream)] p-6"
            >
              <h2 className="font-display text-xl font-bold">Đổi mật khẩu</h2>
              {msg && (
                <p
                  className={`border px-3 py-2 text-xs font-medium ${
                    msg.ok
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-[var(--coral)] bg-[var(--coral-wash-bg)] text-[var(--ink)]"
                  }`}
                >
                  {msg.text}
                </p>
              )}
              <input
                type="password"
                required
                placeholder="Mật khẩu hiện tại"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--ink)] focus:bg-[var(--cream)]"
              />
              <div>
                <div className="relative">
                  <input
                    type={showPwd ? "text" : "password"}
                    required
                    minLength={12}
                    placeholder="Mật khẩu mới (tối thiểu 12 ký tự)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 px-3.5 py-2.5 pr-11 text-sm outline-none focus:border-[var(--ink)] focus:bg-[var(--cream)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--slate-muted)] hover:text-[var(--ink)]"
                  >
                    {showPwd ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <PasswordStrengthMeter value={newPassword} />
              </div>
              <button
                type="submit"
                disabled={changePwdMutation.isPending}
                className="bg-[var(--ink)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--cream)] disabled:opacity-50"
              >
                {changePwdMutation.isPending ? "Đang lưu..." : "Cập nhật mật khẩu"}
              </button>
            </form>

            <div className="flex flex-col justify-between space-y-4 border border-[var(--hairline)] bg-[var(--cream)] p-6">
              <div className="space-y-3">
                <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold">
                  <KeyRound className="h-5 w-5 text-[var(--coral)]" />
                  Mã khôi phục bảo mật
                </h2>
                <p className="text-sm leading-relaxed text-[var(--slate-muted)]">
                  Tạo mã khôi phục mới sẽ vô hiệu hóa ngay mã cũ. Lưu giữ mã ở
                  nơi an toàn để có thể tự khôi phục tài khoản bất cứ lúc nào.
                </p>
                {newRecovery && (
                  <div className="space-y-2 border border-dashed border-[var(--hairline-strong)] bg-[var(--stone-tint)]/55 p-4">
                    <code className="block text-center font-mono text-base font-bold tracking-wider">
                      {newRecovery}
                    </code>
                    <div className="flex justify-center">
                      <CopyCodeButton code={newRecovery} />
                    </div>
                  </div>
                )}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => regenMutation.mutate()}
                  disabled={regenMutation.isPending}
                  className="border border-[var(--ink)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors hover:bg-[var(--stone-tint)] disabled:opacity-50"
                >
                  {regenMutation.isPending ? "Đang tạo mã..." : "Tạo lại mã khôi phục"}
                </button>
              </div>
            </div>
          </div>
        </main>
      </MemberPortalHero>
    </div>
  );
}

export function AccountOrdersPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const { data } = useQuery({
    queryKey: ["me-orders"],
    queryFn: () => accountFetch<MemberOrderRow[]>("/api/v1/me/orders"),
  });

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <MemberPortalHero
        pageTitle="Lịch sử đơn hàng"
        pageSubtitle="Toàn bộ biên lai đã đặt bằng tài khoản thành viên Elixir của bạn."
      >
        <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
          {(data ?? []).length === 0 ? (
            <div className="border border-dashed border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 p-10 text-center">
              <p className="font-display text-lg font-bold">
                Chưa có đơn hàng nào
              </p>
              <p className="mt-1 text-sm text-[var(--slate-muted)]">
                Mở thực đơn để chọn món đầu tiên và bắt đầu tích điểm.
              </p>
              <Link
                to="/menu"
                className="mt-5 inline-flex items-center gap-2 bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)] no-underline"
              >
                <span>Khám phá thực đơn</span>
                <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {(data ?? []).map((o, idx) => (
                <motion.article
                  key={o.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.04, 0.22),
                    ease: ARRIVAL_EASE,
                  }}
                  className="flex flex-col justify-between border border-[var(--hairline)] bg-[var(--cream)] p-5 transition-colors hover:bg-[var(--stone-tint)]/35"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-base font-bold">
                          {o.publicCode}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--slate-muted)]">
                          {new Date(o.createdAt).toLocaleString("vi-VN")}
                        </p>
                      </div>
                      <span className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)] px-2.5 py-0.5 text-[11px] font-semibold">
                        {formatChannelLabel(o.channel)}
                      </span>
                    </div>

                    {o.items.length > 0 && (
                      <p className="mt-3 line-clamp-2 text-xs text-[var(--slate-muted)]">
                        {o.items
                          .map((it) => `${it.productName} (${it.variantName})`)
                          .join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-dashed border-[var(--hairline-strong)] pt-3.5">
                    <div>
                      <span className="text-xs text-[var(--slate-muted)]">
                        {o.unitCount} ly ·{" "}
                      </span>
                      <span className="text-base font-extrabold tabular-nums">
                        {formatVnd(o.totalNetVnd)}
                      </span>
                    </div>
                    <Link
                      to={`/orders/${o.id}`}
                      className="inline-flex items-center gap-1.5 border border-[var(--ink)] px-3.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--ink)] hover:text-[var(--cream)]"
                    >
                      <span>Xem biên lai</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </main>
      </MemberPortalHero>
    </div>
  );
}

export function AccountDrinksPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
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
      <MemberPortalHero
        pageTitle="Tủ công thức cá nhân"
        pageSubtitle="Những ly đồ uống pha đúng gu của bạn, sẵn sàng đặt lại chỉ với một chạm."
      >
        <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
          {(data ?? []).length === 0 ? (
            <div className="border border-dashed border-[var(--hairline-strong)] bg-[var(--stone-tint)]/35 p-10 text-center">
              <p className="font-display text-lg font-bold">
                Chưa có đồ uống nào được lưu
              </p>
              <p className="mt-1 text-sm text-[var(--slate-muted)]">
                Mở thực đơn, chọn mức đường và đá yêu thích rồi bấm lưu lại.
              </p>
              <Link
                to="/menu"
                className="mt-5 inline-flex items-center gap-2 bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)] no-underline"
              >
                <span>Mở thực đơn</span>
                <ArrowRight className="h-4 w-4 text-[var(--coral)]" />
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(data ?? []).map((d, idx) => (
                <motion.article
                  key={d.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.04, 0.22),
                    ease: ARRIVAL_EASE,
                  }}
                  className="group flex flex-col justify-between overflow-hidden border border-[var(--hairline)] bg-[var(--cream)]"
                >
                  <div>
                    <div className="flex gap-4 p-5">
                      <div className="h-24 w-24 shrink-0 overflow-hidden border border-[var(--hairline)]">
                        <ProductImage
                          imageKey={d.imageKey}
                          name={d.productName}
                          className="h-full w-full"
                          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-display text-lg font-bold">
                          {d.label}
                        </h3>
                        <p className="text-xs text-[var(--slate-muted)]">
                          {d.productName} · {d.variantLabel}
                        </p>
                        <p className="mt-1 text-sm font-bold tabular-nums">
                          {formatVnd(d.basePriceVnd)}
                        </p>
                      </div>
                    </div>

                    {d.optionLabels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-5 pb-4">
                        {d.optionLabels.map((opt) => (
                          <span
                            key={opt}
                            className="bg-[var(--stone-tint)] px-2 py-0.5 text-[11px] font-medium"
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    )}

                    {d.warnings.map((w) => (
                      <p
                        key={w}
                        className="mx-5 mb-3 border border-[var(--coral)]/40 bg-[var(--coral-wash-bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                      >
                        {w}
                      </p>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 border-t border-[var(--hairline)] bg-[var(--stone-tint)]/25 px-5 py-3">
                    <button
                      type="button"
                      disabled={!d.canReorder}
                      onClick={() => handleReorder(d)}
                      className="flex-1 bg-[var(--ink)] px-3 py-2 text-xs font-semibold text-[var(--cream)] disabled:opacity-40"
                    >
                      Đặt lại 1 chạm
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(d.id)}
                      aria-label={`Xóa ${d.label}`}
                      className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs font-medium hover:bg-[var(--stone-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </main>
      </MemberPortalHero>
    </div>
  );
}

export function AccountPointsPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const { data } = useQuery({
    queryKey: ["me-loyalty"],
    queryFn: () => accountFetch<LoyaltyData>("/api/v1/me/loyalty"),
  });

  const balance = data?.balancePoints ?? 0;
  const tier = getMemberTier(balance);

  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <MemberPortalHero
        pageTitle="Sổ điểm Elixir"
        pageSubtitle="Mỗi giao dịch tích hoặc điều chỉnh điểm đều được ghi nhận minh bạch theo thời gian thực."
      >
        <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-10">
          {/* Balance & Tier progress band */}
          <section className="grid gap-6 border border-[var(--hairline)] bg-[var(--cream)] p-6 lg:grid-cols-12 lg:items-center">
            <div className="flex items-center gap-4 lg:col-span-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ink)] text-[#F2D399]">
                <Award className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Số dư hiện tại
                </p>
                <p className="font-display text-4xl font-extrabold tabular-nums">
                  {balance} điểm
                </p>
              </div>
            </div>

            <div className="space-y-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">
                  Hạng hiện tại: {tier.label}
                </span>
                <span className="text-xs text-[var(--slate-muted)]">
                  {tier.nextLabel
                    ? `Còn ${tier.remaining} điểm nữa lên ${tier.nextLabel}`
                    : "Đã đạt hạng cao nhất"}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden bg-[var(--ink)]/10">
                <motion.div
                  initial={prefersReducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: tier.progressPct / 100 }}
                  transition={{ duration: 0.65, ease: ARRIVAL_EASE }}
                  style={{ transformOrigin: "left" }}
                  className="h-full w-full bg-[var(--coral)]"
                />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-[var(--slate-muted)]">
                <span>0 · Khách mới</span>
                <span>50 · Người sành vị</span>
                <span>200 · Hội viên Vàng</span>
              </div>
            </div>
          </section>

          {/* Ledger Timeline */}
          <section className="border border-[var(--hairline)] bg-[var(--cream)]">
            <div className="border-b border-[var(--hairline)] px-6 py-4">
              <h2 className="font-display text-lg font-bold">
                Lịch sử biến động điểm
              </h2>
            </div>

            {(data?.entries ?? []).length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[var(--slate-muted)]">
                Chưa có giao dịch điểm nào. Đặt món đầu tiên để nhận 1 điểm cho
                mỗi 10.000đ.
              </div>
            ) : (
              <div className="divide-y divide-[var(--hairline)]">
                {(data?.entries ?? []).map((e, idx) => {
                  const isPositive = e.signedPoints >= 0;
                  return (
                    <motion.div
                      key={e.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: prefersReducedMotion ? 0 : Math.min(idx * 0.035, 0.2),
                        ease: ARRIVAL_EASE,
                      }}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                            isPositive ? "bg-emerald-600" : "bg-[var(--coral)]"
                          }`}
                        />
                        <div>
                          <p className="text-sm font-semibold">
                            {formatLedgerKind(e.kind)}
                          </p>
                          <p className="text-xs text-[var(--slate-muted)]">
                            {e.note ?? "Giao dịch hệ thống"} ·{" "}
                            {new Date(e.createdAt).toLocaleString("vi-VN")}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-base font-bold tabular-nums ${
                          isPositive ? "text-emerald-700" : "text-[var(--coral)]"
                        }`}
                      >
                        {isPositive ? `+${e.signedPoints}` : e.signedPoints}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </MemberPortalHero>
    </div>
  );
}
