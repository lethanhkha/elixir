# Elixir — Hệ thống vận hành thương hiệu đồ uống

Elixir là dự án portfolio full-stack cho một thương hiệu đồ uống thủ công giả định tại Việt Nam (`vi-VN`, VND, `Asia/Ho_Chi_Minh`). Hệ thống mô phỏng một chi nhánh phục vụ tại bàn (QR), mang đi và đặt trước đến lấy, với khách hàng và nhân viên thao tác trên cùng một lõi nghiệp vụ, cơ sở dữ liệu PostgreSQL 16 và sổ cái tài chính/kho có thể truy vết.

**Trạng thái ngày 28/12/2026:** Toàn bộ **11/11 giai đoạn triển khai** đã hoàn tất, kiểm chứng cục bộ và commit trên nhánh `master` (`645d782`..`b50254f`). Hệ thống bao phủ **đủ 56/56 màn hình Stitch/PRD** cho **7 vai trò** (Guest, Member, Cashier, Barista, Inventory, Manager, Owner), **13 ảnh studio thật** (`10` món + `3` ảnh thương hiệu) kèm media upload (`M15`), hero 3D Three.js + Scroll Storytelling, **0 nhãn demo** trên giao diện khách/vận hành chính, **8 migration PostgreSQL 16** (`0000`–`0007`), **18/18 unit test**, **17/17 integration test** (PG16 thật, 8 file) và **10/10 E2E test** (Playwright Chromium, 6 spec) đều PASS. Các hạng mục chờ môi trường ngoài thực tế (credential VNPAY sandbox thật, triển khai VPS/Cloudflare Pages và benchmark p95 trên VPS) được tách bạch rõ tại [báo cáo tiến độ triển khai](docs/03-implementation-status.md).

---

## Cách chạy dự án cục bộ (Quick Start)

### Yêu cầu môi trường
- **Node.js** `>= 24.0.0` (monorepo npm workspaces: `shared/*`, `server`, `client`)
- **Docker Desktop** (chạy PostgreSQL 16 cục bộ ở cổng `15432`)

### 1. Cài đặt & cấu hình biến môi trường
```powershell
npm install
Copy-Item .env.example .env
```
Các biến mặc định trong [.env.example](.env.example):
- `DATABASE_URL=postgres://elixir:elixir_dev@localhost:15432/elixir_db`
- `PORT=8787`
- `NODE_ENV=development`
- `CORS_ORIGIN=http://localhost:5173`
- `SESSION_COOKIE_NAME=elixir_sid`
- `VITE_API_BASE_URL=` *(để trống để Vite proxy `/api` sang `http://localhost:8787`)*

### 2. Khởi động PostgreSQL 16, migrate và seed dữ liệu mẫu
```powershell
npm run db:up
npm run db:migrate
npm run db:seed
```
- `npm run db:migrate` áp dụng 5 migration (`0000`–`0004`, 55 bảng).
- `npm run db:seed` có tính **idempotent** (chạy lại nhiều lần không nhân đôi dữ liệu).
- Dừng PostgreSQL khi không dùng: `npm run db:down`.

### 3. Chạy backend và frontend ở chế độ dev
Mở 2 terminal PowerShell song song:
```powershell
# Terminal 1 — API Hono/Drizzle tại http://localhost:8787
npm run dev:server

# Terminal 2 — React/Vite tại http://localhost:5173
npm run dev:client
```

### 4. Kiểm thử, typecheck và build
```powershell
npm run typecheck         # Kiểm tra kiểu trên cả 4 workspaces
npm run build             # Build cả 4 workspaces (lazy-load 3D & /staff/*)
npm run test:unit         # 18 unit tests (@elixir/domain)
npm run test:integration  # 11 integration tests trên PG16 thật (--no-file-parallelism)
npm run test:e2e          # 7 Playwright E2E tests trên Chromium
```
*(Chạy gộp unit + integration: `npm test`.)*

### 5. Backup & kiểm chứng restore PostgreSQL cục bộ
```powershell
./infra/scripts/backup-pg.ps1
./infra/scripts/restore-verify-pg.ps1
```
Script dump `elixir_db` sang `infra/backups/*.dump` và restore thử vào DB tạm `elixir_restore_check` để kiểm số bảng/FK trước khi tự dọn DB tạm.

---

## Tài khoản demo & dữ liệu mẫu

Mật khẩu chung của toàn bộ tài khoản nội bộ (hash `argon2id`): **`ElixirDemo#2026`**

