# C02 — Menu và tìm món

Ngày: 16/12/2026 · Phạm vi: **C02 + M01 tùy chỉnh món + M02 quick cart** · Bản A · Khách vãng lai, không yêu cầu đăng nhập.

Người dùng trả lời “tiếp đi” sau bàn giao C01 toàn trang; ghi nhận đồng ý chuyển sang C02 theo thứ tự đã thông báo. C01 được giữ hướng thị giác/motion đã chốt; không tiếp tục thay hero trong lượt này. Danh mục vẫn 56 màn hình; M01/M02 và trạng thái review không tăng số màn.

## Yêu cầu lượt thiết kế

- Điểm vào: header/CTA trang chủ, menu trực tiếp; URL thiết kế `/menu`. Tách menu cũ đang nhúng trong trang chủ bằng cách tái sử dụng cùng dữ liệu và state giỏ.
- Nội dung: năm nhóm, tìm kiếm tiếng Việt có/không dấu, bộ lọc giá/khả dụng phù hợp dữ liệu mẫu, card ảnh/giá/tình trạng; loading, không tìm thấy và lỗi/thử lại có đường review rõ.
- M01: ảnh/tên/mô tả, tùy chọn đúng món, size/đường/đá/topping/ghi chú/số lượng hợp lệ, giá chi tiết và tổng; tùy chọn không tồn tại không hiện; món hết không được thêm. Không giả lập server kiểm kho thật.
- M02: trạng thái rỗng/có món, cấu hình từng dòng, sửa/xóa/số lượng, tổng và link tiếp tục trung thực. Chưa tạo trang C03/C04, đơn hàng hoặc thanh toán thật.
- Mobile: thanh giỏ chỉ chiếm chỗ có chủ đích, chừa khoảng đệm nội dung và safe area; card cuối/nút/dialog không bị che. M01/M02 là dialog/sheet đúng chiều cao màn hình, có focus trap, Escape/close và trả focus; giữ cuộn trong phần nội dung khi cần.
- Ngữ cảnh: giữ kênh/bàn/pickup đang có khi đổi nhóm/tìm/chọn món. Query không tự chứng minh QR/bàn hoặc quyền xem đơn. Không tự tạo bối cảnh thành công đã xác minh từ máy chủ khi chưa có backend.
- Phong cách: tiếp nối cream/ink/coral và đồ uống của C01, rõ giá/dễ đọc, chuyển động nhẹ; không lặp intro quảng cáo khi khách đang chọn món.
- Bảo toàn: fixture giá và quy tắc option hiện có; C01/pilot/storyboard/POS; không sửa kiến trúc React/Vite đã duyệt vì prototype dùng Next.

## Prompt v0

