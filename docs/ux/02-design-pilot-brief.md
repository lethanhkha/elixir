# Elixir — Brief vòng thử thiết kế 01

Ngày: 12/12/2026 · Trạng thái: brief sẵn dùng, chưa có kết quả sinh giao diện.

> Trạng thái trên là tại thời điểm lập brief. Đã có bản thử được ghi trong sổ đánh giá. Từ 13/12/2026, người dùng chọn chỉ v0 và yêu cầu xác định màn hình trước khi sinh tiếp; brief hai công cụ này là lịch sử, được thay bằng [danh mục và quy trình từng lượt](05-screen-inventory-and-design-order.md).

Nguồn nghiệp vụ: [PRD](../01-product-prd.md), [quy tắc](../product/business-rules.md), [demo](../product/demo-scenarios.md). Hướng công cụ và tài nguyên: [khảo sát](01-ai-tools-and-visual-research.md). Prompt gửi AI: [prompt chung](03-design-pilot-prompt.md). Bằng chứng và bảng chấm: [sổ vòng thử](04-design-pilot-evaluation.md).

## 1. Mục tiêu và phạm vi

Chọn hướng giao diện cho thương hiệu đồ uống Elixir tại Việt Nam, hướng người dùng trẻ. Bản phác thảo cần có cá tính, hình ảnh đồ uống hấp dẫn, chiều sâu 3D và chuyển động mượt; đồng thời chứng minh được thao tác đặt món và thu ngân.

Vòng thử này có hai bề mặt: khách hàng và POS. Chưa thiết kế toàn bộ quản lý, pha chế, kho, thành viên hoặc báo cáo. Chúng dùng chung nhận diện sau khi hướng được chọn. Một prototype có tương tác mô phỏng không thay thế ứng dụng hay kiểm chứng nghiệp vụ phía máy chủ.

**Đầu ra mỗi công cụ:** một prototype với hai màn hình tách biệt, dùng cùng nội dung; kiểm tra trang khách ở 390px và 1440px, POS ở 1440px. Trang khách cũng phải chịu được 360px. Có thể dùng route hoặc công tắc preview có nhãn để chuyển màn hình, không nhét POS xuống cuối landing page.

**Công cụ vòng đầu:** v0, đối chiếu Figma Make khi truy cập được. Chỉ tiêu lượt đầu là một prompt mỗi công cụ; chỉ sửa sau khi đã lưu bản gốc. Không dùng paid model, mua credits hay bật trial cần thẻ. Tạm dừng nếu giao diện yêu cầu trả phí hoặc chưa rõ có tiêu tiền. Không tự chuyển sang công cụ khác sau khi chưa lấy được kết quả.

## 2. Hướng thử trước: Flavor Lab

Ba concept đã đề xuất chưa được duyệt. Vòng đầu thử Flavor Lab để đo chất lượng và chi phí; khi phù hợp mới tạo biến thể Night Bar/Pop Playground. Không tiêu ngân sách tạo cả ba hướng ngay từ đầu.

- Cảm giác: tươi, lạnh, giàu hương vị, vui nhưng có chủ đích; đủ sắc nét để là một thương hiệu thật.
- Nền kem, chữ mực đậm; màu citrus/lime/coral theo hương vị. Đây là miền màu đề xuất, AI được chọn sắc độ và bố cục riêng.
- Typography có cá tính ở tiêu đề, nội dung và số tiền dễ đọc; bắt buộc kiểm tra dấu tiếng Việt. Be Vietnam Pro là ứng viên cho nội dung, font tiêu đề được phép đề xuất nếu đủ glyph.
- Ly và nguyên liệu là tâm điểm; một hero 3D có chiều sâu, bóng và chất liệu. Nếu dùng minh họa giả lập 3D phải ghi rõ trong bàn giao, không nhận là mô hình 3D tương tác thực.
- Trang khách được khám phá bố cục bất đối xứng, chữ lớn và khoảng trắng. POS kế thừa chữ/màu/hình khối, có mật độ phù hợp cho thao tác liên tục.
- Tự do sáng tạo thứ bậc và bố cục. Không thêm số khách hàng, giải thưởng, đánh giá hay tuyên bố sức khỏe không có bằng chứng.

Gợi ý nội dung: headline **“Pha chút khác biệt.”**; mô tả **“Trà trái cây, cà phê và những vị bạn thích — pha theo cách của bạn.”**; CTA **“Khám phá menu”**. Nội dung này là đề xuất cho prototype, chưa phải thông điệp thương hiệu cuối cùng.

## 3. Dữ liệu thử chung

