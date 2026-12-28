**Cập nhật 21/12/2026 (Stitch — Hoàn tất 56/56):** Đã xác minh đủ **56/56 màn hình Elixir** live trên Google Stitch (`Elixir — UI Prototype`, `11921404811166973229`): gồm **45 màn cốt lõi** bố cục riêng và **11 màn dùng chung pattern** (41 màn đã index trên canvas + 15 màn xác minh trực tiếp PNG/HTML qua `get_screen`). Xem danh mục đầy đủ tại [21-stitch-core-screens-catalog.md](21-stitch-core-screens-catalog.md).

**Cập nhật 20/12/2026 (Stitch):** Đã chuyển sang Google Stitch (`Elixir — UI Prototype`, `11921404811166973229`). Người dùng đã chốt **C01–C04** (3D/Three.js để sang pha code); cập nhật **S03 POS multi-tab** và sinh mới **C05/C06** (chờ duyệt tại [20-s03-tabs-and-c05-c06.md](20-s03-tabs-and-c05-c06.md)). Tổng 56 màn hình giữ nguyên.

**Cập nhật 19/12/2026:** S03 đã được người dùng chốt; đang làm [C03/C04](17-c03-c04-cart-checkout-brief.md), tổng 56 màn hình giữ nguyên.

**Cập nhật 18/12/2026:** người dùng chốt C01 một hero `ce1b727`; [S03 POS + M01/M05](16-s03-pos-brief-and-review.md) đã có preview/commit `e273356`, qua smoke có giới hạn và đang chờ duyệt. Tổng vẫn 56 màn hình. Các mốc trước giữ làm lịch sử.

# Elixir — Danh mục màn hình và thứ tự thiết kế

**Tiến độ 16/12/2026:** C01 đã được đồng ý chuyển bước sau bàn giao toàn trang; [C02 + M01/M02](13-c02-menu-brief-and-review.md) đã có preview, R2 commit/sync `17c1ae5` và kiểm tra native Edge, đang chờ người dùng duyệt. Các nhận xét “chưa ID nào được duyệt” bên dưới thuộc thời điểm lập danh mục ban đầu. Tổng vẫn 56 màn hình.

Phiên bản đề xuất 1.0 · 13/12/2026 · Chưa sinh thêm giao diện theo danh mục này.

## 1. Quyết định hiện hành

Người dùng chốt **v0 dùng hạn mức ChatGPT plan**, dừng so sánh AI. Thiết kế từng màn hình hoặc nhóm nhỏ, người dùng xem và chốt rồi mới làm tiếp. Trước khi sinh thêm bất kỳ màn hình nào, xác định danh mục tổng thể và thứ tự ưu tiên.

Nguồn phạm vi: [PRD](../01-product-prd.md), [nghiệp vụ](../product/business-rules.md), [API và quyền](../architecture/api-and-security.md). Danh mục dưới đây là phương án tổ chức UX cho toàn bộ A/B/C, không bổ sung nghiệp vụ ngoài PRD. Tên, đường dẫn và cách chia màn hình là đề xuất thiết kế, chưa phải routing đã triển khai.

## 2. Tổng số và quy tắc đếm

**56 màn hình độc lập: 13 khách hàng + 40 nội bộ + 3 hệ thống dùng chung.** Ngoài ra có **18 nhóm thành phần tương tác** và **1 mẫu phiếu thanh toán để in**, không cộng thành màn hình độc lập.

