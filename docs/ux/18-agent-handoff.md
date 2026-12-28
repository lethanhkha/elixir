# Bàn giao Elixir cho agent tiếp theo

Ngày cập nhật: 19/12/2026
Ngôn ngữ trao đổi với người dùng: tiếng Việt.

## 1. Mục tiêu đang theo đuổi

Thiết kế prototype UI cho Elixir, hệ thống web vận hành một thương hiệu đồ uống Việt Nam. Người dùng đã chốt PRD/phạm vi sản phẩm và muốn làm theo từng nhóm nhỏ: agent mô tả chính xác phạm vi, sinh/kiểm tra qua v0, người dùng xem và chốt rồi mới sang lượt kế. Hiện vẫn ở giai đoạn thiết kế UX/prototype; chưa bắt đầu kiến trúc hay code sản phẩm thật.

Tên sản phẩm: **Elixir**. Giao diện tiếng Việt, VND, múi giờ Việt Nam, giả định một thương hiệu/một chi nhánh. Định hướng hiện đại, Gen Z, hiệu ứng/motion có điểm nhấn nhưng tránh hy sinh tốc độ, tính dùng được và khả năng tiếp cận. Người dùng thích dùng thư viện/mẫu miễn phí có sẵn thay vì tự code hiệu ứng rườm rà.

## 2. V0: thông tin đã biết và giới hạn

- Người dùng đã đăng nhập v0 và đã chọn dùng hạn mức ChatGPT plan, không muốn so sánh công cụ nữa.
- Tên workspace/slug hiển thị trong URL là `lethanhkhas-projects`; chat dự án đang dùng là `elixir-ui-prototype`.
- URL chat đã biết: https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6
- Preview đã biết: https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/
- Không có thông tin xác thực nào về email/chủ sở hữu account ngoài slug này; không suy đoán hoặc ghi lại thông tin đăng nhập.
- V0 từng báo **ChatGPT usage limit reached** cho lượt sinh ban đầu C03/C04. Sau khi được yêu cầu tiếp tục, một worker tiếp tục chạy và có dấu hiệu hoàn thành TypeScript/diff checks; chưa lấy được kết quả cuối.
- Không bấm “Continue with v0 credits”, không mua/đổi gói, không thay billing. Chỉ dùng quota ChatGPT plan như người dùng yêu cầu; nếu bị chặn thì báo rõ và dừng.
- Không được nhầm prototype v0/Next.js với stack ứng dụng sản phẩm. Stack thật chưa được chốt.

## 3. Màn hình và mức độ duyệt

### Đã được người dùng chốt ở mức thiết kế prototype

1. **C01 Trang chủ** — một hero duy nhất tự chuyển slide/sản phẩm hot, mới hoặc ưu đãi; đã bỏ hero phụ “Bên trong một ngụm”. Bên dưới có các dải sản phẩm theo nhóm, xem/kéo ngang. Người dùng yêu cầu menu/sản phẩm hiện rõ nhanh, ít thao tác. C01 đã qua nhiều vòng tinh chỉnh 3D/motion.
   - Mốc v0 ghi nhận: `ce1b727` (nhánh v0 `c02-menu-cart`).
2. **C02 Menu** — menu đầy đủ theo 5 nhóm, hiện sẵn các sản phẩm, navigation nhảy tới nhóm; không bắt khách bấm vào nhóm mới mới thấy món.
   - Mốc ghi nhận: `17c1ae5`.
3. **S03 POS** — màn hình bán hàng nội bộ, dùng fixtures/local prototype, cart POS độc lập với guest cart.
   - Mốc ghi nhận: `e273356`; người dùng nói “ok chốt đơn, tiếp đi”.

Các component **M01 tuỳ chỉnh món**, **M02 quick cart** đã có prototype/wiring dùng lại từ menu; không tính là màn độc lập. M01/M02 còn cần regression kiểm tra khi tiếp C03/C04.

### C03/C04 đang dở, chưa được người dùng duyệt

