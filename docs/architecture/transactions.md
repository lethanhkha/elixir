# Giao dịch, chống lặp và phục hồi

Thiết kế v1.0 · 12/12/2026 · [Kiến trúc](../02-system-architecture.md) · [Dữ liệu](data-model.md).

Đây là mô tả thuật toán cần kiểm chứng bằng integration test, chưa phải giao dịch đã chạy trên hệ thống.

## 1. Transaction boundary và thứ tự khóa

Mặc định PostgreSQL READ COMMITTED với khóa tường minh. Drizzle transaction context được truyền vào mọi repository tham gia; cấm gọi pool/global DB bên ngoài context rồi nghĩ rằng thao tác đó sẽ rollback cùng transaction.

Mỗi command ghi tiền/kho hoặc thay trạng thái quan trọng đi qua: xác thực actor → validate request → kiểm quyền đối tượng → idempotency → khóa nguồn → kiểm lại trạng thái/phiên bản → ghi toàn bộ thay đổi, ledger, audit và jobs liên quan → commit → trả response.

Thứ tự khóa chung, chỉ lấy nhóm cần thiết và ID tăng dần trong mỗi nhóm:

1. Idempotency record của command; approval cần tiêu thụ.
2. Guard phiên bàn/ngăn tiền/ca nếu thao tác có sử dụng.
3. Order; batch/unit/preparation thuộc order theo ID.
4. Payment intent/refund của order theo ID.
5. Catalog variant và option theo loại rồi ID.
6. Promotion/loyalty account/benefit claim theo loại rồi ID.
7. Inventory item theo ID, sau đó lot theo item và ID; reservation/document liên quan.

Không giữ khóa trong lúc chờ khách trả tiền, đếm kho hoặc gọi dịch vụ bên ngoài. Lookup để biết danh sách ID có thể thực hiện trước, nhưng sau khi lấy khóa phải đọc lại và xác nhận danh sách vẫn hợp lệ. Command nào cần thêm khóa của nhóm trước phải rollback và bắt đầu lại theo đúng thứ tự.

Mọi thao tác nhập/xuất/sơ chế/hủy/kiểm kê và nhận đơn đều khóa `inventory_items` của nguyên liệu liên quan, nên có một điểm tuần tự hóa ngay cả khi một lô chưa tồn tại. Sau đó đọc lại các lô hợp lệ để phân bổ. Không dùng SKIP LOCKED cho phân bổ kho khách hàng vì có thể báo thiếu giả khi đơn khác đang giữ khóa.

Khóa lô theo ID để tránh deadlock; phân bổ FEFO trong bộ lô đã khóa theo hạn dùng/thời điểm nhập/ID. Index phục vụ tìm lô không thay thế việc khóa và kiểm tra lại.

Mặc định `lock_timeout` 1 giây, statement timeout 3 giây, thời hạn command DB 5 giây; hủy transaction nếu quá hạn. Retry tối đa hai lần với jitter 25–100ms chỉ cho deadlock/serialization failure đã rollback; quá giới hạn trả `RESOURCE_BUSY`. Không retry lỗi validation/thiếu hàng hoặc gọi lại ngoại dịch vụ như thể lỗi DB thông thường. Ngưỡng này được đo lại tại Foundation, không phải kết quả hiệu năng đã đạt.