- Một màn hình là một điểm đến có mục tiêu chính riêng và có thể mở trực tiếp bằng URL. Danh sách và màn hình làm việc chi tiết được tính riêng khi cần xử lý nội dung phức tạp.
- Tạo mới, xem và sửa cùng một loại đối tượng dùng chung màn hình chi tiết và các trạng thái quyền; không nhân ba số lượng. Ví dụ tạo/sửa/xem phiếu nhập là S20.
- Tab, bộ lọc, popup, drawer, bước trong cùng form, loading, empty, offline, thiếu quyền thao tác và biến thể mobile/desktop không được nhân thành màn hình mới.
- Chi tiết món/tùy chỉnh được mở từ menu bằng sheet/dialog M01, không thêm một trang sản phẩm độc lập trong phạm vi này. Có thể dùng URL mang productId để mở lại sheet mà vẫn không tăng số bề mặt thiết kế.
- Chi tiết một đơn của thành viên dùng lại C06; khách QR và đặt trước dùng cùng menu/giỏ/chi tiết đơn với khác biệt theo kênh. Chuyển vai trò không tạo bản sao toàn bộ màn hình.
- Màn thanh toán của nhà cung cấp sandbox là giao diện bên ngoài, không tính vào phần Elixir tự thiết kế. C05 là trạng thái thanh toán của Elixir.
- Tổng số chỉ thay đổi khi có quyết định tách/gộp mục tiêu UX thật sự; cập nhật danh mục và lý do trước khi sinh màn hình bị ảnh hưởng. Không thêm trang để tăng quy mô portfolio.

### Tổng hợp

| Nhóm | Mã | Số màn hình |
|---|---|---:|
| Khách hàng và thành viên | C01–C13 | 13 |
| Vận hành bán hàng và pha chế | S01–S11 | 11 |
| Menu và công thức | S12–S14 | 3 |
| Kho và nhà cung cấp | S15–S27 | 13 |
| Thành viên và khuyến mãi nội bộ | S28–S31 | 4 |
| Nhân sự, nhật ký và cấu hình | S32–S35 | 4 |
| Báo cáo và truy vết | S36–S40 | 5 |
| Hệ thống dùng chung | X01–X03 | 3 |
| **Tổng** | | **56** |

## 3. Khách hàng — 13 màn hình

Cột bản ghi phiên bản bắt đầu cần bề mặt này, không có nghĩa tính năng đã xây. A→C nghĩa dùng cùng màn hình nhưng hoàn thiện thêm hành vi ở C.

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Người dùng | Bản |
|---|---|---|---|---|
| C01 | Trang chủ thương hiệu · `/` | Nhận diện Elixir, hero đồ uống, điểm nhấn 3D/motion, nhóm đồ uống, giới thiệu quán và CTA đến menu | Mọi khách | A |
| C02 | Menu và tìm món · `/menu` | Năm nhóm, tìm/lọc, ảnh/giá/tình trạng, mở tùy chỉnh M01; giữ bối cảnh QR/bàn hoặc đặt trước | Mọi khách | A |
| C03 | Giỏ hàng · `/cart` | Xem/sửa cấu hình, số lượng, ghi chú, xóa món, tổng tiền; thông báo món/giá đã đổi; dùng lại nội dung cho quick cart | Mọi khách | A |
| C04 | Xác nhận đặt món · `/checkout` | Chọn cách nhận phù hợp ngữ cảnh, giờ lấy cùng ngày, thông tin nhận món, ưu đãi hợp lệ và xác nhận giá; phân biệt tại bàn/trả trước | Mọi khách | A→C |
| C05 | Thanh toán và xác minh kết quả · `/payments/:id` | Mở sandbox, chờ/xác minh/đã nhận tiền/thất bại/hết hạn/chưa rõ; không kết luận từ redirect; dẫn đến đúng đơn | Chủ đơn hợp lệ | A |
| C06 | Chi tiết và theo dõi đơn · `/orders/:id` | Tùy chỉnh từng ly, tiếp nhận/pha/giao, trạng thái tiền riêng, yêu cầu hủy và tiến độ hoàn; nhận quyền từ link hợp lệ trên thiết bị mới | Chủ đơn hợp lệ | A→B |
| C07 | Đăng nhập thành viên · `/account/login` | Đăng nhập tự nguyện, quay về luồng trước đó; không buộc đăng nhập để mua | Khách/thành viên | C |
| C08 | Đăng ký thành viên · `/account/register` | Tạo tài khoản khách, nhận hướng dẫn bảo vệ recovery code; không đăng ký tài khoản nhân viên | Khách | C |
| C09 | Khôi phục tài khoản · `/account/recover` | Username + recovery code + mật khẩu mới theo kiến trúc; không hứa SMS/email OTP chưa tích hợp | Thành viên | C |
| C10 | Tài khoản cá nhân · `/account` | Thông tin cá nhân, đổi mật khẩu, quản lý recovery code/đăng xuất và lối vào lịch sử/quyền lợi | Thành viên | C |
| C11 | Lịch sử mua hàng · `/account/orders` | Lọc và mở C06, đặt lại theo menu/giá hiện tại; chỉ đơn đã được cấp quyền, không gom đơn bằng số điện thoại | Thành viên | C |
| C12 | Đồ uống đã lưu · `/account/drinks` | Danh sách cấu hình yêu thích, sửa/xóa, đặt lại và giải thích option không còn hợp lệ | Thành viên | C |
| C13 | Điểm thưởng · `/account/points` | Số dư, lịch sử cộng/đổi/đảo điểm, điều kiện sử dụng và số dư âm nếu có; đổi điểm thực hiện trong checkout | Thành viên | C |