- **C03 `/cart`** và **C04 `/checkout`**, dùng chung guest cart/menu; M03 chọn cách nhận/giờ lấy.
- Phạm vi đã gửi cho v0 ở `docs/ux/c03-c04-v0-prompt.txt` và ghi trong brief `docs/ux/17-c03-c04-cart-checkout-brief.md`.
- Lượt đầu dừng do quota. Lượt resume `IkIL2ns...` có báo route C03/C04 và guest-cart wiring đã tồn tại, TypeScript/diff checks pass; chưa xác nhận commit cuối, URL preview cuối, hoặc kết quả hoàn chỉnh.
- Smoke native đã xác nhận: từ menu tìm Nước suối 500ml, thêm một món; M02 báo 1 món/12.000đ và hiển thị link `/cart`, `/checkout` cùng nhãn chưa gửi đơn/chưa thu tiền.
- Chưa xác nhận click từ M02 tới `/cart` có điều hướng thành công. Chưa kiểm tra trực tiếp full cart hoặc checkout. Không ghi các bước này là PASS.
- Bản nháp có thể còn một chai nước suối 12.000đ trong guest cart trên preview, không có dữ liệu cá nhân hay thanh toán thật.
- Chỉ sau khi xác minh C03/C04 và trình cho người dùng duyệt mới sang C05/C06. Người dùng chưa duyệt C03/C04.

### Chưa thiết kế (ngoài những màn trên)

Danh mục UX dự kiến là 56 màn hình: 13 khách, 40 nội bộ, 3 trạng thái dùng chung. Danh mục và thứ tự ở `docs/ux/05-screen-inventory-and-design-order.md`. Không hiểu 56 là 56 màn đã hoàn thành.

## 4. Tình trạng trình duyệt/cua-driver

Yêu cầu xuyên suốt của người dùng:

- Chỉ một cửa sổ Edge làm việc cho Elixir; có thể dùng nhiều tab trong cửa sổ đó.
- Không mở thêm Edge window/profile/session khi cửa sổ Elixir đang tồn tại.
- Không đụng con trỏ/chuột thật, không foreground/bring-to-front, không ảnh hưởng các cửa sổ Edge công việc khác.
- Dùng cua-driver. Ưu tiên đọc state và input nền qua UIA; không bypass qua browser/CDP hoặc shim khác.

Lần gần nhất người dùng nói đã lỡ tắt cửa sổ làm việc. Khi thử tiếp:

- `cua-driver call list_windows` trả lỗi kết nối pipe `\\.\pipe\cua-driver` Access denied.
- `cua-driver status` báo endpoint tồn tại nhưng không trả lời.
- `cua-driver doctor` báo 0 visible windows và foreground HWND 0 trong desktop CuaSandbox.
- `cua-driver autostart status` không đọc được scheduled task (HRESULT 0x80070003).
- Thử `cua-driver serve --no-overlay` chỉ báo daemon đã chạy, yêu cầu stop trước; không stop daemon dùng chung.
- Người dùng được báo cần khởi động lại Cua Driver rồi nhắn “xong”. Chưa có phản hồi khởi động lại trong lúc viết tài liệu này.

Vì vậy hiện **không có xác nhận Edge Elixir đang mở hoặc truy cập được**. Khi tiếp quản, kiểm tra daemon/window trước. Không stop/restart daemon dùng chung hoặc mở Edge bằng đường khác. Nếu không khôi phục được Cua Driver, nhờ người dùng khởi động lại nó; sau đó xác nhận windows, chỉ mở một cửa sổ Edge nếu thực sự không còn cửa sổ Elixir.

File `docs/ux/edge-window.json` có thể là thông tin cũ/stale; luôn inventory lại trước khi dùng.

## 5. Việc cần làm tiếp theo

### P0 — Khôi phục khả năng review

1. Chờ người dùng báo đã khởi động lại Cua Driver; chạy status/doctor/list_windows.
2. Xác định chính xác cửa sổ Elixir trong Edge. Giữ nguyên các cửa sổ/tab khác của người dùng.
3. Mở/select chat v0 đã nêu ở trên trong cùng cửa sổ được phép; không mở chat/project thứ hai.
4. Xem worker resume `IkIL2ns...` đã kết thúc chưa; đọc phản hồi đầy đủ, URL/preview, commit và checks thực tế. Không gửi lại prompt nếu worker còn chạy hoặc output chưa được xác định.