Đây là tập con 10 món để so thiết kế, không thay bộ seed 25 món đã đặc tả. Giá ngoài ly chuẩn D-01 và tên topping là dữ liệu UX đề xuất, không phải quyết định menu thật.

| Mã pilot | Nhóm | Tên | Size/giá | Tùy chọn hợp lệ |
|---|---|---|---|---|
| DRINK-MANGO | Trà trái cây | Trà xoài | M 35.000đ; L 45.000đ | Đường 0/50/100%; đá ít/bình thường; trân châu trắng +5.000đ |
| UX-PEACH | Trà trái cây | Trà đào cam sả | M 35.000đ; L 45.000đ | Đường 0/50/100%; đá ít/bình thường; không topping |
| UX-BLACK | Cà phê | Cà phê đen đá | M 25.000đ | Không size khác, không topping; đá ít/bình thường |
| UX-MILKCOFFEE | Cà phê | Cà phê sữa đá | M 35.000đ | Không size khác/topping; đá ít/bình thường; không thanh đường chung |
| UX-ORANGE | Nước ép | Nước ép cam | M 35.000đ; L 45.000đ | Đá ít/bình thường; không topping/đường |
| UX-PINEAPPLE | Nước ép | Nước ép dứa | M 30.000đ; L 40.000đ | Đá ít/bình thường; không topping/đường |
| UX-AVOCADO | Sinh tố | Sinh tố bơ | M 45.000đ; L 55.000đ | Không thanh đường/đá/topping trong fixture này |
| UX-MANGOSMOOTHIE | Sinh tố | Sinh tố xoài | M 40.000đ; L 50.000đ | Không thanh đường/đá/topping trong fixture này |
| UX-WATER | Đóng chai | Nước suối 500ml | 12.000đ/chai | Chỉ số lượng; không size/đường/đá/topping |
| UX-BOTTLEDTEA | Đóng chai | Trà nhài đóng chai | 25.000đ/chai | Chỉ số lượng; không size/đường/đá/topping; trạng thái tạm hết |

Ghi chú tự do không tự thay giá hay công thức. Ít đá không ngụ ý thêm trà/sữa. Phần thu ngân không được hiển thị giá nhập, giá vốn hay lợi nhuận.

**Ly chuẩn:** trà xoài L 45.000đ + topping 5.000đ = 50.000đ, đường 100%, đá bình thường. Kịch bản D-01 có giá vốn 10.100đ nhưng số này chỉ để đối chiếu đặc tả, không đưa vào UI khách/POS hoặc prompt bên ngoài.

**Đơn POS giả lập:** trà xoài chuẩn 50.000đ + cà phê sữa đá M 35.000đ + sinh tố bơ M 45.000đ = **130.000đ**. Ghi chú riêng ly xoài: “Gọi tên An khi xong”. Tiền khách đưa **150.000đ**, tiền thừa **20.000đ**. Không giảm giá, không thêm phí hoặc thuế vào fixture. Ca mở, tiền và thao tác đều mô phỏng.

## 4. Màn hình khách

Thứ bậc nội dung: thương hiệu/hero → chọn cách nhận → tìm/lọc món → sản phẩm → tùy chỉnh → giỏ. Menu có thể đến ngay bằng CTA, không chờ xem hết hiệu ứng hero.

Trạng thái chính:

- Mặc định khách vãng lai, đặt trước đến lấy; không buộc tạo tài khoản. Không có nút đăng ký chặn luồng.
- Tìm “xoài” ra trà xoài và sinh tố xoài; nhóm món đủ năm loại. Tìm không thấy có trạng thái rỗng hữu ích.
- Mở trà xoài: chọn L, đường 100%, đá bình thường, topping; thấy giá 50.000đ và nút thêm có số tiền. Ghi chú mỗi món, số lượng tối thiểu 1.
- Thêm một ly thấy giỏ 50.000đ; thêm cùng cấu hình lần nữa thấy 2 ly/100.000đ, không ghi đè ly đầu. Khác ghi chú hoặc cấu hình phải giữ được thông tin riêng.
- Tạm hết không cho thêm; đồ đóng chai chỉ có số lượng. Không render một form chung với mọi tùy chọn cho mọi món.
- Giỏ mở được, sửa/xóa được, tổng khớp. CTA ở đây chỉ tới bước đặt trước mô phỏng; không tuyên bố đã tạo đơn hay đã thanh toán.
- Có trạng thái mất mạng và “Đang kiểm tra trạng thái”; giữ nội dung giỏ. Trong prototype dùng điều khiển preview để minh họa, không giả có API thật.