Không có màn tra đơn công khai bằng mã đơn/số điện thoại. Nhận quyền xem đơn qua link là trạng thái của C06/M16; không tự cấp quyền khi chỉ biết tên, số điện thoại hoặc QR bàn.

## 4. Vận hành — 11 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S01 | Đăng nhập nội bộ · `/staff/login` | Xác thực nhân viên; hết phiên quay lại điểm làm việc phù hợp; reset do chủ quán xử lý | Nhân viên | A |
| S02 | Tổng quan công việc · `/staff` | Điểm vào theo vai trò: ca/đơn/cảnh báo; chỉ quản lý thấy số tiền/chi phí được phép; không bản sao dashboard cho mỗi vai trò | Nhân viên theo quyền | A |
| S03 | Thu ngân/POS · `/staff/pos` | Ghi món, tại bàn/mang đi/đặt trước, tùy chỉnh, ghi chú, ưu đãi, nhận đơn và thu tiền; trạng thái tiền/pha tách riêng | Thu ngân/phục vụ, quản lý | A→C |
| S04 | Danh sách và tiếp nhận đơn · `/staff/orders` | Hộp nhận QR/pickup, lọc kênh/trạng thái/thời gian, nhận/từ chối, giờ hẹn và cảnh báo chờ lâu | Thu ngân, quản lý | A |
| S05 | Chi tiết đơn nội bộ · `/staff/orders/:id` | Dòng thời gian, từng ly, các đợt thêm món, thanh toán/hoàn, hủy/làm lại và chứng từ theo quyền; liên kết truy vết cho quản lý | Thu ngân, quản lý | A→B→C |
| S06 | Bàn và phiên phục vụ · `/staff/tables` | Bàn trống/đang phục vụ/chờ kết toán, QR, mở phiên, xem đơn được phép, chuyển sang bàn trống và tách theo ly | Thu ngân/phục vụ, quản lý | A cơ bản; C hoàn thiện |
| S07 | Hàng đợi pha chế/KDS · `/staff/preparation` | Từng ly, tùy chỉnh/ghi chú, kênh/giờ lấy, bắt đầu/sẵn sàng/giao, báo hết, đề nghị làm lại; không lộ giá nhập/lợi nhuận | Pha chế, quản lý | A→B |
| S08 | Danh sách và ca hiện tại · `/staff/shifts` | Ca đang mở, lịch sử, mở ca, thu/chi khác và các đơn cần bàn giao | Thu ngân, quản lý | A |
| S09 | Chi tiết và chốt ca · `/staff/shifts/:id` | Tiền dự kiến/thực đếm/chênh lệch/lý do, tiền sandbox riêng, bàn giao đơn chưa thu và xác nhận của quản lý | Thu ngân theo quyền, quản lý | A |
| S10 | Giao dịch và đối soát thanh toán · `/staff/payments` | Thu/hoàn, trạng thái chưa rõ, xác minh lại, liên kết đơn/ca; không có nút tùy ý ép giao dịch thành công | Thu ngân theo quyền, quản lý | A→B |
| S11 | Yêu cầu và phê duyệt · `/staff/approvals` | Chờ duyệt/đã xử lý, người đề nghị/người duyệt, lý do, nội dung tác động, liên kết hủy/hoàn/làm lại/kho và nhật ký | Nhân viên xem đề nghị theo quyền; quản lý duyệt | A nền; B mở rộng |