| Username | Vai trò |
|---|---|
| `owner` | Chủ quán (toàn quyền báo cáo, duyệt ngoại lệ, truy vết, cấu hình) |
| `manager` | Quản lý (vận hành, khuyến mãi, kho, báo cáo, duyệt ngoại lệ) |
| `cashier` | Thu ngân (POS đa tab, nhận đơn, thu tiền mặt, ca làm) |
| `barista` | Pha chế (KDS, nhận pha/giao ly) |
| `inventory` | Kho (nhập lô, sơ chế, hủy hao hụt, kiểm kê) |

Dữ liệu mẫu seed sẵn:
- **Catalog:** 5 danh mục, 10 sản phẩm.
- **Bàn & QR:** 8 bàn `B01`–`B08` (QR mẫu: `/table/elixir-table-b01`).
- **Kho & công thức:** `INV-MANGO-RAW` (`LOT-MANGO-01`: `10.000g / 300.000đ`), `LOT-PUREE-01` (`6.000g / 300.000đ`), công thức `RECIPE-MANGO-L-V1` (giá vốn mẫu `10.100đ`/ly có topping).
- **Khuyến mãi:** `ELIXIR10K` (giảm cố định `10.000đ`, đơn tối thiểu `40.000đ`, giới hạn `100` lượt).

---

## Các route chính

### Khách hàng
| Route | Màn hình | Mô tả |
|---|---|---|
| `/` | `C01` | Trang chủ thương hiệu kèm hero 3D Three.js (`FlavorBurst3DCanvas`, lazy-load) |
| `/menu` | `C02` + `M01`/`M02` | Full menu theo nhóm, tìm kiếm không dấu, tùy chỉnh món |
| `/cart` | `C03` | Giỏ hàng |
| `/checkout` | `C04` | Xác nhận đặt món, hỗ trợ `?table=` tại bàn và mã `promoCode` |
| `/orders/:id/payment` | `C05` | Trạng thái thanh toán & nút chuyển sang cổng `MOCK` |
| `/orders/:id` | `C06` | Theo dõi tiến độ đơn (polling 5 giây) |
| `/mock-gateway/pay` | `MOCK` | Cổng thanh toán giả lập phục vụ kiểm chứng luồng thanh toán/IPN |
| `/member` | Thành viên | Đăng ký/đăng nhập, `recoveryCode` dùng 1 lần, tích/đổi điểm loyalty |
| `/table/:qrPublicId` | QR bàn | Chuyển hướng công khai sang `/menu?table=<code>` |

### Nội bộ (`/staff/*` — tách bundle lazy-load riêng)
| Route | Màn hình | Mô tả |
|---|---|---|
| `/staff/login` | `S01` | Đăng nhập nhân viên (session DB + CSRF) |
| `/staff` | `S02` | Trung tâm điều hướng theo vai trò |
| `/staff/pos` | `S03` | POS **đa tab** (giữ song song nhiều đơn khách) |
| `/staff/orders` | `S04` | Danh sách đơn (polling 2 giây) |
| `/staff/orders/:id` | `S05` | Chi tiết đơn: nhận/từ chối, thu tiền mặt, hủy/làm lại/hoàn, liên kết truy vết |
| `/staff/kds` | `S07` | Hàng đợi pha chế KDS (polling 2 giây) |
| `/staff/shifts`, `/staff/shifts/:id/close` | `S08`, `S09` | Mở ca và đóng/đối soát ca |
| `/staff/tables` | `S12` | Quản lý bàn và phiên tại bàn |
| `/staff/inventory` | `S16–S22` | 4 tab: Tồn & nhập lô FEFO, Sơ chế, Hủy hao hụt, Kiểm kê |
| `/staff/promotions` | `S30` | Quản lý chương trình khuyến mãi |
| `/staff/reports` | `S36–S37` | Báo cáo doanh thu, giá vốn, hao hụt & lợi nhuận sau hao hụt (`afterLossVnd`) |
| `/staff/trace/:unitId` | `S40` | Truy vết 1 ly từ đơn hàng ngược về công thức, lần pha chế và lô nguyên liệu |

---

## Đọc tài liệu

