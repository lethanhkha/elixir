# Mô hình dữ liệu và bất biến

Thiết kế logic v1.0 · 12/12/2026 · [Kiến trúc tổng thể](../02-system-architecture.md).

Không phải migration đã chạy. Bảng C chỉ cần tạo ở phiên bản C, nhưng khóa và quan hệ cốt lõi A phải cho phép thêm chúng mà không viết lại lịch sử.

## 1. Quy ước chung

- Khóa chính UUID sinh ở máy chủ; mã hiển thị đơn/chứng từ có unique riêng, không dùng để cấp quyền. FK mặc định RESTRICT đối với chứng từ/lịch sử.
- Các cột chính được liệt kê bên dưới; bảng mutable có `created_at`, `updated_at`, `version` tăng mỗi sửa. Bảng sự kiện có `occurred_at`, actor/source và thời điểm ghi, không cập nhật để thay sự thật cũ.
- Thời gian `timestamptz`, DB lưu instant; ngày báo cáo tính theo Asia/Ho_Chi_Minh. Không dùng múi giờ hệ điều hành làm mặc định nghiệp vụ.
- Giá bán/thu/hoàn/ưu đãi VND: `bigint`, giới hạn mỗi đơn 100.000.000đ, mỗi thao tác tiền mặt 1.000.000.000đ để kiểm soát input demo; trường liên quan không âm trừ entry điều chỉnh có dấu.
- Số lượng chuẩn `numeric(20,6)`; đơn giá chi phí `numeric(24,12)`; giá trị vốn/chứng từ chi phí `numeric(24,6)`. Không chấp nhận NaN/Infinity. API truyền tiền/số decimal dưới dạng chuỗi; JS Number không được dùng tính vốn.
- decimal.js precision 40, ROUND_HALF_UP khi phải làm tròn giá trị về 6 chữ số. Tổng báo cáo được cộng ở độ chính xác lưu trữ, rồi làm tròn VND ở mức tổng; chênh lệch giữa dòng hiển thị và tổng được chỉ rõ.
- Mỗi lô lưu `remaining_qty` và `remaining_value` bên cạnh sổ movements; xuất một phần phân bổ theo tỷ lệ giá trị còn lại/lượng còn lại, làm tròn 6 chữ số. Xuất hết nhận toàn bộ giá trị còn lại để không sót vài phần triệu đồng. Giá vốn đã xuất bất biến.
- Bản ghi ngừng dùng bằng `active=false` hoặc trạng thái; không soft-delete chung khiến chứng từ biến mất khỏi báo cáo. Không đưa `tenant_id` đa SaaS vào mọi bảng khi sản phẩm chỉ có một quán.