POS dùng cùng một màn hình cho ba kênh; không nhân ba thiết kế. Mang đi tại quầy không bị đồng nhất với pickup trả sandbox trước. Một ly pha xong không suy ra cả đơn đã trả tiền.

## 5. Menu và công thức — 3 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S12 | Quản lý menu · `/staff/catalog` | Món, nhóm, giá hiển thị, khả dụng; nhóm/topping/option dùng tab và drawer danh mục đơn giản | Quản lý | A |
| S13 | Chi tiết và biên tập món · `/staff/catalog/:id` | Tạo/sửa, ảnh, mô tả, size/giá, option hợp lệ, ánh xạ công thức, ngừng bán; `/new` dùng lại mẫu này | Quản lý | A |
| S14 | Công thức và phiên bản · `/staff/recipes/:id` | Định lượng/bao bì theo cấu hình, draft/publish, lịch sử bất biến, xem bản đã gắn với giao dịch | Quản lý | A |

Không thêm một màn hình công thức cho mỗi size/topping. Chọn cấu hình trong S14 và xem rõ tác động định lượng; công thức sơ chế đi cùng nguyên liệu/bán thành phẩm và S22.

## 6. Kho và nhà cung cấp — 13 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S15 | Danh mục nguyên liệu · `/staff/inventory/items` | Nguyên liệu/bán thành phẩm/bao bì/đóng chai, đơn vị chuẩn, quy đổi và ngưỡng tồn; tạo/sửa danh mục bằng drawer | Kho, quản lý | A |
| S16 | Chi tiết nguyên liệu · `/staff/inventory/items/:id` | Trên sổ/giữ/khả dụng, lô/hạn/giá theo quyền, lịch sử biến động; mở chi tiết lô trong panel | Kho, quản lý | A→B |
| S17 | Nhà cung cấp · `/staff/suppliers` | Danh sách, tạo/sửa, thông tin và lịch sử nhập liên quan; không quản lý công nợ ngoài phạm vi | Kho, quản lý | B |
| S18 | Tổng quan tồn và cảnh báo · `/staff/inventory` | Tồn khả dụng, thiếu/sắp hết hạn, lô bị khóa; dẫn đến nguyên liệu và chứng từ, không coi tồn sổ là đo tự động | Kho, quản lý | A→B |
| S19 | Danh sách phiếu nhập · `/staff/inventory/receipts` | Lọc ngày/nguồn/trạng thái, tổng và lối tạo phiếu | Kho, quản lý | A→B |
| S20 | Lập/xem phiếu nhập · `/staff/inventory/receipts/:id` | Nhà cung cấp/nguồn nhập, dòng nguyên liệu, đơn vị/số lượng/giá/lô/hạn; bản đã ghi sổ chỉ xem/điều chỉnh có dấu vết | Kho, quản lý | A→B |
| S21 | Danh sách sơ chế · `/staff/inventory/production` | Các mẻ, đầu vào/đầu ra, thời gian, trạng thái và tỷ lệ thu hồi | Kho, quản lý | B |
| S22 | Lập/xem mẻ sơ chế · `/staff/inventory/production/:id` | Lô đầu vào, định lượng, lượng thực thu, lô/hạn đầu ra, giá vốn kế thừa và giải thích hao hụt | Kho, quản lý | B |
| S23 | Danh sách hủy nguyên liệu · `/staff/inventory/waste` | Phiếu hủy/lý do/duyệt, giá trị theo quyền; phân biệt hủy kho với ly đã tiêu hao | Kho, quản lý | B |
| S24 | Lập/xem phiếu hủy · `/staff/inventory/waste/:id` | Nguyên liệu/lô/số lượng/lý do, đề nghị/duyệt/ghi sổ; không trừ lại nguyên liệu đã ghi qua lần pha | Kho đề nghị, quản lý duyệt | B |
| S25 | Danh sách kiểm kê · `/staff/inventory/counts` | Kỳ kiểm kê, phạm vi lô, khóa/mở, trạng thái nhập đếm/đợi duyệt/hoàn tất | Kho, quản lý | B |
| S26 | Phiên kiểm kê và đối chiếu · `/staff/inventory/counts/:id` | Số sổ/số đếm/chênh lệch, lý do, khóa lô, nộp/duyệt/hủy phiên; không gán thiếu chưa rõ thành gian lận | Kho nhập đếm, quản lý duyệt | B |
| S27 | Sổ biến động kho · `/staff/inventory/ledger` | Các lần giữ/giải phóng/xuất/nhập/điều chỉnh, lọc nguyên liệu/lô/chứng từ, link tới phiếu nguồn | Kho, quản lý | A→B |