```text
The user accepted the complete C01 direction and said to continue. Design and implement the next focused screen C02 — menu/search — plus its existing M01 drink customizer and M02 quick-cart components. Work in this existing prototype with the connected ChatGPT plan only. Do not upgrade, buy credits, switch to v0-credit billing or deploy production. Stop/report a plan limit if blocked.

SCOPE: Create /menu as the dedicated customer menu route, reusing the existing catalog fixtures, option rules and shared cart state. Wire C01 header/menu/category CTAs to this route without redesigning approved C01 hero/story/motion. Keep old /#menu links usable (a compact compatibility anchor/handoff to /menu is fine); do not leave a second independent cart/catalog implementation. Preserve the storyboard/motion comparison routes and staff POS. C03/C04, login, backend, real orders/payments and staff screens are OUT of scope; M01/M02 are components of C02, not extra product screens. Do not commit unrelated existing global/POS changes. Keep new customer styles scoped.

VISUAL DIRECTION: Carry forward Elixir cream/dark ink/coral and bold Vietnamese-capable typography. This page should make drinks easy to compare and customize: distinct appetizing imagery, clear prices, generous but compact editorial spacing, a quick category rail and responsive cards. No giant hero, repeated intro, heavy 3D, noisy animated backgrounds or generic dashboard. Use installed component helpers and Motion/CSS for subtle response; don't hand-build complicated focus/animation systems or add duplicate engines.

C02 CORE:
- Five categories: trà trái cây, cà phê, nước ép, sinh tố, đồ uống đóng chai; include an all-items view.
- Search should match Vietnamese with/without accents, including đ/d, trim spaces and ignore case. Category + search compose properly. Clear/reset controls, result count and a useful no-results state.
- Product cards show correct name, short descriptor, category, explicit from-price or size price range derived from the fixture, and availability. Don't invent prices/discounts/reviews/bestseller claims. Don't advertise a lower default total while hiding preselected topping costs: explain from-price and show actual configuration breakdown in M01.
- Reuse imagery only for the correct drinks. Keep the approved mango/coffee/avocado assets where semantically appropriate. For missing images use an intentional, well-designed illustration/typographic treatment marked minh họa rather than fake photos, wrong drink substitutions or identical primitive cups everywhere. No random remote URLs, unlicensed reference-site images, paid assets or large image-generation batch. Report asset gaps. If one small image is genuinely needed, record its provenance.
- Available/unavailable cards and buttons have clear states. Prototype availability is fixture data, not server-confirmed stock.

M01 CUSTOMIZER:
- Proper responsive dialog/sheet with title, image/description, only the options actually configured for that product, a clear selected size/price, sugar/ice when supported, valid toppings, item note, quantity, price breakdown and final add button.
- Use existing variant/option rules and math; do not invent size/topping combinations, change prices or assume every beverage has all controls. Show why an action is disabled, and prevent adding unavailable/invalid configurations. Don't silently substitute options.
- Meaningful add-to-cart feedback, no order/payment success. Different configurations stay distinguishable; identical ones merge only according to the existing intended behavior. A single add activation must not be submitted twice by the UI.
- Preserve focus, accessible labels, full Vietnamese diacritics, Escape and focus return. On phone the content scrolls inside while actions stay reachable. Avoid the old partial-height/top-left modal distortion.

M02 QUICK CART:
- Reuse the same cart between / and /menu. Empty state, line names/configuration, qty, remove, edit configuration and total; mobile and desktop sheet/drawer sized to viewport. Don't create a separate full C03 design yet.
- Fix the existing mobile sticky cart bar covering the lower viewport/content: reserve correct content padding and safe-area space, keep the last card and all actions reachable, hide/coordinate the bar while a dialog is open.
- Keep checkout entry truthful: use an existing safe destination only, or explicitly say the next checkout screen is not implemented. No invented /checkout success, fake order IDs, automatic acceptance or real payment.

STATES AND CONTEXT:
- Provide a concise loading state, empty/no matches, unavailable item, and load-error/retry design. Only show actual runtime failures as failures. If a state is fixture-only, make it reviewable through a small explicit demo control/URL and label it, not a random fake outage or hidden undocumented switch.
- If offline, show a truthful status, preserve visible catalog/cart locally as supported and don't claim any order was accepted. Don't write a fake backend or broad service worker.
- Preserve existing order-channel/table/pickup context across category/search/customizer if present. Do not treat a guessed query parameter as verified table/authorization or invent a working QR validation backend.

FOCUSED CHECKS (then stop, avoid the previous long audits): root links -> /menu, category + accentless search/clear/no matches; one configurable tea and one fixed-option/bottled drink; valid total breakdown; unavailable add blocked; add once -> same cart -> edit/remove; / and /menu share the cart; keyboard and Escape/focus; phone 390/360px including last card/bar/dialog actions; loading/error demo states and retry; no new route errors/console errors. Relevant typecheck and targeted tests only. One short QA capture if useful; no repeated video recordings, ZIP/downloads or unrelated POS audits. Don't claim FPS/CWV without measuring.

DELIVER: synced /menu preview link, short list of actual C02/M01/M02 behavior and known prototype/asset gaps, actual checks and source/license notes. Commit only this customer menu work, preserving unrelated edits. Stop for user review of C02; do not start S03/C03/C04.
```

## Trạng thái

Đã gửi brief trong chat v0 hiện có, dùng luồng ChatGPT plan. C02 `/menu` cùng M01/M02 đã hiện và qua các kiểm tra native Edge bên dưới. Đã commit/sync `065efc9` trên nhánh `v0/c02-menu-cart`, đang chờ người dùng duyệt thị giác; không đổi billing hoặc bắt đầu màn kế tiếp.