### P1 — Nghiệm thu C03/C04

Đối chiếu brief `docs/ux/17-c03-c04-cart-checkout-brief.md`. Tối thiểu:

- Từ home/menu, M02 và `/cart` dùng cùng guest cart; sửa/xoá/tăng số lượng/tổng giá chính xác; POS không chia sẻ cart.
- `/cart` → `/checkout` → quay lại giữ giỏ; giỏ rỗng hoặc conflict chặn tiếp tục.
- Pickup: bắt buộc thông tin người nhận/liên hệ, giờ cùng ngày tối thiểu +15 phút và trong giờ nhận demo Asia/Ho_Chi_Minh; ghi rõ giờ hẹn chờ quán xác nhận. Không giả lập giao hàng.
- Dine-in: không coi query parameter/nhập tay là QR đã xác minh. Nếu chỉ fixture thì gắn nhãn review/demo.
- Không giả vờ tạo đơn/thanh toán thành công, không có bypass tiền mặt cho pickup online. Mất mạng/unknown giữ draft và không xoá giỏ.
- Kiểm tra 360/390/1366, overflow/sticky/focus/keyboard/reduced motion và trạng thái lỗi/rỗng/conflict; chỉ báo đúng những gì đã thực sự thử.
- Dùng preview hiện có, không đổi billing. Nếu quota chặn thì dừng và báo.

### P2 — Trình người dùng duyệt

Gửi link C03/C04, trạng thái đã kiểm tra, những điểm chưa thể verify và giới hạn prototype. Chờ người dùng chốt. Không tự bắt đầu C05/C06 hoặc staff screens trước khi có mốc duyệt C03/C04.

### P3 — Sau khi C03/C04 được chốt

Theo inventory, thiết kế tiếp luồng khách C05 thanh toán và C06 theo dõi đơn, đồng bộ với S04/S05/S07, theo batch nhỏ có brief riêng; người dùng xem/chốt từng batch. Sau đó quay lại phân hệ tồn kho/giá vốn/truy vết theo thứ tự trong `05-screen-inventory-and-design-order.md`.

## 6. Ranh giới và quyết định đã chốt

- Sản phẩm demo: thương hiệu giả định, một chi nhánh Việt Nam, khách vãng lai được đặt, tiền VND, tiếng Việt.
- Giai đoạn thiết kế UI không được tự tạo repo, source app, backend, database hoặc cài tool ngoài phạm vi đã duyệt.
- Prototype không được giả lập giao dịch thành công như sản phẩm thật; payment sandbox/backend còn ở các pha sau.
- Ưu tiên nhất quán nghiệp vụ, trải nghiệm gọn nhanh và bằng chứng thật hơn là hiệu ứng nặng. C01 đã là nơi tập trung hero motion/3D.
- Không thay quyết định đã chốt, không làm lại C01/C02/S03 trừ khi người dùng nêu lỗi cụ thể.

## 7. Hồ sơ liên quan

- `README.md` — tổng quan dự án.
- `docs/ux/05-screen-inventory-and-design-order.md` — 56 màn hình và thứ tự thiết kế.
- `docs/ux/12-c01-homepage-integration.md`, `14-c01-homepage-product-shelves.md`, `15-single-hero-and-next-design-plan.md` — C01.
- `docs/ux/13-c02-menu-brief-and-review.md` — C02.
- `docs/ux/16-s03-pos-brief-and-review.md` — S03.
- `docs/ux/17-c03-c04-cart-checkout-brief.md` — batch hiện tại.
- `docs/ux/c03-c04-v0-prompt.txt` — prompt gửi v0.
- `docs/ux/edge-window.json` — registry cũ, cần xác minh lại.

### Git/source caveat

Trong `T:\Projects\web\Elixir` hiện chỉ thấy `README.md` và tài liệu/ảnh dưới `docs`; không thấy `.git` hoặc source app. Do đó các commit IDs nêu trên là mốc branch/commit từ prototype v0 được ghi trong hồ sơ, không thể `git checkout` từ workspace cục bộ hiện tại.
