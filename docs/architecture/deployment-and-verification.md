# Triển khai, tài nguyên và kiểm chứng

Thiết kế v1.0 · 12/12/2026 · [Kiến trúc tổng thể](../02-system-architecture.md).

Không chứa lệnh đã thực thi trên VPS. Các ngưỡng tài nguyên, RPO/RTO và thời gian phản hồi dưới đây là mục tiêu cần đo; chưa phải kết quả chạy thật.

## 1. Môi trường

| Môi trường | Frontend | Backend / dữ liệu | Dịch vụ tiền |
|---|---|---|---|
| Local | Vite localhost:5173, proxy `/api` và `/media` sang API | Node localhost:8787; PostgreSQL 16 Docker riêng, cổng local đề xuất 15432 | MOCK mặc định; sandbox khi đã cấu hình callback public hợp lệ |
| CI/test | Build frontend từ lockfile | PostgreSQL 16 tạm, dữ liệu giả và tên DB test; không dùng VPS/DB sản phẩm khác | MOCK có thể điều khiển lỗi; sandbox integration tách job có cấu hình riêng |
| Demo online | Cloudflare Pages trên custom subdomain | Một container Elixir sau Caddy, `elixir_db` trên PG16 dùng chung | VNPAY sandbox nếu đã cấp quyền; MOCK có nhãn tách biệt |

Không đặt staging nặng thường trực trên VPS 1 GB đang chứa các ứng dụng khác. Test tải, restore và migration thử chạy local/CI hoặc môi trường biệt lập. Trước demo phỏng vấn phải kiểm tra lại link và không phụ thuộc vào việc máy local đang mở.

## 2. Tận dụng hạ tầng hiện có

- Caddy hiện có tiếp nhận hostname `elixir-api.<ten-mien>.id.vn`, reverse proxy đến service Elixir trên network `web_net`. Frontend `elixir.<ten-mien>.id.vn` trỏ Pages; tên miền thực sẽ lấy từ cấu hình người dùng, không tự chọn DNS record đang dùng.
- Tạo database `elixir_db` và role riêng; không dùng tài khoản DB của Flux/Oruva và không đặt bảng Elixir chung schema ứng dụng khác. Role runtime không có SUPERUSER/CREATEDB/CREATEROLE/DDL; migrator riêng dùng khi phát hành.
- Database riêng vẫn dùng chung PostgreSQL process/CPU/RAM và quản trị cụm; đây là cách ly quyền/dữ liệu, không phải cách ly tài nguyên hoàn toàn.
- Container API không publish cổng Internet. Chỉ Caddy có đường HTTP vào; PostgreSQL không mở cổng ngoài chỉ để Elixir kết nối.
- Upload mount ở thư mục riêng dự kiến `/opt/apps/elixir-data/uploads`; secret production ở cấu hình môi trường riêng, không nằm trong image/Git. Không dùng đường dẫn của dự án khác.
- Đề xuất file Compose riêng của Elixir nối external network hiện có. Không sửa script `deploy_to_vps.ps1`, restart toàn bộ infra hoặc chạy dọn Docker chung trong pha kiến trúc.
- Backend image build local/CI rồi chuyển/pull lên VPS, không chạy Vite/TypeScript build hoặc cài devDependencies lúc service đang phục vụ trên máy RAM nhỏ.

Trước triển khai thực tế cần đọc lại cấu hình hiện hành và đo RAM/CPU/disk/swap, kiến trúc CPU, network/Caddy/DB role. Thông tin handoff là ảnh chụp quá khứ; không phải giấy xác nhận VPS còn đủ chỗ hôm nay. Không tự nâng PostgreSQL hoặc dừng ứng dụng khác để làm Elixir chạy được.

## 3. Ngân sách tài nguyên ban đầu

| Thành phần Elixir | Cấu hình/mục tiêu khởi điểm | Cách đánh giá |
|---|---|---|
| API container ở VPS 2 GB | Memory limit 256 MiB, Node old-space 128 MiB; CPU quota 0,5 core | Đo RSS/peak và p95 khi chạy đủ kịch bản; nếu không đủ thì điều chỉnh dựa số đo, không khẳng định đạt trước |
| Hash mật khẩu/xử lý ảnh | Mỗi loại tối đa 1 tác vụ cùng lúc, hàng chờ hữu hạn; ảnh tối đa 4 megapixel | Kiểm tra 429 khi quá tải và không OOM ảnh/mật khẩu cạnh tranh |
| DB pool Elixir | Tổng tối đa 4 connection, worker dùng cùng pool; acquire timeout 1 giây | Theo dõi chờ pool, transaction dài và ảnh hưởng ứng dụng khác |
| Jobs | Tối đa 1 job mạng cùng lúc; tick 10 giây | Lease phục hồi sau restart, không có vòng retry chiếm CPU liên tục |
| Polling | Nội bộ 2 giây lúc active, khách 5 giây; khi tab ẩn giảm 15–30 giây | Đo tải 20 phiên và độ tươi danh sách active |
| Lưu trữ | Dự trù 0,5–1 GB cho hai image release; theo dõi DB, media và backup riêng | Chỉ deploy sau khi tính phần trống thực sau pull/backup; không dọn image của dự án khác |
| Log/ảnh | Docker log 5MiB × 3; ảnh tối đa 100MiB ở demo, cảnh báo trước đầy | Rotation, upload limit; không lưu log không giới hạn trên ổ 20GB |