S18 trả lời “còn bao nhiêu và cần xử lý gì”; S27 trả lời “đã biến động bởi nghiệp vụ nào”; S40 lần ngược một con số giá vốn/hao hụt qua nhiều phân hệ. Ba mục tiêu khác nhau, có thể tái sử dụng bảng/bộ lọc.

## 7. Thành viên và khuyến mãi nội bộ — 4 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S28 | Danh sách thành viên · `/staff/customers` | Tìm thành viên theo quyền, trạng thái, liên kết hồ sơ; không dùng như cách khách tự nhận lịch sử | Quản lý | C |
| S29 | Hồ sơ thành viên · `/staff/customers/:id` | Thông tin được phép, đơn mua, sổ điểm và đảo điểm có căn cứ; không có nút sửa số dư tùy ý | Quản lý | C |
| S30 | Danh sách khuyến mãi · `/staff/promotions` | Hiệu lực, lượt giữ/đã dùng/còn lại, giới hạn và trạng thái | Quản lý | C |
| S31 | Cấu hình khuyến mãi · `/staff/promotions/:id` | Loại giảm, giá trị/trần/ngưỡng, thời hạn, tổng lượt/mỗi thành viên và quy tắc không cộng dồn; tạo/sửa/xem chung mẫu | Quản lý | C |

## 8. Quản trị — 4 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S32 | Danh sách nhân viên · `/staff/team` | Tài khoản, vai trò được cấp, hoạt động/khóa, tạo nhân viên; không có tính lương/chấm công | Chủ quán | A |
| S33 | Chi tiết nhân viên và phân quyền · `/staff/team/:id` | Hồ sơ, đa vai trò, khóa, reset mật khẩu và nhật ký liên quan; không có trình tạo role tùy ý | Chủ quán | A |
| S34 | Nhật ký thao tác · `/staff/audit` | Người/thời điểm/hành động/đối tượng/lý do, bộ lọc, link chứng từ; không ghi bí mật | Quản lý/chủ theo quyền | A |
| S35 | Cấu hình quán · `/staff/settings` | Thương hiệu, giờ hoạt động/nhận đơn, tham số pickup/ca/chính sách điểm theo quyền; không lộ secret cổng thanh toán trong UI | Quản lý/chủ theo quyền | A→C |

