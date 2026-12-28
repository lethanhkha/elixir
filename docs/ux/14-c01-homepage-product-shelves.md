# C01 — Dải sản phẩm theo nhóm trên trang chủ

Ngày 16/12/2026. Yêu cầu trực tiếp: giữ hero ở trang chủ; thay khu vực chỉ liệt kê nhóm bằng sản phẩm từng nhóm, hiện một số món rồi kéo ngang. Menu chi tiết C02 R2 đã ổn, không thiết kế lại.

## Tham khảo đã đọc

- [Blue Bottle](https://bluebottlecoffee.com/us/eng): trang chủ có New and Trending, sản phẩm kèm giá và Add to Cart; học cách đưa sản phẩm cụ thể vào hành trình khám phá trên trang chủ.
- [Starbucks Philippines](https://www.starbucks.ph/menu): nhóm đồ uống và danh sách sản phẩm theo nhóm; học cách đặt tên/nhóm rõ ràng, không sao chép ảnh hoặc nhận diện.
- [Highlands](https://www.highlandscoffee.com.vn/): điều hướng cà phê/trà/freeze và đường đặt hàng rõ. Học cách tách khám phá thương hiệu và đi tới đặt món.

Các nguồn đọc được xác nhận cấu trúc/nội dung; chưa kiểm tra trực quan carousel của các website này. Dải kéo ngang dưới đây là đề xuất riêng cho yêu cầu Elixir, không khẳng định sao chép một tương tác đã quan sát.

## Brief triển khai

- Chỉ thay vùng danh sách nhóm ở C01. Giữ nguyên hero Flavor Burst, motion/discovery/story/pickup/footer và `/menu` R2.
- Hiện liên tục 5 nhóm: trà trái cây, cà phê, nước ép, sinh tố, đóng chai. Mỗi nhóm có heading, số món, link Xem tất cả tới `/menu#<group-id>` và một hàng card sản phẩm.
- Điện thoại khoảng 1,15–1,25 card/viewport để lộ card kế tiếp; tablet khoảng 2, desktop tối đa 3–4 card tùy chiều rộng. Mỗi nhóm hiện có 2 fixture: desktop hiển thị đúng 2, không nhân bản món/giá để giả nhiều hơn. Chỉ hiện nút trước/sau khi có overflow; không tạo cảm giác còn món nếu đã hết.
- Native horizontal overflow + CSS scroll-snap, touch/trackpad tự nhiên, nút trước/sau có nhãn theo nhóm, focus rõ và thao tác keyboard. Không autoplay, không vô hạn/lặp, không chiếm cuộn dọc, không yêu cầu drag chuột để thao tác.
- Dùng component carousel đã cài nếu phù hợp; không thêm engine motion nặng. Nếu chưa có, native overflow/scroll-snap đủ. Reduced motion bỏ smooth scroll không cần thiết.
- Card ảnh đúng món hoặc minh họa có nhãn; tên/giá từ fixture chung C02, CTA Tùy chỉnh mở M01 ngay. Nước suối có thể Thêm trực tiếp theo quy tắc R2. Trà nhài hết khóa thêm. Dùng chung giỏ M02 giữa trang chủ/menu, không thêm detail gate.
- Giữ cream/ink/coral và typography C01, card sản phẩm hấp dẫn hơn danh sách loại, nhưng không tạo thêm hero. Nội dung tên/giá không đợi ảnh/animation; ảnh lazy-load bên dưới fold.
- Header/hero CTA menu chi tiết tiếp tục hoạt động; section cũ `#menu` là khu vực sản phẩm hoặc handoff tương thích có chủ đích. Không thêm catalog/cart fixture thứ hai.

## Kiểm tra cần có

Hero 3 vị vẫn hoạt động; 5 dải đúng món/giá; mobile 360/390px lộ card tiếp theo và kéo được; desktop không lặp card, nút biên disabled/ẩn hợp lý; keyboard/reduced motion; thêm tùy chỉnh/fixed đúng một lần, giỏ dùng chung; Xem tất cả đến đúng nhóm trong `/menu`; không tràn ngang document hoặc che nút; TypeScript/diff check. Không quay/xuất video/artifact, không audit rộng.

## Ràng buộc điều khiển do người dùng đặt

Chỉ dùng một cửa sổ/phiên Edge dành cho Elixir, được thêm tab trong cửa sổ đó. Không tạo thêm window/profile/process để vượt lỗi; không chạm chuột, foreground, tab/window làm việc khác. Chỉ dùng điều khiển background. Không đóng cửa sổ khác để dọn dẹp.

## Trạng thái hiện tại — xác minh hạn mức 2026-12-16

Homepage shelves chưa sinh. Kiểm tra trực tiếp Billing xác nhận Current Plan: Free, Total available credit: $4.62, Use ChatGPT plan selected=true. Usage & Activity ghi đúng 7 sự kiện Message ngày Dec 16 (09:32, 11:37, 12:15, 12:15, 15:27, 15:33, 18:35), tiếp theo là ngày Dec 15. Đối chiếu https://v0.app/docs/pricing: Free Daily Message Limit = 7 messages. Đây là bằng chứng mạnh chặn gửi/Plus modal do trần tin nhắn ngày của v0; chưa có lỗi máy chủ nêu mã nguyên nhân nên không khẳng định tuyệt đối. Chưa xác minh giờ reset; không hứa mốc 00:00 VN hoặc UTC.

Đính chính chẩn đoán model trước đó: tài liệu hiện tại https://v0.app/docs/chatgpt ghi tier v0 Mini/Pro/Max mặc định ánh xạ model OpenAI khi dùng ChatGPT plan; Add models locked không đủ để kết luận không dùng được ChatGPT. Không cần mở khóa custom model để khắc phục dựa trên bằng chứng hiện có. Changelog cũ không phản ánh đầy đủ cơ chế tier hiện tại.

Không đổi billing/mua gói/gửi thêm prompt, không foreground/di chuyển chuột, không mở cửa sổ mới. Giữ nguyên cửa sổ 1510298, hiện ở Billing để kiểm chứng. Bằng chứng Usage: c01-v0-usage-limit-evidence.png. Các mục bên dưới là lịch sử, kết luận mới ở đây được ưu tiên.

## Prompt v0 sẵn sàng

```text
Update only the C01 homepage category section in this existing Elixir project, based on explicit user feedback. Preserve the approved Flavor Burst hero and all motion/story/pickup sections; preserve /menu C02 R2 (17c1ae5) and its business rules. Replace category-only links with five consecutive product shelves: fruit tea, coffee, juices, smoothies, bottled drinks. Show actual products immediately in each shelf, with name, correct image/marked illustration, fixture-derived price and direct customize/add CTA using the existing shared customer provider and M01/M02. Each heading includes an honest item count and See all link to the corresponding /menu#group-id. No extra detail step, fake stock/reviews or second cart/catalog.

Reference principles: Blue Bottle homepage surfaces concrete products, prices and add actions; Starbucks menu organizes drinks into clear groups. Do not copy their assets or claim their exact carousel behavior was verified. Elixir keeps its cream/ink/coral art direction.

Use horizontal native overflow and CSS scroll-snap or a suitable already-installed carousel helper. Phone shows about 1.2 cards to reveal the next item, tablet about 2, desktop capacity 3–4. Current fixtures have TWO products per group: render only those two, do not duplicate/invent products to pad the shelf. Controls appear only when overflow exists, with accessible previous/next names per group and honest disabled end states. Support touch/trackpad, keyboard, visible focus and reduced motion. No autoplay, infinite looping, vertical-wheel hijack, heavy new animation engine or image-generation batch. Product names/prices must be present without waiting for animation/images; lazy-load below-fold imagery.

Configurable drinks open existing M01 in one action; fixed water uses validated direct add; unavailable jasmine cannot add. Shared cart, exact pricing/options and /menu behavior must remain correct. Keep hero primary menu links and existing safe anchors working. No checkout/backend/new screens, no production deploy or billing changes. Use connected ChatGPT plan only; stop/report a quota block without switching to v0 credits.

Run focused proof: homepage hero still works; five correct product shelves; phone 360/390px horizontal shelf movement/next-card hint, desktop no duplicate cards or fake controls; no document overflow; keyboard/reduced motion and end controls; one add/configure path, shared cart; See all reaches correct /menu group; TypeScript and diff check. No videos/artifacts/ZIP exports or broad audits. Commit/sync only this homepage work, preserve unrelated edits, report exact root preview, commit, actual checks and limitations; stop for user review. Do not create any new browser window/profile/session; browser testing must remain within one dedicated existing browser window or report the constraint.
```


## Cập nhật sau khi được phép tự mở một cửa sổ

Người dùng cho phép tự mở đúng 1 cửa sổ Edge; lần sau chỉ thêm tab trong cửa sổ đó. Đã mở một cửa sổ bằng launch_app (chỉ một lần thành công), xác định process Edge 8932, window_id 1510298, chat v0 Elixir. Chỉ dùng background, không foreground fallback hoặc di chuyển chuột. PID/HWND có thể hết hạn; phải kiểm tra lại đúng cửa sổ này trước thao tác, không mở cửa sổ thứ hai khi gặp lỗi.

Đã chuyển Chat và điền prompt qua accessibility nền; sau bấm gửi UI hiện bảng nâng cấp Plus, prompt vẫn nằm phía sau, chưa có bằng chứng v0 đã nhận/chạy lượt mới. Không suy diễn đây là quota ChatGPT vì chưa thấy thông báo quota cụ thể. Chưa mua/activate gói hoặc chuyển billing.

Auto-review từ chối click tọa độ bên ngoài nhằm dismiss billing modal vì vị trí trong bối cảnh mua gói bị đánh giá mơ hồ, có nguy cơ kích hoạt mua/đổi gói. Không lặp/bypass click. Thử Escape delivery_mode background được driver từ chối background_unavailable; không dùng foreground vì người dùng cấm chiếm chuột/focus. Điểm dừng: cần người dùng đóng bảng Plus bằng Escape trong cửa sổ Elixir; sau đó kiểm tra luồng ChatGPT plan và gửi brief, chỉ tiếp tục khi không đổi billing.

Mốc này thay trạng thái “chưa có cửa sổ” ở phía trên. Dải sản phẩm homepage vẫn chưa được sinh.


### Xác minh sau khi người dùng đóng bảng Plus

Người dùng nhắn xong. Trong cùng cửa sổ pid 8932/window 1510298, brief vẫn ở composer, không có lượt sinh mới. Cửa sổ đã đổi kích thước; cú bấm tọa độ gửi bị auto-review từ chối vì chưa có liên kết đủ rõ với control và có nguy cơ billing. Không lặp cú bấm đó. Đã đọc lại cây UI đầy đủ + screenshot mới, xác định nút gửi snapshot s00000084:103 nằm sau Voice input và cạnh composer; click đúng element_token ở background được chấp nhận. Sau đó bảng Activate v0 Plus hiện lại. Không có bằng chứng brief được gửi, không activate gói/credits, không foreground/chuột, không mở thêm cửa sổ.

Kết luận: hành động gửi hiện dẫn tới bảng nâng cấp, chưa biết nguyên nhân từ luồng ChatGPT plan/đăng ký/tài khoản. Không coi đóng popup là đã giải quyết điều kiện gửi. Cần người dùng kiểm tra quyền dùng ChatGPT plan trong tài khoản v0; không mua Plus để vượt chặn. Homepage chưa sửa.


## Tiếp tục 18/12/2026

Người dùng cho phép tự mở đúng một cửa sổ Edge; tab mới phải thuộc cửa sổ đó. Ràng buộc không chiếm chuột/cửa sổ làm việc khác vẫn giữ. Đã tìm thấy cửa sổ v0 đang có (`pid=19008`, `window_id=198322`) và chọn nó làm cửa sổ duy nhất của tác vụ, không tạo cửa sổ/tab mới. Cửa sổ Google Tài liệu không được thao tác.

Trang Billing có nhãn Using ChatGPT plan. Đã set URL chat Elixir vào thanh địa chỉ bằng UIA ValuePattern, nhưng `press_key return` với background bị runtime từ chối `background_unavailable`. Không bật foreground fallback. Chưa điều hướng thành công, chưa gửi prompt, chưa sinh sản phẩm shelves. Người dùng có thể nhấn Enter ở cửa sổ v0 hiện có để vào chat. Không diễn giải quyền mở cửa sổ là quyền chiếm chuột hoặc bàn phím.


### Tiếp tục 18/12/2026 — một cửa sổ duy nhất

Người dùng cho phép tự mở tối đa một cửa sổ Edge, các trang sau mở tab trong đó; ràng buộc không đụng chuột/cửa sổ làm việc khác giữ nguyên. Đã tìm thấy và chọn cửa sổ v0 hiện hữu pid 19008/window 198322, không tạo cửa sổ mới. Lưu định danh trong `edge-window.json` để tái sử dụng sau khi xác minh lại.

Đã xác nhận billing UI ghi Using ChatGPT plan; không đổi billing. Trang đang hiển thị settings/billing trong khi thanh địa chỉ đã chứa URL chat Elixir. Browser binding nền từ chối `launch_grant_required` vì runtime chưa có grant existing-profile; native Enter nền trên thanh địa chỉ cũng bị `background_unavailable`. Không chuyển foreground, không di chuyển chuột và không tự thay quyền/khởi động lại daemon. Brief chưa được gửi vào v0. Bước thủ công tối thiểu: người dùng mở URL chat Elixir trong chính tab cửa sổ v0 đang có (URL đã điền, cần Enter), sau đó agent thử lại set_value và background control ở chat. Nếu vẫn bị chặn, cần host cấp quyền điều khiển tab nền.


### Đã gửi lượt sửa — 18/12/2026

Người dùng xác nhận đã đóng cửa sổ cũ và yêu cầu mở một cửa sổ mới. Đã mở đúng một cửa sổ Elixir bằng cua-driver, pid 19008/window 31918352, ghi lại trong `edge-window.json`. Không dùng foreground, không đụng chuột hoặc cửa sổ khác. Brief có sẵn trong composer; đã gửi một lần bằng background click và xác nhận message xuất hiện, v0 bắt đầu làm (`POXpbUrjZnScT7AlYUC6NZedReAO3Gvf`). Không gửi lặp. Các ghi nhận chưa gửi bên trên là lịch sử trước mốc này. Đang chờ kết quả, chưa chốt thay người dùng.


## Bàn giao 18/12/2026

- v0 báo commit/push `b540afa` (Add homepage product shelves), nhánh `v0/c02-menu-cart`, SyncGit theo commit, working tree clean; `pnpm exec tsc --noEmit` và `git diff --check` qua. Chỉ sửa vùng nhóm ở C01, source hero và C02/menu/cart không đổi.
- Root preview mới thực tế trong iframe: https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/ . Không dùng đường preview cũ để khẳng định đang xem bản mới.
- Kiểm tra độc lập qua native Edge: hero Flavor Burst vẫn hiện (ảnh `c01-shelves-preview-1218.png`); cây UI có đủ 5 group `shelf-tra-trai-cay`, `shelf-ca-phe`, `shelf-nuoc-ep`, `shelf-sinh-to`, `shelf-dong-chai`, các list sản phẩm và link Xem tất cả tới đúng hash menu. Có tên/giá và nút Tùy chỉnh/Thêm; nước suối 12.000đ, trà xoài 35.000–45.000đ cùng ghi chú topping 5.000đ nếu chọn.
- Chưa xác minh thực tế kéo ngang/360–390px/keyboard/reduced-motion, thêm món và điều hướng link trên bản C01 mới. v0 không chạy các phép thử browser vì trang kiểm thử trống và công cụ sẽ mở browser khác, trái ràng buộc một cửa sổ. Native scroll background cũng bị `background_unavailable`; đã dừng ở đó, không chuyển foreground hoặc dùng chuột. Không đánh dấu các phép thử này PASS. Các kiểm tra C02 R2 cũ không thay cho kiểm tra C01 mới.
- Chỉ mở đúng 1 cửa sổ mới được người dùng cho phép (31918352) và dùng lại nó; không mở thêm tab/window/profile, không chạm cửa sổ khác, không quay/xuất video, đổi billing hay deploy production. Cửa sổ được giữ để người dùng xem.

**Trạng thái: bản sửa đã có preview và commit; chờ người dùng xem trang chủ, còn giới hạn kiểm thử tương tác như trên.**


Phản hồi sau bàn giao: người dùng thấy dải sản phẩm ổn, yêu cầu gộp hero/discovery thành một hero chiến dịch. Xem [kế hoạch tiếp theo](15-single-hero-and-next-design-plan.md); chỉ lập kế hoạch, chưa sửa lượt mới.
