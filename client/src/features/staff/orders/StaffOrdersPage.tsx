import type { StaffOrderListItem } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function StaffOrdersPage() {
  const [filter, setFilter] = useState<
    "ALL" | "PENDING_ACCEPTANCE" | "ACCEPTED" | "REJECTED"
  >("ALL");

  const ordersQuery = useQuery({
    queryKey: ["staff-orders"],
    refetchInterval: 2000,
    queryFn: () => staffFetch<StaffOrderListItem[]>("/api/v1/orders"),
  });

  const rows = (ordersQuery.data ?? []).filter((o) =>
    filter === "ALL" ? true : o.admissionStatus === filter,
  );

  return (
    <StaffShell title="Danh sách đơn hàng" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {() => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "Tất cả"],
                  ["PENDING_ACCEPTANCE", "Chờ tiếp nhận"],
                  ["ACCEPTED", "Đã tiếp nhận"],
                  ["REJECTED", "Từ chối"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`border px-3 py-1.5 text-xs font-bold ${
                    filter === key
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline)] bg-[var(--cream-raised)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--slate-muted)]">
              <RefreshCw className="h-3 w-3" />
              Làm mới 2s
            </span>
          </div>

          <div className="divide-y divide-[var(--hairline)] border border-[var(--hairline-strong)] bg-[var(--cream-raised)]">
            {rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--slate-muted)]">
                Không có đơn hàng nào trong mục này.
              </p>
            ) : (
              rows.map((order) => (
                <Link
                  key={order.id}
                  to={`/staff/orders/${order.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-[var(--ink)]/5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold">
                        {order.publicCode}
                      </span>
                      <span className="border border-[var(--hairline-strong)] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {order.channel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--slate-muted)]">
                      {order.contactName ?? "Khách vãng lai"} · {order.unitCount} ly
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="font-mono text-sm tabular-nums">
                      {formatVnd(BigInt(order.totalNetVnd))}
                    </span>
                    <span
                      className={`px-2 py-1 ${
                        order.admissionStatus === "ACCEPTED"
                          ? "bg-emerald-100 text-emerald-900"
                          : order.admissionStatus === "REJECTED"
                            ? "bg-rose-100 text-rose-900"
                            : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {order.admissionStatus}
                    </span>
                    <span
                      className={`px-2 py-1 ${
                        order.paymentStatus === "PAID"
                          ? "bg-[var(--ink)] text-[var(--lime)]"
                          : "bg-stone-200 text-stone-800"
                      }`}
                    >
                      {order.paymentStatus}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </StaffShell>
  );
}
