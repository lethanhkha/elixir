# Hợp đồng API và bảo mật

Thiết kế v1.0 · 12/12/2026 · [Kiến trúc](../02-system-architecture.md).

Đây là hợp đồng để hiện thực ở Foundation và từng lát cắt. Chưa có endpoint chạy thật hoặc OpenAPI sinh từ mã. Khi xây, Zod schema của request/response là nguồn cho OpenAPI và kiểu client; đối chiếu lại với tài liệu này trước khi thay hành vi.

## 1. Quy ước HTTP

- Prefix `/api/v1`, JSON UTF-8; ID UUID; tiền và decimal là chuỗi; thời gian ISO 8601 có timezone. Enum kỹ thuật bằng tiếng Anh, thông báo cho người dùng bằng tiếng Việt.
- GET không ghi nghiệp vụ, ngoại lệ duy nhất là endpoint IPN GET theo protocol của provider; được xác thực chữ ký và chống lặp riêng.
- Mọi command tiền/kho/đơn có `Idempotency-Key`; cập nhật đối tượng đã tồn tại có `expectedVersion` để phát hiện thao tác từ màn hình cũ. Server tăng version, trả trạng thái và version mới.
- Danh sách cursor theo `(created_at,id)` hoặc thứ tự hàng đợi; mặc định 25, tối đa 100 dòng. Lọc/sort từ allowlist, không nhận SQL hay tên cột tùy ý.
- Timestamp/filter báo cáo dùng khoảng nửa mở `[from,to)`; nếu khách truyền ngày, server quy đổi theo giờ Việt Nam. Không truy vấn báo cáo không giới hạn; tối đa 31 ngày một request xuất CSV ở bản đầu.
- 200 đọc/command hoàn tất; 201 tạo; 202 công việc tiền đang chờ; 204 logout; 400 sai định dạng; 401 chưa xác thực; 403 thiếu quyền; 404 không tồn tại/không có quyền biết đối tượng; 409 xung đột; 422 dữ liệu/nghiệp vụ không hợp lệ; 429 giới hạn; 503 phụ thuộc chưa sẵn sàng.