Đặt trước yêu cầu sandbox trả trước rồi quán tiếp nhận; tại bàn trả sau. Nếu prototype có chuyển cách nhận, không dùng cùng một nhãn “đã trả” cho cả hai. Không dựng checkout/payment hoạt động thật ở vòng này.

## 5. Màn hình POS

- Nhận diện Elixir; nhóm món/tìm kiếm; danh sách món và vùng đơn hiện tại đủ rõ trên desktop. Chi tiết bố cục do AI đề xuất.
- Phân biệt “Tại bàn”, “Mang đi”, “Đặt trước”; đơn mẫu là mang đi. Ca đang mở và tình trạng kết nối có chỗ hiển thị.
- Mỗi dòng có tên, size, tùy chọn, ghi chú, số lượng, tiền. Khi đã tiếp nhận, không sửa cấu hình món như sửa một dòng giỏ nháp.
- Nhận đơn và tiền là hai hành động có trạng thái riêng. Pha chế và thanh toán không dùng chung một badge.
- Modal tiền mặt có phải thu 130.000đ, khách đưa 150.000đ, thừa 20.000đ; khách đưa 120.000đ phải thấy thiếu 10.000đ và không xác nhận đủ tiền.
- Khi đang gửi/đang xác minh: chặn bấm lặp, có feedback. Khi mất mạng/chưa rõ: không báo thành công. Trạng thái “Đã nhận tiền — mô phỏng” chỉ sau phản hồi giả lập có chủ đích.
- Đặt trước chỉ tiếp nhận khi sandbox đã xác nhận trả; hiển thị điều kiện không đủ thay vì nhận mù. Một thao tác không tự tuyên bố món đã pha/giao.
- Thiếu nguyên liệu: giữ đơn nháp, hiển thị món ảnh hưởng và hướng sửa; không vẽ thông báo nhận thành công. Không tự suy ra “còn món trên menu” nghĩa là chắc chắn giữ kho được.

## 6. Motion, 3D và thư viện

| Khu vực | Chuyển động thử | Cách tái sử dụng |
|---|---|---|
| Hero khách | Ly nổi nhẹ, thay đổi theo hương vị; depth/shadow rõ | React Three Fiber + Drei khi có asset hợp lệ, hoặc ảnh dựng sẵn; khai báo rõ phương án thực dùng |
| Card sản phẩm | Tilt nhẹ desktop, focus/chạm vẫn rõ | React Bits Tilted Card hoặc component tương đương có license |
| Tùy chỉnh/giỏ | Cập nhật giá, layout và drawer mượt; vẫn phản hồi ngay | Motion for React |
| POS | Focus, loading, chuyển trạng thái ngắn | shadcn/ui + Motion khi cần |

Ưu tiên một điểm nhấn 3D chính, không tạo shader thủ công hay hàng chục canvas. Không cần thêm GSAP nếu chưa có timeline cụ thể. Không dùng thư viện chỉ để kê tên trong bàn giao.

Reduced motion có trạng thái tĩnh; pause chuyển động nền ngoài vùng nhìn; hero có poster fallback. Ảnh lỗi có placeholder được thiết kế. Không có nhạc tự phát, cuộn cưỡng bức hoặc hiệu ứng làm menu chậm xuất hiện.

## 7. Điều kiện để đưa một bản vào vòng chấm

- Có thể mở và xem hai màn hình, chuyển được giữa chúng; không chỉ có lời giải thích của AI.
- Có ảnh/bằng chứng viewport thực; tương tác chọn giá, thêm giỏ và nhập tiền thử được.
- Tên, món và giá đúng fixture; không có dữ liệu nhạy cảm hoặc tuyên bố thương mại bịa.
- Ghi rõ phiên bản prompt, công cụ, model nếu hiển thị, quota trước/sau nếu quan sát được và giới hạn export.
- Không chấm hiệu năng/accessibility PASS nếu chưa đo/thử. Không nhận là bảo mật hay giữ kho đúng chỉ vì UI trông hợp lý.

## 8. Quyết định sau vòng thử

So sánh bản gốc trước khi sửa để không thiên lệch về số lượt. Bản có lỗi nghiêm trọng sẽ được một prompt sửa cùng nhóm vấn đề; lưu cả trước/sau và chi phí. Nếu công cụ không truy cập được, ghi BLOCKED_ACCESS và tiếp tục khi người dùng hoàn tất bước tài khoản, không gán điểm 0 cho chất lượng thiết kế.

Chưa chọn concept cuối, chưa tạo DESIGN.md và chưa triển khai ứng dụng. Brief này không thay đổi phạm vi A/B/C hoặc công nghệ đã duyệt.
