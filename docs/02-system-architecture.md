# Kiến trúc hệ thống Elixir

Phiên bản 1.0 · 12/12/2026 · **Đã được người dùng duyệt trong chat; chưa triển khai ứng dụng hoặc thay đổi VPS.**

Phần sản phẩm đã được người dùng chốt. Tài liệu này chuyển [PRD](01-product-prd.md) và 50 [quy tắc nghiệp vụ](product/business-rules.md) thành phương án kỹ thuật cho A/B/C, giữ nguyên phạm vi một thương hiệu/một chi nhánh.

## 1. Bối cảnh đã khảo sát

| Nguồn | Điều xác định được | Giới hạn bằng chứng |
|---|---|---|
| Người dùng, 12/12/2026 | Quen React; VPS hiện tại 1 vCPU/1 GB/20 GB, dự kiến nâng 2 GB cuối tháng; frontend dùng Cloudflare Pages, có tên miền id.vn | Chưa có tên miền cụ thể hoặc giá nâng gói; không cần thông tin bí mật để lập kiến trúc |
| `T:\VPS_Backups\AGENT_HANDOFF.md`, `VPS_OPERATIONS_HANDOFF.md` | Docker Compose, Caddy 2, PostgreSQL 16 và Redis 7 dùng chung; nhiều ứng dụng đang được triển khai | Đây là tài liệu bàn giao, không phải số đo VPS hiện tại |
| Manifest Flux được handoff dẫn tới | React/Vite/TypeScript, Express, Prisma, PostgreSQL, decimal.js, argon2 | Chỉ đọc manifest và metadata schema; không thực thi dự án hoặc đọc bí mật |
| Manifest Oruva được handoff dẫn tới | React/Vite/TypeScript, Hono, Drizzle, PostgreSQL, Zod, TanStack Query | Không suy ra người dùng thành thạo mọi thư viện chỉ vì dự án có dùng |

Handoff từng ghi RAM trống khoảng 369 MiB và ổ trống 5 GB. Không dùng những số cũ này để kết luận còn đủ tài nguyên cho Elixir. Không đọc nội dung dump dữ liệu, không giải nén backup, không chạy script deploy hoặc kết nối VPS trong pha này.

## 2. Quyết định cấu trúc và stack

### ADR-01 — Một backend chia module, một database riêng

Frontend React trên Pages gọi backend Node trên VPS. Backend chứa các module nghiệp vụ, cùng giao dịch PostgreSQL khi cần. Mỗi module có service/repository và giao diện công khai; module khác không tùy ý sửa bảng của nó.

Chọn **modular monolith**: triển khai một tiến trình backend, tổ chức mã theo nghiệp vụ. Đủ cho quy mô mục tiêu, có thể theo dõi giao dịch kho/tiền mà không phải đồng bộ nhiều dịch vụ độc lập. Báo cáo dùng truy vấn chỉ đọc trên dữ liệu đã ghi nhận.

### ADR-02 — So sánh hai stack gần kinh nghiệm hiện tại

| Phương án | Điểm thuận lợi | Đánh đổi | Quyết định |
|---|---|---|---|
| React/Vite + Express + Prisma + PostgreSQL | Gần Flux, ORM rõ mô hình và luồng CRUD | Các đường khóa kho vẫn cần SQL có tham số trong transaction; cần quy ước module riêng | Phương án thay thế hợp lệ nếu người dùng muốn theo Flux |
| React/Vite + Hono + Drizzle + PostgreSQL | Gần Oruva, TypeScript xuyên suốt, SQL/transaction và truy vết dễ trình bày trực tiếp | Cần viết ranh giới module, quyền và migration có kỷ luật; ORM không tự bảo đảm nghiệp vụ | **Đề xuất chọn** |

Quyết định dựa trên mức phù hợp và hạ tầng, không tuyên bố benchmark Hono nhanh hơn hoặc chắc chắn ít RAM hơn ứng dụng Express tương đương.

