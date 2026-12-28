# Một hero chiến dịch và kế hoạch thiết kế tiếp theo

Ngày 18/12/2026. Lượt này chỉ lập kế hoạch theo yêu cầu người dùng, chưa gửi prompt/sửa giao diện.

## Phản hồi đã ghi nhận

“Bật vị, đổi mood” và “Bên trong một ngụm” cùng kể về đồ uống nên lặp vai trò khi đặt liên tiếp. Người dùng yêu cầu chỉ một hero banner, có thể chuyển slide và sau này giới thiệu sản phẩm hot/mới/khuyến mãi/sự kiện. Dải sản phẩm bên dưới được nhận xét ổn; ghi nhận đồng ý hướng thị giác, chưa coi là kiểm thử chức năng đầy đủ.

## Lượt 1 — Chốt C01, không thêm màn hình

- Giữ một hero ở đầu trang; bỏ section discovery “Bên trong một ngụm” dạng khối lớn độc lập. Thông tin cần thiết chuyển vào mô tả slide/chi tiết món.
- Giữ art direction Flavor Burst, dải sản phẩm 5 nhóm, menu C02 R2 và giỏ dùng chung. Không thay toàn bộ phong cách hay sinh lại ảnh hàng loạt.
- Hero là vị trí chiến dịch, tối đa 3 slide đề xuất: sản phẩm chủ lực; sản phẩm mới; chiến dịch hợp lệ. Chỉ có một chiến dịch thì hiển thị tĩnh, không nhân slide.
- Mỗi slide có ảnh desktop/mobile, tiêu đề ngắn, mô tả, CTA đến đúng món/nhóm, nhãn chỉ khi có dữ liệu. Không tự gọi best seller/hot nếu chưa có dữ liệu hoặc quyết định biên tập có căn cứ; không gắn giá giảm giả.
- Có nút trước/sau, vị trí slide, pause/play. Đề xuất tự chuyển 7–8 giây, dừng khi hover/focus, khi tab không hiển thị và khi người dùng thao tác; reduced motion mặc định không tự chạy. Không để nội dung đầu tiên chờ ảnh/intro khác.
- Tương lai cấu hình banner: trạng thái nháp/xuất bản, thời gian bắt đầu/kết thúc theo Asia/Ho_Chi_Minh, thứ tự, asset/alt text và link đích. Banner quảng bá dẫn tới ưu đãi thực sự hợp lệ; không tự tạo quy tắc giảm tiền. Hết lịch quay về banner thương hiệu dự phòng. Giáng sinh là ví dụ nội dung tương lai, chưa phải chiến dịch đã triển khai.
- Kiểm tra: chỉ một hero; chuyển slide/CTA/pause/focus/reduced motion; 360/390px và desktop; không nhân content; ảnh không nhảy layout; dải sản phẩm/giỏ/menu không hồi quy. Các kiểm tra tương tác còn thiếu của b540afa vẫn cần thực hiện.
- Điểm dừng: người dùng xem C01 cuối trước khi sang màn mới.

## Lượt 2 — S03 Thu ngân/POS + M01/M05

Theo chặng 1b trong danh mục 56 màn hình. Chỉ một màn S03: chọn món, giỏ, kênh tại bàn/mang đi/đặt trước, ghi chú/tùy chọn; tiếp nhận đơn và thu tiền là trạng thái riêng. M05 thiết kế tiền mặt/sandbox, thiếu/đủ/thừa và đang xác minh; phân quyền/ca/bối cảnh lỗi có mô tả. Tái sử dụng fixture và quy tắc món từ C02, không dùng hiệu ứng quảng cáo trong POS. Prototype ghi rõ chưa có giao dịch backend. Chốt brief chi tiết trước sinh, người dùng duyệt rồi mới bước tiếp.

## Các lượt sau

- C03–C04: giỏ đầy đủ và xác nhận đặt món, M03 chọn cách nhận/giờ lấy. Hai màn một lượt, không gộp cả hành trình.
- C05–C06: thanh toán sandbox/trạng thái và theo dõi đơn; timeout/đang xác minh, không báo thành công thiếu bằng chứng server.
- S04–S05–S07: nhận đơn, chi tiết và pha chế; tối đa 3 màn liên quan, chốt từng lượt.
- Sau đó thiết kế chiều sâu kho/giá vốn/truy vết theo danh mục hiện hành trước mở rộng thành viên/khuyến mãi.

Tổng vẫn 56 màn hình, không tự bổ sung một màn campaign manager mới. Yêu cầu quản trị nội dung chiến dịch sẽ đánh giá trong cấu hình quán/khuyến mãi hiện có khi đến lượt, chưa khóa API/schema trong tài liệu UX này. Stack thật không đổi vì prototype v0 dùng Next.