## 9. Báo cáo và truy vết — 5 màn hình

| ID | Màn hình / URL dự kiến | Mục đích và nội dung bắt buộc | Vai trò | Bản |
|---|---|---|---|---|
| S36 | Báo cáo bán hàng · `/staff/reports/sales` | Doanh thu thuần, số món, giảm/hoàn, kênh, món bán chạy; tiền nhận trước và đơn chưa hoàn tất riêng; xuất theo quyền | Quản lý/chủ | A→B |
| S37 | Giá vốn và lợi nhuận gộp · `/staff/reports/costs` | Doanh thu/COGS/lãi gộp/tổn thất tách riêng, số liệu lịch sử; mỗi dòng tổng có đường truy vết | Quản lý/chủ | A→B |
| S38 | Hao hụt và kiểm kê · `/staff/reports/inventory` | Tiêu hao theo món, hủy/làm lại, sơ chế và chênh lệch chưa giải thích; phân biệt số lượng/giá trị | Quản lý/chủ | B |
| S39 | Báo cáo ca và dòng tiền · `/staff/reports/shifts` | So nhiều ca/ngày: tiền mặt/sandbox/hoàn/thu chi/chênh lệch; drill-down S09/S10 | Quản lý/chủ | A |
| S40 | Truy vết con số · `/staff/reports/trace` | Từ dòng báo cáo đến đơn/ly → phiên bản công thức/lần pha → lần xuất/lô → sơ chế/phiếu nhập; đối chiếu số lượng và chi phí, link chứng từ | Quản lý/chủ | B |

S40 là một trong các màn hình trọng tâm để chứng minh điểm nhấn sản phẩm. Chi tiết lô/công thức/phiếu đã có bề mặt tương ứng; không nhân thêm “màn truy vết” cho từng loại nút.

## 10. Hệ thống dùng chung — 3 màn hình

| ID | Màn hình | Hành vi |
|---|---|---|
| X01 | Không có quyền | Giải thích quyền không đủ và lối quay lại hợp lệ; không tiết lộ đối tượng nhạy cảm. Endpoint sở hữu đơn có thể dùng X02 thay thế |
| X02 | Không tìm thấy/không truy cập được | Link hỏng, đối tượng không tồn tại hoặc không được phép biết; quay lại an toàn, không tìm đơn người khác |
| X03 | Dịch vụ tạm gián đoạn | Trang fallback khi không tải được ứng dụng/dữ liệu thiết yếu; thử lại có kiểm soát, giữ nháp/giỏ nếu có; không báo giao dịch thất bại chỉ vì timeout |

Hết phiên chuyển về C07 hoặc S01 kèm điểm quay lại, không thêm trang thứ tư. Mất mạng khi đang thao tác ưu tiên banner/panel giữ bối cảnh, không luôn đẩy sang X03.

## 11. Thành phần không tính thành trang mới

Đây là **18 nhóm**, có thể gồm nhiều trạng thái/biến thể. Không gọi đây là 18 popup hoàn toàn độc lập.