| Thành phần | Lựa chọn đã duyệt |
|---|---|
| Frontend | React + TypeScript + Vite, React Router; một ứng dụng với vùng khách và nội bộ, chia bundle theo vùng |
| Dữ liệu phía client | TanStack Query; giỏ hàng cục bộ; trạng thái máy chủ luôn phải được xác nhận lại |
| Backend | Hono + `@hono/node-server`, TypeScript strict, chạy Node.js 24 LTS trong Docker |
| Validation/hợp đồng | Zod và `@hono/zod-openapi`; schema request/response dùng chung qua package contracts |
| Cơ sở dữ liệu | **PostgreSQL 16**, database `elixir_db` riêng trong cụm hiện có; không nâng cụm dùng chung vì dự án này |
| Truy cập dữ liệu | Drizzle + `pg`, migration SQL được review; decimal.js cho phép tính tiền/giá vốn ngoài SQL |
| Xác thực | Session lưu PostgreSQL, cookie host-only HttpOnly; argon2id cho mật khẩu |
| Cập nhật màn hình | Polling 2 giây cho danh sách làm việc đang mở; khách 5 giây; không cần websocket để đạt mục tiêu hiện tại |
| Công việc nền | Bảng jobs bền vững trong PostgreSQL, một vòng xử lý trong tiến trình API, có lease và retry |
| Thanh toán | Adapter VNPAY sandbox và adapter mô phỏng riêng; tiền mặt là nghiệp vụ nội bộ |
| Ảnh món | Asset tĩnh khi seed; ảnh tải lên ở volume riêng của Elixir, không nằm trong filesystem tạm của container |
| Kiểm thử | Vitest cho nghiệp vụ/client; integration với PostgreSQL 16 thật; Playwright E2E; k6 đo tải ở môi trường biệt lập |
| Deploy | Pages cho frontend; image backend build ở local/CI, Caddy định tuyến đến container trên mạng hiện có |

