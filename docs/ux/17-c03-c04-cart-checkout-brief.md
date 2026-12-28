# C03 Giỏ hàng và C04 Xác nhận đặt món

Ngày 19/12/2026. Người dùng chốt S03 e273356 và yêu cầu tiếp tục. Phạm vi lượt: đúng 2 màn C03 /cart, C04 /checkout; M01/M02 dùng lại, M03 cách nhận. Không thêm màn, tổng 56 giữ nguyên; C05/C06 chưa làm. Vai trò khách vãng lai, không bắt buộc đăng nhập. Giữ các thiết kế đã chốt; prototype frontend, chưa backend/payment/auth thật.

Mục tiêu: xem/sửa đầy đủ giỏ cùng dữ liệu dùng chung, rồi xác nhận cách nhận/thông tin cần thiết và tổng tiền. Giỏ POS độc lập. Tại bàn cần ngữ cảnh hợp lệ, không nhận query tự nhập là xác minh; review fixture có nhãn. Đặt trước cùng ngày, >=15 phút và trong giờ nhận demo theo Việt Nam; online sandbox trả trước mới có thể được quán tiếp nhận sau này, không cash override. Giá/tùy chọn/món thay đổi phải giải thích và xác nhận lại. Không đăng nhập bắt buộc, không fake mã/điểm/giảm giá. Hành động cuối ở ranh giới C04 phải nói rõ mô phỏng/chưa nối thanh toán; không tạo trạng thái đơn/thanh toán thành công giả hoặc route C05 chưa có.

Bố cục phone-first, không hero quảng cáo; compact header, fields/lines/tổng/actions sớm, không input cao bất thường hay sticky che. Dùng UI/helper sẵn có, kiểm tra 360/390/1366px và phép tính/validate/back/empty/conflict/offline/double action. Thử valid pickup ngoài giờ bằng review clock có nhãn nếu cần, không đổi đồng hồ hệ thống. Dừng duyệt sau lượt này.

## Prompt

```text
The user approved S03 e273356 and said continue. Implement the next TWO-screen design batch only: C03 /cart and C04 /checkout with M03 receiving-context selection. Work in the existing prototype/feature branch, preserving approved C01 single hero, product shelves, C02 and S03. Reuse existing guest customer provider, M01/M02, catalog fixtures and pricing helpers; never mix POS drafts with guest cart. Inspect current structures first. Connected ChatGPT plan only; no paid switch/purchase/deploy. One existing browser page/context only, never launch a new window/profile/session, no video/artifact/ZIP. Stop for C03/C04 user review before C05/C06/staff screens.

C03: complete guest cart, cream/ink/coral Elixir identity, compact responsive layout (phone primary, clear desktop summary). Each line shows correct image or marked illustration, name, selected options/note, unit/add-on price, qty and subtotal; edit configuration via existing M01 updates intended line, distinct configurations remain distinct. Remove, purposeful clear-all confirmation, empty state with menu link; item count/total from shared helpers. Header/M02/full cart/home/menu use one guest cart; wire previously disabled checkout entry to these implemented routes. Back-to-menu preserves cart. No hidden charges or invented coupon savings. Provide clearly labeled REVIEW fixtures for unavailable/changed price/option conflicts if necessary: explain affected line, require explicit resolution/reconfirmation, don't silently replace/reprice. Keep normal data stable, never random fake errors. Disable checkout for empty/unresolved cart. If adding safe versioned local cart persistence, validate stored configs/qty, handle invalid stored data safely, no sensitive contact in storage and no server-confirmation claims; disclose actual persistence limits.

C04: guest checkout, no required login; order summary and edit/back preserve cart. Reuse current supported channel rules rather than invent delivery. Customer dine-in requires valid table context: no typed query parameter or freely chosen table can claim QR/server verification. Without actual backend show context as unverified; allow a separate explicitly labeled review-only fixture table scenario. Scheduled pickup requires recipient/contact and same-day requested time >=15min from now within configured DEMO shop hours in Asia/Ho_Chi_Minh. Show requested time as awaiting shop confirmation, not a promise. No fake delivery/address form. Online scheduled pickup must be sandbox prepaid before eventual shop acceptance; no cash override. Dine-in is pay-after. Keep order acceptance, prep and payment independent. Coupon/member area may explain later capability, but do not implement fake points/coupons/discount rules in this batch.

C05 payment and C06 tracking are OUT OF SCOPE. Design C04 review/confirmation boundary honestly: final action may open a local review/explicitly labeled simulation state or clearly explain that sandbox payment/real submission is not connected. Never invent real order IDs/accepted/paid/prepared success, never navigate to an unbuilt route. No payment provider calls, QR checkout or backend. Form state can be validated locally; final simulated action disabled while processing, repeated activation no duplicate local result. Unknown/offline must retain draft and not claim success/clear cart. Only clear after a deliberate user reset, not an unproven submit. Use concise persistent prototype notice, avoiding a huge disclaimer/hero before actionable content.

Shared quality: use installed UI/helpers, consistent accessible labels, dialog focus/Escape/return, inline errors + error summary, readable prices, touch targets, reduced motion, no heavy decorative effects. Phone 360/390 and desktop 1366: compact header, real lines/form early, no giant inputs, viewport-clipped controls, nested scroll traps, sticky summary covering final fields or horizontal document overflow. No unsolicited redesign of C01/C02/S03.

Focused QA in one pass then finish: root/menu/M02 -> full cart, mango M35k+topping5k ->40k, qty2 ->80k, edit/remove/clear/empty and shared guest state, POS separate; /cart -> /checkout -> back preserves draft; empty/conflict blocked; required contact/table context, invalid/past/too-soon/outside-hours pickup; valid same-day requested pickup using clearly labeled review clock if real time is past demo hours (do not change system clock or real hours, distinguish simulation); pickup has no cash bypass, unknown/offline stays unconfirmed and preserves cart, double activation safe; 360/390/1366 no overflow/hidden actions, dialog close and keyboard labels. TypeScript/diff checks; concise actual results and limits. Fix failures only, no broad audit or repeated recordings. Commit/sync only scoped changes preserving unrelated edits. Deliver exact /cart and /checkout links, commit, actual checks and limitations; leave preview with a useful cart state for review (clearly demo, no personal data), stop.
```