| ID | Nhóm thành phần | Dùng tại |
|---|---|---|
| M01 | Chi tiết món/tùy chỉnh size–đường–đá–topping–ghi chú–số lượng | C02, C03, S03 |
| M02 | Quick cart/drawer, dùng lại nội dung C03 | Header và menu khách |
| M03 | Chọn kênh/bàn/giờ lấy, xác nhận lại giờ đề xuất | C04, C06, S03, S04, S05 |
| M04 | Nhập mã/đổi điểm/chọn một quyền lợi hợp lệ | C04, S03 |
| M05 | Thu tiền mặt, khởi tạo sandbox, xem/xác minh trạng thái tiền | S03, S05, S10; C05 dùng lại phần trạng thái |
| M06 | Từ chối/đề nghị hủy/chọn ly và lý do | C06, S04, S05 |
| M07 | Hoàn tiền theo ly/phương thức/lý do và tiến độ | S05, S10, S11 |
| M08 | Làm lại theo ly, phiên bản công thức và lý do | S05, S07, S11 |
| M09 | Xác nhận phê duyệt bằng danh tính có quyền và nội dung tác động | S11 và các nghiệp vụ nhạy cảm |
| M10 | Chuyển bàn, chọn các ly để tách thanh toán | S06, S05, S03 |
| M11 | Mở ca, thu/chi khác và bàn giao đơn chưa thu | S08, S09 |
| M12 | Drawer CRUD danh mục đơn giản: nhóm, option, đơn vị, nhà cung cấp, trạng thái bán | S12, S15, S17, S07 theo quyền |
| M13 | Chọn/xem lô, lượng, đơn vị quy đổi và chứng từ liên quan | S16, S20, S22, S24, S26, S27 |
| M14 | Xác nhận publish/ghi sổ/khóa/hủy khóa/duyệt điều chỉnh | S14 và các chứng từ kho |
| M15 | Tải ảnh và xem trước, lỗi định dạng/kích thước | S13, S35 |
| M16 | Link quyền xem đơn, recovery code một lần, đổi/reset mật khẩu | C06, C08–C10, S01, S33 và menu tài khoản nội bộ |
| M17 | Cấu hình bàn và hiển thị/tải QR | S06 |
| M18 | Xác nhận rời nháp, conflict phiên bản/giá, loading, rỗng, offline và thử lại an toàn | Mọi màn hình có thao tác liên quan |

**P01 — Phiếu thanh toán:** mẫu in trình duyệt từ S05/S10, tên quán, món/cấu hình/giảm giá/tổng/đã thu/còn phải thu và nhãn sandbox nếu có. Không tự gọi là hóa đơn điện tử chính thức. Layout in và nút xem trước dùng chung, không tạo thêm trang quản lý hóa đơn.

## 12. Thứ tự thiết kế và mốc người dùng chốt

### Lượt kế tiếp đề xuất: chỉ C01

Đầu tiên chốt trang chủ thương hiệu ở mobile và desktop, gồm hero, typography, màu, hình đồ uống, mẫu motion/3D và cách dẫn tới menu. Hai kích thước là hai biến thể của **một** màn hình. Có thể chỉnh bản v0 hiện có để giữ công sức; chưa coi bản thử là thiết kế đã duyệt.

C01 được ưu tiên để người dùng đánh giá rõ mức độ hiện đại, cá tính và chất lượng 3D/motion trước khi áp dụng cho toàn hệ thống. Không lấy ảnh tĩnh làm bằng chứng đạt 3D tương tác. Asset/thư viện/phương án fallback phải được nêu rõ trong brief C01.

| Chặng | Màn hình ưu tiên | Mục đích / mốc duyệt |
|---|---|---|
| 1a | C01 | Chốt nhận diện và điểm nhấn thị giác đầu tiên |
| 1b | C02, S03 + M01/M02/M05 | Kiểm tra nhận diện hoạt động với menu/tùy chỉnh và thao tác thu ngân; chốt bộ component nền |
| 2 | C03–C06, S04, S05, S07 | Hoàn chỉnh thiết kế luồng khách → nhận đơn → pha/giao → tiền, kể cả lỗi và ngoại lệ |
| 3 | S18, S16, S37, S40 | Thiết kế sớm đường tồn kho/giá vốn/truy vết để bảo toàn điểm nhấn sản phẩm |
| 4 | S01, S02, S06, S08–S15, S17, S19–S27, S32–S36, S38, S39, X01–X03 | Hoàn thiện vận hành và quản trị bằng các mẫu bảng, chi tiết, chứng từ, form, báo cáo dùng lại |
| 5 | C07–C13, S28–S31 | Hoàn thiện thành viên, điểm và khuyến mãi, nối lại checkout và POS theo quy tắc giới hạn |