v0 xác nhận catalog/cart cũ nằm trong component homepage nên cần tách cart vào customer provider dùng chung trước khi đổi route. Đã bắt đầu tạo module/menu/components mới, giữ fixture và quy tắc giá. Đây là thay đổi frontend prototype, không phải API hoặc quyền QR/bàn đã được hiện thực.

## Điểm kiểm tra trước bàn giao

| Nhóm | Thao tác kiểm tra |
|---|---|
| Tìm/lọc | Mở `/menu`, năm nhóm, tìm “xoai” không dấu, kết hợp nhóm, không kết quả và xóa lọc |
| M01 | Một trà có tùy chọn và một đồ uống cố định/đóng chai; tổng đúng breakdown, món hết không thêm được |
| M02 | Thêm một lần, sửa cấu hình/số lượng, xóa; chuyển `/` ↔ `/menu` giữ cùng giỏ |
| Mobile | 390/360px, card cuối không bị thanh giỏ che, dialog/actions vừa màn hình, focus/Escape/close |
| Trạng thái | Demo loading/lỗi có nhãn, retry về menu, offline không báo thành công đơn |
| Phạm vi | Chưa có đơn/thanh toán thật hoặc trang checkout mới; dữ liệu và ảnh có giới hạn rõ |

## Kiểm tra độc lập native Edge

- `/menu` đã mở được sau khi route được tạo. Có 10 món mẫu thuộc năm nhóm; một số ảnh thật/concept được tái sử dụng, phần thiếu ảnh dùng minh họa có nhãn.
- Tìm “xoai” trả trà xoài và sinh tố xoài; kết hợp nhóm cà phê trả 0 món với trạng thái không tìm thấy/xóa bộ lọc. Reset trả lại 10 món.
- Trà xoài: chọn M 35.000đ, 50% đường, ít đá, giữ trân châu 5.000đ → 40.000đ. Kích hoạt thêm đúng một lần bằng Space trên nút; giỏ có 1 ly và toast thêm thành công.
- Tăng số lượng lên 2, sửa sang L 45.000đ, giữ topping → (45.000 + 5.000) × 2 = 100.000đ. Lưu cập nhật dòng hiện tại, không thêm dòng lặp.
- Chuyển `/menu` → `/` bằng logo: giỏ ở trang chủ vẫn có 2 ly với cấu hình L/50%/ít đá/trân châu và tổng 100.000đ. Đã xóa dòng do tác vụ kiểm tra tạo, xác nhận giỏ trở về 0 rồi trở lại `/menu` qua header. Không tạo đơn hoặc thanh toán.
- Nước suối 500ml: 12.000đ, chỉ ghi chú/số lượng, không có đường/đá/topping. Trà nhài đóng chai có nhãn tạm hết và nút thêm bị disabled; chỉ là trạng thái fixture, không phải tồn thật đã xác minh.
- Dialog tùy chỉnh đã ở giữa viewport và giỏ drawer full-height ở bên phải; không còn bố cục nửa khung góc trái của prototype cũ. Kiểm tra cuộn/chạm trên điện thoại vật lý chưa thực hiện; keyboard Space kích hoạt add/save đã thử.

Ảnh kiểm tra: `c02-edge-menu.png`, `c02-edge-search.png`, `c02-edge-configured.png`, `c02-edge-cart.png`, `c02-edge-cart-edited.png`, `c02-edge-shared-cart.png`, `c02-edge-fixed-drink.png`, `c02-edge-unavailable.png`. Đây là ảnh cửa sổ, không phải source export.


## Lưu bản và giới hạn

