# Báo cáo tiến độ triển khai — Elixir

Cập nhật ngày **27/12/2026** · Nhánh `master` · HEAD `6dae9f4` (23 commit, `645d782`..`6dae9f4`).

Tài liệu này là đầu mối tổng hợp tiến độ thực tế của **5/5 giai đoạn triển khai** sau khi toàn bộ mã nguồn, migration, test cục bộ và cấu hình triển khai đã được commit và kiểm chứng.

---

## 1. Tổng quan tiến độ theo giai đoạn

| Giai đoạn | Phạm vi | Migration SQL | Commits | Trạng thái cục bộ |
|---|---|---|---|---|
| **Giai đoạn 1 — Foundation + Vertical Slice A1** | Monorepo npm workspaces, PG16 Docker, Drizzle schema cốt lõi, seed idempotent, health/auth/CSRF/catalog, UI `C01`, `C02`, `S01` | `0000_safe_hitman.sql` | `645d782`, `77d4ad4`, `b838c10`, `0852325`, `c2d793f` | Hoàn tất & đã kiểm chứng |
| **Giai đoạn 2 — Vertical Slice A2** | Guest session, đơn hàng, POS **đa tab** (`S03`), KDS (`S07`), ca làm (`S08`–`S09`), thanh toán tiền mặt, idempotency, UI `C03`–`C06` & `S02`–`S09` | `0001_sloppy_black_widow.sql` | `73658ff`, `2d6f243`, `3247696`, `a3930a6`, `c9e7241` | Hoàn tất & đã kiểm chứng |
| **Giai đoạn 3 — Vertical Slice A3** | Giữ/xuất kho **FEFO**, bảo toàn giá vốn, nhập lô, cổng thanh toán **`MOCK`** + khử lặp IPN, sổ cái doanh thu/giá vốn, báo cáo cốt lõi (`S36`–`S37`) | `0002_parched_mariko_yashida.sql` | `441a65a`, `ee16008`, `f764ffe`, `07ad719`, `e0aac4a` | Hoàn tất & đã kiểm chứng |
| **Giai đoạn 4 — Release B** | Duyệt ngoại lệ, lô sơ chế (`INV-MANGO-RAW` → `LOT-PUREE-01`), hủy hao hụt, kiểm kê kho, hủy/làm lại/hoàn tiền, truy vết theo ly (`S40`), báo cáo hao hụt & `afterLossVnd` | `0003_crazy_blade.sql` | `de2d2b7`, `901f9ee`, `c7053a8`, `4e6d1d4` | Hoàn tất & đã kiểm chứng |
| **Giai đoạn 5 — Release C & Sẵn sàng triển khai** | Phiên tại bàn & QR (`S12`, `/table/:qrPublicId`), tài khoản thành viên/`recoveryCode`/loyalty (`/member`), khuyến mãi & phân bổ phần dư lớn nhất (`S30`, `ELIXIR10K`), hero 3D Three.js (`FlavorBurst3DCanvas` lazy-load), Dockerfile/Compose prod/Caddy/Pages `_redirects`, script backup & restore-verify PG16 | `0004_wakeful_vance_astro.sql` | `a370bcf`, `b6f2834`, `de294ae`, `6dae9f4` | Hoàn tất & đã kiểm chứng |

---

## 2. Cơ sở dữ liệu & dữ liệu mẫu

- **Tổng số bảng:** **55 bảng** PostgreSQL 16 (5 migration tuần tự `0000`–`0004`).
- **Số khóa ngoại được kiểm chứng qua restore thử:** **92 FK** (`tables=55, foreignKeys=92`).
- **Migration files:**
  1. `server/db/migrations/0000_safe_hitman.sql`
  2. `server/db/migrations/0001_sloppy_black_widow.sql`
  3. `server/db/migrations/0002_parched_mariko_yashida.sql`
  4. `server/db/migrations/0003_crazy_blade.sql`
  5. `server/db/migrations/0004_wakeful_vance_astro.sql`
- **Seed idempotent** (`npm run db:seed`):
  - `categories=5`, `products=10`, `tables=8` (`B01`–`B08`), `users=5` (`owner`, `manager`, `cashier`, `barista`, `inventory`, mật khẩu `ElixirDemo#2026`).
  - Lô nguyên liệu: `INV-MANGO-RAW` / `LOT-MANGO-01` (`10.000g / 300.000đ`), `LOT-PUREE-01` (`6.000g / 300.000đ`).
  - Công thức: `RECIPE-MANGO-L-V1` (giá vốn mẫu `10.100đ`/ly có topping).
  - Khuyến mãi: `ELIXIR10K` (`FIXED`, giảm `10.000đ`, tối thiểu `40.000đ`, giới hạn `100`).