Bảng là thứ tự UX; không phải mỗi chặng sinh một lần và không thay thứ tự xây A/B/C. Các ID S03/S05/S11 xuất hiện lại khi bổ sung hành vi không được tính thành trang mới. Ở các chặng 2–5, mỗi lượt thực tế vẫn giới hạn **1–3 màn hình có liên quan**, ghi rõ ID và chờ người dùng chốt trước lượt sau. Một màn dài/phức tạp có thể cần nhiều lượt sửa cùng ID.

Thiết kế X01–X03 và trạng thái dùng chung có thể xen kẽ ngay khi luồng đầu cần, không để cuối mới phát hiện luồng lỗi. Các màn hình khác nhau dùng chung cấu trúc danh sách/chi tiết/chứng từ; 56 màn hình không đồng nghĩa 56 phong cách hoặc 56 prompt hoàn toàn mới.

## 13. Brief bắt buộc trước mỗi lần sinh

Mỗi lượt phải xác định: ID/tên màn hình; vai trò/quyền; bản A/B/C; điểm vào/ra; dữ liệu mẫu; nội dung và hành động chính; dialog/component liên quan; trạng thái tải/trống/lỗi/quyền/xung đột; breakpoint; motion/asset/thư viện; tiêu chí để người dùng duyệt. Gửi chỉ phạm vi lượt đó cho v0, không yêu cầu âm thầm dựng cả danh mục.

Lưu preview/phiên bản, model và hạn mức nếu quan sát được; không hứa ChatGPT plan mở mọi model hoặc bao gồm mọi tool. Không mua/nâng gói nếu v0 yêu cầu. Đánh giá lại được mức tiêu hao sau từng lượt. Tiếp tục ưu tiên mẫu/thư viện có license, không tự viết hiệu ứng phức tạp ngoài phạm vi.

Mỗi màn có trạng thái CHƯA THIẾT KẾ / BẢN NHÁP / CHỜ DUYỆT / ĐÃ DUYỆT. Bản thử v0 hiện tại chỉ cung cấp tư liệu cho C01/C02/S03 và một số M; chưa ID nào được ghi ĐÃ DUYỆT. Prototype Next.js do v0 tạo không tự thay stack React/Vite đã duyệt của ứng dụng.

## 14. Đối chiếu yêu cầu chức năng

| Yêu cầu | Bề mặt xử lý chính |
|---|---|
| FR-01 | C01, C02, S12, S13 |
| FR-02 | C02–C04, S03, S13, S14, M01 |
| FR-03 | C02–C04, S03, S06 |
| FR-04 | S04, S05, C06 |
| FR-05 | S07, S05, C06 |
| FR-06 | C05, S03, S05, S10, M05, P01 |
| FR-07 | S08, S09, S39, M11 |
| FR-08 | S13–S16, S22 |
| FR-09 | S15, S16, S18–S20, S27 |
| FR-10 | S01, S11, S32–S35, X01, X02 |
| FR-11 | S02, S36, S37, S39 |
| FR-12 | C03–C06, S03–S10, M18, X03 |
| FR-13 | S15–S20 |
| FR-14 | S21, S22 |
| FR-15 | S11, S23–S27, S38 |
| FR-16 | S05, S07, S10, S11, M06–M09 |
| FR-17 | S36–S40, S05, S14, S16, S20, S22, S27 |
| FR-18 | C02, C04, S03, S05, S06, M10, M17 |
| FR-19 | C07–C13, S28, S29 |
| FR-20 | C04, C13, S03, S30, S31, S35, M04 |
| FR-21 | X01–X03, M18 và trạng thái/responsive của mọi màn; backup/restore/deploy vẫn là công việc kỹ thuật, không cần dựng trang quản trị giả |

Đối chiếu này xác nhận không bỏ nhóm yêu cầu, chưa phải kiểm thử. Không sinh UI mới, thay kiến trúc hay triển khai backend trong lượt lập danh mục.