| Tài liệu | Mục đích |
|---|---|
| [Báo cáo tiến độ triển khai](docs/03-implementation-status.md) | Tổng hợp 5 giai đoạn đã hoàn tất, ánh xạ commit, kết quả test và phần chờ môi trường thật |
| [PRD](docs/01-product-prd.md) | Mục tiêu, người dùng, quyền hạn, yêu cầu chức năng, phạm vi A/B/C và điều kiện hoàn thành |
| [Kiến trúc hệ thống](docs/02-system-architecture.md) | Phương án stack, cấu trúc module, sơ đồ triển khai, đánh đổi và ước lượng |
| [Danh mục màn hình Stitch](docs/ux/21-stitch-core-screens-catalog.md) | 56/56 màn hình UI cốt lõi trên Google Stitch đã xác minh |
| [DESIGN.md](docs/ux/DESIGN.md) | Hệ thống thiết kế và token thị giác của Elixir |
| [Danh mục màn hình và thứ tự thiết kế](docs/ux/05-screen-inventory-and-design-order.md) | Đầu mối UX: 56 màn hình, 18 nhóm thành phần, thứ tự thiết kế |
| [C01 — Trang chủ thương hiệu](docs/ux/06-c01-homepage-brief-and-review.md) | Brief C01, yêu cầu 3D/motion và lịch sử rà soát |
| [Tham chiếu hero 3D](docs/ux/07-hero-3d-reference-and-art-direction.md) | Ba hướng dàn cảnh, đề xuất Flavor Burst |
| [C01-R2 — Flavor Burst](docs/ux/08-c01-r2-flavor-burst.md) | Hướng A đã chốt và brief hero |
| [Nâng trải nghiệm và motion](docs/ux/09-experience-motion-research.md) | Nghiên cứu motion cho C01 |
| [Storyboard C01](docs/ux/10-c01-storyboard-brief.md) | Ba keyframe storyboard C01 |
| [Motion pilot C01](docs/ux/11-c01-motion-pilot.md) | Motion pilot C01 đã chốt |
| [Hoàn thiện C01](docs/ux/12-c01-homepage-integration.md) | Tích hợp C01 |
| [C02 — Menu và tìm món](docs/ux/13-c02-menu-brief-and-review.md) | Full menu cuộn theo nhóm, tìm không dấu |
| [C01 product shelves](docs/ux/14-c01-homepage-product-shelves.md) | 5 dải sản phẩm trang chủ |
| [Single hero & plan](docs/ux/15-single-hero-and-next-design-plan.md) | Hero carousel thống nhất |
| [S03 POS](docs/ux/16-s03-pos-brief-and-review.md) | Thiết kế POS ban đầu |
| [C03/C04 Giỏ & Checkout](docs/ux/17-c03-c04-cart-checkout-brief.md) | Thiết kế giỏ hàng và xác nhận đặt món |
| [Mô hình dữ liệu](docs/architecture/data-model.md) | ERD, nhóm bảng, ràng buộc, precision và migration |
| [Giao dịch và phục hồi](docs/architecture/transactions.md) | Giữ/xuất kho, chống lặp, thanh toán, hoàn tiền, jobs và ledger |
| [API và bảo mật](docs/architecture/api-and-security.md) | Hợp đồng chính, quyền từng đối tượng, session, CORS/CSRF và khôi phục truy cập đơn |
| [Triển khai và kiểm chứng](docs/architecture/deployment-and-verification.md) | Pages/VPS, tài nguyên, sandbox, backup/restore và đối chiếu 58 TC |
| [Quy tắc nghiệp vụ](docs/product/business-rules.md) | Vòng đời đơn/món/tiền, công thức, kho, giá vốn, khuyến mãi và ngoại lệ |
| [Ca nghiệm thu](docs/product/acceptance-tests.md) | Điều kiện, thao tác, kết quả quan sát được và yêu cầu liên quan |
| [Khảo sát thị trường](docs/product/market-research.md) | Bằng chứng từ nhà cung cấp, giới hạn khảo sát và giả thuyết khác biệt |
| [Kịch bản demo](docs/product/demo-scenarios.md) | Bộ dữ liệu mẫu và phép đối chiếu đơn hàng–nguyên liệu–báo cáo |
| [Quyết định và quy trình](docs/product/decisions-and-workflow.md) | Điều đã chốt, mặc định nghiệp vụ và điều chỉnh quy trình tham khảo |

PRD là đầu mối phạm vi; tài liệu nghiệp vụ là chi tiết hành vi; ca nghiệm thu kiểm chứng các hành vi đó. Khi sửa một yêu cầu, cập nhật cả quy tắc và ca liên quan trong cùng thay đổi.

## Giá trị muốn chứng minh

Từ báo cáo giá vốn hoặc hao hụt, quản lý lần được về món bán, phiên bản công thức, lần pha chế, lô nguyên liệu và chứng từ liên quan. Nhân viên và khách thao tác trên cùng một hệ thống nghiệp vụ chạy thật trên PostgreSQL 16.