## Điều khiển và phạm vi

Chưa mở hoặc điều khiển Edge trong lượt lập kế hoạch này. Ràng buộc một cửa sổ Elixir, chỉ thêm tab trong đó, không chiếm chuột/cửa sổ làm việc khác tiếp tục áp dụng.


## Triển khai C01 đã được cho phép

18/12/2026: người dùng “ok làm đi”. Đã gửi một lần brief single hero vào v0, xác nhận message và worker `e3hRkgee4XuOTZi3ynJPmoBOoJKtlO0V` bắt đầu. Tái sử dụng đúng cửa sổ Elixir 31918352, chọn tab v0 bằng background click; không mở cửa sổ/tab mới, không dùng foreground hoặc chuột. Phạm vi: chỉ C01 trên b540afa, bỏ discovery riêng, một carousel 3 vị có pause/next/previous, dừng khi hover/focus/hidden/manual, giảm motion; giữ shelves/menu/cart. Chưa tạo CMS hoặc chương trình khuyến mãi thật. Yêu cầu kiểm tra tập trung và commit/sync, không quay video, deploy hoặc đổi billing; dừng cho người dùng duyệt trước POS.


### Kiểm tra độc lập native Edge

Tái sử dụng tab preview có sẵn trong cùng cửa sổ, không tạo tab/cửa sổ mới. Root đang dùng https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/ . Cây UI hiện một group Chiến dịch đồ uống Elixir, sau đó Chọn gu/chọn vị với các shelf; không còn section Bên trong một ngụm riêng trong kết quả đọc. Đã bấm Next bằng background input: slide 1 → slide 2 Đậm cà phê, dịu vị sữa → slide 3 Mịn bơ, vị quen thuộc; CTA slide 3 tới `/menu#sinh-to`. Đã bật tự chuyển: nút đổi sang Tạm dừng, quan sát slide tự đổi; không kết luận chính xác chu kỳ từ khoảng thời gian tool. Đã tạm dừng tại slide 3, chờ hơn 10 giây và xác nhận vẫn slide 3 với nút Bật tự chuyển. Ảnh `c01-single-hero-edge.png` ghi phần điều khiển hero và shelf tiếp theo. Không tạo đơn hoặc thay giỏ.

Chưa tự kiểm tra hover/focus/reduced-motion/360–390px, không đánh dấu các phần này PASS trước báo cáo QA. v0 đang kiểm tra desktop/mobile/manual; chưa lấy commit cuối.


## Bàn giao C01 một hero — 18/12/2026

Đã commit/push `ce1b727` trên `v0/c02-menu-cart`; v0 báo SyncGit theo commit. Root preview: https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/ . Một hero 3 slide, bỏ discovery riêng; giữ 5 shelves, thông tin thương hiệu gọn, pickup/footer và code C02/cart/menu. Chưa làm POS hoặc màn mới, deploy production hay đổi billing.

QA do v0 thực hiện và báo PASS: TypeScript, diff check; desktop và 360/390px không tràn ngang; một active slide, đủ 5 shelves, không discovery anchor cũ; artwork/copy/CTA đúng; next/previous/wraparound, timing 8 giây, pause/manual/focus/hover, giả lập hidden tab/reduced motion; `/menu`, tùy chỉnh và giỏ dùng chung qua điều hướng trong app. Kiểm tra độc lập native Edge ở mục trên xác nhận chuyển tay, auto và pause, không thay cho tất cả QA mobile/focus.

Giới hạn đã quan sát: giỏ hiện giữ trong memory, điều hướng nội bộ còn nhưng full reload làm reset. Browser log có hydration-attribute mismatch `data-__ab-ci` trên shelf list hiện có, nguồn chưa xác định, không chặn các luồng đã thử; chưa kết luận không còn console warning. Chưa thử điện thoại vật lý hoặc đo FPS/CWV. Vị trí hero mới dùng fixture, chưa có quản trị campaign/scheduler/khuyến mãi thật. Cửa sổ Edge duy nhất được giữ cho người dùng xem; không mở thêm cửa sổ/tab, không dùng foreground hoặc chuột.

Điểm dừng hiện hành: người dùng xem/chốt C01 cuối. Khi đã duyệt, chuẩn bị brief S03 POS + M01/M05 theo kế hoạch, chưa tự sinh trước.


Người dùng đã “chốt, tiếp tục làm đi”: C01 được duyệt, chuyển sang [brief S03 POS](16-s03-pos-brief-and-review.md). Chưa coi prototype là hệ thống backend đã hoàn tất.
