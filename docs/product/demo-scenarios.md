# Dữ liệu và kịch bản demo

Phiên bản 1.0 · 12/12/2026. Toàn bộ dữ liệu là giả lập, không phải công thức pha chế hoặc số liệu kinh doanh được kiểm chứng.

Đây là hợp đồng dữ liệu demo cho giai đoạn xây dựng; chưa có script seed hoặc ứng dụng. Các phép tính dưới đây là kết quả mong đợi để so sánh khi triển khai.

## 1. Bộ dữ liệu chung

- Một chi nhánh, 8 bàn, một ngăn tiền logic; một tài khoản giả cho từng vai trò nội bộ và hai thành viên thử nghiệm.
- 25 món: 5 trà trái cây, 5 cà phê, 5 nước ép, 5 sinh tố, 5 đồ uống đóng chai. Không phải món nào cũng có cùng tùy chọn.
- Các tài khoản/khách/nhà cung cấp đều là danh tính giả. Không dùng mật khẩu mẫu trong môi trường thật; cơ chế cấp tài khoản demo sẽ chốt ở kiến trúc.
- Chỉ kịch bản truy vết dùng các mã và số lượng cố định bên dưới. Những món khác có dữ liệu đủ để tìm kiếm, lọc và minh họa menu, không được tạo báo cáo ngẫu nhiên thiếu chứng từ.
- Báo cáo 30 ngày nếu tạo sau này phải được sinh từ nhập/sơ chế/đơn/thu tiền/hủy/kiểm kê có quan hệ, không chèn trực tiếp các tổng doanh thu.
- Mỗi lần chạy demo dùng môi trường dữ liệu riêng hoặc reset có bảo vệ; không có nút reset công khai có thể xóa dữ liệu phiên người khác.

## 2. Nguyên liệu và định lượng chuẩn

### Nhập và sơ chế

| Mã | Đối tượng | Số lượng | Giá trị | Đơn giá |
|---|---|---|---|---|
| LOT-MANGO-01 | Xoài nguyên liệu | 10.000g | 300.000đ | 30đ/g |
| PREP-01 | Sơ chế toàn bộ xoài trên | Thực thu 6.000g puree | Chuyển đủ 300.000đ | 50đ/g puree |
| LOT-PUREE-01 | Lô đầu ra PREP-01 | 6.000g | 300.000đ | 50đ/g |

Tỷ lệ thu hồi 60%. Vỏ/hạt và hao hụt thường lệ đã làm giá puree tăng từ 30 lên 50đ/g. Không ghi thêm 120.000đ tổn thất cho 4.000g không trở thành puree.

### Ly trà xoài L, đường chuẩn, thêm topping

Mã món DRINK-MANGO-L; công thức RECIPE-MANGO-L-V1; giá nền 45.000đ, topping 5.000đ, tổng 50.000đ. Không giảm giá trong D-01/D-02.

| Thành phần | Lượng mỗi ly | Đơn giá nguồn | Chi phí |
|---|---|---|---|
| Puree xoài | 100g | 50đ/g | 5.000đ |
| Trà nền | 200ml | 5đ/ml | 1.000đ |
| Syrup | 20ml | 30đ/ml | 600đ |
| Topping | 40g | 50đ/g | 2.000đ |
| Bộ ly/nắp/ống hút | 1 bộ | 1.500đ/bộ | 1.500đ |
| **Tổng** | | | **10.100đ** |

Các nguyên liệu ngoài puree có phiếu nhập/lô riêng đủ cho hai lần pha; không coi là hàng miễn phí. Trong demo giá vốn, dùng cùng đơn giá trên cho cả hai lần pha. Cấu hình ít đường là 10ml syrup, không tự đổi lượng trà khi ít đá.

## 3. D-01 — Một ly đi qua toàn bộ hệ thống

Chạy trên dữ liệu sạch sau PREP-01, hạn dùng đều hợp lệ.

1. Khách đặt trước DRINK-MANGO-L thêm topping, xác nhận 50.000đ và giờ lấy hợp lệ.
2. Sandbox báo đã trả; trước bàn giao, báo cáo có 50.000đ tiền nhận trước và chưa có doanh thu của ly.
3. Thu ngân tiếp nhận: puree vẫn trên sổ 6.000g, đang giữ 100g, khả dụng 5.900g.
4. Pha chế bắt đầu: puree trên sổ còn 5.900g, phần giữ cho ly bằng 0; có lần xuất và chi phí 10.100đ đang thực hiện.
5. Pha chế giao ly: ghi doanh thu 50.000đ và giá vốn 10.100đ; tiền đã nhận không ghi thêm lần hai.
6. Quản lý mở chi phí puree 5.000đ → lần xuất 100g → LOT-PUREE-01 → PREP-01 → LOT-MANGO-01 và phiếu nhập.