VPS 1 GB chỉ cân nhắc thử backend sau khi đo được headroom và đã backup; đề xuất dùng local trong giai đoạn đầu, dùng VPS sau nâng 2 GB theo dự định người dùng. Swap không được tính như RAM phục vụ thường xuyên. Tăng RAM không tự giải quyết CPU 1 core hoặc ổ đĩa đầy.

Các ngưỡng trên chỉ áp dụng service mới. Không thay giới hạn Redis/PostgreSQL/các service cũ mà chưa có phân tích và công việc triển khai riêng.

## 4. Pages, miền và bộ nhớ đệm

Đề xuất npm workspaces, build từ root bằng lockfile; Pages output `client/dist`. Dùng Git integration với production branch `release`; phát hành frontend sau khi backend tương thích đã lên và smoke test. Nhánh phát triển không tự thay backend/DB production. Cấu hình chính xác root/build sẽ được kiểm trong Foundation.

Frontend build chỉ có API base URL công khai, tên app và cờ hiển thị demo; không đưa DB URL, secret VNPAY hoặc khóa phiên vào biến Vite. Khi API URL đổi cần build frontend đúng môi trường.

Pages phục vụ SPA fallback; kiểm tra truy cập trực tiếp/reload route khách và nội bộ, không để top-level `404.html` làm mất fallback. Asset có hash cache dài, HTML được revalidate; API phiên/tiền/kho không CDN cache. [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/), [SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/)