Cơ chế khóa dựa trên [PostgreSQL row locks](https://www.postgresql.org/docs/16/explicit-locking.html); khả năng commit/rollback dựa trên [Drizzle transactions](https://orm.drizzle.team/docs/transactions). Bất biến xuyên nhiều bảng là trách nhiệm thiết kế và test của Elixir.

## 2. Idempotency

- Client tạo UUID cho một ý định nghiệp vụ và lưu cùng yêu cầu đang chờ trước khi gửi. Thử lại do mất mạng phải giữ nguyên key và body.
- Khóa idempotency theo `actor_scope + operation + key`. Operation bao gồm method, route chuẩn và ID đối tượng; actor_scope lấy từ session/customer hoặc staff ở máy chủ, không tin header tự khai.
- Băm payload canonical gồm body và version liên quan. Key có kết quả đã commit, hash giống: trả kết quả cũ sau kiểm lại quyền hiện tại; hash khác: `IDEMPOTENCY_KEY_REUSED`.
- Record và tác động nghiệp vụ cùng transaction. Request cạnh tranh chờ record/unique constraint, rồi đọc kết quả đã commit. Nếu transaction thất bại thì không còn tác động nửa chừng; không trả thành công trước commit.
- Chỉ lưu safe_result gồm ID/trạng thái, không lưu password, token khôi phục, cookie hoặc URL thanh toán có chữ ký. Các trường tính lại an toàn được dựng từ intent sau khi đã kiểm quyền.
- Ràng buộc unique của chứng từ/lần pha/capture/điểm là lớp bảo vệ thứ hai. Bấm cùng thao tác bằng hai key khác nhau vẫn không được tạo lần pha hoặc thu tiền thứ hai sai trạng thái.
- Không dọn key của nghiệp vụ tiền/kho khi chứng từ tương ứng vẫn còn. Key tạo đơn và thay trạng thái được giữ cùng lịch sử demo; không cần job xóa key giai đoạn đầu.
- Các endpoint phát hành secret mới như link xem đơn/mã recovery không dùng cache response idempotency; chúng có quyền, giới hạn tốc độ và cơ chế xoay/revoke riêng.

Khi mất response, `GET /api/v1/requests/{key}?operation=...` tra trong scope hiện tại. Không tìm thấy không có nghĩa provider chưa thu tiền; cần kiểm tra payment intent liên quan. Không đổi key để vượt một lỗi kết quả chưa rõ.

## 3. Tiếp nhận và tiêu hao

### TX-01 — Tiếp nhận một batch

1. Xác minh cashier/manager hoặc command tiếp nhận hợp lệ; lấy approval nếu có ngoại lệ.
2. Khóa order/batch, kiểm `expectedVersion`, batch chưa nhận, order chưa kết toán.
3. Với PICKUP, kiểm payment đã xác minh đủ và quote_hash tương ứng; COUNTER/DINE_IN dùng quy tắc tiền của kênh.
4. Khóa variant/option; kiểm báo giá/version, publish recipe và tình trạng bán. Thay đổi cần xác nhận lại, không tự tăng tiền.
5. Khóa quyền lợi; dùng claim đã giữ trước thanh toán hoặc tạo claim cho kênh trả sau. Không giữ ưu đãi lần hai cho cùng đơn.
6. Resolve và snapshot BOM/giá từng unit; tạo ORIGINAL attempt đang chờ.
7. Khóa toàn bộ nguyên liệu cần dùng, đọc lại lô; phân bổ đủ FEFO cho mọi unit trong batch. Không đủ bất kỳ dòng nào: rollback toàn bộ, kể cả claim mới.
8. Ghi reservations, tăng reserved projection, đổi trạng thái batch/unit, audit, idempotency result; commit.

Đơn đã trả mà nhận thất bại vẫn có tiền nhận trước và trạng thái cần xử lý; không mất payment. Thu ngân chọn chờ/xác nhận lại hoặc từ chối để tạo quy trình hoàn. Không tự đánh dấu đơn hoàn tất.

### TX-02 — Bắt đầu pha

Khóa order/unit/attempt rồi item/lot/reservation. Nếu lô đã hết hạn/bị khóa, tái phân bổ toàn bộ phần cần đổi trong cùng transaction; thiếu thì rollback, giữ lịch sử và báo nguyên nhân. Kiểm attempt còn chờ, giảm reserved và remaining theo lượng thực xuất, ghi movement và snapshot giá trị từng lô. Khi unit chưa được giao lần đầu, lần pha có thể phục vụ khách tạo WIP; làm lại sau lần giao đầu tạo LOSS. Chuyển attempt/unit sang đang pha theo ngữ cảnh, ghi audit và kết quả lặp. Unit đã giao giữ trạng thái giao; tiến độ lần làm lại theo attempt riêng.

Lệnh bắt đầu lại attempt đã bắt đầu trả trạng thái hiện có, không thêm movement. Bắt đầu đồng thời trên hai thiết bị vẫn chỉ có một lần xuất. Dữ liệu giá vốn lấy từ movements đã ghi, không tính lại từ giá mua hiện tại.

### TX-03 — Giao ly, hủy và làm lại

- Giao lần đầu: khóa unit/attempt, chỉ giao attempt sẵn sàng còn hợp lệ; ghi GROSS và DISCOUNT revenue entries một lần; chuyển WIP của attempt thực giao→COGS bằng hai cost entries có cùng group, lưu serving_attempt_id. Đánh dấu giao nhưng không tự ghi đã trả.
- Hủy trước pha: approval gắn payload/version, giải phóng reservation, không có cost tiêu hao; đơn có tiền tạo refund request riêng hoặc command có liên kết.
- Hủy sau pha trước giao: chuyển WIP→LOSS; không hoàn tồn. Đơn chưa có doanh thu nên hoàn khoản tiền nhận trước không tạo revenue âm.
- Hoàn sau giao: giữ COGS của ly bán, ghi revenue reversal tại ngày hoàn thành hoàn; không xuất hoặc hoàn kho.
- Làm lại: một approval cho một attempt mới, BOM theo snapshot ly gốc, giữ/tiêu hao bổ sung. Nếu ly chưa từng giao, attempt hỏng bị DISCARDED và chuyển WIP→LOSS; attempt thay thế tạo WIP rồi thành COGS khi thực giao lần đầu. Nếu đã giao, COGS cũ giữ nguyên và attempt làm lại ghi LOSS, không thêm revenue/COGS. Không cho hai attempt chưa xử lý cùng phục vụ một unit. Đây là làm rõ BR-17 theo thời điểm giao, tránh bỏ mất doanh thu khi ly đầu hỏng ngay tại quầy.

## 4. Nhập, sơ chế, kiểm kê

### TX-04 — Nhập và sơ chế

Nhập: khóa inventory item; một dòng phiếu nhập tạo một lot, movement tăng số lượng/giá trị và posted document trong cùng transaction.

Sơ chế: khóa các item đầu vào và đầu ra theo ID, lot đầu vào và nguồn chứng từ; xuất lượng thực, tạo output lot và value bằng tổng input đã xuất. Ghi cả input/output trong cùng transaction. Không có output thì phân loại toàn bộ input thành LOSS, không tạo đơn giá chia cho 0. Số lượng thu hồi và cost output được kiểm tra conservation; không ghi thêm tổn thất phần vỏ/hạt đã nằm trong giá output.

### TX-05 — Hủy và kiểm kê

Hủy chỉ lấy phần khả dụng và cần approval; movement giảm lot, LOSS entry tham chiếu movement, không tham chiếu lại một ly đã tiêu hao.

Bắt đầu kiểm kê: khóa item/lot ngắn hạn, xác nhận không có active reservations, đặt state COUNTING và ghi snapshot, rồi commit. Nhân viên đếm ngoài transaction. Trong thời gian COUNTING, mọi command thay đổi lô đó bị chặn. Duyệt: khóa lại, xác minh trạng thái/snapshot chưa đổi, ghi chênh lệch/movement/cost và mở khóa trong cùng transaction. Hủy phiên đếm chỉ mở khóa, không ghi điều chỉnh. Phiên đếm bỏ dở xuất hiện trong danh sách quản lý; không tự unlock rồi dùng số đếm cũ.

## 5. Thanh toán bên ngoài

### Adapter và phiên bản

`PaymentGateway` cung cấp createRedirect, verifyNotification, queryPayment, requestRefund và capability về theo dõi refund. Hai implementation tách biệt: VNPAY sandbox và MOCK. Tiền mặt đi qua Payments/Shifts, không giả làm callback VNPAY.

Định hướng VNPAY API 2.1.0, HMAC-SHA512; canonicalization/encoding theo mẫu và đặc tả chính thức của đúng phiên bản. Amount truyền sang là chuỗi VND nhân 100, không dùng phép nhân float. Không dùng helper cũ MD5/SHA256 hoặc chép credential từ mẫu. [Tài liệu thanh toán](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html), [chuyển đổi chữ ký](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html)

### TX-06 — Tạo intent và nhận kết quả

1. Khóa order và units được trả; kiểm nghĩa vụ tiền và claim thanh toán hiện có.
2. Tạo intent/txn_ref duy nhất, allocations CLAIMED và benefit claim nếu trả trước; lưu quote/amount/expiry/return URL cố định. Commit trước khi chuyển khách ra ngoài.
3. Dựng URL có chữ ký từ dữ liệu intent, trả về khách; không giữ DB lock trong thời gian thanh toán.
4. IPN có thể đến trước hoặc sau Return. Xác minh chữ ký/merchant/txn_ref/amount/currency; tìm order trước, rồi khóa order và intent theo quy ước chung.
5. Nếu đã ghi cùng kết quả: phản hồi theo protocol trùng, không capture lại. Nếu kết quả đủ bằng chứng thành công: capture một lần, đổi allocations, audit và kiểm quyền lợi đủ điều kiện trong cùng transaction. Không tạo doanh thu vì capture.
6. Return chỉ chuyển UI tới màn hình tra cứu intent; không lấy query trên trình duyệt làm bằng chứng. Không nhét token truy cập đơn vào return URL.

```mermaid
sequenceDiagram
    participant C as Khách
    participant A as Elixir API
    participant D as PostgreSQL
    participant V as VNPAY sandbox
    C->>A: Tạo payment intent
    A->>D: Khóa đơn, giữ allocation/quyền lợi, commit
    A-->>C: URL thanh toán có chữ ký
    C->>V: Thanh toán thử
    V->>A: IPN
    A->>A: Xác minh chữ ký và dữ liệu
    A->>D: Settlement transaction đúng một lần
    A-->>V: ACK theo protocol
    V-->>C: Return
    C->>A: Tra trạng thái intent theo quyền
    A-->>C: Kết quả đã xác nhận hoặc đang xác minh
```

Thứ tự IPN/Return trong sơ đồ chỉ là một khả năng; thiết kế phải hoạt động cả khi Return đến trước, không đến hoặc khách đóng tab.

### Kết quả chưa rõ và tiền đến muộn

- Timeout/expiry ở UI không phải bằng chứng tiền thất bại. Giữ allocation/quyền lợi, chuyển RECONCILING và enqueue query.
- Mặc định query sau 1, 3, 10 và 30 phút; nếu vẫn chưa rõ, chuyển NEEDS_REVIEW và hiện trong quản lý. Không tạo intent mới cho cùng units khi còn khả năng intent trước đã thu.
- Query thành công về mặt API không đồng nghĩa giao dịch thanh toán thành công: cần kiểm status giao dịch trong phản hồi đã xác minh. [QueryDR/refund](https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr%26refund.html)
- Callback/query không được hạ CAPTURED thành FAILED. Kết quả mâu thuẫn, sai tiền hoặc tiền về khi đơn đã hủy được lưu thành ngoại lệ; nếu xác nhận tiền có thực thì theo dõi khoản dư/hoàn, không tự khôi phục đơn hoặc tăng doanh thu.
- Báo lỗi hoặc cần xem xét không cho phép thu ngân đánh dấu VNPAY đã trả bằng tay. Bộ mô phỏng có nhãn riêng và không được sửa giao dịch VNPAY.

### TX-07 — Hoàn tiền

Request hoàn: khóa order/intent/units, approval và quyền lợi; tính số hoàn theo net của unit, trần còn hoàn được sau các request đang chờ. Tăng refund_reserved và tạo request, allocations, job trong cùng transaction; trả 202.

Worker claim job trong transaction ngắn, commit lease rồi mới gọi provider bằng provider_request_id đã lưu. Response xác nhận được API nhận yêu cầu chưa chắc tiền đã hoàn đến khách; trạng thái trung gian giữ REFUND_PENDING. Chỉ khi có bằng chứng hoàn tất mới chuyển reserve→refunded, ghi revenue reversal nếu đã có doanh thu, điều chỉnh quyền lợi và audit trong một transaction mới.

Nếu timeout sau khi gửi: không tự tạo refund request mới hoặc gửi lại như yêu cầu khác. Dùng khả năng truy vấn của merchant; nếu không xác minh tự động được thì NEEDS_REVIEW, giữ reserve. Nếu sandbox không cấp API refund/query cần thiết, chỉ demo vòng đời bằng adapter MOCK trên giao dịch MOCK riêng, công bố hạn chế VNPAY; không giả kết quả VNPAY thành công.

Tiền mặt: request có approval và ca mở; tiền đã thực chi được cashier xác nhận, lock ca+order+intent theo thứ tự, ghi cash refund và hoàn tất refund cùng transaction. Không dùng ghi chú đơn thay chứng từ chi.

## 6. Doanh thu, chi phí và quyền lợi

Revenue entries GROSS/DISCOUNT chỉ phát sinh khi giao ORIGINAL; REFUND chỉ phát sinh cho phần doanh thu đã ghi nhận. Ledger nguồn có unique source+kind. Hoàn khoản trả trước chưa giao không tạo doanh thu âm.

Cost entries: lần pha để phục vụ unit chưa giao tạo +WIP; lần thực giao đầu tạo -WIP/+COGS; lần hỏng/hủy trước giao tạo -WIP/+LOSS. Xuất làm lại sau giao, hủy kho hoặc thiếu kiểm kê tạo +LOSS theo nguồn tương ứng. Dấu vết reclassification có group_id; tổng giá trị được bảo toàn. Cùng một nguồn không thể vừa được ghi LOSS lần nữa vừa giữ COGS cho chính lượng đó.

Tích điểm kiểm điều kiện mọi unit giao/hủy và tiền đã trả đủ. Ghi điểm theo snapshot chính sách một lần; capture sau giao hoặc giao sau capture đều gọi cùng service với cùng unique source. Refund làm lại phép tính quyền lợi trên phần mua còn lại và ghi delta, không áp lại chính sách mới; có thể âm balance nhưng không được đổi thêm.

Ưu đãi giữ trước khi trả trước hoặc lúc tiếp nhận trả sau. Mã/điểm có row lock, không chỉ đếm số claim rồi insert ngoài transaction. Giảm đơn phân bổ theo tỷ lệ gross từng unit bằng phương pháp phần dư lớn nhất, hòa theo ordinal; tổng phân bổ bằng đúng discount. Chốt batch đầu; thêm món giữ giá cũ và không dùng mã lần hai.

### TX-08 — Ca, bàn giao và đơn không cần thu tiền

Lúc nhận đơn gán ca phục vụ đang mở nếu người tiếp nhận là thu ngân. Đóng ca đối chiếu tiền đã thực thu, không ép mọi đơn tại bàn phải trả ngay. Vì một ngăn tiền chỉ có một ca OPEN/CLOSING, không yêu cầu mở hai ca cùng lúc để bàn giao: chốt ca cũ trước, đơn chưa trả hiện trong danh sách chờ bàn giao; mở ca mới rồi người nhận xác nhận chuyển assigned_shift_id và ghi shift_handoff. Tiền thu sau đó thuộc ca thực nhận, không sửa tiền ca cũ. Khi chưa có ca mới mở thì chưa nhận thêm tiền mặt.

Đơn có net tổng bằng 0 từ ưu đãi hợp lệ được coi không còn nghĩa vụ thu; không tạo payment intent 0đ hoặc gọi provider. Vẫn tiếp nhận, giữ kho, pha/giao và ghi gross/discount/COGS như thường. Đơn PICKUP net=0 không bị chặn chỉ vì không có giao dịch thu. Điểm tích trên tiền đủ điều kiện bằng 0; ưu đãi/điểm đổi vẫn phải ghi claim và ledger đúng quy tắc.

## 7. Job runner và restart

- Scheduler thức mỗi 10 giây, một job mạng xử lý một lúc ở cấu hình VPS ban đầu. Job được tạo cùng transaction nghiệp vụ; không mất việc vì crash sau commit.
- Claim dùng `FOR UPDATE SKIP LOCKED` cho hàng jobs, gắn lease 60 giây rồi commit; phù hợp jobs, khác phân bổ FEFO. Timeout mỗi cuộc gọi provider 10 giây, request rate tối đa 1/giây và thấp hơn nếu merchant quy định.
- Crash để lease hết hạn và worker khác nhận lại. Handler kiểm idempotency/state trước mọi side effect; mạng có thể được giao lại, không quảng cáo bảo đảm exactly-once của dịch vụ ngoài.
- Lỗi retry an toàn dùng exponential backoff có trần; lỗi kết quả tiền chưa rõ chuyển reconcile thay vì gửi lại debit/refund mới. Sau 8 lần xử lý tự động hoặc lỗi không retry được, chuyển NEEDS_REVIEW với last_error_code.
- Khi deploy, ngừng nhận job mới, hoàn tất/đóng lease hợp lệ và chờ request đang chạy tối đa 20 giây trước shutdown. Restart quét lại intent cần xác minh, lease quá hạn và cảnh báo kiểm kê đang khóa.
- PostgreSQL là nguồn bền vững; restart API không được làm mất hàng đợi, giỏ đã gửi, phần giữ kho hoặc quyền lợi đang chờ.

## 8. Mối liên hệ kiểm thử

TX-01/02: TC-08, TC-09, TC-25, TC-28, TC-53. TX-03: TC-10, TC-18 đến TC-22, TC-38. TX-04/05: TC-24, TC-26 đến TC-36. TX-06/07: TC-13, TC-14, TC-21, TC-22, TC-23, TC-51. Quyền lợi: TC-42 đến TC-45. Jobs/reconnect: TC-50, TC-51, TC-53.

Test đồng thời dùng hai connection PG và barrier điều khiển thứ tự, không dựa vào sleep đoán thời điểm. Kiểm tra cả DB constraints, projection, ledger và kết quả API sau lỗi giữa chừng. Mọi ca hiện CHƯA KIỂM TRA.
