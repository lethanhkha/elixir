import { formatVnd } from "@elixir/domain";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  Coffee,
  CreditCard,
  LayoutGrid,
  Package,
  Receipt,
  ShieldCheck,
  Tag,
  Truck,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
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

            <Link
              to="/staff/payments"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Receipt className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S10</p>
                <h2 className="font-display text-lg font-bold">
                  Sổ thanh toán & Đối soát
                </h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Tra cứu giao dịch, đối soát an toàn và in hóa đơn.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/approvals"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <ShieldCheck className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S11</p>
                <h2 className="font-display text-lg font-bold">
                  Hàng đợi phê duyệt
                </h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Duyệt hoặc từ chối đề nghị hủy, làm lại, hoàn tiền & kiểm kê.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/inventory"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Boxes className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S16–S17</p>
                <h2 className="font-display text-lg font-bold">Kho FEFO</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Theo dõi lô, hạn dùng và tạo phiếu nhập kho.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/catalog"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <UtensilsCrossed className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">
                  S12–S13
                </p>
                <h2 className="font-display text-lg font-bold">Quản lý Menu</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Thêm món, ảnh, size, giá bán và nhóm tùy chọn.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/inventory/items"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Package className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">
                  S15–S16
                </p>
                <h2 className="font-display text-lg font-bold">
                  Danh mục nguyên liệu
                </h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Quản lý SKU, đơn vị và xem tồn kho theo lô FEFO.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/suppliers"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Truck className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">
                  S17
                </p>
                <h2 className="font-display text-lg font-bold">
                  Nhà cung cấp
                </h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Hồ sơ đối tác và lịch sử phiếu nhập hàng.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/reports"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <BarChart3 className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S36–S37</p>
                <h2 className="font-display text-lg font-bold">Báo cáo</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Doanh thu thuần, tiền nhận trước, giá vốn (COGS) & lợi nhuận gộp.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/tables"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <LayoutGrid className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S12</p>
                <h2 className="font-display text-lg font-bold">Bàn & QR</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Mở phiên, chuyển bàn và đóng phiên 8 bàn ăn.
                </p>
              </div>
            </Link>

            <Link
              to="/staff/promotions"
              className="hairline-card flex flex-col justify-between p-5 transition hover:border-[var(--ink)]"
            >
              <Tag className="h-6 w-6 text-[var(--ink)]" />
              <div className="mt-4">
                <p className="font-mono text-xs text-[var(--slate-muted)]">S30</p>
                <h2 className="font-display text-lg font-bold">Khuyến mãi</h2>
                <p className="mt-1 text-xs text-[var(--slate-muted)]">
                  Quản lý mã giảm giá & lượt sử dụng.
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
