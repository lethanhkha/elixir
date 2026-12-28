# PRD — Hệ thống vận hành thương hiệu đồ uống

Phiên bản tài liệu: 1.0 · Ngày: 12/12/2026 · Tên chính thức: Elixir.

**Trạng thái:** người dùng đã chốt bộ sản phẩm ngày 12/12/2026 và duyệt [kiến trúc](02-system-architecture.md) trong chat. Các mặc định chi tiết được ghi công khai trong [sổ quyết định](product/decisions-and-workflow.md); chưa phải bằng chứng được quán thật xác nhận. Tiếp theo là UX/UI, chưa triển khai ứng dụng.

## 1. Bài toán và kết quả mong muốn

Một quán đồ uống cần nối việc nhận món, pha chế, thu tiền, sử dụng nguyên liệu và quản lý trong cùng một hệ thống. Chỉ có menu và bảng doanh thu không giải thích được chi phí tăng, nguyên liệu thiếu hoặc sai lệch giữa các ca.

Dự án phục vụ mục tiêu CV full-stack. Người triển khai làm một mình, có kinh nghiệm ứng dụng full-stack nhỏ, dành 15–25 giờ/tuần trong khoảng 3–6 tháng. Cần chứng minh nghiệp vụ nhất quán, khả năng xử lý lỗi, giao dịch đồng thời, phân quyền và triển khai có thể tái tạo.

### Kết quả sản phẩm

- Khách đặt và theo dõi món mà không bắt buộc đăng ký.
- Thu ngân và pha chế theo dõi cùng một đơn, giảm nhập lại và tránh bỏ sót yêu cầu.
- Chủ quán đối chiếu được tiền theo ca, tiêu hao theo công thức và tồn kho theo chứng từ.
- Số liệu giá vốn và hao hụt có đường dẫn đến bằng chứng tạo ra chúng.
- Không biến một lỗi gửi lại yêu cầu thành đơn trùng, tiền trùng, điểm trùng hoặc trừ kho trùng.

### Thước đo nghiệm thu

- Toàn bộ ca quan trọng của phiên bản phát hành đạt PASS trên hệ thống chạy thật; có bằng chứng và môi trường chạy.
- Ba kịch bản demo xuyên suốt tái tạo được, báo cáo khớp số liệu gốc.
- Các đường truy cập trái quyền bị chặn ở máy chủ; dữ liệu giá vốn không xuất hiện trong phản hồi dành cho khách/pha chế.
- Bản triển khai có hướng dẫn chạy, giới hạn được công bố và tài khoản demo đúng vai trò.
- Chưa đặt mục tiêu phần trăm tăng doanh thu/giảm hao hụt vì không có đường cơ sở từ quán thật.

## 2. Bối cảnh và ranh giới

- Một thương hiệu, một chi nhánh, một kho logic; nhiều thiết bị làm việc đồng thời.
- Việt Nam, tiếng Việt, VND, múi giờ Asia/Ho_Chi_Minh; hiển thị ngày theo ngày kinh doanh tại Việt Nam.
- Tại bàn: khách quét QR hoặc nhân viên ghi món, trả tiền sau.
- Mang đi tại quầy: thu ngân ghi món, nhận tiền mặt hoặc thanh toán sandbox.
- Website đặt trước: khách chọn giờ lấy, trả sandbox trước; quán xác nhận tiếp nhận và giờ dự kiến.
- Phải có Internet để xác nhận giao dịch. Giữ giỏ và khôi phục trạng thái khi mất kết nối; không bán offline hoàn toàn.
- Phân tích lợi nhuận gộp và tổn thất nguyên liệu, không phải phần mềm kế toán hoặc báo cáo lợi nhuận ròng.
- Dùng dữ liệu giả lập, sandbox và danh tính demo; không cần thu tiền thật để trình diễn.

## 3. Người dùng và phân quyền

Các chân dung dưới đây là giả định thiết kế nghiệp vụ, chưa phải kết quả phỏng vấn thực địa.

