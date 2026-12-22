import { formatVnd } from "@elixir/domain";
import { ClipboardList, Coffee, CreditCard, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { StaffShell } from "./StaffShell";

export function StaffHubPage() {
  return (
    <StaffShell title="S02 · Trung tâm vận hành">
      {({ activeShift }) => (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/staff/pos"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <CreditCard className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S03</p>
                <h2 className="font-display text-lg font-bold">POS Tại Quầy</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Nhiều tab đơn song song, nhận đơn & thu tiền mặt.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/orders"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <ClipboardList className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S04–S05</p>
                <h2 className="font-display text-lg font-bold">Quản lý đơn</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Tiếp nhận đơn khách đặt, từ chối hoặc thu tiền.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/kds"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Coffee className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S07</p>
                <h2 className="font-display text-lg font-bold">KDS Pha chế</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Hàng đợi từng ly theo thời gian tiếp nhận.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/shifts"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Wallet className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S08–S09</p>
                <h2 className="font-display text-lg font-bold">Ca & Két tiền</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  {activeShift
                    ? `Đang mở · Tồn dự kiến ${formatVnd(BigInt(activeShift.expectedCashVnd))}`
                    : "Chưa mở ca làm việc"}
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
