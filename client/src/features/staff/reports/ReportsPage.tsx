import type {
  CostReportResponse,
  InventoryReportResponse,
  SalesReportResponse,
} from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

function fmtVndStr(val: string): string {
  return formatVnd(Math.round(Number(val)));
}

export function ReportsPage() {
  return (
    <StaffShell title="Báo Cáo Doanh Thu, Giá Vốn & Tồn Kho" allowedRoles={["MANAGER", "OWNER"]}>
      {({ me }) => {
        const isAllowed = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );

        if (!isAllowed) {
          return (
            <div className="border border-rose-300 bg-rose-50 p-5 text-sm text-rose-950">
              Bạn không có quyền truy cập báo cáo tài chính và giá vốn. Chỉ Quản lý (MANAGER) hoặc Chủ quán (OWNER) mới được xem màn này.
            </div>
          );
        }

        return <ReportsContent />;
      }}
    </StaffShell>
  );
}

function ReportsContent() {
  const salesQuery = useQuery({
    queryKey: ["reports-sales"],
    queryFn: () => staffFetch<SalesReportResponse>("/api/v1/reports/sales"),
  });

  const costQuery = useQuery({
    queryKey: ["reports-costs"],
    queryFn: () => staffFetch<CostReportResponse>("/api/v1/reports/costs"),
  });

  const invQuery = useQuery({
    queryKey: ["reports-inventory"],
    queryFn: () =>
      staffFetch<InventoryReportResponse>("/api/v1/reports/inventory"),
  });

  if (salesQuery.isLoading || costQuery.isLoading || invQuery.isLoading) {
    return (
      <p className="text-sm text-[var(--slate-muted)]">
        Đang tổng hợp snapshot báo cáo...
      </p>
    );
  }

  if (salesQuery.isError || costQuery.isError || invQuery.isError) {
    return (
      <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-4 text-sm text-[var(--coral)]">
        Không thể tải báo cáo. Vui lòng thử lại.
      </div>
    );
  }

  const sales = salesQuery.data!;
  const cost = costQuery.data!;
  const inv = invQuery.data!;

  const kpis = [
    {
      label: "Doanh thu thuần (đã giao)",
      value: fmtVndStr(sales.netRevenueVnd),
      sub: `${sales.deliveredUnitCount} ly đã giao`,
      testId: "kpi-net-revenue",
    },
    {
      label: "Tiền nhận trước (chưa giao)",
      value: fmtVndStr(sales.prepaidUnearnedVnd),
      sub: `Tổng đã thu: ${fmtVndStr(sales.totalCapturedVnd)}`,
      testId: "kpi-prepaid",
    },
    {
      label: "Giá vốn ly bán (COGS)",
      value: fmtVndStr(cost.cogsVnd),
      sub: `Đang pha (WIP): ${fmtVndStr(cost.wipVnd)}`,
      testId: "kpi-cogs",
    },
    {
      label: "Lợi nhuận gộp",
      value: fmtVndStr(cost.grossProfitVnd),
      sub: `Tổn thất: ${fmtVndStr(cost.lossVnd)}`,
      testId: "kpi-gross-profit",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            data-testid={kpi.testId}
            className="border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--slate-muted)]">
              {kpi.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--ink)]">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-[var(--slate-muted)]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <section
        data-testid="loss-breakdown"
        className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
            Cơ cấu tổn thất & Sau tổn thất đã ghi nhận
          </h2>
          <span
            data-testid="kpi-after-loss"
            className="font-mono text-sm font-bold text-[var(--ink)]"
          >
            Sau tổn thất: {fmtVndStr(cost.afterLossVnd)}{" "}
            <span className="font-sans text-[11px] font-normal text-[var(--slate-muted)]">
              (chưa phải lợi nhuận ròng)
            </span>
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-4 text-xs">
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-[var(--slate-muted)]">Tổn thất làm lại</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums">
              {fmtVndStr(cost.remakeLossVnd)}
            </p>
          </div>
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-[var(--slate-muted)]">Tổn thất hủy kho</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums">
              {fmtVndStr(cost.wasteLossVnd)}
            </p>
          </div>
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-[var(--slate-muted)]">Thiếu kiểm kê</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums">
              {fmtVndStr(cost.countLossVnd)}
            </p>
          </div>
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-[var(--slate-muted)]">Hủy sau pha</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums">
              {fmtVndStr(cost.cancelLossVnd)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
            Cơ cấu thu tiền (Snapshot REPEATABLE READ)
          </h2>
          <span className="font-mono text-xs text-[var(--slate-muted)]">
            Mốc: {new Date(sales.snapshotAt).toLocaleString("vi-VN")}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-xs text-[var(--slate-muted)]">Tiền mặt (CASH)</p>
            <p className="font-mono font-bold tabular-nums">
              {fmtVndStr(sales.capturedCashVnd)}
            </p>
          </div>
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-xs text-[var(--slate-muted)]">
              Trực tuyến (VNPAY / QR)
            </p>
            <p className="font-mono font-bold tabular-nums">
              {fmtVndStr(sales.capturedMockVnd)}
            </p>
          </div>
          <div className="border border-[var(--hairline)] p-3">
            <p className="text-xs text-[var(--slate-muted)]">
              Giá trị tồn kho hiện tại
            </p>
            <p className="font-mono font-bold tabular-nums">
              {fmtVndStr(inv.totalInventoryValue)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
          Bảng giá trị tồn kho ({inv.lowStockCount} mục dưới ngưỡng)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--hairline-strong)] font-mono uppercase text-[var(--slate-muted)]">
              <tr>
                <th className="py-2 pr-3">Nguyên liệu</th>
                <th className="py-2 pr-3 text-right">Tồn khả dụng</th>
                <th className="py-2 text-right">Giá trị tồn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {inv.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3 font-semibold">
                    {item.name} ({item.sku})
                  </td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">
                    {Number(item.totalAvailableQty).toLocaleString("vi-VN")}{" "}
                    {item.baseUnit}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {fmtVndStr(item.totalRemainingValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