Tài liệu React hiện tại của Cloudflare dẫn dự án mới sang Workers; Pages vẫn có hướng dẫn build/custom domain và phù hợp ưu tiên hạ tầng của người dùng. Đề xuất giữ Pages cho frontend tĩnh, kiểm tra khả năng tạo/configure project khi triển khai; không thêm Workers/Functions nếu chưa cần. [Cloudflare React](https://developers.cloudflare.com/pages/framework-guides/deploy-a-react-site/)

Kiểm tra HTTPS cho cả hai hostname, cấu hình Origin allowlist và cookie trên custom domain. Preview pages.dev không được tự trỏ production API có cookie. Không chuyển sang cookie Domain rộng để làm preview hoạt động.

## 5. VNPAY sandbox và mức bằng chứng

| Hạng mục | Quyết định | Trạng thái hiện tại |
|---|---|---|
| Khởi tạo thanh toán | Tạo redirect URL có chữ ký 2.1.0 theo dữ liệu intent | Có tài liệu chính thức; chưa có credential cấu hình |
| IPN và Return | IPN xác minh/settle, Return chỉ chuyển UI tra cứu | Chưa đăng ký callback hoặc chạy end-to-end |
| QueryDR | Reconcile trước khi cho thu lại khi kết quả không rõ | Có tài liệu công khai; chưa chứng minh quyền của merchant |
| Refund | Giữ trần hoàn, request riêng, chờ bằng chứng hoàn tất | Có đặc tả; khả năng sandbox thực tế phải kiểm bằng tài khoản được cấp |
| MOCK | Điều khiển lặp, timeout, lỗi, hoàn và callback đến muộn | Sẽ viết để kiểm logic; không giả mạo nhãn VNPAY |

Nguồn: [PAY](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html), [IPN/chữ ký](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html), [QueryDR/refund](https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr%26refund.html). Những trang này có kết quả tìm kiếm trên tên miền chính thức, nhưng một số lần mở trực tiếp bị công cụ báo không truy cập được. Không coi việc thấy tài liệu là đã kiểm thử endpoint hoặc có quyền đăng ký merchant.

Trước lát cắt sandbox: người dùng có tài khoản thử nghiệm hợp lệ, nhận thông tin qua kênh của nhà cung cấp; secret nhập vào cấu hình riêng, không gửi vào tài liệu/chat/Git. Chỉ tiếp tục cam kết tích hợp đã chạy sau khi thử payment/IPN/query với callback HTTPS của môi trường thực.

Nếu refund bị hạn chế ở sandbox: VNPAY payment vẫn có thể là tích hợp thật đã kiểm; refund được minh họa bằng giao dịch MOCK riêng. UI, báo cáo QA và CV phải phân biệt hai mức. Không ghi một refund VNPAY là thành công chỉ vì bộ giả lập trả thành công.

Trước tích hợp cần lấy đủ đặc tả encoding, status và ACK đúng phiên bản; tạo test vector chữ ký và kiểm tra với sandbox. Không dùng raw GET query đã parse lại tùy tiện làm chuỗi ký nếu làm thay đổi canonicalization.

## 6. Quan sát, backup và khôi phục

### Log và health

- Log JSON: timestamp, requestId, actor ID nội bộ, operation, object ID, status, duration, safe_error_code. Không log password/cookie/credential/raw IPN query hoặc toàn URL thanh toán.
- `/health/live` kiểm process, `/health/ready` kiểm DB và schema version tương thích; không làm query nặng hoặc tiết lộ tên user/connection string.
- Theo dõi đơn chờ phản hồi, payment/refund NEEDS_REVIEW, jobs hết lease, lô đang COUNTING lâu, mismatch projection/ledger, pool timeout và disk capacity. Các cảnh báo nghiệp vụ hiển thị cho quản lý, không tự gửi thông báo ra tài khoản ngoài.
- Mức khởi điểm: cảnh báo khi disk còn dưới 20% hoặc 2GB, API gần memory limit, hoặc projection lệch; điều chỉnh theo số đo. Không áp dụng metric bên ngoài có phí khi chưa được chọn.

### Backup

- Trước migration: `pg_dump` định dạng custom của riêng `elixir_db`, kiểm tra archive đọc được. Dùng client PG cùng major hoặc bản tương thích được kiểm; không dump toàn cụm bằng tài khoản ứng dụng.
- Hằng ngày giữ dump và bộ ảnh Elixir; bản đầu không xóa vật lý ảnh đã được tham chiếu để dump online và backup file sau đó không mất ảnh snapshot. Không ghi đè ảnh theo key cũ.
- Giữ hai bản gần nhất trên VPS nếu đủ chỗ, ít nhất bảy bản off-host theo quy trình backup hiện có. Việc thêm vào sync của người dùng là công việc deploy sau này; chưa chạy/sửa script backup.
- Secret môi trường được quản lý/backup riêng có bảo vệ; không đóng gói vào image hoặc archive mã nguồn. Dữ liệu thật nếu phát sinh không được đưa vào repo/demo.
- Mục tiêu RPO 24 giờ, RTO 60 phút cho demo; chỉ công bố đạt sau buổi restore thử.

### Restore và rollback

Restore vào DB mới biệt lập trước, chạy kiểm tra FK, số chứng từ, số dư kho, tổng tiền/chi phí, quyền truy cập và ảnh. Không restore đè database của app khác. Ghi bằng chứng theo commit và bản backup.

Deploy backend theo image immutable gắn commit; migration chạy một lần bằng migrator trước khi chuyển service. Frontend cũ phải hoạt động với API mới trong cửa sổ chuyển phiên bản. Nếu app lỗi nhưng schema tương thích, quay image trước; nếu migration phá tương thích thì dùng kế hoạch forward fix hoặc restore có công bố mất dữ liệu sau điểm backup, không chạy down migration mù.

Phát hành có smoke test: guest tạo đơn, cashier nhận, barista pha/giao, cashier thanh toán, manager thấy ledger đúng; kiểm login/cookie sau reload, IPN/query và uploaded image sau restart.

## 7. Ma trận kiểm chứng kiến trúc

| Nhóm ca sản phẩm | Cơ chế chịu trách nhiệm | Loại bằng chứng cần có |
|---|---|---|
| TC-01 đến TC-04 | Contracts, catalog revision, recipe snapshot | Unit phép tính + API validation + E2E thay giá |
| TC-05 đến TC-12 | Order batch/unit/attempt, transition và projection | Integration state machine + E2E nhiều vai trò |
| TC-13 đến TC-17 | Provider adapter, capture unique, cash ledger/shift | Sandbox riêng + MOCK lỗi + DB/ca đối chiếu |
| TC-18 đến TC-23 | Approval, reservations, refund cap, cost/revenue entries | Hai connection cạnh tranh + hủy/làm lại/hoàn từng ly |
| TC-24 đến TC-28 | Decimal, item lock, lot FEFO và expiry recheck | PostgreSQL thật với barrier, không dùng SQLite thay khóa |
| TC-29 đến TC-36 | Sơ chế/kiểm kê/chứng từ bất biến | Conservation quantity/value, FK/unique/check và truy nguồn |
| TC-37 đến TC-40 | Revenue/cost ledger, query snapshot và export quyền | D-01/D-02 khớp số, CSV an toàn và không lộ chi phí |
| TC-41 đến TC-45 | Customer ownership, benefit claims và loyalty ledger | Điểm/mã cạnh tranh, hoàn và đảo điểm có snapshot |
| TC-46 đến TC-49 | Session DB, object policy, QR và table session | Direct API trái quyền, revoke session/role có hiệu lực |
| TC-50 đến TC-53 | Idempotency, reconcile, transaction rollback | Mất response/restart giữa chừng, không tăng tiền/kho/điểm |
| TC-54 đến TC-58 | Frontend states, polling, load, deployment/restore | Browser thật, k6, backup restore và ba demo tái tạo |

Vitest kiểm phép tính/rule; PostgreSQL 16 integration kiểm locks/constraints và ledger. Playwright kiểm các phiên khác vai trò, mất kết nối và cookie giữa hai origin. Không dùng chỉ test frontend/mocks để tuyên bố kiểm chứng transaction.

Đo p95 trên môi trường công bố, dữ liệu 10.000 đơn và 20 phiên active; ghi cả warm/cold, error rate, pool wait, CPU/RSS và ảnh hưởng ứng dụng khác. Không chạy stress test trên VPS đang phục vụ app khác. Mục tiêu API nội bộ p95 dưới 1 giây và cập nhật active trong 5 giây phải được đo lại sau triển khai; không bao gồm thời gian khách trả tiền/nhà cung cấp.

## 8. Trạng thái triển khai và kiểm chứng (cập nhật 27/12/2026)

Toàn bộ **5/5 giai đoạn triển khai ứng dụng** đã hoàn tất trên nhánh `master` (23 commit, `645d782`..`6dae9f4`). Chi tiết ánh xạ commit, màn hình và kết quả kiểm thử xem tại [Báo cáo tiến độ triển khai](../03-implementation-status.md).

### Đã hoàn tất và kiểm chứng cục bộ
- **Cơ sở dữ liệu & backup:** 55 bảng PostgreSQL 16 (5 migration `0000`–`0004`), seed idempotent, đã backup (`infra/backups/elixir_20261226_111431.dump`) và restore kiểm chứng vào DB tạm `elixir_restore_check` (`tables=55, foreignKeys=92`) bằng `infra/scripts/backup-pg.ps1` và `infra/scripts/restore-verify-pg.ps1`.
- **Cấu hình triển khai đã tạo:** `Dockerfile` (Node 24 Alpine, giới hạn 256 MiB / `--max-old-space-size=128`), `infra/docker-compose.prod.yml` (external `web_net`, không publish port host), `infra/Caddyfile.elixir.example` và `client/public/_redirects` (`/* /index.html 200`).
- **Kiểm thử tự động sau commit `6dae9f4`:**
  - `npm run typecheck` — PASS (4/4 workspaces).
  - `npm run build` — PASS (4/4 workspaces; `FlavorBurst3DCanvas` và `/staff/*` tách chunk lazy-load).
  - `npm run test:unit` — **18/18 PASS** (`@elixir/domain`).
  - `npm run test:integration` — **11/11 PASS** (5 file chạy tuần tự trên PostgreSQL 16 thật).
  - `npm run test:e2e` — **7/7 PASS** (Playwright Chromium: `slice-a1`..`slice-c`).

### Hạng mục còn chờ môi trường ngoài thực tế
- **VNPAY sandbox thật:** Chưa có merchant credential thật và chưa chạy callback/IPN/QueryDR/refund trên endpoint public.
- **Triển khai VPS & Cloudflare Pages:** Chưa deploy lên VPS thực, chưa cấu hình Caddy/DNS/custom domain thật và chưa nối Cloudflare Pages live.
- **Benchmark tải p95:** Chưa đo p95/RSS/CPU trên VPS thật với 10.000 đơn và 20 phiên active.

### Lịch sử kiểm tra bộ tài liệu ngày 12/12/2026 (pha thiết kế ban đầu)

Đã chạy kiểm tra cấu trúc Markdown bằng Python trên bộ tài liệu v1.0 trước khi viết code:

- 12 file Markdown, 32 liên kết file nội bộ hợp lệ; đọc UTF-8 và đóng đủ code fence.
- 21 FR, 50 BR, 58 TC đủ dãy, không trùng định nghĩa hoặc tham chiếu ID chưa có. Ma trận kiến trúc bao phủ đủ 58 TC bằng các nhóm ca.
- Hai ví dụ JSON hợp lệ về cú pháp; ba khối Mermaid được kiểm loại sơ đồ, fence và tên entity ERD so với data dictionary.
- Phép tính demo D-01/D-02, biến thể làm lại trước giao và phân bổ phần dư decimal được đối chiếu bằng Decimal.