---

## 3. Cấu hình triển khai & vận hành đã tạo

| Tệp | Vai trò |
|---|---|
| [Dockerfile](../Dockerfile) | Image Node 24 Alpine, giới hạn RAM `256m` (`--max-old-space-size=128`) |
| [infra/docker-compose.yml](../infra/docker-compose.yml) | PostgreSQL 16 phát triển cục bộ (`localhost:15432`) |
| [infra/docker-compose.prod.yml](../infra/docker-compose.prod.yml) | Compose production nối external network `web_net`, không publish port host |
| [infra/Caddyfile.elixir.example](../infra/Caddyfile.elixir.example) | Mẫu cấu hình reverse proxy Caddy |
| [client/public/_redirects](../client/public/_redirects) | Quy tắc SPA fallback cho Cloudflare Pages (`/* /index.html 200`) |
| [infra/scripts/backup-pg.ps1](../infra/scripts/backup-pg.ps1) | Dump `elixir_db` định dạng custom vào `infra/backups/*.dump` |
| [infra/scripts/restore-verify-pg.ps1](../infra/scripts/restore-verify-pg.ps1) | Restore kiểm chứng vào DB tạm `elixir_restore_check` rồi tự dọn |

---

## 4. Kết quả kiểm chứng cục bộ (đã chạy sau commit `6dae9f4`)

| Hạng mục | Lệnh | Kết quả |
|---|---|---|
| Migrations PG16 | `npm run db:migrate` | **PASS** — 5/5 migration áp dụng sạch, 55 bảng |
| Seed idempotent | `npm run db:seed` (chạy 2 lần) | **PASS** — không nhân đôi dữ liệu |
| Backup & Restore PG16 | `backup-pg.ps1` + `restore-verify-pg.ps1` | **PASS** — `elixir_20261226_111431.dump` restore vào `elixir_restore_check`: `tables=55, foreignKeys=92` |
| Typecheck | `npm run typecheck` | **PASS** — 4/4 workspaces (`@elixir/contracts`, `@elixir/domain`, `@elixir/server`, `@elixir/client`) |
| Build | `npm run build` | **PASS** — 4/4 workspaces; `FlavorBurst3DCanvas` và `/staff/*` được tách chunk lazy-load |
| Unit tests | `npm run test:unit` | **PASS** — **18/18** test (5 file `@elixir/domain`) |
| Integration tests (PG16 thật) | `npm run test:integration` | **PASS** — **11/11** test (5 file chạy tuần tự `--no-file-parallelism`: `auth-and-catalog`, `slice-a2-orders-kds-shifts`, `slice-a3-fefo-mock-reports`, `slice-b-production-counts-exceptions-trace`, `slice-c-tables-loyalty-promos`) |
| E2E tests (Playwright Chromium) | `npm run test:e2e` | **PASS** — **7/7** test (`slice-a1` 3/3, `slice-a2` 1/1, `slice-a3` 1/1, `slice-b` 1/1, `slice-c` 1/1) |

---

## 5. Ranh giới trung thực: Đã kiểm chứng vs Chờ môi trường thật

### Đã kiểm chứng cục bộ
- Khóa/FEFO, bảo toàn giá vốn, D-01/D-02/D-03, idempotency và khử lặp IPN trên cổng `MOCK`.
- Luồng đầy đủ Release B (duyệt ngoại lệ, sơ chế, hao hụt, kiểm kê, hoàn/làm lại, truy vết `S40`).
- Luồng đầy đủ Release C (QR/phiên tại bàn, thành viên/`recoveryCode`/loyalty, khuyến mãi phân bổ phần dư lớn nhất, hero 3D Three.js).
- Backup/restore PostgreSQL 16 thực tế và toàn bộ build/typecheck/unit/integration/E2E trên máy cục bộ.

### Chờ môi trường ngoài thực tế (chưa tuyên bố hoàn tất)
- **VNPAY sandbox thật:** Chưa có tài khoản/credential merchant thật, chưa đăng ký callback HTTPS public hoặc chạy giao dịch/IPN/QueryDR/refund trực tiếp với VNPAY.
- **Triển khai production (VPS & Cloudflare Pages):** Chưa đẩy image lên VPS thật, chưa cấu hình DNS/Caddy/custom domain thật và chưa nối Cloudflare Pages live.
- **Đo tải p95 trên VPS:** Chưa chạy k6/benchmark trên hạ tầng VPS thực với dữ liệu 10.000 đơn và 20 phiên active.