```json
{
  "data": { "id": "uuid", "status": "ACCEPTED", "version": 3 },
  "meta": { "requestId": "uuid", "serverTime": "2026-12-12T03:00:00Z" }
}
```

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Hiện chưa đủ nguyên liệu để tiếp nhận toàn bộ đơn.",
    "fieldErrors": [],
    "retryable": false
  },
  "meta": { "requestId": "uuid" }
}
```

Không trả chi tiết lot/cost cho khách khi báo hết hàng. Server log riêng thông tin chẩn đoán an toàn gắn requestId.

| Mã ổn định | HTTP / hành vi client |
|---|---|
| `INVALID_INPUT`, `INVALID_CONFIGURATION` | 422; chỉ rõ trường cần sửa |
| `QUOTE_CHANGED`, `VERSION_CONFLICT` | 409; tải lại/xác nhận lại, không tự ghi đè |
| `INSUFFICIENT_STOCK`, `LOT_EXPIRED`, `LOT_COUNTING` | 409; nhân viên xử lý nguyên nhân, khách nhận thông báo khả dụng phù hợp |
| `INVALID_TRANSITION`, `SHIFT_NOT_OPEN`, `APPROVAL_REQUIRED` | 409; không đoán trạng thái tiếp theo |
| `PAYMENT_UNRESOLVED`, `REFUND_LIMIT_EXCEEDED` | 409; tra intent/hoàn đang giữ chỗ, không tạo lần thu mới |
| `IDEMPOTENCY_KEY_REUSED`, `RESOURCE_BUSY` | 409; key/body sai hoặc tranh chấp tạm thời; chỉ lỗi busy được thử lại an toàn |
| `AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND` | 401/403/404; không lộ đối tượng trái quyền |
| `RATE_LIMITED`, `DEPENDENCY_UNAVAILABLE` | 429/503; tôn trọng Retry-After, không đổi key nghiệp vụ |

## 2. API theo nhóm

Quyền viết tắt: PUBLIC = không cần tài khoản; OWN = chủ đơn đã xác minh; MEMBER = thành viên; CASHIER = thu ngân/phục vụ; BARISTA = pha chế; INVENTORY = kho; MANAGER = quản lý/chủ; OWNER = chủ. MANAGER/OWNER được gọi các nghiệp vụ cấp dưới phù hợp. PUBLIC tạo đơn vẫn cần guest session và CSRF.

| Method / route sau `/api/v1` | Quyền | Input chính → output / tác động |
|---|---|---|
| GET `/session` | PUBLIC | Cấp/đọc guest session và csrf token, actor an toàn; không ghi giao dịch mua bán |
| POST `/auth/register` | PUBLIC | username, password, displayName → MEMBER; chỉ bản C, không cấp role nội bộ |
| POST `/auth/login`, `/auth/logout` | PUBLIC / session | username/password/realm; logout revoke session |
| POST `/auth/recover` | PUBLIC | username, recoveryCode, newPassword → reset và thu hồi sessions; thông báo chung |
| GET `/catalog` | PUBLIC | category/query/cursor → menu và version; không có BOM/cost |
| POST `/quotes` | guest/MEMBER/CASHIER | channel, tableCode?, pickupAt?, items, benefit? → quoteHash, giá/tùy chọn, expiresAt |
| POST `/orders` | guest/MEMBER/CASHIER | quoteHash, quoteVersion, request config → order+batch chờ; không giữ nguyên liệu |
| GET `/orders/{id}` | OWN hoặc nhân viên có quyền | DTO khách hoặc nội bộ theo vai trò, trạng thái từng ly và tiền |
| GET `/my/orders` | guest/MEMBER | Chỉ đơn được customer hiện tại sở hữu hoặc được grant rõ |
| POST `/orders/{id}/batches` | CASHIER | items, quoteHash, expectedVersion → batch thêm món; chỉ từ C |
| POST `/orders/{id}/accept` | CASHIER | batchId, expectedVersion, confirmedPickupAt? → giữ kho và nhận batch |
| POST `/orders/{id}/reject` | CASHIER | reason, expectedVersion → từ chối, giữ nghĩa vụ hoàn nếu đã thu |
| POST `/orders/{id}/confirm-quote` | OWN/CASHIER | quoteHash, expectedVersion → xác nhận lại báo giá/giờ lấy; tiền đã nhận lệch thì phải xử lý lại trước nhận |
| POST `/orders/{id}/cancel-requests` | OWN/CASHIER | unitIds/reason → đề nghị; chưa nhận cashier có thể xử lý theo policy |
| POST `/units/{id}/cancel` | MANAGER | approvalId, reason, expectedVersion → hủy, release hoặc LOSS theo tiến độ |
| GET `/preparation/queue` | BARISTA/CASHIER | cursor/state → ly, tùy chỉnh, giờ nhận/hẹn; không có cost/giá nhập |
| POST `/attempts/{id}/start`, `/ready` | BARISTA | expectedVersion → xuất một lần hoặc đánh dấu sẵn sàng |
| POST `/units/{id}/deliver` | BARISTA/CASHIER | attemptId, expectedVersion → giao; ghi doanh thu/COGS đúng một lần |
| POST `/units/{id}/remakes` | MANAGER | approvalId, reason, expectedVersion → attempt mới, giữ thêm nguyên liệu |
| POST `/products/{id}/availability` | BARISTA/MANAGER | unavailable, reason, expectedVersion → chặn nhận mới, không hủy đơn cũ |
| POST `/payment-intents` | OWN/CASHIER | orderId, unitIds, method, expectedVersion, cashTenderedVnd? → intent; cash hoàn tất, sandbox có redirect |
| GET `/payment-intents/{id}` | OWN/CASHIER/MANAGER | trạng thái đã xác minh, amount, phần còn cần xử lý; không lộ payload provider |
| POST `/payment-intents/{id}/reconcile` | OWN/CASHIER/MANAGER | enqueue xác minh có rate limit; không ép paid bằng tay |
| POST `/refunds` | MANAGER | paymentIntentId, unitIds, approvalId, reason → 202 hoặc kết quả cash đã chi |
| GET `/refunds/{id}` | OWN của đơn / CASHIER/MANAGER | trạng thái, phần hoàn và lý do an toàn |
| GET/POST `/shifts` | CASHIER | xem/mở ca với tiền đầu; không tự ghi ca đóng thành mở |
| POST `/shifts/{id}/cash-entries` | CASHIER | kind IN/OUT, amountVnd, reason → chứng từ thu/chi khác; không giả chứng từ bán |
| POST `/shifts/{id}/handoffs` | CASHIER | toShiftId, orderIds, receiver → bàn giao đơn chưa thu |
| POST `/shifts/{id}/close` | MANAGER | actualCashVnd, reason, expectedVersion → đối chiếu/đóng |
| GET/POST/PATCH `/inventory/items`, `/suppliers` | INVENTORY/MANAGER | danh mục có version; không xóa lịch sử |
| POST `/inventory/receipts` | INVENTORY/MANAGER | supplier/source, lines(item,qty,unit,value,expiry) → phiếu/lô nhập |
| POST `/inventory/production` | INVENTORY/MANAGER | inputLots/quantities, outputItem, actualQty, expiry → sơ chế ghi sổ |
| POST `/inventory/waste` | MANAGER | lot/qty, reason, approvalId → hủy hợp lệ và LOSS |
| POST `/inventory/counts`, `/{id}/submit`, `/{id}/post`, `/{id}/cancel` | INVENTORY / MANAGER khi post | khóa lô, số đếm, duyệt, điều chỉnh hoặc hủy khóa |
| GET `/inventory/lots`, `/inventory/documents/{id}` | INVENTORY/MANAGER | số lượng, giá trị và chứng từ theo quyền |
| GET `/tables`, POST `/table-sessions/{id}/move`, `/{id}/close` | CASHIER | bàn và chuyển/đóng phiên từ C; không trao quyền xem đơn cho khách qua QR |
| GET/POST `/me/saved-drinks`, GET `/me/loyalty` | MEMBER | cấu hình lưu và sổ điểm cá nhân, không thay trực tiếp balance |
| GET/POST/PATCH `/promotions` | MANAGER | tạo/cập nhật policy tương lai, không sửa claim đã dùng |
| GET `/reports/sales`, `/costs`, `/inventory`, `/shifts` | MANAGER | bộ lọc thời gian, nguồn, cursor; tổng nhất quán snapshot đọc |
| GET `/reports/trace/units/{id}`, `/reports/export` | MANAGER | đường truy vết/csv; no-store, giới hạn xuất |
| POST `/approvals` | MANAGER | action, targetId, expectedVersion, payloadHash, reason → approval một lần |
| GET/POST/PATCH `/staff`, POST `/{id}/roles`, `/{id}/reset-password` | OWNER | tạo staff, quyền, khóa/reset; MANAGER không tự nâng quyền |
| GET/POST/PATCH `/admin/catalog/...`, POST `/admin/recipes/{id}/publish` | MANAGER | danh mục/giá/phiên bản công thức; không sửa recipe published |
| POST `/media` | MANAGER | multipart ảnh → media ID; size/type/permission được kiểm trước xử lý |
| POST `/orders/{id}/access-links` | OWN | phát link truy cập một đơn; secret trả một lần, rate limit, không idempotency cache |
| POST `/order-access/claim` | guest/MEMBER | token từ fragment → grant đúng một đơn, token dùng một lần |
| GET `/requests/{key}` | actor đã xác minh | operation → trạng thái/kết quả an toàn trong scope hiện tại |

Các route CRUD phụ ở từng module theo cùng quy ước; không mở endpoint cho client đặt tùy ý remaining_qty, captured_vnd, cost hoặc points balance. Thay đổi phải qua command/chứng từ.

Endpoint bên ngoài chuẩn `/integrations/vnpay/ipn` (GET theo protocol), `/integrations/vnpay/return` (GET chuyển UI), không nằm trong cookie auth nghiệp vụ; xác minh chữ ký ở IPN. `/health/live` và `/health/ready` chỉ trả trạng thái, không xuất config/schema/credential. `/media/{key}` chỉ phục vụ ảnh món đã chuẩn hóa, không dùng để đọc file tùy ý.

IPN không bọc response theo envelope `/api/v1`: trả JSON `RspCode`/`Message` theo protocol VNPAY. Mã cập nhật thành công 00, đã xác nhận 02, không tìm thấy giao dịch 01, lệch số tiền 04, sai chữ ký 97, lỗi hệ thống 99; chỉ ACK thành công sau commit. Tham số bảo mật lặp tên bị từ chối thay vì chọn ngẫu nhiên một giá trị. Chữ ký phải được kiểm theo đúng canonicalization đã chốt bằng test vector. [Quy tắc IPN](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html)

## 3. DTO của luồng cốt lõi

### Báo giá và tạo đơn

`items[]`: variantId, quantity (1–20), optionValueIds[], note (0–200 ký tự). Tối đa 50 ly trong đơn và 10 option cho một ly. Channel bắt buộc; tableCode chỉ cho DINE_IN; pickupAt chỉ cho PICKUP. Contact name cho nhận mang đi là dữ liệu hiển thị, không phải mật khẩu xem đơn.

Quote chứa breakdown mỗi cấu hình, gross/discount/net dạng chuỗi, catalog/policy/config revisions và hash canonical có chữ ký máy chủ, sống 5 phút để tạo đơn hoặc xác nhận lại báo giá. Tạo order phải đưa lại nội dung để server kiểm hash/signature và tính lại; không tin một quoteHash tự tạo. Nội dung quote được lưu trong order_batch để đối chiếu lúc tiếp nhận. Đơn đã tạo không tự hết hạn sau 5 phút trong khi khách chờ provider; tiếp nhận vẫn kiểm version/giá đã lưu. Quote không giữ nguyên liệu.

### Tiếp nhận

Request: `{batchId, expectedVersion, confirmedPickupAt?}`. Response: order ID/version, batch status, units và trạng thái công khai; người có quyền kho mới được nhận thông tin reservation chi tiết qua API kho riêng. Không lộ BOM trong response khách.

### Thanh toán

Request: `{orderId, unitIds, method: CASH|VNPAY|MOCK, expectedVersion, cashTenderedVnd?}`. Chỉ cashier dùng CASH và phải ở ca mở; MOCK chỉ được bật môi trường demo rõ nhãn. Amount lấy từ snapshot net và allocations, không nhận amount tùy ý của client. Nếu net phải thu bằng 0, không tạo intent/provider call; trả thông tin không còn nghĩa vụ thu để tiếp tục luồng nhận/giao.

Response: intent ID, method, state, amountVnd, expiresAt, redirectUrl nếu cần. RedirectUrl chỉ chứa tham số thanh toán cần thiết và không chứa cookie/token xem đơn. GET intent không phát lại URL nếu intent đã expired/settled; chỉ trả trạng thái hoặc hướng reconcile.

### Hoàn tiền

Request: `{paymentIntentId, unitIds, approvalId, reason}`; server tính tiền theo phần đã trả của từng ly. Không nhận số tiền vượt quyền hoặc mã nguồn provider tùy ý. Response: refund ID, status, amountVnd; 202 cho chờ xử lý, không phải xác nhận khách đã nhận tiền.

## 4. Đăng nhập và quyền truy cập đơn

### Staff và thành viên

Username + password, danh tính STAFF/MEMBER tách rõ; STAFF do OWNER cấp, MEMBER tự đăng ký ở C. Không dùng số điện thoại như bằng chứng sở hữu đơn. Chưa thêm OAuth/SMS/email OTP để tránh phụ thuộc ngoài phạm vi; thành viên nhận recovery code khi tạo tài khoản, staff được chủ reset. Nếu mất cả mật khẩu/mã, không cho tự nhận lịch sử bằng số điện thoại.

Mật khẩu tối thiểu 12, tối đa 128 ký tự; không cắt ngầm, không log. Hash Argon2id khởi điểm m=19MiB, t=2, p=1; benchmark trên môi trường mục tiêu, giới hạn một phép hash đồng thời trên cấu hình nhỏ và có hàng chờ hữu hạn. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

Session token 32 byte ngẫu nhiên, DB lưu SHA-256 token (khác hash mật khẩu). Cookie API `__Host-elixir.sid`, Secure, HttpOnly, Path=/, không Domain, SameSite=Lax. Staff tối đa 8 giờ, idle 30 phút; member tối đa 30 ngày; guest 7 ngày. Login/đổi quyền quan trọng/reset xoay session phù hợp; logout/reset/khóa tài khoản revoke ngay. Request tiếp theo đọc session, user.active và roles hiện tại; không tin role ở client.

Recovery code 32 byte ngẫu nhiên, hash lưu DB, chỉ hiển thị khi cấp; dùng một lần để đặt lại mật khẩu và thu hồi session. Endpoint cấp secret không đưa kết quả vào idempotency safe_result. Khi đổi/khôi phục mật khẩu, yêu cầu cấp code thay thế và chỉ hiển thị cho người đã xác minh; mã cũ không còn dùng được.

### Khách vãng lai và chuyển thiết bị

Guest session gắn customer_id; đơn có owner customer_id. Thành viên cũng có customer_id riêng. Không tự gom đơn guest vào member khi login chỉ vì cùng tên/điện thoại; khách có quyền cũ có thể chủ động claim từng đơn.

Link truy cập đơn do owner đã xác minh phát hành, token ngẫu nhiên 32 byte, DB chỉ lưu hash, hết hạn trong 7 ngày hoặc sớm hơn nếu revoke. Link frontend dùng fragment, ví dụ `/don-hang/nhan-quyen#token=...`; client xóa fragment khỏi thanh địa chỉ rồi POST token để claim. Không đặt secret trong query hay log/referrer. Claim dùng một lần trong transaction, cấp `order_access` đúng đơn cho customer mới; không tiết lộ các đơn khác. Thành viên đã có đơn vẫn xem lịch sử qua tài khoản.