Kỳ vọng: doanh thu thuần 50.000đ; giá vốn 10.100đ; lợi nhuận gộp 39.900đ; tổn thất bằng 0. Puree còn 5.900g trị giá 295.000đ; giá trị puree đã xuất 5.000đ. Tổng 300.000đ khớp đầu vào.

Liên quan TC-01, TC-05, TC-13, TC-29, TC-31, TC-37, TC-39.

## 4. D-02 — Làm lại, hủy và chênh lệch kiểm kê

Tiếp tục dữ liệu D-01; không tạo lại đơn bán.

1. Khách phản ánh chất lượng; quản lý duyệt làm lại miễn phí theo công thức ly gốc. Có lần pha thứ hai, chi phí 10.100đ phân loại tổn thất làm lại. Puree còn 5.800g.
2. Kho ghi hủy 300g puree vì hư, quản lý duyệt: tồn còn 5.500g, tổn thất hủy 15.000đ.
3. Đảm bảo lô không còn giữ kho, khóa kiểm kê. Đếm 5.450g, duyệt thiếu 50g: tổn thất chưa rõ nguyên nhân 2.500đ, tồn cuối 5.450g.
4. Mở báo cáo, phân biệt chi phí ly bán với chi phí lần làm lại và nguyên liệu chưa bán bị hủy/thiếu.

| Chỉ tiêu | Kỳ vọng |
|---|---|
| Doanh thu thuần | 50.000đ |
| Giá vốn ly bán | 10.100đ |
| Lợi nhuận gộp | 39.900đ |
| Tổn thất làm lại | 10.100đ |
| Tổn thất hủy puree | 15.000đ |
| Thiếu kiểm kê | 2.500đ |
| Tổng tổn thất | 27.600đ |
| Sau tổn thất đã ghi nhận | 12.300đ; chưa phải lợi nhuận ròng |

Đối chiếu riêng puree: 6.000g = 100g ly bán + 100g làm lại + 300g hủy + 50g thiếu + 5.450g tồn. Theo giá 50đ/g: 300.000đ = 5.000đ + 5.000đ + 15.000đ + 2.500đ + 272.500đ.

Liên quan TC-20, TC-29, TC-32, TC-34, TC-38. Không trừ nguyên liệu lần nữa bằng phiếu hủy cho ly đã làm lại; chi phí lần pha đã thể hiện tổn thất đó.

Biến thể của TC-20, chạy trên dữ liệu sạch riêng: ly đầu hỏng ngay tại quầy trước khi giao, lần hỏng 10.100đ là tổn thất; lần pha thay thế thực giao có giá vốn 10.100đ và doanh thu 50.000đ. Tổng vẫn chỉ một doanh thu, lãi gộp 39.900đ và sau tổn thất 29.800đ nếu không có hủy/kiểm kê khác. Không bỏ doanh thu chỉ vì attempt thực giao mang nhãn REMAKE.

## 5. D-03 — Cạnh tranh tồn, lặp thanh toán và quyền

Chạy trên bộ dữ liệu riêng, không nối vào tổng D-01/D-02.

1. Chỉ còn 100g puree khả dụng, các thành phần khác đủ. Hai khách gửi hai đơn cần 100g và hai thu ngân tiếp nhận đồng thời: đúng một đơn được nhận, một đơn thiếu hàng.
2. Với đơn được nhận, gửi lệnh bắt đầu pha hai lần: chỉ tiêu hao một lần, puree không âm.
3. Sandbox gửi thông báo thanh toán thành công ba lần, trình duyệt khách mất mạng sau lần đầu: hệ thống chỉ ghi một lần nhận tiền, tra lại đúng giao dịch sau kết nối.
4. Đăng nhập pha chế và gọi đường truy cập báo cáo giá vốn trực tiếp: bị từ chối, không nhận dữ liệu chi phí trong phản hồi.
5. Một khách khác thử xem đơn bằng mã hiển thị: không được xem dữ liệu đơn.

Liên quan TC-09, TC-14, TC-25, TC-46, TC-48, TC-50, TC-51, TC-53.

## 6. Trình diễn khi phỏng vấn

Mục tiêu kịch bản 7–10 phút: giới thiệu phạm vi và dữ liệu giả lập; chạy D-01 để thấy cả khách và nội bộ; mở D-02 đã chuẩn bị đến chứng từ nguồn; chạy D-03 để thể hiện lỗi/cạnh tranh tồn/quyền; kết thúc bằng các đánh đổi và giới hạn.

Chỉ ghi vào CV khả năng đã triển khai và có bằng chứng. Nếu hoàn tiền dùng mô phỏng thì ghi đúng là mô phỏng; không mô tả số liệu demo thành kết quả tăng lợi nhuận thật.