Node 24 vẫn thuộc dòng LTS theo [lịch Node.js](https://nodejs.org/en/about/previous-releases). PostgreSQL 16 khớp hạ tầng đang được mô tả và có [tài liệu khóa giao dịch](https://www.postgresql.org/docs/16/explicit-locking.html). Không lấy phiên bản package cũ trong Flux/Oruva làm phiên bản mặc định của Elixir: tại Foundation chọn bản stable tương thích Node 24, khóa chính xác trong lockfile, chạy kiểm tra tương thích trước khi triển khai lát cắt.

[Hono Node adapter](https://hono.dev/docs/getting-started/nodejs), [Zod OpenAPI](https://hono.dev/examples/zod-openapi) và [Drizzle transactions](https://orm.drizzle.team/docs/transactions) là cơ sở tích hợp; chưa có dependency nào được cài vào dự án.

## 3. Sơ đồ triển khai

`<ten-mien>.id.vn` là placeholder cho tên miền người dùng đã có, không phải tên miền được đăng ký trong lượt này.

```mermaid
flowchart LR
    C[Khách / thu ngân / pha chế / quản lý] --> P[Cloudflare Pages: React]
    P -->|HTTPS + cookie + CSRF| E[Caddy: elixir-api subdomain]
    E --> A[Elixir API: Hono modular monolith]
    A --> D[(PostgreSQL 16: elixir_db)]
    A --> J[Job runner cùng tiến trình]
    J --> D
    A --> U[Volume ảnh riêng]
    A --> V[VNPAY sandbox]
    V -->|IPN / kết quả truy vấn| E
```

Frontend dự kiến `https://elixir.<ten-mien>.id.vn`; API `https://elixir-api.<ten-mien>.id.vn`. Hai hostname cùng site, khác origin: cần CORS chính xác và cookie có credentials. Không dùng hostname nhiều tầng `api.elixir...` mặc định vì chứng chỉ Universal SSL thường chỉ bao phủ apex và một tầng subdomain. [Cloudflare certificate coverage](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/total-tls/error-messages/)

## 4. Module và quyền sở hữu

| Module | Sở hữu / trách nhiệm | Giao tiếp chính |
|---|---|---|
| Identity | Người dùng, vai trò, khách, session, quyền truy cập từng đơn | Xác minh actor và kiểm tra quyền cho mọi command |
| Catalog | Món, biến thể, tùy chọn, giá và phiên bản công thức | Trả báo giá/BOM; nhận snapshot yêu cầu trước tiếp nhận |
| Orders | Đơn, các đợt thêm món, từng ly, trạng thái và phiên bàn | Điều phối tiếp nhận/hủy/giao và giao dịch liên module |
| Preparation | Lần pha ban đầu/làm lại, hàng đợi | Giữ/tiêu hao qua Inventory; không tự sửa lot |
| Inventory | Lô, chứng từ nhập/xuất/sơ chế/hủy/kiểm kê, giữ kho | Cung cấp thao tác trong cùng transaction của caller |
| Payments | Intent, thông báo nhà cung cấp, phân bổ tiền và hoàn | Nhận command, xác minh provider, không suy tiền từ UI |
| Shifts | Ca và ngăn tiền, thu/chi, đối chiếu | Payments ghi tiền mặt qua giao diện Shifts |
| Benefits | Mã ưu đãi, giữ quyền lợi, sổ điểm | Cùng transaction lúc quote trả trước/nhận đơn/hoàn |
| Reporting | Sự kiện doanh thu/chi phí, truy vấn và truy vết | Không tự chỉnh kho/tiền; phân loại chi phí trong transaction nghiệp vụ |
| Platform | DB transaction, idempotency, audit, jobs, media, health | Hạ tầng chung; không chứa quy tắc tính món/giảm giá |

Điều phối liên module là lời gọi hàm có cùng transaction context, không gọi HTTP vòng lại chính API. Vòng xử lý nền chỉ dùng command/service như request thông thường, không bỏ qua bất biến dữ liệu. Trạng thái tiền, pha chế, phục vụ và phiên bàn vẫn độc lập như PRD.

## 5. Tài liệu kỹ thuật chi tiết

| Tài liệu | Nội dung |
|---|---|
| [Mô hình dữ liệu](architecture/data-model.md) | ERD, nhóm bảng, khóa ngoại/unique/check, precision, index và migration |
| [Giao dịch và nhất quán](architecture/transactions.md) | Khóa kho, idempotency, thanh toán/hoàn, sổ chi phí, khôi phục và jobs |
| [Hợp đồng API và bảo mật](architecture/api-and-security.md) | Route, DTO, lỗi, khách vãng lai, quyền, cookie/CORS/CSRF và giới hạn |
| [Triển khai và kiểm chứng](architecture/deployment-and-verification.md) | Pages/VPS, tài nguyên, sandbox, backup, nguồn khảo sát và ánh xạ TC |

Đây là thiết kế logic cần được hiện thực bằng schema, migration và OpenAPI ở giai đoạn xây dựng, không phải mã hoặc bằng chứng tích hợp đã chạy.

## 6. Cấu trúc repo dự kiến

```text
client/                    React, route và feature theo vùng người dùng
server/src/modules/        identity, catalog, orders, preparation, inventory,
                           payments, shifts, benefits, reporting
server/src/platform/       database, jobs, audit, media, configuration
server/db/                 schema Drizzle và migration SQL
shared/contracts/          schema request/response Zod, enum và DTO công khai
shared/domain/             phép tính thuần, decimal, phân bổ giảm giá
tests/integration/         transaction/quyền/provider adapter với DB thật
tests/e2e/                 các luồng nhiều vai trò
infra/                     Dockerfile, compose local và mẫu deploy Elixir
docs/                      đặc tả và các quyết định đã chốt
```

Đề xuất npm workspaces với một lockfile để gần quy trình dự án hiện tại. Frontend chỉ import contracts và phép tính hiển thị phù hợp, không import repository, secret hoặc entity DB. Backend luôn tính lại và kiểm quyền, dù client dùng chung schema.

Không tạo các thư mục hoặc mã ứng dụng trên ở pha này. Chưa có Git/GitHub remote được tạo.

## 7. Quyết định kiến trúc đã duyệt

| ID | Quyết định | Vì sao / đánh đổi |
|---|---|---|
| ADR-03 | Dùng PG16 hiện có, database và DB role riêng | Tận dụng hạ tầng; cách ly dữ liệu/quyền, vẫn chia sẻ RAM/CPU và quản trị cụm |
| ADR-04 | Session DB thay cho JWT tự chứa quyền | Kiểm tra thu hồi quyền ngay request sau; thêm truy vấn session/user mỗi request |
| ADR-05 | Khóa theo đơn và nguyên liệu, ledger + số dư trong cùng transaction | Ưu tiên tính đúng với tải nhỏ; ghi đồng thời cùng nguyên liệu phải chờ nhau |
| ADR-06 | Polling danh sách đang mở, không cache dữ liệu tài chính ở CDN | Dễ phục hồi kết nối; tăng truy vấn có kiểm soát, cần đo mục tiêu 5 giây |
| ADR-07 | Jobs ở PostgreSQL; không thêm Redis/queue của Elixir giai đoạn đầu | Ít dịch vụ; khi API ngừng thì jobs chờ, phải tiếp tục khi restart |
| ADR-08 | CORS + cookie host-only cho hai subdomain cùng tên miền | Hợp Pages/VPS; preview pages.dev không tự dùng được cookie như production |
| ADR-09 | Adapter thanh toán thật tách adapter mô phỏng | Test lỗi chủ động; không biến mô phỏng thành bằng chứng sandbox thật |
| ADR-10 | Giá bán/tiền là số nguyên; chi phí và tồn dùng decimal | Bảo toàn số lượng/giá trị qua chia lô, không dùng float cho số tiền |

## 8. Ước lượng để lên kế hoạch tiếp

Ước lượng ban đầu cho một người đã làm full-stack nhỏ, có dùng AI nhưng vẫn đọc/kiểm chứng mã; chưa phải lịch cam kết.

| Hạng mục còn lại | Giờ dự kiến |
|---|---|
| Chốt kiến trúc, UX/UI và chia lát cắt | 40–60 |
| A: luồng xuyên suốt và nền giao dịch/quyền | 100–140 |
| B: sơ chế/kiểm kê/ngoại lệ/truy vết | 100–140 |
| C: bàn/điểm/ưu đãi và trải nghiệm mở rộng | 70–110 |
| Kiểm thử tổng thể, deploy/restore, tài liệu và demo | 50–80 |
| **Tổng** | **360–530** |

Khoảng 15 giờ/tuần tương ứng 24–36 tuần; 25 giờ/tuần khoảng 15–22 tuần. Vì vậy bản đầy đủ nằm trong 3–6 tháng chủ yếu khi duy trì gần đầu cao của quỹ thời gian. Bản A+B đã có thể là mốc portfolio mạnh nếu đủ kiểm thử và triển khai; C được ưu tiên sau theo thời gian còn lại. Không cắt kiểm tra kho/tiền/quyền để tăng số tính năng.

Ước lượng cập nhật sau khi chốt UX và lát cắt; không phát triển module C khi luồng A chưa nghiệm thu.

## 9. Điều đã làm và chưa xác nhận

- Đã khảo sát tài liệu và manifest cục bộ, nguồn chính thức của stack và hạ tầng; đã thiết kế các cơ chế và ánh xạ kiểm thử.
- Chưa SSH, đo VPS thật, nâng gói, đăng ký sandbox, tạo DNS/Pages project, database hay container.
- VNPAY có tài liệu công khai về thanh toán/truy vấn/hoàn; một số trang không mở trực tiếp được bằng công cụ duyệt. Chưa chứng minh tài khoản của người dùng được cấp đủ quyền API.
- Người dùng đã duyệt stack/hosting và phương án kiến trúc trong chat. Các giới hạn về quyền sandbox, tài nguyên VPS và bằng chứng kiểm thử vẫn phải được xác minh khi triển khai.
- Toàn bộ ca chức năng vẫn CHƯA KIỂM TRA. Không có kết quả tải/RAM/sandbox được đo ở pha tài liệu này.
