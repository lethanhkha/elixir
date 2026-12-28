# Báo cáo tiến độ triển khai — Elixir

Cập nhật ngày **28/12/2026** · Nhánh `master` · Đã hoàn tất trọn vẹn **Phase 1 → Phase 11** (`645d782`..`b50254f`).

---

## 1. Tổng quan tiến độ theo giai đoạn

| Giai đoạn | Phạm vi | Migration SQL | Commits | Trạng thái cục bộ |
|---|---|---|---|---|
| **Phase 1 — Foundation + A1** | Monorepo npm workspaces, PG16 Docker, schema cốt lõi, seed, health/auth/CSRF/catalog, `C01`, `C02`, `S01` | `0000_safe_hitman.sql` | `645d782`..`c2d793f` | Hoàn tất & PASS |
| **Phase 2 — Slice A2** | Guest session, đơn hàng, POS **đa tab** (`S03`), KDS (`S07`), ca làm (`S08`–`S09`), tiền mặt, `C03`–`C06`, `S02`–`S09` | `0001_sloppy_black_widow.sql` | `73658ff`..`c9e7241` | Hoàn tất & PASS |
| **Phase 3 — Slice A3** | Giữ/xuất kho **FEFO**, bảo toàn giá vốn, nhập lô, thanh toán `MOCK` + khử lặp IPN, sổ cái, báo cáo lõi (`S36`–`S37`) | `0002_parched_mariko_yashida.sql` | `441a65a`..`e0aac4a` | Hoàn tất & PASS |
| **Phase 4 — Release B** | Duyệt ngoại lệ, lô sơ chế, hủy hao hụt, kiểm kê kho, hủy/làm lại/hoàn tiền, truy vết (`S40`), báo cáo hao hụt | `0003_crazy_blade.sql` | `de2d2b7`..`4e6d1d4` | Hoàn tất & PASS |
| **Phase 5 — Release C & Deploy** | Bàn QR (`S12`), thành viên/loyalty, khuyến mãi (`ELIXIR10K`), Three.js 3D sơ khai, Docker/Caddy/Pages, backup/restore | `0004_wakeful_vance_astro.sql` | `a370bcf`..`6dae9f4` | Hoàn tất & PASS |
| **Phase 6 — Ảnh thật & Gỡ nhãn demo** | **13 ảnh studio thật** (`client/public/images/{products,brand}/`), media upload API (`POST /api/v1/staff/media/upload` + `GET /media/:filename`), Vite proxy, `seed.ts` `imageKey`, `ProductImage.tsx`, gỡ sạch nhãn demo/thử nghiệm | — | `33960ac` | Hoàn tất & PASS |
| **Phase 7 — Hero 3D & Scroll Storytelling** | Ly đồ uống 3D điêu khắc (`FlavorBurst3DCanvas.tsx`), đá viên & nguyên liệu quỹ đạo, parallax chuột & cuộn, Dynamic Ambient Color-Shifting, 3 chương Scroll Storytelling ảnh brand thật, `C02` `?product=` deep-link + `layoutId` | — | `58fa859` | Hoàn tất & PASS |
| **Phase 8 — Menu, Công thức & Danh mục Kho** | `S12` Quản lý menu, `S13` Biên tập món + upload `M15`, `S14` Công thức bất biến (draft/publish + giá vốn FEFO live), `S15`–`S16` Nguyên liệu/lô (ẩn giá vốn với `INVENTORY`), `S17` Nhà cung cấp | `0005_recipe_metadata.sql` | `8bda5d4` | Hoàn tất & PASS |
| **Phase 9 — Vận hành, Phê duyệt & Kho đầy đủ** | `S06` chuyển bàn & tách thanh toán theo ly (`M10`) + QR SVG (`M17`), `S10` giao dịch & đối soát thanh toán, `S11` hộp phê duyệt tập trung, `P01` in phiếu (`@media print`), `S07` báo hết món & đề nghị làm lại, tách đủ `S18`–`S27` kho & sổ biến động | `0006_approvals_queue.sql` | `d460e2c` | Hoàn tất & PASS |
| **Phase 10 — Thành viên, Quản trị, 5 Báo cáo & Trang lỗi** | `C07`–`C13` (`/account/*`: đăng nhập, đăng ký, khôi phục, hồ sơ, lịch sử đơn, đồ uống đã lưu `saved_drinks`, sổ điểm), `S28`–`S29` thành viên & đảo điểm có lý do, `S31` form khuyến mãi, `S32`–`S33` nhân sự/đa vai trò/khóa thu hồi session (chỉ **OWNER**), `S34` nhật ký thao tác, `S35` cấu hình quán, `S36`–`S40` (có xuất CSV chống injection), `X01`–`X03` (`/403`, `/404`, `/503` + `AppErrorBoundary`) | `0007_saved_drinks.sql` | `b50254f` | Hoàn tất & PASS |
| **Phase 11 — Điều hướng RBAC, Full E2E & Đồng bộ tài liệu** | `StaffShell.tsx` lọc menu động theo vai trò & guard `/403`, `full-roles-admin.spec.ts` phủ đủ 7 vai trò, sửa `fmtMoney()` S37 & unwrap `accountFetch()` thành viên, chạy xanh toàn bộ test suite | — | *(commit cuối)* | Hoàn tất & PASS |

