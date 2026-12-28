# Khảo sát sản phẩm và giả thuyết khác biệt

Ngày đối chiếu nguồn: 12/12/2026. Mục tiêu: xác định mặt bằng tính năng và tránh tuyên bố cạnh tranh thiếu bằng chứng.

## 1. Phương pháp và giới hạn

Đọc trang sản phẩm/tài liệu hướng dẫn công khai của nhà cung cấp. Chưa mua gói, dùng thử trực tiếp, kiểm tra hiệu năng, phỏng vấn khách hàng hoặc so sánh chi phí triển khai. Nội dung công bố cho thấy một khả năng được mô tả, không chứng minh chất lượng thực tế hoặc gói nào cũng có.

Không tìm thấy mô tả không đồng nghĩa đối thủ không có tính năng. Chưa đủ cơ sở để kết luận Elixir tốt hơn một sản phẩm thương mại về độ ổn định, tính dễ dùng, hỗ trợ hoặc hiệu quả kinh doanh.

## 2. Bằng chứng tham khảo

| Sản phẩm | Khả năng được nguồn mô tả | Hệ quả với dự án |
|---|---|---|
| CukCuk | Khai báo định lượng đồ uống và xuất nguyên liệu tương ứng; hỗ trợ đơn vị quy đổi | Công thức và trừ kho là nghiệp vụ nền, không phải điểm mới độc quyền. [Hướng dẫn định lượng](https://helpv2.cukcuk.vn/vi/kb/thuc-hien-dinh-luong-nvl-cho-mon-va-xuat-kho-nvl-tuong-ung) |
| KiotViet F&B | Gọi tại quầy/bàn/QR, tách bill/chuyển bàn, màn hình bếp, trừ nguyên liệu và báo cáo | Luồng bán hàng cần đầy đủ và nhất quán để đủ sức làm sản phẩm tham khảo. [Trang giải pháp](https://www.kiotviet.vn/bar-cafe-nha-hang) |
| iPOS Inventory | Xuất nguyên liệu theo POS, hủy, điều chỉnh kiểm kê, chế biến và sơ chế | Sơ chế/hủy/kiểm kê cũng là mặt bằng tính năng đã có. [Hướng dẫn xuất hàng](https://huongdan.ipos.vn/docs/huong-dan-su-dung-ipos-inventory/van-hanh/xuat-hang/) |
| Loyverse | Tạo hàng đã sản xuất bằng cách giảm nguyên liệu và tăng hàng thành phẩm; bán thành phẩm không giảm nguyên liệu gốc lần nữa | Cần phân biệt bán trực tiếp theo công thức với sản xuất trước, tránh đếm đôi tiêu hao. [Hướng dẫn production](https://support.loyverse.com/en/articles/1863918-how-to-work-with-production) |

Đường dẫn CukCuk `/cafe/` trong bản thảo trước trả về nội dung bài viết Americano khi mở trực tiếp ở lần đối chiếu này. Vì vậy, bằng chứng định lượng ở bảng dùng tài liệu trợ giúp trực tiếp; không tiếp tục dựa vào URL đó để chứng minh tính năng.

## 3. Những hướng ưu tiên cho portfolio

| Giả thuyết | Trải nghiệm cần tạo | Bằng chứng có thể tạo trong dự án | Điều chưa chứng minh được |
|---|---|---|---|
| Truy vết làm số liệu dễ kiểm tra | Từ giá vốn của một ly mở được lô và chứng từ nguồn | Kịch bản D-01, TC-39; số tổng khớp chi tiết | Chủ quán thật có kiểm tra nhanh hơn sản phẩm khác hay không |
| Phân loại chi phí rõ làm báo cáo ít gây hiểu nhầm | Tách giá vốn, làm lại, hủy, thiếu kiểm kê và tiền trả trước | D-02; TC-19, TC-22, TC-29, TC-37, TC-38 | Mức giảm sai quyết định khi sử dụng thực tế |
| Phục hồi lỗi tốt làm luồng bán đáng tin hơn | Mất mạng/thông báo lặp không tạo thêm giao dịch | D-03; TC-09, TC-14, TC-25, TC-50, TC-51, TC-53 | Độ tin cậy dài hạn trong cửa hàng có tải và phần cứng thật |

Các hướng trên là cam kết năng lực muốn xây, không phải tuyên bố đối thủ thiếu chúng. Không thêm nhãn AI chỉ để tạo vẻ khác biệt; không dự báo nếu chưa có dữ liệu đủ chất lượng và phương pháp đánh giá.

## 4. Cách kiểm chứng nếu mở rộng thành sản phẩm thương mại

Sau portfolio, có thể thử với một quán tự nguyện: quan sát giờ cao điểm, phỏng vấn chủ/thu ngân/pha chế, ghi đường cơ sở thời gian nhận món, lỗi đơn, thời gian chốt ca và khả năng giải thích chênh lệch. Chạy song song với sổ/phần mềm hiện tại trước khi thay thế.

Chỉ tuyên bố cải thiện khi có cùng định nghĩa chỉ số, cùng bối cảnh đo và đủ dữ liệu đối chiếu. Không tự đưa phần trăm tăng lợi nhuận vào CV hoặc trang giới thiệu.