| Vai trò | Mục tiêu | Được làm | Giới hạn |
|---|---|---|---|
| Khách vãng lai | Đặt đúng món, biết khi nào nhận | Xem menu, tạo đơn, thanh toán, xem đơn của mình, yêu cầu hủy | Không xem đơn người khác, giá vốn, kho hoặc thao tác nội bộ |
| Thành viên | Mua lại thuận tiện | Quyền khách, lịch sử cá nhân, lưu cấu hình, đặt lại, tích/đổi điểm | Không nhận quyền nội bộ khi đăng ký |
| Chủ quán | Kiểm soát toàn hệ thống | Mọi nghiệp vụ; cấp/thu hồi quyền, cấu hình, báo cáo và duyệt ngoại lệ | Không xóa dấu vết giao dịch đã ghi nhận |
| Quản lý | Điều phối và giải quyết ngoại lệ | Menu/công thức, kho, báo cáo, duyệt hủy/hoàn tiền/điều chỉnh, đối chiếu ca | Không cấp quyền chủ quán hoặc tự nâng quyền |
| Thu ngân/phục vụ | Nhận đúng đơn và thu đúng tiền | Đơn, bàn, nhận tiền trong ca, áp dụng ưu đãi hợp lệ, đề nghị ngoại lệ | Không xem giá nhập/lợi nhuận, sửa kho, tự duyệt hoàn tiền hoặc giảm giá ngoài chính sách |
| Pha chế | Làm đúng món và yêu cầu | Hàng đợi, bắt đầu/hoàn thành/giao món, báo hết, đề nghị làm lại | Không thấy giá vốn, dữ liệu thanh toán nhạy cảm hoặc chỉnh công thức |
| Phụ trách kho | Nhập và kiểm đếm chính xác | Nhà cung cấp, nhập/sơ chế, đề nghị hủy/kiểm kê, xem giá nhập cần cho nghiệp vụ | Không thu tiền, hoàn tiền, cấp quyền hoặc tự duyệt điều chỉnh kiểm kê |

Một nhân viên có thể mang nhiều vai trò. Quyền là hợp của các vai trò được cấp, không có trình tạo vai trò tùy ý trong bản này. Chủ quán/quản lý duyệt ngoại lệ bằng danh tính riêng; lưu người đề nghị và người duyệt. Khách được xác minh quyền xem đơn bằng cơ chế riêng cho từng đơn, không chỉ bằng mã đơn đoán được.

## 4. Yêu cầu chức năng và phiên bản

A là bản vận hành xuyên suốt; B là chiều sâu kho/giá vốn; C là bản hoàn chỉnh để ứng tuyển. Tính năng chỉ được công bố có sẵn khi phiên bản tương ứng đã nghiệm thu.

| ID | Nhóm | Yêu cầu và giới hạn | Bản |
|---|---|---|---|
| FR-01 | Menu khách | Danh mục trà trái cây/cà phê/nước ép/sinh tố/đóng chai; tìm tên; chi tiết giá, mô tả và tình trạng bán | A |
| FR-02 | Tùy chỉnh | Size/topping/đường/đá theo món; kiểm tra kết hợp hợp lệ và tính giá ở máy chủ | A |
| FR-03 | Đặt món | Giỏ khách lưu trên thiết bị; tại bàn, tại quầy, đặt trước; yêu cầu giờ lấy trong thời gian hoạt động | A |
| FR-04 | Tiếp nhận | Nhận/từ chối đơn, xác nhận giờ lấy, giữ nguyên liệu; hiển thị lý do thiếu hàng hoặc đổi giá cần xác nhận | A |
| FR-05 | Pha chế | Hàng đợi từng ly/đơn vị món, tùy chỉnh, ghi chú, giờ nhận; bắt đầu, sẵn sàng, giao và báo hết | A |
| FR-06 | Thanh toán | Tiền mặt và một cổng sandbox; kiểm chứng kết quả ở máy chủ; in phiếu qua trình duyệt | A |
| FR-07 | Ca bán hàng | Tiền đầu ca, thu/chi tiền mặt có lý do, tiền nhận/thừa, tiền thực đếm và chênh lệch cuối ca | A |
| FR-08 | Công thức | Định lượng theo cấu hình, thành phần bao bì, phiên bản đã dùng không sửa lịch sử; đồ đóng chai trừ theo đơn vị bán | A |
| FR-09 | Kho nền | Danh mục nguyên liệu, đơn vị chuẩn/quy đổi, nhập tồn có chứng từ và lô, giữ/tiêu hao/giải phóng; không âm tồn | A |
| FR-10 | Quản trị | Đăng nhập nội bộ, đa vai trò, khóa tài khoản, quyền máy chủ và nhật ký hành động nhạy cảm | A |
| FR-11 | Báo cáo nền | Doanh thu, thanh toán, số món, giá vốn theo lần xuất và lợi nhuận gộp; báo cáo đơn chưa hoàn tất riêng | A |
| FR-12 | Khôi phục lỗi | Thông báo mất mạng, giữ giỏ, truy vấn kết quả chưa rõ; chống lặp thao tác tạo đơn/tiền/kho | A |
| FR-13 | Mua hàng/lô | Nhà cung cấp, phiếu nhập và dòng lô, giá thực nhập, hạn dùng, cảnh báo tồn thấp/sắp hết hạn; xuất FEFO | B |
| FR-14 | Sơ chế | Xuất đầu vào, nhập bán thành phẩm theo lượng thực thu, hạn dùng mới, giá vốn kế thừa, tỷ lệ thu hồi | B |
| FR-15 | Hủy/kiểm kê | Hủy nguyên liệu có lý do, kiểm đếm theo lô, duyệt điều chỉnh và phân biệt thiếu chưa rõ nguyên nhân | B |
| FR-16 | Ngoại lệ bán | Hủy trước/sau pha, hoàn toàn phần/từng món, làm lại có duyệt, lưu chi phí và chống tác động lặp | B |
| FR-17 | Phân tích có truy vết | Từ chỉ số đến đơn, ly, công thức, lần xuất, lô, phiếu nhập/sơ chế; xuất CSV theo quyền | B |
| FR-18 | Bàn | Mã QR và phiên bàn, tình trạng phục vụ, chuyển sang bàn trống, thêm món, tách thanh toán theo ly | C |
| FR-19 | Thành viên | Đăng ký tự nguyện, lịch sử cá nhân, lưu cấu hình, đặt lại theo menu/giá hiện tại, điểm thưởng | C |
| FR-20 | Ưu đãi | Mã giảm giá phần trăm/số tiền, thời hạn/ngưỡng/tổng lượt, điểm đổi tiền giảm; không cộng dồn tùy ý | C |
| FR-21 | Hoàn thiện | Responsive, bàn phím, trạng thái tải/trống/lỗi/có dữ liệu; triển khai, sao lưu/khôi phục và demo | C |