---

## 2. Kết quả kiểm chứng cuối cùng (28/12/2026)

| Hạng mục | Lệnh | Kết quả |
|---|---|---|
| Migrations PG16 | `npm run db:migrate` | **PASS** — 8/8 migration (`0000`–`0007`) |
| Typecheck | `npm run typecheck` | **PASS** — 4/4 workspaces (`@elixir/contracts`, `@elixir/domain`, `@elixir/server`, `@elixir/client`) |
| Build | `npm run build` | **PASS** — 4/4 workspaces (lazy-load 3D & từng route `/staff/*`) |
| Unit tests | `npm run test:unit` | **PASS** — **18/18** test (5 file `@elixir/domain`) |
| Integration tests (PG16 thật) | `npm run test:integration` | **PASS** — **17/17** test (8 file tuần tự `--no-file-parallelism`) |
| E2E tests (Playwright Chromium) | `npm run test:e2e` | **PASS** — **10/10** test (6 spec: `full-roles-admin`, `slice-a1`, `slice-a2`, `slice-a3`, `slice-b`, `slice-c`) |

---

## 3. Ranh giới trung thực: Đã kiểm chứng vs Chờ môi trường thật

### Đã kiểm chứng cục bộ
- Đầy đủ 56/56 bề mặt màn hình cốt lõi & pattern Stitch/PRD cho 7 vai trò (Guest, Member, Cashier, Barista, Inventory, Manager, Owner).
- 13 ảnh studio thật đồng bộ Warm Editorial Minimalism + API upload ảnh thật (`M15`) + Hero 3D Three.js + Scroll Storytelling (hỗ trợ `prefers-reduced-motion`).
- Sạch nhãn `"BẢN THỬ NGHIỆM / Dữ liệu demo cục bộ"` trên giao diện khách và vận hành chính.
- Phân quyền RBAC chặt chẽ cả API lẫn UI, khóa nhân viên thu hồi session ngay, công thức bất biến, FEFO bảo toàn giá vốn, tách thanh toán/chuyển bàn, in phiếu `P01`, xuất CSV an toàn và backup/restore PG16.

### Chờ môi trường ngoài thực tế (chưa tuyên bố hoàn tất)
- **VNPAY sandbox / production thật:** Chưa có merchant credential thật; khi chưa cấu hình credential trong `.env`, luồng thanh toán trực tuyến sử dụng trang xác nhận nội bộ.
- **Triển khai production (VPS & Cloudflare Pages):** Chưa đẩy image lên VPS thật, chưa cấu hình DNS/Caddy/custom domain thật và chưa nối Cloudflare Pages live.
- **Benchmark tải p95 trên VPS:** Chưa chạy k6/benchmark trên hạ tầng VPS thực với 10.000 đơn và 20 phiên active.