[PostgreSQL numeric](https://www.postgresql.org/docs/16/datatype-numeric.html) là kiểu chính xác dùng cho tồn và chi phí. Các precision/giới hạn trên là quyết định của dự án, không phải ngưỡng do PostgreSQL hoặc nhà cung cấp áp đặt.

## 2. ERD của đường truy vết chính

Sơ đồ thể hiện trục nghiệp vụ, không vẽ mọi bảng phụ.

```mermaid
erDiagram
    customers ||--o{ orders : owns
    orders ||--|{ order_batches : contains
    order_batches ||--|{ order_units : contains
    recipe_versions ||--o{ order_units : snapshots
    order_units ||--|{ unit_recipe_components : resolves
    order_units ||--o{ preparation_attempts : prepares
    preparation_attempts ||--o{ stock_reservations : reserves
    lots ||--o{ stock_reservations : allocates
    preparation_attempts ||--o{ stock_movements : consumes
    lots ||--o{ stock_movements : records
    inventory_items ||--o{ lots : identifies
    goods_receipt_lines ||--o| lots : creates
    production_batches ||--o| lots : produces
    production_batches ||--|{ production_inputs : consumes
    lots ||--o{ production_inputs : traces
    order_units ||--o{ payment_allocations : paid_by
    payment_intents ||--o{ payment_allocations : settles
    payment_intents ||--o{ refund_requests : refunds
    refund_requests ||--|{ refund_allocations : divides
    order_units ||--o{ revenue_entries : recognizes
    preparation_attempts ||--o{ cost_entries : classifies
```

## 3. Identity, quyền và audit

| Bảng | Cột/quan hệ chính | Ràng buộc và index |
|---|---|---|
| `users` | login_normalized, password_hash, kind STAFF/MEMBER, active, auth_version | Unique login; công khai đăng ký chỉ MEMBER; không trả password_hash |
| `user_roles` | user_id FK users, role enum OWNER/MANAGER/CASHIER/BARISTA/INVENTORY | PK user_id+role; không có vai trò tự định nghĩa trong bản này |
| `customers` | user_id FK users nullable, display_name | Unique user_id khi không null; khách vãng lai có customer riêng; không nhận quyền theo điện thoại |
| `auth_sessions` | token_hash, user_id nullable, customer_id nullable, realm, csrf_secret, expires_at, last_seen_at, revoked_at | Unique token_hash; check realm phù hợp user/customer; index expires_at; role đọc từ DB mỗi request |
| `recovery_tokens` | user_id, token_hash, purpose, expires_at, used_at | Unique hash; một lần dùng; staff được reset bởi chủ, thành viên có mã khôi phục, không gửi qua log |
| `order_access_links` | order_id, token_hash, expires_at, consumed_at, issued_by_customer_id | Unique hash; link đổi quyền xem đơn, không phải quyền nội bộ |
| `order_access` | order_id, customer_id, granted_at | PK order_id+customer_id; khách mới nhận link không được xem các đơn khác của khách cũ |
| `approvals` | action, target/order_id, requested_by, approved_by, reason, expected_version, payload_hash, used_at, expires_at | Người duyệt có quyền; payload/version đổi thì duyệt cũ không còn dùng được; một lần sử dụng |
| `audit_log` | actor_user_id/customer_id, action, object_type/id, reason, request_id, safe_changes, created_at | Append-only; index object+time và actor+time; không lưu secret hoặc toàn bộ callback/raw body |

Vai trò là dữ liệu cấp quyền, còn danh sách permission của từng vai trò được review trong mã; khóa tài khoản hoặc đổi role có audit. Không cho xóa/thu hồi chủ quán cuối cùng qua giao diện. Không dùng cache quyền lâu gây chậm hiệu lực thu hồi.

## 4. Menu và công thức

| Bảng | Cột/quan hệ chính | Bất biến |
|---|---|---|
| `product_categories` | name, sort_order, active | Sắp xếp cố định; không xóa nhóm đang tham chiếu |
| `products` | category_id, name, description, image_key, active, temporarily_unavailable | Không chứa giá vốn trong DTO công khai |
| `product_variants` | product_id, size_code, base_price_vnd, active_recipe_version_id, version | Unique product+size; cập nhật giá/con trỏ công thức phải khóa variant |
| `option_groups`, `option_values` | group_id, name/code, min/max_choices, extra_price_vnd, active, version | Cấu hình lựa chọn được chốt trong quote; option có FK group |
| `product_option_groups` | product_id, group_id, display_order | Unique product+group; loại tùy chọn của mỗi món |
| `recipe_versions` | variant_id, revision, state DRAFT/PUBLISHED/RETIRED, effective_at | Unique variant+revision; published không sửa thành phần |
| `recipe_components` | recipe_version_id, inventory_item_id, qty_base | Unique recipe+item; qty > 0 |
| `recipe_option_effects` | recipe_version_id, option_value_id, inventory_item_id, qty_delta | Unique recipe+option+item; delta có thể âm nhưng BOM cuối không âm |

Publish kiểm tra mọi tổ hợp option được cho phép không tạo BOM âm hoặc thiếu recipe; số option giới hạn để kiểm tra được. Thứ tự xử lý: base recipe + tổng delta của option đã chọn; gộp theo nguyên liệu rồi kiểm tra. Bao bì là inventory item. Đồ đóng chai có recipe trực tiếp 1 đơn vị hàng tồn; không cần lần sơ chế.

Option giá có version; báo giá chứa revision liên quan. Khi tiếp nhận, khóa các variant/option được dùng rồi so revision, tính lại giá/BOM. Điều chỉnh catalog cũng lấy các khóa đó theo thứ tự; không có khoảng trống cho sửa giá giữa kiểm tra và snapshot.

## 5. Đơn, từng ly và bàn

| Bảng | Cột/quan hệ chính | Ràng buộc và index |
|---|---|---|
| `shop_config` | id singleton, currency, timezone, opening_hours, pickup_notice_minutes, version | VND/timezone cố định theo phạm vi; phiên bản cấu hình trong quote |
| `dining_tables` | code, qr_public_id, active | Unique code/qr_id; QR không chứa session auth |
| `table_sessions` | table_id, opened_at, closed_at, opened_by, version | Partial unique table_id khi chưa đóng; chỉ chuyển sang bàn trống |
| `table_session_events` | session_id, from_table_id, to_table_id, actor, occurred_at | Append-only lịch sử mở/chuyển/đóng |
| `orders` | customer_id, channel DINE_IN/COUNTER/PICKUP, table_session_id nullable, assigned_shift_id nullable FK shifts, public_code, admission_status, requested_pickup_at, confirmed_pickup_at, version | Unique code; index status+created_at, customer+created_at; không có một status gộp hết tiền/pha |
| `order_batches` | order_id, number, quote_snapshot, quote_hash, status, accepted_at, accepted_by | Unique order+number; lô thêm món có lần nhận riêng; chưa nhận không có giữ nguyên liệu |
| `order_units` | batch_id, ordinal, product/variant_id, recipe_version_id nullable trước nhận, configuration_snapshot, gross_vnd, discount_vnd, net_vnd, status, delivered_at, serving_attempt_id nullable FK preparation_attempts | Unique batch+ordinal; gross-discount=net >= 0; giá/cấu hình đã nhận không ghi đè; serving attempt phải thuộc đúng unit |
| `unit_recipe_components` | order_unit_id, inventory_item_id, qty_base | Unique unit+item; snapshot BOM cuối bất biến; không lấy công thức hiện tại để trừ lại |
| `unit_events` | order_unit_id, event_type, old/new_state, actor, reason, occurred_at | Lịch sử trạng thái append-only |
| `preparation_attempts` | order_unit_id, attempt_no, kind ORIGINAL/REMAKE, state, approval_id nullable, stock_document_id, version | Unique unit+attempt_no; một ORIGINAL mỗi ly; mỗi lần làm lại có phê duyệt riêng |

Quantity khách gửi được tách thành N unit. Hàng đợi có thể gộp hiển thị nhưng vẫn cập nhật từng unit, tránh không rõ ly nào được hoàn/pha/giao. Danh sách pha query index state+accepted_at; không đưa JSON snapshot riêng tư hoặc cost vào response pha chế.

Phiên bàn C bổ sung thao tác; quan hệ order↔table/session được chuẩn bị từ A. Đơn kết toán không nhận thêm batch. Ưu đãi chỉ áp dụng ở batch đầu theo snapshot; thêm món không tính lại giảm giá cho các ly cũ hoặc tự mở thêm lượt mã.

## 6. Kho và chứng từ

| Bảng | Cột/quan hệ chính | Ràng buộc và index |
|---|---|---|
| `inventory_items` | sku, name, base_unit G/ML/UNIT, kind RAW/SEMI_FINISHED/PACKAGING/BOTTLED, low_stock_threshold, perishable, active, version | Unique sku; là hàng gốc khóa để tuần tự hóa giao dịch cùng nguyên liệu |
| `unit_conversions` | item_id, from_unit, factor_to_base | Unique item+from_unit; factor > 0; không đổi unit đã dùng lịch sử |
| `suppliers` | code, display_name, active, contact_optional | Unique code; ngừng dùng nếu có lịch sử |
| `goods_receipts` | supplier_id nullable, source OPENING/SUPPLIER, stock_document_id, received_at | Có nguồn/chứng từ; không hỗ trợ công nợ hoặc PO nhiều cấp |
| `goods_receipt_lines` | receipt_id, item_id, qty_input, unit_snapshot, qty_base, total_value | qty > 0, value >= 0; tạo đúng một lot mỗi dòng |
| `lots` | item_id, receipt_line_id nullable, production_batch_id nullable, received_at, expires_at nullable, initial_qty/value, remaining_qty/value, reserved_qty, state AVAILABLE/BLOCKED/COUNTING | Nguồn chính xác một trong receipt/production; qty/value >= 0; 0 <= reserved <= remaining; index item+state+expires_at+received_at+id |
| `stock_reservations` | attempt_id, lot_id, qty, state ACTIVE/CONSUMED/RELEASED, replaced_by_id nullable | qty > 0; unique active attempt+lot; index lot+state và attempt+state |
| `stock_documents` | code, type RECEIPT/CONSUMPTION/PRODUCTION/WASTE/COUNT/REVERSAL, state DRAFT/POSTED, original_document_id nullable, approval_id, posted_at | Unique code; posted bất biến; kiểm tra subtype/source trong cùng transaction |
| `stock_movements` | document_id, lot_id, line_no, preparation_attempt_id nullable, qty_delta, value_delta, occurred_at | Có dấu cùng hướng; unique document+lot+line_no; index lot+time, attempt_id; append-only |
| `production_batches` | stock_document_id, output_item_id, output_lot_id nullable, actual_output_qty, state, occurred_at | Một đầu ra; 0 đầu ra = mẻ hỏng, không tạo lot rỗng |
| `production_inputs` | production_batch_id, input_lot_id, movement_id, qty, value | Truy ngược đủ chi phí đầu vào; unique movement_id |
| `stock_counts` | stock_document_id, state DRAFT/COUNTING/SUBMITTED/POSTED/CANCELLED, actor/approver, counted_at | Chỉ chốt khi lô không còn giữ; trạng thái khóa bền vững, không giữ DB transaction xuyên quá trình đếm |
| `stock_count_lines` | count_id, lot_id, snapshot_qty/value, counted_qty, adjustment_value, valuation_reason nullable | Unique count+lot; lưu chênh lệch trước khi ghi sổ |

`lots.remaining_*` và `reserved_qty` là projection có kiểm tra CHECK, cập nhật cùng sổ trong transaction. Đối chiếu định kỳ với tổng movements và reservations; sai thì cảnh báo, không âm thầm sửa bằng query trực tiếp. FEFO tính lúc phân bổ; `expires_at <= now` không khả dụng dù trạng thái vẫn AVAILABLE.

Các dòng xuất hết giữ nguyên tổng giá trị lô nhờ cơ chế phần dư. Đơn giá lô hiển thị không phải nguồn để tính lại chi phí ly cũ. Phiếu kiểm kê thừa dùng cơ sở giá có chứng cứ, không sinh giá trị tùy ý.

## 7. Tiền, hoàn tiền, ca và sổ báo cáo

| Bảng | Cột/quan hệ chính | Ràng buộc và index |
|---|---|---|
| `shifts` | register_code, opening_cash_vnd, state OPEN/CLOSING/CLOSED, actual_cash_vnd, approver, opened/closed_at | Partial unique register khi OPEN/CLOSING; mọi tiền mặt vào ca mở |
| `shift_members`, `shift_handoffs` | shift_id+user_id; from/to_shift+order_id+sender/receiver | Ghi người dùng ca và bàn giao đơn chưa thu; không thay payment status |
| `cash_entries` | shift_id, kind OPENING/SALE/REFUND/OTHER_IN/OTHER_OUT, signed_amount_vnd, payment/refund source nullable, reason, actor | Append-only; unique source khi từ thanh toán/hoàn; opening entry duy nhất |
| `payment_intents` | order_id, method CASH/VNPAY/MOCK, state, amount_vnd, quote_hash, txn_ref, provider_transaction_no nullable, expires_at, settled_at, captured_vnd, refunded_vnd, refund_reserved_vnd | Unique txn_ref và provider+transaction_no khi có; amount > 0; refunded+reserved <= captured; index state+expires_at |
| `payment_allocations` | payment_intent_id, order_unit_id, allocated_vnd, state CLAIMED/CAPTURED/RELEASED | Unique active order_unit_id cho phần chưa được thanh toán; một unit không có hai lần capture bình thường |
| `provider_messages` | provider, provider_request_key/hash, intent_id nullable, verified, outcome, safe_payload, received_at | Dedupe theo provider+message identity khi có; callback trùng vẫn trả ACK hợp lệ; không lưu secret/hash nguyên văn vào log |
| `refund_requests` | payment_intent_id, approval_id, amount_vnd, provider_request_id, state, resolved_at, version | Unique request_id; reserve trần hoàn trong cùng transaction trước gọi provider |
| `refund_allocations` | refund_request_id, order_unit_id, amount_vnd, revenue_reversal_vnd, benefit_reversal_snapshot | Unique refund+unit; tổng tiền hoàn theo unit không vượt phần thực trả; không hoàn một phần tùy ý trong ly |
| `revenue_entries` | order_unit_id, refund_allocation_id nullable, kind GROSS/DISCOUNT/REFUND, signed_vnd, occurred_at | Partial unique unit+kind cho GROSS/DISCOUNT và refund_allocation+kind cho REFUND; ghi bán khi giao, hoàn khi hoàn tất; không lấy capture làm doanh thu |
| `cost_entries` | attempt_id nullable, stock_movement_id nullable, event_kind, classification WIP/COGS/LOSS, signed_value, group_id, reason, occurred_at | Source có FK cụ thể, check chỉ một nguồn; partial unique source+event_kind+classification; chuyển loại bằng cặp entry cùng group |

`payment_intents` chứa cả việc chờ provider và bản ghi nhận tiền thực tế, không cho một intent thất bại bị tái sử dụng như lần thanh toán mới. Khi provider bất thường thu thừa: vẫn ghi nhận sự kiện tiền thực có, đưa vào ngoại lệ tiền dư và yêu cầu hoàn; không phân bổ vượt net của unit hoặc tạo doanh thu mới.

Tổng trả của đơn là tổng capture đã xác minh trừ hoàn thành công; số còn phải thu tính theo nghĩa vụ unit đã được chốt. Provider chưa rõ kết quả giữ allocation claim để không tạo lần thu thứ hai mù. Sau hủy/hoàn, unit gốc không mở lại như chưa từng thanh toán.

`revenue_entries` và `cost_entries` là sổ nghiệp vụ cho phân tích của dự án, không quảng bá là hệ thống kế toán kép đầy đủ. Chuyển WIP→COGS/LOSS giữ dấu vết và tổng; không chỉnh entry cũ hoặc vừa cộng COGS vừa cộng LOSS cho cùng giá trị. event_kind phân biệt ghi WIP, chuyển COGS, chuyển LOSS và ghi LOSS trực tiếp; không dùng group UUID mới để vượt unique của cùng sự kiện nguồn.

## 8. Quyền lợi và hạ tầng

| Bảng | Cột/quan hệ chính | Bất biến |
|---|---|---|
| `promotions` | code, type, amount/percent, min_order_vnd, starts/ends_at, usage_limit, member_limit, policy_version, active | Unique code; hết hạn/không đủ điều kiện không giữ được lượt |
| `benefit_claims` | order_id, promo_id hoặc loyalty_account_id, kind, reserved_points, allocated_discount_snapshot, state HELD/USED/RELEASED | Unique order cho ưu đãi; check một nguồn; lưu policy version; giữ lúc trả trước hoặc tiếp nhận |
| `loyalty_accounts` | customer_id, balance_points, reserved_points, version | Unique customer; balance được âm do đảo điểm, nhưng khả dụng phải đủ trước đổi |
| `loyalty_entries` | account_id, order_id, refund_id nullable, kind EARN/REDEEM/REVERSAL, signed_points, policy_version | Unique source+kind; append-only; không tính lại bằng chính sách mới |
| `saved_drinks` | customer_id, label, variant_id, config_snapshot | Cấu hình gợi ý khi mua lại, không phải giá được bảo đảm |
| `idempotency_records` | actor_scope, operation, key, request_hash, result_code, safe_result, state, created_at | Unique scope+operation+key; không lưu mật khẩu, recovery token hoặc raw payment URL |
| `jobs` | type, dedupe_key, payload_ids, status, run_at, attempts, lease_owner, lease_until, last_error_code | Unique dedupe_key; index status+run_at; không chứa credential; lease có thể nhận lại |
| `media_objects` | storage_key, mime, bytes, width/height, created_by, state | Unique storage_key sinh bởi server, không dùng filename người dùng làm đường dẫn |
| `rate_limit_buckets` | scope_hash, window_start, count, expires_at | Unique scope_hash+window_start; hash định danh có salt riêng, không lưu raw credential/IP; index expires_at để dọn |

## 9. Constraint, migration và kiểm chứng

- Runtime role chỉ có quyền cần thiết trên `elixir_db`; role migration riêng giữ quyền DDL. Database khác và dịch vụ khác không bị sửa quyền trong quá trình thêm Elixir.
- Ràng buộc unique partial/CHECK, trigger chặn sửa/xóa posted ledger được lưu bằng migration SQL. Không chỉ đặt validation ở frontend hoặc dựa vào kiểu TypeScript.
- Tổng nhiều dòng/cross-table được duy trì bằng transaction service và kiểm tra đối chiếu; CHECK không tự kiểm được tổng ở bảng khác. Các counter `reserved`, captured/refunded và projection phải có ca concurrency trên PG thật.
- Migration theo thứ tự A→B→C, append-only; dữ liệu cũ backfill có kiểm tra. Không dùng schema push trực tiếp production. Mỗi migration được thử với DB trống và bản sao demo có giao dịch cũ.
- Read index chính: hàng đợi `state, accepted_at`; đơn `customer_id, created_at, id`; lot `item_id, expires_at, received_at, id`; movement `lot_id, occurred_at, id`; financial entries `occurred_at, kind`; jobs `status, run_at`.
- Không partition/shard/materialized view giai đoạn đầu. Trước tối ưu phải đo EXPLAIN/khối lượng thật; mọi projection thêm sau phải có nguồn và cách rebuild.
- Tổng và các dòng trong một response báo cáo được đọc trong transaction read-only REPEATABLE READ ngắn để cùng snapshot; export có giới hạn riêng và không giữ transaction chờ người dùng. Cursor sang request sau không hứa cùng snapshot nếu dữ liệu đã thay đổi; hiển thị mốc cập nhật.

Kiểm thử bắt buộc: quantity/value conservation của lot, ràng buộc snapshot bất biến, unique thao tác lặp, loại chi phí không đếm trùng, và khả năng restore dữ liệu với đầy đủ FK.