### Phân biệt nền tảng và chiều sâu kho

Bản A vẫn phải lưu lô nhập, phiên bản công thức và chi phí từng lần xuất; dữ liệu mẫu có ít lô. B mở rộng nghiệp vụ nhập nhiều lô, sơ chế, hạn dùng, kiểm kê và phân tích. Không trì hoãn tính toàn vẹn kho đến B rồi mới sửa lại toàn bộ giao dịch A.

Bản A có liên kết đơn với bàn và QR cơ bản. C hoàn thiện phiên bàn, chuyển bàn và tách thanh toán. Cả hai không được cho một khách đọc toàn bộ đơn bàn chỉ vì có cùng QR.

## 5. Luồng chính

### Khách tại bàn

Mở menu từ QR → chọn cấu hình và gửi đơn → quán tiếp nhận và giữ nguyên liệu → pha chế từng ly → giao món → thu tiền → kết thúc phiên bàn khi mọi đơn đã được xử lý và thanh toán.

Đơn bị từ chối phải có lý do; thiếu hàng không âm thầm thay món. Khách gửi yêu cầu hủy; quyền quyết định phụ thuộc tiến độ và người duyệt. QR chỉ xác định bàn, không chứng minh khách được xem các đơn khác tại bàn.

### Khách đặt trước

Chọn món/giờ lấy → kiểm tra giá và khả năng đáp ứng → trả sandbox → máy chủ xác nhận tiền → quán tiếp nhận, giữ nguyên liệu và xác nhận giờ → pha → bàn giao. Nếu quán từ chối sau khi nhận tiền, phát sinh quy trình hoàn tiền theo dõi đến kết quả cuối cùng.

### Thu ngân tại quầy

Mở ca → ghi món → kiểm tra giá/ưu đãi → tiếp nhận → nhận tiền mặt hoặc sandbox → pha chế → bàn giao → đối chiếu ca. Thiếu tiền, giao dịch thất bại hoặc kết quả chưa rõ không được đánh dấu đã trả.

### Kho và quản lý

Nhập hàng → sơ chế nếu cần → giữ và xuất cho món → ghi hủy/làm lại → kiểm kê → duyệt điều chỉnh → mở báo cáo và lần về chứng từ. Đối chiếu số lượng và tiền riêng; tồn nguyên liệu không chứng minh số tiền trong ngăn kéo.

Chi tiết ngoại lệ, thời điểm ghi nhận và số liệu chuẩn tại [quy tắc nghiệp vụ](product/business-rules.md).

## 6. Yêu cầu chất lượng

