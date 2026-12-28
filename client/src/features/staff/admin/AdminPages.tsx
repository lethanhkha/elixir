import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

interface CustomerRow {
  id: string;
  username: string | null;
  displayName: string;
  active: boolean;
  balancePoints: number;
  createdAt: string;
}

interface CustomerDetail extends CustomerRow {
  entries: Array<{
    id: string;
    orderId: string | null;
    kind: string;
    signedPoints: number;
    note: string | null;
    createdAt: string;
  }>;
  orders: Array<{
    id: string;
    publicCode: string;
    channel: string;
    admissionStatus: string;
    createdAt: string;
  }>;
}

interface PromoDetail {
  id: string;
  code: string;
  name: string;
  type: "FIXED" | "PERCENT";
  value: string;
  minOrderVnd: string;
  usageLimit: number | null;
  usedCount: number;
  active: boolean;
}

interface TeamRow {
  id: string;
  login: string;
  displayName: string;
  active: boolean;
  roles: string[];
  createdAt: string;
}

interface TeamDetail extends TeamRow {
  recentAudit: Array<{
    id: string;
    action: string;
    objectType: string;
    reason: string | null;
    createdAt: string;
  }>;
}

interface AuditRow {
  id: string;
  actorName: string | null;
  actorLogin: string | null;
  action: string;
  objectType: string;
  objectId: string | null;
  reason: string | null;
  safeChanges: unknown;
  createdAt: string;
}

interface SettingsData {
  brandName: string;
  currency: string;
  timezone: string;
  openHour: string;
  closeHour: string;
  pickupNoticeMinutes: number;
  version: number;
  updatedAt: string;
}

const ALL_STAFF_ROLES = ["OWNER", "MANAGER", "CASHIER", "BARISTA", "INVENTORY"];