Khách không có session, link hoặc tài khoản hợp lệ phải nhờ quán hỗ trợ; mã đơn ngắn không thay thế quyền truy cập. Link bearer ai giữ được có thể claim nên UI phải nói rõ đây là thông tin riêng tư của đơn.

## 5. Pages/VPS: CORS, CSRF và cache

- Frontend và API dùng hai subdomain cùng registrable domain do người dùng kiểm soát. Client `credentials: include`. CORS chỉ allow exact production origin và các origin dev/staging đã khai báo, có credentials và Vary: Origin; không dùng `*`.
- Mỗi session có CSRF secret; frontend lấy token qua GET session, gửi `X-CSRF-Token` cho command. Server so token và kiểm Origin/Referer theo allowlist; session bootstrap/login cũng kiểm Origin, content type và rate limit. SameSite chỉ là lớp hỗ trợ.
- IPN provider không dùng CSRF/cookie mà dùng chữ ký, merchant và nghiệp vụ kiểm tiền. Return không thay đổi trạng thái tiền.
- Đường IPN phải tiếp cận được từ máy chủ provider, không áp browser challenge hoặc yêu cầu cookie; vẫn kiểm chữ ký và giới hạn request phù hợp cơ chế retry. Không mở bỏ bảo vệ cho toàn API chỉ để callback đi qua.
- CORS cho phép `Content-Type`, `Idempotency-Key`, `X-CSRF-Token`; expose `X-Request-Id`, `Retry-After`. OPTIONS không đi qua auth nhưng phải áp dụng allowlist.
- `*.pages.dev` không thuộc cùng site với API tên miền riêng. Preview không mặc nhiên gọi production API; dev dùng Vite proxy, staging dùng cặp custom subdomain tương ứng hoặc môi trường local. Không mở wildcard preview để né vấn đề cookie.
- API đơn/session/kho/tiền/báo cáo `Cache-Control: no-store`; không cấu hình CDN cache API có cookie. Menu công khai có thể revalidate bằng ETag nhưng server vẫn kiểm lại trước ghi đơn; ở bản đầu không cache CDN dữ liệu nghiệp vụ.
- API trả `Referrer-Policy: no-referrer`; frontend hạn chế script bên thứ ba trên luồng đơn/tiền. CSP/CORS cụ thể được kiểm trong E2E, không coi header mặc định là đủ.

[Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) và [Hono CORS](https://hono.dev/docs/middleware/builtin/cors) mô tả khả năng cấu hình; các quy tắc trên là chính sách của Elixir.

## 6. Phòng vệ và giới hạn

- Rate limit khởi điểm: login/recovery 5 lần/15 phút theo account+IP; tạo guest session 30/giờ/IP; tạo đơn 20/giờ/customer và 60/giờ/IP; reconcile 1/phút/intent; phát/claim access link 5/giờ/customer và giới hạn IP. Ngưỡng là cấu hình demo cần hiệu chỉnh, không áp cứng toàn quán sau NAT mà chưa đo.
- Bộ đếm hạn chế rẻ ở process; login/recovery/các lệnh dễ lạm dụng có bộ đếm cửa sổ bền vững trong DB để restart không mở lại brute-force. Chỉ giữ dữ liệu rate limit cần thiết, dọn sau 24 giờ. Không thêm Redis chỉ cho việc này.
- Body JSON tối đa 256KiB; ảnh tối đa 2MiB JPEG/PNG/WebP, kiểm magic bytes và kích thước, tối đa 4 megapixel, chuẩn hóa WebP cạnh dài tối đa 1600px và loại metadata. Không nhận SVG/HTML, không tin extension. Xử lý ảnh một tác vụ cùng lúc, lưu key UUID dưới volume Elixir.
- Chỉ tin địa chỉ client từ reverse proxy đã biết; không tin `X-Forwarded-For` gửi trực tiếp từ Internet. Backend không publish port host; Caddy là đường vào.
- Query SQL có tham số, sort allowlist; không nối input vào raw SQL. DTO response tách theo vai trò, không serialize toàn entity rồi xóa vài trường sau.
- CSV escape dấu phân tách và công thức bắt đầu bằng `=`, `+`, `-`, `@` trong chuỗi người dùng; giữ số đã kiểm kiểu thành số. Không xuất user/password hash/token hoặc credential provider.
- Audit/log không chứa cookie, hash mật khẩu, access token, header auth hoặc toàn URL callback có chữ ký. Caddy cũng phải lọc query trên IPN/Return; application log chỉ giữ tham số whitelist cần đối chiếu.
- Không cho sửa/xóa ledger đã posted qua API. Quyền DB runtime chặn DDL và sửa ledger; role migration dùng riêng trong deploy.

Kiểm chứng liên quan TC-02, TC-04, TC-13, TC-14, TC-40, TC-46 đến TC-54. Chưa có kiểm thử bảo mật thực thi ở pha này.