- Preview: [C02 — menu](https://elixir-ui-prototype-elixir-app-preview-6582986e5ab00cad.v0.build/menu). Đây là draft preview, chưa phải production.
- Lượt đầu bị gián đoạn khi tạo artifact video sau kiểm tra mobile; UI v0 báo “Preview was not completed”. Đã tiếp tục bằng yêu cầu tập trung vào kiểm tra còn lại và commit/sync, bỏ xuất video. Chưa có file video QA hoàn tất; ảnh native Edge vẫn là bằng chứng độc lập.
- Nhật ký v0 ghi đã thử viewport 390/360px, card cuối, tùy chỉnh và giỏ trên viewport điện thoại. Đây là kiểm tra của v0, khác với native Edge desktop do agent thực hiện; chưa kiểm tra thiết bị điện thoại vật lý.
- Giá, tùy chọn và trạng thái hết món là fixture. Không có API đơn hàng, giữ kho, QR đã xác minh hoặc thanh toán hoạt động trong lượt này. Chưa nghiệm thu các tiêu chí hệ thống backend của PRD.
- Các ảnh mango/coffee/avocado được tái sử dụng từ prototype C01. Các món thiếu ảnh dùng minh họa có nhãn; chưa có bộ ảnh thành phẩm đầy đủ hoặc xác minh giấy phép mới để dùng production.
- Không xuất source local, cài thư viện local, đổi kiến trúc, mua credits hoặc triển khai production trong lượt này.


### Kết quả lưu bản cuối

v0 báo đã commit/push `065efc9` trên nhánh `v0/c02-menu-cart` và SyncGit theo nhánh này; App Preview ở `/menu`. Các sửa cũ không liên quan trong `app/globals.css` và `components/staff-pos.tsx` được giữ unstaged, không đưa vào commit C02.

Kiểm tra cuối do v0 thực hiện: không tràn ngang ở viewport 360px, 390px và 873px; TypeScript và `git diff --check` qua. Các kiểm tra nghiệp vụ native Edge trong mục riêng do agent thực hiện; v0 không chạy lại trong lượt phục hồi. Không có QA video hoàn tất. Chưa có số đo FPS/CWV, kiểm tra điện thoại vật lý hoặc kiểm thử backend.

**Điểm dừng:** gửi C02/M01/M02 để người dùng xem và chốt. Chưa bắt đầu S03, C03 hoặc C04.


## C02 R2 — Xem trọn menu với ít thao tác

Phản hồi người dùng: menu phải hiện món ngay, lướt theo nhóm và xem được full menu; không chỉ hiện loại để khách phải chọn lên. Đây là sửa C02, không tăng số màn hình.

### Quyết định tương tác

- Mặc định `/menu` hiện đủ 10 món fixture, chia 5 nhóm nối tiếp trên một trang cuộn dọc. Không cần chọn loại, mở nhóm, chuyển trang hoặc bấm xem thêm để thấy món.
- Thanh nhóm bám phía trên là liên kết nhảy đến tiêu đề, không phải bộ lọc ẩn các nhóm khác. Nhóm đang xem được đánh dấu theo vị trí cuộn; tiêu đề không bị sticky header che, tôn trọng reduced motion.
- Thu gọn phần mở đầu và card/row để tên, giá và nút thao tác món xuất hiện sớm trên viewport điện thoại. Không animation chặn nội dung; ảnh dưới fold có thể lazy-load nhưng tên/giá không đợi ảnh.
- Tìm kiếm là tùy chọn và tìm trên tất cả nhóm, kể cả tiếng Việt không dấu. Kết quả giữ phân nhóm; xóa tìm khôi phục đầy đủ. Không còn trạng thái category filter ngầm.
- Link nhóm từ C01 mở `/menu#<group-id>` đúng nhóm trong full menu. Tất cả nhóm vẫn xem được bằng cuộn dọc thông thường.
- Món có cấu hình mở M01 trực tiếp một lần chạm. Món cố định không có tùy chọn bắt buộc có thể thêm trực tiếp bằng cấu hình hợp lệ sẵn có, vẫn có cách mở chi tiết/ghi chú; món hết vẫn khóa thêm.
- Giữ nguyên giá/quy tắc tùy chọn, sửa giỏ, giỏ dùng chung và giới hạn chưa thanh toán. Không đổi C01 hero, thêm thư viện nặng hoặc sinh hàng loạt ảnh.

### Phạm vi kiểm tra R2

Mặc định đủ 5 heading/10 món không bấm nhóm; cuộn đến nhóm cuối; nhảy nhóm không ẩn món; scrollspy; direct hash/C01 handoff; “xoai” thấy trà và sinh tố, clear về full menu; thêm cấu hình/món cố định đúng một lần; khóa món hết; 360/390px không che heading/nút/card cuối và không tràn ngang; TypeScript/diff check. Không quay/xuất video artifact, xuất ZIP hoặc audit rộng.

Đã gửi yêu cầu R2 vào v0 trên nhánh C02, dùng ChatGPT plan; v0 xác nhận đang chuyển từ category filter sang grouped catalog. Chưa ghi nhận kết quả R2 hoặc duyệt thay người dùng. Lượt R1 và các phép thử phía trên là lịch sử trước sửa, đặc biệt thao tác kết hợp category filter không còn là yêu cầu R2.


### Quan sát native Edge R2 trong lúc sửa

- `/menu` đã hiển thị 5 nhóm nối tiếp và đếm 10 món; bố cục row/card gọn, tên/giá/nút thao tác sẵn trên trang, không cần bấm chọn loại.
- Nhảy tới đồ uống đóng chai vẫn giữ các nhóm trà/cà phê/nước ép/sinh tố trong cây UI; screenshot cho thấy nhiều nhóm trên cùng trang cuộn.
- Tìm “xoai” trả cả trà xoài và sinh tố xoài theo hai nhóm; xóa tìm khôi phục 10 món/5 nhóm.
- Mở trực tiếp `/menu#dong-chai` ở cửa sổ Edge mới: nhóm đóng chai xuất hiện trong viewport, thanh nhóm đánh dấu đúng Đồ uống đóng chai, nước suối có Thêm trực tiếp, trà nhài có nút Tạm hết bị khóa.
- Thử kích hoạt thêm nhanh qua driver chưa quan sát thấy giỏ tăng; chưa kết luận lỗi app vì native input/window cũ có hiện tượng trạng thái không cập nhật. Không ghi thao tác này là PASS; cần đối chiếu kiểm tra tương tác của v0.

Ảnh R2: `c02-r2-menu.png`, `c02-r2-jump.png`, `c02-r2-direct-group.png`. Đây là ảnh giữa quá trình sửa, không thay bằng chứng kiểm tra bản lưu cuối.


Kiểm tra bổ sung của v0 sau phản hồi native input: v0 xác nhận đã bấm Thêm Nước suối 500ml trong trình duyệt kiểm thử, badge giỏ từ 0 lên 1 và trong giỏ có đúng 1 chai 500ml giá 12.000đ. Đây là kết quả do v0 báo, không thay bằng một PASS độc lập native Edge. Đang chờ kết quả lưu bản R2 cuối.


### Bàn giao R2

v0 hoàn tất commit/push `17c1ae5` (`Revise full menu browsing for C02 R2`) trên `v0/c02-menu-cart`, báo chỉ đưa 8 file R2 vào commit, working tree clean và v0 theo nhánh. Preview giữ [đường dẫn menu](https://elixir-ui-prototype-elixir-app-preview-6582986e5ab00cad.v0.build/menu).

Kết quả do v0 thực hiện: thêm nước suối đưa giỏ 0 → 1, giá 12.000đ; thêm một trà xoài có cấu hình đưa giỏ lên 2; trà nhài hết có Add disabled. Viewport 360/390px: chiều rộng document bằng viewport, card đóng chai cuối còn cách thanh giỏ cố định 152px. `pnpm exec tsc --noEmit` và `git diff --check` qua. v0 không lặp các phép thử catalog/search/hash đã kiểm tra native Edge, không xuất video/artifact. Các ly trong trình duyệt kiểm thử v0 là dữ liệu thử, không phải đơn khách thật.

Giới hạn: chưa có phép đo thời gian tải/FPS/CWV, chưa test điện thoại vật lý; fixture giá/tồn và asset minh họa vẫn như R1, checkout/backend chưa triển khai. Không lưu được shared preview blueprint vì chat chưa liên kết Vercel project; việc này không chặn draft preview và không thực hiện liên kết/deploy mới.

**Trạng thái hiện hành: C02 R2 đã có bản lưu, chờ người dùng xem/chốt.** Không bắt đầu màn khác.