// S28 — Customers List
export function CustomersAdminPage() {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["staff-customers", q],
    queryFn: () =>
      staffFetch<CustomerRow[]>(
        `/api/v1/staff/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`,
      ),
  });

  return (
    <StaffShell title="Thành viên" allowedRoles={["MANAGER", "OWNER"]}>
      {() => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              placeholder="Tìm theo tên hoặc username..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full max-w-sm border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          <div className="overflow-x-auto border border-[var(--hairline)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Thành viên</th>
                  <th className="px-4 py-2.5">Username</th>
                  <th className="px-4 py-2.5">Điểm</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {(data ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-xs text-[var(--slate-muted)]"
                    >
                      Chưa có thành viên nào.
                    </td>
                  </tr>
                ) : (
                  (data ?? []).map((c) => (
                    <tr
                      key={c.id}
                      className="border-b border-[var(--hairline)]"
                    >
                      <td className="px-4 py-2.5 font-semibold">
                        {c.displayName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {c.username ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 font-bold tabular-nums">
                        {c.balancePoints}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {c.active ? "Hoạt động" : "Đã khóa"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          to={`/staff/customers/${c.id}`}
                          className="border border-[var(--ink)] px-3 py-1 text-xs font-semibold"
                        >
                          Hồ sơ
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StaffShell>
  );
}

// S29 — Customer Detail & Reasoned Point Reversal
export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [points, setPoints] = useState("10");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["staff-customer", id],
    queryFn: () => staffFetch<CustomerDetail>(`/api/v1/staff/customers/${id}`),
    enabled: Boolean(id),
  });

  const reverseMutation = useMutation({
    mutationFn: () =>
      staffFetch(`/api/v1/staff/customers/${id}/points/reverse`, {
        method: "POST",
        body: JSON.stringify({ points: Number(points), reason }),
      }),
    onSuccess: () => {
      setReason("");
      setMsg("Đã đảo điểm và ghi nhật ký.");
      queryClient.invalidateQueries({ queryKey: ["staff-customer", id] });
    },
    onError: (err) => setMsg((err as Error).message),
  });

  return (
    <StaffShell title="Hồ sơ thành viên" allowedRoles={["MANAGER", "OWNER"]}>
      {() => (
        <div className="space-y-6">
          <Link to="/staff/customers" className="text-xs underline">
            ← Quay lại danh sách thành viên
          </Link>
          {data && (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="border border-[var(--hairline)] p-4 md:col-span-2">
                  <p className="font-display text-2xl font-bold">
                    {data.displayName}
                  </p>
                  <p className="text-xs text-[var(--slate-muted)]">
                    Username: {data.username ?? "—"} ·{" "}
                    {data.active ? "Đang hoạt động" : "Đã khóa"}
                  </p>
                </div>
                <div className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 p-4">
                  <p className="text-xs uppercase tracking-wider text-[var(--slate-muted)]">
                    Số dư điểm
                  </p>
                  <p className="font-display text-3xl font-extrabold tabular-nums">
                    {data.balancePoints}
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setMsg(null);
                  reverseMutation.mutate();
                }}
                className="space-y-3 border border-[var(--hairline)] p-4"
              >
                <h2 className="font-display text-base font-bold">
                  Đảo điểm (bắt buộc có lý do)
                </h2>
                {msg && <p className="text-xs text-[var(--coral)]">{msg}</p>}
                <div className="flex flex-wrap gap-3">
                  <input
                    type="number"
                    min={1}
                    required
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    className="w-32 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    minLength={3}
                    placeholder="Lý do đảo điểm..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="min-w-[240px] flex-1 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--cream)]"
                  >
                    Ghi nhận đảo điểm
                  </button>
                </div>
              </form>

              <div className="border border-[var(--hairline)]">
                <div className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider">
                  Sổ điểm
                </div>
                <table className="w-full text-left text-sm">
                  <tbody>
                    {data.entries.length === 0 ? (
                      <tr>
                        <td className="px-4 py-4 text-xs text-[var(--slate-muted)]">
                          Chưa có biến động điểm.
                        </td>
                      </tr>
                    ) : (
                      data.entries.map((e) => (
                        <tr
                          key={e.id}
                          className="border-b border-[var(--hairline)]"
                        >
                          <td className="px-4 py-2 font-mono text-xs">
                            {e.kind}
                          </td>
                          <td className="px-4 py-2 font-bold tabular-nums">
                            {e.signedPoints > 0
                              ? `+${e.signedPoints}`
                              : e.signedPoints}
                          </td>
                          <td className="px-4 py-2 text-xs">{e.note ?? "—"}</td>
                          <td className="px-4 py-2 text-xs text-[var(--slate-muted)]">
                            {new Date(e.createdAt).toLocaleString("vi-VN")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </StaffShell>
  );
}

// S31 — Promotion Editor
export function PromotionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [value, setValue] = useState("10000");
  const [minOrderVnd, setMinOrderVnd] = useState("40000");
  const [usageLimit, setUsageLimit] = useState("100");
  const [active, setActive] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["staff-promo", id],
    queryFn: () => staffFetch<PromoDetail>(`/api/v1/promotions/${id}`),
    enabled: !isNew,
  });

  useEffect(() => {
    if (detailQuery.data) {
      setCode(detailQuery.data.code);
      setName(detailQuery.data.name);
      setType(detailQuery.data.type);
      setValue(detailQuery.data.value);
      setMinOrderVnd(detailQuery.data.minOrderVnd);
      setUsageLimit(
        detailQuery.data.usageLimit !== null
          ? String(detailQuery.data.usageLimit)
          : "",
      );
      setActive(detailQuery.data.active);
    }
  }, [detailQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      isNew
        ? staffFetch("/api/v1/promotions", {
            method: "POST",
            body: JSON.stringify({
              code: code.toUpperCase(),
              name,
              type,
              value,
              minOrderVnd,
              usageLimit: usageLimit ? Number(usageLimit) : null,
              active,
            }),
          })
        : staffFetch(`/api/v1/promotions/${id}`, {
            method: "PATCH",
            body: JSON.stringify({
              name,
              active,
              usageLimit: usageLimit ? Number(usageLimit) : null,
            }),
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promotions"] });
      navigate("/staff/promotions");
    },
    onError: (err) => setMsg((err as Error).message),
  });

  return (
    <StaffShell title={isNew ? "Tạo khuyến mãi" : "Cấu hình khuyến mãi"} allowedRoles={["MANAGER", "OWNER"]}>
      {() => (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setMsg(null);
            saveMutation.mutate();
          }}
          className="max-w-xl space-y-4 border border-[var(--hairline)] p-6"
        >
          <Link to="/staff/promotions" className="text-xs underline">
            ← Quay lại danh sách khuyến mãi
          </Link>
          {msg && (
            <p className="border border-[var(--coral)] bg-[var(--coral-wash-bg)] px-3 py-2 text-xs">
              {msg}
            </p>
          )}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Mã khuyến mãi
            </label>
            <input
              required
              disabled={!isNew}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 font-mono text-sm uppercase disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Tên chương trình
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          {isNew && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Loại
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as "FIXED" | "PERCENT")}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-sm"
                >
                  <option value="FIXED">Giảm cố định (VND)</option>
                  <option value="PERCENT">Phần trăm (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Giá trị
                </label>
                <input
                  required
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Đơn tối thiểu
                </label>
                <input
                  value={minOrderVnd}
                  onChange={(e) => setMinOrderVnd(e.target.value)}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Giới hạn lượt dùng
            </label>
            <input
              type="number"
              min={1}
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          {!isNew && detailQuery.data && (
            <p className="text-xs text-[var(--slate-muted)]">
              Đã sử dụng: <b>{detailQuery.data.usedCount}</b> lượt · Tối thiểu:{" "}
              {formatVnd(detailQuery.data.minOrderVnd)}
            </p>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Đang kích hoạt
          </label>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)]"
          >
            {saveMutation.isPending ? "Đang lưu..." : "Lưu khuyến mãi"}
          </button>
        </form>
      )}
    </StaffShell>
  );
}

// S32 — Team Admin (OWNER ONLY)
export function TeamAdminPage() {
  const { data } = useQuery({
    queryKey: ["staff-team"],
    queryFn: () => staffFetch<TeamRow[]>("/api/v1/staff/team"),
  });

  return (
    <StaffShell title="Nhân sự & phân quyền" allowedRoles={["OWNER"]}>
      {() => (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link
              to="/staff/team/new"
              className="bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--cream)]"
            >
              + Thêm nhân viên
            </Link>
          </div>
          <div className="overflow-x-auto border border-[var(--hairline)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Họ tên</th>
                  <th className="px-4 py-2.5">Tài khoản</th>
                  <th className="px-4 py-2.5">Vai trò</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {(data ?? []).map((u) => (
                  <tr key={u.id} className="border-b border-[var(--hairline)]">
                    <td className="px-4 py-2.5 font-semibold">
                      {u.displayName}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{u.login}</td>
                    <td className="px-4 py-2.5 text-xs">
                      {u.roles.join(", ")}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {u.active ? "Hoạt động" : "Đã khóa"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        to={`/staff/team/${u.id}`}
                        className="border border-[var(--ink)] px-3 py-1 text-xs font-semibold"
                      >
                        Chi tiết
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StaffShell>
  );
}

// S33 — Team Member Detail & RBAC (OWNER ONLY)
export function TeamMemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [login, setLogin] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<string[]>(["CASHIER"]);
  const [active, setActive] = useState(true);
  const [resetPwd, setResetPwd] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["staff-team-member", id],
    queryFn: () => staffFetch<TeamDetail>(`/api/v1/staff/team/${id}`),
    enabled: !isNew,
  });

  useEffect(() => {
    if (detailQuery.data) {
      setLogin(detailQuery.data.login);
      setDisplayName(detailQuery.data.displayName);
      setRoles(detailQuery.data.roles);
      setActive(detailQuery.data.active);
    }
  }, [detailQuery.data]);

  const toggleRole = (r: string) => {
    setRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      isNew
        ? staffFetch("/api/v1/staff/team", {
            method: "POST",
            body: JSON.stringify({ login, displayName, password, roles }),
          })
        : staffFetch(`/api/v1/staff/team/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ displayName, roles, active }),
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff-team"] });
      if (isNew) {
        navigate("/staff/team");
      } else {
        setMsg("Đã cập nhật tài khoản nhân viên.");
        queryClient.invalidateQueries({ queryKey: ["staff-team-member", id] });
      }
    },
    onError: (err) => setMsg((err as Error).message),
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      staffFetch(`/api/v1/staff/team/${id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: resetPwd }),
      }),
    onSuccess: () => {
      setResetPwd("");
      setMsg("Đã đặt lại mật khẩu và thu hồi phiên đăng nhập.");
    },
    onError: (err) => setMsg((err as Error).message),
  });

  return (
    <StaffShell
      title={isNew ? "Tạo nhân viên" : "Phân quyền nhân viên"}
      allowedRoles={["OWNER"]}
    >
      {() => (
        <div className="max-w-2xl space-y-6">
          <Link to="/staff/team" className="text-xs underline">
            ← Quay lại danh sách nhân sự
          </Link>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMsg(null);
              saveMutation.mutate();
            }}
            className="space-y-4 border border-[var(--hairline)] p-6"
          >
            {msg && <p className="text-xs text-[var(--coral)]">{msg}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Tên đăng nhập
                </label>
                <input
                  required
                  disabled={!isNew}
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 font-mono text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Tên hiển thị
                </label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {isNew && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                  Mật khẩu ban đầu (&gt;= 8 ký tự)
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Vai trò được cấp
              </p>
              <div className="flex flex-wrap gap-3">
                {ALL_STAFF_ROLES.map((r) => (
                  <label key={r} className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={roles.includes(r)}
                      onChange={() => toggleRole(r)}
                    />
                    {r}
                  </label>
                ))}
              </div>
            </div>
            {!isNew && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                Tài khoản đang hoạt động (bỏ chọn sẽ khóa và thu hồi phiên ngay)
              </label>
            )}
            <button
              type="submit"
              disabled={saveMutation.isPending || roles.length === 0}
              className="bg-[var(--ink)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--cream)]"
            >
              {isNew ? "Tạo tài khoản" : "Lưu thay đổi"}
            </button>
          </form>

          {!isNew && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                resetMutation.mutate();
              }}
              className="space-y-3 border border-[var(--hairline)] p-5"
            >
              <h2 className="font-display text-base font-bold">
                Đặt lại mật khẩu nhân viên
              </h2>
              <div className="flex gap-2">
                <input
                  required
                  minLength={8}
                  type="password"
                  placeholder="Mật khẩu mới (>= 8 ký tự)"
                  value={resetPwd}
                  onChange={(e) => setResetPwd(e.target.value)}
                  className="flex-1 border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="border border-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase"
                >
                  Đặt lại
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </StaffShell>
  );
}

// S34 — Immutable Audit Log
export function AuditLogPage() {
  const [action, setAction] = useState("");
  const { data } = useQuery({
    queryKey: ["staff-audit", action],
    queryFn: () =>
      staffFetch<AuditRow[]>(
        `/api/v1/staff/audit${action ? `?action=${encodeURIComponent(action)}` : ""}`,
      ),
  });

  return (
    <StaffShell
      title="Nhật ký thao tác"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div className="space-y-4">
          <input
            placeholder="Lọc theo mã hành động (vd: STAFF, RECIPE, LOYALTY)..."
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="w-full max-w-md border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
          />
          <div className="overflow-x-auto border border-[var(--hairline)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2.5">Thời gian</th>
                  <th className="px-3 py-2.5">Người thực hiện</th>
                  <th className="px-3 py-2.5">Hành động</th>
                  <th className="px-3 py-2.5">Đối tượng</th>
                  <th className="px-3 py-2.5">Lý do</th>
                </tr>
              </thead>
              <tbody>
                {(data ?? []).map((a) => (
                  <tr key={a.id} className="border-b border-[var(--hairline)]">
                    <td className="px-3 py-2 whitespace-nowrap text-[var(--slate-muted)]">
                      {new Date(a.createdAt).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {a.actorName ?? a.actorLogin ?? "Hệ thống"}
                    </td>
                    <td className="px-3 py-2 font-mono">{a.action}</td>
                    <td className="px-3 py-2 font-mono">
                      {a.objectType}
                      {a.objectId ? `:${a.objectId.slice(0, 8)}` : ""}
                    </td>
                    <td className="px-3 py-2">{a.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StaffShell>
  );
}

// S35 — Store Settings
export function SettingsPage() {
  const queryClient = useQueryClient();
  const [brandName, setBrandName] = useState("");
  const [openHour, setOpenHour] = useState("07:00");
  const [closeHour, setCloseHour] = useState("22:00");
  const [pickupNoticeMinutes, setPickupNoticeMinutes] = useState(15);
  const [msg, setMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["staff-settings"],
    queryFn: () => staffFetch<SettingsData>("/api/v1/staff/settings"),
  });

  useEffect(() => {
    if (data) {
      setBrandName(data.brandName);
      setOpenHour(data.openHour);
      setCloseHour(data.closeHour);
      setPickupNoticeMinutes(data.pickupNoticeMinutes);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      staffFetch("/api/v1/staff/settings", {
        method: "PATCH",
        body: JSON.stringify({
          brandName,
          openHour,
          closeHour,
          pickupNoticeMinutes: Number(pickupNoticeMinutes),
        }),
      }),
    onSuccess: () => {
      setMsg("Đã lưu cấu hình cửa hàng.");
      queryClient.invalidateQueries({ queryKey: ["staff-settings"] });
    },
    onError: (err) => setMsg((err as Error).message),
  });

  return (
    <StaffShell
      title="Cấu hình cửa hàng"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMsg(null);
            saveMutation.mutate();
          }}
          className="max-w-xl space-y-4 border border-[var(--hairline)] p-6"
        >
          {msg && <p className="text-xs text-[var(--coral)]">{msg}</p>}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Tên thương hiệu
            </label>
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Giờ mở cửa (HH:mm)
              </label>
              <input
                required
                value={openHour}
                onChange={(e) => setOpenHour(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
                Giờ đóng cửa (HH:mm)
              </label>
              <input
                required
                value={closeHour}
                onChange={(e) => setCloseHour(e.target.value)}
                className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              Thời gian hẹn pickup tối thiểu (phút)
            </label>
            <input
              type="number"
              min={5}
              max={180}
              value={pickupNoticeMinutes}
              onChange={(e) => setPickupNoticeMinutes(Number(e.target.value))}
              className="mt-1 w-full border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
            />
          </div>
          <p className="text-xs text-[var(--slate-muted)]">
            Tiền tệ: {data?.currency ?? "VND"} · Múi giờ:{" "}
            {data?.timezone ?? "Asia/Ho_Chi_Minh"} · Không hiển thị khóa bí mật
            cổng thanh toán tại giao diện quản trị.
          </p>
          <button
            type="submit"
            className="bg-[var(--ink)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--cream)]"
          >
            Lưu cấu hình
          </button>
        </form>
      )}
    </StaffShell>
  );
}
