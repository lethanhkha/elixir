import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

function ReportsNav() {
  const items = [
    { to: "/staff/reports/sales", label: "S36 · Bán hàng" },
    { to: "/staff/reports/costs", label: "S37 · Giá vốn" },
    { to: "/staff/reports/inventory", label: "S38 · Hao hụt" },
    { to: "/staff/reports/shifts", label: "S39 · Ca & tiền" },
    { to: "/staff/reports/trace", label: "S40 · Truy vết" },
  ];
  return (
    <nav className="mb-5 flex flex-wrap gap-1 border-b border-[var(--hairline)] pb-3">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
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

interface SalesReport {
  from: string;
  to: string;
  grossRevenueVnd: string;
  discountVnd: string;
  netRevenueVnd: string;
  capturedCashVnd: string;
  capturedMockVnd: string;
  totalCapturedVnd: string;
  prepaidUnearnedVnd: string;
  deliveredUnitCount: number;
}

function fmtMoney(raw: string | number | null | undefined): string {
  const num = Number(raw ?? 0);
  if (!Number.isFinite(num)) return formatVnd(0);
  return formatVnd(Math.round(num));
}

interface CostReport {
  netRevenueVnd: string;
  cogsVnd: string;
  wipVnd?: string;
  lossVnd?: string;
  remakeLossVnd?: string;
  wasteLossVnd?: string;
  countLossVnd?: string;
  cancelLossVnd?: string;
  grossProfitVnd: string;
  afterLossVnd?: string;
}

interface ShiftReportRow {
  id: string;
  registerCode: string;
  state: string;
  openedByName: string;
  openingCashVnd: string;
  cashCollectedVnd: string;
  onlineCollectedVnd: string;
  expectedCashVnd: string | null;
  actualCashVnd: string | null;
  varianceVnd: string | null;
  openedAt: string;
  closedAt: string | null;
}

interface TraceSearchResult {
  orders: Array<{
    id: string;
    publicCode: string;
    channel: string;
    createdAt: string;
  }>;
  units: Array<{
    id: string;
    orderId: string;
    orderCode: string;
    productName: string;
    variantLabel: string;
    status: string;
    netVnd: string;
    createdAt: string;
  }>;
  lots: Array<{
    id: string;
    lotCode: string;
    remainingQty: string;
    initialValue: string;
    remainingValue: string;
    state: string;
  }>;
}

// S36 — Sales Report + safe CSV export
export function SalesReportPage() {
  const { data } = useQuery({
    queryKey: ["report-sales"],
    queryFn: () => staffFetch<SalesReport>("/api/v1/reports/sales"),
  });

  return (
    <StaffShell
      title="S36 · Báo cáo bán hàng"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div>
          <ReportsNav />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--slate-muted)]">
              Kỳ báo cáo: {data?.from ?? "—"} → {data?.to ?? "—"}
            </p>
            <a
              href="/api/v1/reports/sales/export.csv"
              className="inline-flex items-center gap-1.5 border border-[var(--ink)] px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Xuất CSV
            </a>
          </div>
          {data && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Doanh thu gộp", formatVnd(data.grossRevenueVnd)],
                ["Giảm giá", formatVnd(data.discountVnd)],
                ["Doanh thu thuần", formatVnd(data.netRevenueVnd)],
                ["Số ly đã giao", String(data.deliveredUnitCount)],
                ["Tiền mặt đã thu", formatVnd(data.capturedCashVnd)],
                ["Trực tuyến đã thu", formatVnd(data.capturedMockVnd)],
                ["Tổng tiền đã thu", formatVnd(data.totalCapturedVnd)],
                [
                  "Tiền trả trước chưa ghi nhận",
                  formatVnd(data.prepaidUnearnedVnd),
                ],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="border border-[var(--hairline)] p-4"
                >
                  <p className="text-xs uppercase tracking-wider text-[var(--slate-muted)]">
                    {label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                    {val}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}

// S37 — Costs & Gross Profit
export function CostsReportPage() {
  const { data } = useQuery({
    queryKey: ["report-costs"],
    queryFn: () => staffFetch<CostReport>("/api/v1/reports/costs"),
  });

  return (
    <StaffShell
      title="S37 · Giá vốn & lợi nhuận gộp"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div>
          <ReportsNav />
          {data && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="border border-[var(--hairline)] p-4">
                  <p className="text-xs uppercase text-[var(--slate-muted)]">
                    Doanh thu thuần
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                    {fmtMoney(data.netRevenueVnd)}
                  </p>
                </div>
                <div className="border border-[var(--hairline)] p-4">
                  <p className="text-xs uppercase text-[var(--slate-muted)]">
                    Giá vốn hàng bán (COGS)
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                    {fmtMoney(data.cogsVnd)}
                  </p>
                </div>
                <div className="border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 p-4">
                  <p className="text-xs uppercase text-[var(--slate-muted)]">
                    Lợi nhuận gộp
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                    {fmtMoney(data.grossProfitVnd)}
                  </p>
                </div>
              </div>
              <div className="border border-[var(--hairline)] p-4 text-sm">
                <p className="font-semibold">Tách biệt tổn thất vận hành</p>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Làm lại: {fmtMoney(data.remakeLossVnd)} · Hủy kho:{" "}
                  {fmtMoney(data.wasteLossVnd)} · Kiểm kê:{" "}
                  {fmtMoney(data.countLossVnd)} · Hủy ly:{" "}
                  {fmtMoney(data.cancelLossVnd)} · Còn lại sau hao hụt:{" "}
                  <b>{fmtMoney(data.afterLossVnd)}</b>
                </p>
              </div>
              <Link
                to="/staff/reports/trace"
                className="inline-block border border-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-wider"
              >
                Mở truy vết con số (S40) →
              </Link>
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}

// S38 — Inventory Waste & Variance Report
export function InventoryReportPage() {
  const { data } = useQuery({
    queryKey: ["report-inventory"],
    queryFn: () =>
      staffFetch<{
        items?: Array<{
          code: string;
          name: string;
          baseUnit: string;
          onHandQty: string;
          reservedQty: string;
          availableQty: string;
          onHandValueVnd?: string;
        }>;
      }>("/api/v1/reports/inventory"),
  });

  return (
    <StaffShell
      title="S38 · Hao hụt & kiểm kê"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div>
          <ReportsNav />
          <div className="overflow-x-auto border border-[var(--hairline)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Mã</th>
                  <th className="px-4 py-2.5">Nguyên liệu</th>
                  <th className="px-4 py-2.5">Tồn sổ</th>
                  <th className="px-4 py-2.5">Đang giữ</th>
                  <th className="px-4 py-2.5">Khả dụng</th>
                  <th className="px-4 py-2.5">Giá trị tồn</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items ?? []).map((item) => (
                  <tr
                    key={item.code}
                    className="border-b border-[var(--hairline)]"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {item.code}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">{item.name}</td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {item.onHandQty} {item.baseUnit}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {item.reservedQty}
                    </td>
                    <td className="px-4 py-2.5 font-semibold tabular-nums">
                      {item.availableQty}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {item.onHandValueVnd
                        ? formatVnd(item.onHandValueVnd)
                        : "—"}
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

// S39 — Shifts & Cashflow Report
export function ShiftsReportPage() {
  const { data } = useQuery({
    queryKey: ["report-shifts"],
    queryFn: () => staffFetch<ShiftReportRow[]>("/api/v1/reports/shifts"),
  });

  return (
    <StaffShell
      title="S39 · Báo cáo ca & dòng tiền"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div>
          <ReportsNav />
          <div className="overflow-x-auto border border-[var(--hairline)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2.5">Quầy</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5">Người mở</th>
                  <th className="px-3 py-2.5">Đầu ca</th>
                  <th className="px-3 py-2.5">Tiền mặt</th>
                  <th className="px-3 py-2.5">Trực tuyến</th>
                  <th className="px-3 py-2.5">Chênh lệch</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {(data ?? []).map((s) => (
                  <tr key={s.id} className="border-b border-[var(--hairline)]">
                    <td className="px-3 py-2 font-mono">{s.registerCode}</td>
                    <td className="px-3 py-2">{s.state}</td>
                    <td className="px-3 py-2">{s.openedByName}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {formatVnd(s.openingCashVnd)}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {formatVnd(s.cashCollectedVnd)}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {formatVnd(s.onlineCollectedVnd)}
                    </td>
                    <td className="px-3 py-2 font-semibold tabular-nums">
                      {s.varianceVnd !== null ? formatVnd(s.varianceVnd) : "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        to={`/staff/shifts/${s.id}/close`}
                        className="underline"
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

// S40 — Traceability Explorer
export function TraceExplorerPage() {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["report-trace-search", q],
    queryFn: () =>
      staffFetch<TraceSearchResult>(
        `/api/v1/reports/trace${q ? `?q=${encodeURIComponent(q)}` : ""}`,
      ),
  });

  return (
    <StaffShell
      title="S40 · Truy vết con số"
      allowedRoles={["MANAGER", "OWNER"]}
    >
      {() => (
        <div>
          <ReportsNav />
          <input
            placeholder="Tìm theo mã đơn hàng hoặc mã lô (vd: LOT-PUREE-01)..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="mb-4 w-full max-w-md border border-[var(--hairline-strong)] bg-[var(--stone-tint)]/40 px-3 py-2 text-sm"
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="border border-[var(--hairline)]">
              <div className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider">
                Ly gần đây (mở truy vết đầy đủ)
              </div>
              <div className="divide-y divide-[var(--hairline)]">
                {(data?.units ?? []).map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold">
                        {u.productName}{" "}
                        {u.variantLabel ? `· ${u.variantLabel}` : ""}
                      </p>
                      <p className="font-mono text-[var(--slate-muted)]">
                        {u.orderCode} · {u.status} · {formatVnd(u.netVnd)}
                      </p>
                    </div>
                    <Link
                      to={`/staff/trace/${u.id}`}
                      className="border border-[var(--ink)] px-2.5 py-1 font-semibold"
                    >
                      Truy vết →
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[var(--hairline)]">
              <div className="border-b border-[var(--hairline)] bg-[var(--stone-tint)]/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider">
                Lô nguyên liệu
              </div>
              <div className="divide-y divide-[var(--hairline)]">
                {(data?.lots ?? []).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between px-4 py-2.5 text-xs"
                  >
                    <span className="font-mono font-semibold">{l.lotCode}</span>
                    <span className="tabular-nums text-[var(--slate-muted)]">
                      Còn {l.remainingQty} · {l.state}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