## Trạng thái

Brief đã xác định trước sinh; đang gửi v0 trong đúng cửa sổ Elixir 19008/31918352, background input. Không mở cửa sổ/tab mới hoặc chiếm chuột.


Đã gửi brief một lần, v0 xác nhận worker `dIxELe62LEdFECJBoxmIP3Cr81dXSNdM` bắt đầu đọc cấu trúc hiện hữu. Không gửi lặp, không thêm tab/window. Chưa nghiệm thu giao diện hoặc luồng.


## Khôi phục lượt bị hạn mức

Lần người dùng yêu cầu tiếp tục: cửa sổ Elixir trước đã đóng, mở đúng một cửa sổ thay thế 20932/592220 theo quyền đã có, không tạo cửa sổ thứ hai. Native UI đọc được lượt `dIxELe...` dừng sau 6m7s vì ChatGPT usage limit reached; chưa có bàn giao/commit. Preview cũ báo không tải được. Không click Continue with v0 credits. Đã gửi đúng một yêu cầu tiếp tục cùng brief, giữ phần làm dở và dừng nếu quota còn chặn; v0 bắt đầu worker `IkIL2nsZRvukSZw47y7y74GVo9dkoK9C`, chưa thấy quota block mới. Không đổi billing/daemon/grant, không dùng chuột/foreground; input background có độ trễ trước khi reflected.

Đường browser binding trực tiếp vẫn từ chối launch_grant_required; tiếp tục dùng native UI background được phép. Một tab khác do người dùng mở được giữ nguyên, chỉ chọn lại tab v0 trong chính cửa sổ Elixir. Đang chờ kết quả khôi phục, chưa coi C03/C04 đã xong.


### Kết quả khôi phục và native review giữa lượt

v0 báo hai route C03/C04 và wiring guest cart đã tồn tại từ lượt gián đoạn; TypeScript/diff check qua, đang kiểm tra flow trong browser sẵn có. Native Edge: preview server đã tải lại root; mở giỏ nhanh rỗng, đi Khám phá menu, tìm 500ml; thêm nước suối đúng một lần → giỏ 1 và tổng 12.000đ. M02 hiển thị link Tiếp tục rà soát `/checkout` và Mở giỏ đầy đủ `/cart`, cùng lời giải thích chưa gửi đơn/thu tiền. Ảnh `c03-native-cart.png` là drawer M02 với 1 chai, chưa phải ảnh full C03 (click link dưới fold chưa xác nhận điều hướng). Không ghi native C03/C04 navigation PASS.

Trong lúc click tiếp, người dùng thu nhỏ cửa sổ 592220; bounds chuyển 21x146 tại -31993/-32000, screenshot bị từ chối window_minimized. Không bring_to_front/foreground hoặc mở cửa sổ thay thế khi cửa sổ này còn tồn tại. Worker v0 `IkIL2ns...` vẫn là lượt đang kiểm tra, chưa đọc được báo cáo/commit cuối. Nháp native còn 1 chai nước suối 12.000đ phục vụ review, không dữ liệu cá nhân/đơn/thanh toán thật. Chưa được coi là đã xong C03/C04.
