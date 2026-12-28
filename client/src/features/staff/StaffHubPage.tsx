import { formatVnd } from "@elixir/domain";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  Coffee,
  CreditCard,
  History,
  LayoutGrid,
  type LucideIcon,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Tag,
  Truck,
  UserCog,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { StaffShell } from "./StaffShell";

interface HubCard {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
  roles: string[];
  dynamicDescription?: "shift";
}

const HUB_CARDS: HubCard[] = [
  {
    to: "/staff/pos",
    title: "POS Tại Quầy",
    description: "Nhiều tab đơn song song, nhận đơn & thu tiền mặt.",
    icon: CreditCard,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/orders",
    title: "Quản lý đơn",
    description: "Tiếp nhận đơn khách đặt, từ chối hoặc thu tiền.",
    icon: ClipboardList,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/kds",
    title: "KDS Pha chế",
    description: "Hàng đợi từng ly theo thời gian tiếp nhận.",
    icon: Coffee,
    roles: ["OWNER", "MANAGER", "BARISTA"],
  },
  {
    to: "/staff/tables",
    title: "Bàn & QR",
    description: "Mở phiên, chuyển bàn, tách thanh toán và tải mã QR.",
    icon: LayoutGrid,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/payments",
    title: "Sổ thanh toán & Đối soát",
    description: "Tra cứu giao dịch, đối soát an toàn và in hóa đơn.",
    icon: Receipt,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/shifts",
    title: "Ca & Két tiền",
    description: "Chưa mở ca làm việc",
    icon: Wallet,
    roles: ["OWNER", "MANAGER", "CASHIER"],
    dynamicDescription: "shift",
  },
  {
    to: "/staff/approvals",
    title: "Hàng đợi phê duyệt",
    description: "Duyệt hoặc từ chối đề nghị hủy, làm lại, hoàn tiền & kiểm kê.",
    icon: ShieldCheck,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/catalog",
    title: "Quản lý Menu",
    description: "Thêm món, ảnh, size, giá bán và công thức định lượng.",
    icon: UtensilsCrossed,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/inventory",
    title: "Kho FEFO",
    description: "Theo dõi lô, hạn dùng, phiếu nhập, sơ chế, hủy & kiểm kê.",
    icon: Boxes,
    roles: ["OWNER", "MANAGER", "INVENTORY"],
  },
  {
    to: "/staff/inventory/items",
    title: "Danh mục nguyên liệu",
    description: "Quản lý SKU, đơn vị và xem tồn kho theo lô FEFO.",
    icon: Package,
    roles: ["OWNER", "MANAGER", "INVENTORY"],
  },
  {
    to: "/staff/suppliers",
    title: "Nhà cung cấp",
    description: "Hồ sơ đối tác và lịch sử phiếu nhập hàng.",
    icon: Truck,
    roles: ["OWNER", "MANAGER", "INVENTORY"],
  },
  {
    to: "/staff/customers",
    title: "Thành viên",
    description: "Tra cứu hồ sơ khách hàng, lịch sử đơn và sổ điểm.",
    icon: Users,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/promotions",
    title: "Khuyến mãi",
    description: "Quản lý mã giảm giá & lượt sử dụng.",
    icon: Tag,
    roles: ["OWNER", "MANAGER", "CASHIER"],
  },
  {
    to: "/staff/reports/sales",
    title: "Báo cáo",
    description: "Doanh thu thuần, giá vốn (COGS), hao hụt, ca & truy vết.",
    icon: BarChart3,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/team",
    title: "Nhân sự & Phân quyền",
    description: "Quản lý tài khoản nhân viên, vai trò và thu hồi phiên.",
    icon: UserCog,
    roles: ["OWNER"],
  },
  {
    to: "/staff/audit",
    title: "Nhật ký thao tác",
    description: "Theo dõi lịch sử thao tác bất biến toàn hệ thống.",
    icon: History,
    roles: ["OWNER", "MANAGER"],
  },
  {
    to: "/staff/settings",
    title: "Cấu hình cửa hàng",
    description: "Thông tin thương hiệu, giờ hoạt động và thời gian nhận món.",
    icon: Settings,
    roles: ["OWNER", "MANAGER"],
  },
];

export function StaffHubPage() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  return (
    <StaffShell title="Trung tâm vận hành">
      {({ me, activeShift }) => {
        const roles = me.user.roles as string[];
        const visibleCards = HUB_CARDS.filter((card) =>
          card.roles.some((r) => roles.includes(r)),
        );

        return (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visibleCards.map((card, idx) => {
              const Icon = card.icon;
              const description =
                card.dynamicDescription === "shift" && activeShift
                  ? `Đang mở · Tồn dự kiến ${formatVnd(BigInt(activeShift.expectedCashVnd))}`
                  : card.description;

              return (
                <motion.div
                  key={card.to}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.24,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.025, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <Link
                    to={card.to}
                    className="hairline-card group flex h-full flex-col justify-between p-5 transition-all hover:border-[var(--ink)] active:scale-[0.99]"
                  >
                    <Icon className="h-6 w-6 text-[var(--ink)] transition-transform duration-200 group-hover:scale-105" />
                    <div className="mt-4">
                      <h2 className="font-display text-lg font-bold">
                        {card.title}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--slate-muted)]">
                        {description}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        );
      }}
    </StaffShell>
  );
}