| ID | Yêu cầu | Cách nghiệm thu dự kiến |
|---|---|---|
| NFR-01 | Toàn vẹn giao dịch | Kiểm thử hai yêu cầu đồng thời, gửi lặp và lỗi giữa các bước; không tồn âm hoặc tác động nửa chừng |
| NFR-02 | Bảo mật | Phân quyền từng hành động và đối tượng ở máy chủ; không trả trường nhạy cảm cho vai trò không có quyền |
| NFR-03 | Khả năng phục hồi | Mất kết nối/reload sau gửi đơn hoặc thanh toán không làm báo thành công sai và không cần tạo lại giao dịch mù |
| NFR-04 | Sử dụng đa thiết bị | Khách ưu tiên điện thoại; thu ngân/pha chế ưu tiên tablet/desktop; quản lý xem được báo cáo trên mobile |
| NFR-05 | Khả năng tiếp cận | Luồng chính dùng được bằng bàn phím, focus rõ, nhãn có nghĩa, không chỉ dùng màu báo trạng thái; hướng tới WCAG AA |
| NFR-06 | Đồng bộ | Đơn đã tiếp nhận xuất hiện ở thiết bị pha chế trong tối đa 5 giây ở môi trường nghiệm thu bình thường; có dấu thời điểm cập nhật |
| NFR-07 | Hiệu năng | Mục tiêu thao tác nội bộ p95 dưới 1 giây với 20 phiên đồng thời và dữ liệu 10.000 đơn, không tính thời gian nhà cung cấp; đo trước khi công bố |
| NFR-08 | Dữ liệu và vận hành | Dữ liệu demo giả lập; bí mật chỉ ở máy chủ; có hướng dẫn backup/restore và thử khôi phục trước phát hành |

Các ngưỡng NFR-06/07 là mục tiêu kiểm thử được chọn để có chuẩn đo, không phải năng lực đã đo hoặc cam kết vận hành thương mại. Môi trường đo, giới hạn tải và công cụ sẽ chốt ở kiến trúc.

## 7. Không thuộc bản ứng tuyển

- Nhiều chi nhánh, kho vật lý nhiều vị trí, điều chuyển, nhượng quyền và SaaS/thuê bao.
- Đối tác giao hàng, định tuyến giao hàng, đặt bàn trước, gộp bàn hoặc chia phần lẻ một ly cho nhiều người trả.
- Kế toán tổng hợp, thuế/hóa đơn điện tử chính thức, công nợ nhà cung cấp, tính lương/chấm công.
- Thanh toán thật, ví có số dư, trả góp, thẻ quà tặng, nhiều cổng thanh toán cùng lúc.
- Máy in/mở két/in tem chuyên dụng và phối hợp nhiều thiết bị khi mất Internet.
- AI dự báo, định giá tự động, thông tin dinh dưỡng/y tế, khẳng định phát hiện gian lận.
- Quy trình trả hàng nhà cung cấp và mua hàng nhiều cấp phê duyệt; bản này ghi nhận phiếu nhập thực tế, không xây ERP mua hàng.

## 8. Điều kiện hoàn thành từng bản

- **A:** chạy được khách → nhận đơn → pha → tiền → kho → báo cáo; kiểm tra phân quyền, chống lặp và cạnh tranh tồn; có hướng dẫn chạy cục bộ và dữ liệu tái tạo.
- **B:** bổ sung sơ chế/kiểm kê/hủy/hoàn tiền/làm lại; ba kịch bản truy vết đúng số; không tính chi phí hai lần.
- **C:** hoàn thiện bàn/thành viên/ưu đãi, nghiệm thu UI và phục hồi lỗi; triển khai HTTPS, backup/restore đã thử, hướng dẫn và video/kịch bản demo.

Ca chi tiết tại [danh mục nghiệm thu](product/acceptance-tests.md). Chỉ PASS khi chạy và lưu bằng chứng; không dùng việc tài liệu có mô tả để đánh dấu tính năng hoàn tất.

## 9. Những việc chuyển sang pha kiến trúc

Phương án chi tiết đã duyệt tại [kiến trúc](02-system-architecture.md): stack/cổng sandbox/hosting, mô hình dữ liệu, precision, giao dịch giữ kho, xác thực khách/nhân viên, API, cập nhật liên thiết bị, thông báo thanh toán và sao lưu. Chuyển sang UX/UI theo phạm vi sản phẩm; khả năng tích hợp thực tế vẫn cần kiểm chứng.
