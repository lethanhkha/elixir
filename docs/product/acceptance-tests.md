# Ca nghiệm thu sản phẩm

Phiên bản 1.0 · 12/12/2026 · Tham chiếu [PRD](../01-product-prd.md) và [nghiệp vụ](business-rules.md).

**Trạng thái của toàn bộ TC trong tài liệu: CHƯA KIỂM TRA.** Chưa có ứng dụng để chạy. Việc rà soát tài liệu và kiểm tra phép tính không phải PASS các ca chức năng này.

Mỗi dòng là một ca nghiệm thu. A/B/C là phiên bản tối thiểu cần chạy ca; các bản sau phải chạy lại những ca quan trọng bị tác động. Ký hiệu P0 là bắt buộc trước phát hành bản tương ứng; P1 cũng cần đạt để công bố tính năng hoàn chỉnh.

## 1. Đặt món và phục vụ

| ID | Bản / mức | Yêu cầu / quy tắc | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-01 | A / P0 | FR-01, FR-02; BR-03, BR-04 | Có trà trái cây L và topping; khách tìm món, chọn L, thêm topping và gửi; thay tổng tiền trong yêu cầu gửi lên | Tìm đúng món; máy chủ tính lại giá/cấu hình, không dùng tổng bị sửa; đơn lưu tùy chỉnh đúng |
| TC-02 | A / P0 | FR-02, FR-08; BR-02, BR-03, BR-06 | Chọn size không được phép, topping đã tắt, số lượng âm hoặc món chưa có công thức | Từng yêu cầu bị từ chối có lý do; không tạo đơn được tiếp nhận hoặc tác động kho |
| TC-03 | A / P0 | FR-02, FR-08; BR-04 | Gọi 2 cấu hình ít đá/đá thường cùng mức đường; gọi thêm cấu hình ít đường đã có định lượng | Ít đá không tự tăng trà/sữa; syrup thay đúng lượng cấu hình; đồ đóng chai xuất đúng 1 đơn vị bán |
| TC-04 | A / P0 | FR-03, FR-04; BR-05, BR-06 | Khách gửi đơn rồi đổi giá/công thức trước tiếp nhận; có cả đơn đã trả trước | Không tự tăng tiền; yêu cầu khách chấp thuận hoặc từ chối/hoàn phù hợp; đơn nhận trước thay đổi giữ snapshot cũ |
| TC-05 | A / P0 | FR-03, FR-04, FR-05; BR-07, BR-08, BR-11 | Khách QR gửi đơn có 2 ly; xem pha chế trước nhận, sau đó thu ngân tiếp nhận và pha 1 ly | Trước nhận chưa giữ kho/chưa có phiếu pha; sau nhận giữ đủ; mỗi ly tiến triển riêng, ly còn lại vẫn chờ |
| TC-06 | A / P0 | FR-03, FR-04; BR-08, BR-10 | Đặt trước với giờ quá sớm/ngoài giờ/qua ngày; thử bắt đầu pha khi chưa trả sandbox | Chặn giờ không hợp lệ và chặn tiếp nhận/pha đơn đặt trước chưa trả; không giữ kho |
| TC-07 | A / P1 | FR-03, FR-04; BR-09, BR-10 | Đơn đã trả chưa được nhận quá 5 phút; quán đề xuất giờ khác, khách không chấp thuận | Có cảnh báo chờ xử lý; không tự nhận; từ chối gắn lý do và yêu cầu hoàn, không kết thúc mù |
| TC-08 | A / P0 | FR-04, FR-09; BR-11 | Đơn cần 2 nguyên liệu, một loại không đủ; thử nhận đồng thời trên 2 thiết bị | Không giữ một phần, không pha; người dùng thấy nguyên nhân; lần nhận không tạo chứng từ dở dang |
| TC-09 | A / P0 | FR-05, FR-09, FR-12; BR-11, BR-12 | Hai người cùng nhận một đơn rồi cùng bấm bắt đầu pha cùng một ly | Một lần nhận và một lần xuất duy nhất; lần lặp trả kết quả nhất quán |
| TC-10 | A / P0 | FR-05; BR-07, BR-12 | Gửi lệnh sẵn sàng/giao trước khi bắt đầu pha; gửi lại lệnh giao sau giao thành công | Chặn chuyển sai bước; lệnh lặp không tạo doanh thu hoặc xuất kho thêm |
| TC-11 | A / P1 | FR-05; BR-14 | Pha chế báo tạm hết món đã có đơn giữ kho; quản lý ưu tiên lại hàng đợi | Ngăn đơn mới của món; giữ nguyên đơn đã nhận; ưu tiên có người/thời gian/lý do trong nhật ký |
| TC-12 | C / P0 | FR-04, FR-18; BR-13 | Thêm 1 ly khi đơn đang phục vụ, đổi cấu hình ly đã pha, thêm vào đơn đã kết toán | Ly mới có lần nhận riêng; không sửa ly đã pha; đơn kết toán phải tạo đơn mới, không thay tiền cũ |

## 2. Thanh toán, hủy và ca

| ID | Bản / mức | Yêu cầu / quy tắc | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-13 | A / P0 | FR-06, FR-12; BR-08, BR-40 | Chạy sandbox thành công/thất bại/hết giờ; sửa trạng thái trang chuyển hướng thành thành công | Chỉ máy chủ xác minh được mới ghi đã trả; giao diện không tự xác nhận; thất bại chưa ghi thu tiền |
| TC-14 | A / P0 | FR-06, FR-12; BR-40 | Nhận thông báo sandbox lặp, sai số tiền, sai loại tiền, không xác thực và thành công đến muộn | Lặp không thu hai lần; sai/không xác thực không được ghi đã trả; đến muộn được xác minh/đưa ngoại lệ, không bị bỏ qua |
| TC-15 | A / P0 | FR-06, FR-07; BR-37 | Đơn 50.000đ, khách đưa 100.000đ; thu ngân ghi tiền mặt trong ca mở | Lưu nhận 100.000đ, thừa 50.000đ, tăng tiền ca ròng 50.000đ; phiếu không lộ giá vốn |
| TC-16 | A / P0 | FR-07; BR-37, BR-38 | Hai người mở cùng ngăn tiền, nhận tiền trong ca đóng, chốt ca với số đếm lệch | Chỉ một ca mở; chặn nhận tiền vào ca đóng; lệch cần lý do và quản lý xác nhận; tiền sandbox tách khỏi tiền mặt |
| TC-17 | A / P1 | FR-07; BR-38 | Đơn tại bàn chưa trả khi đổi ca; bàn giao cho ca tiếp theo rồi nhận tiền | Đơn chưa tự chuyển đã trả; có người nhận bàn giao; tiền ghi vào ca thực thu |
| TC-18 | B / P0 | FR-16; BR-15 | Khách xin hủy ly đã nhận nhưng chưa pha, quản lý duyệt; gửi lại lệnh hủy | Giải phóng giữ kho đúng một lần, không tạo tiêu hao/hoàn kho, lưu người đề nghị/duyệt |
| TC-19 | B / P0 | FR-16; BR-16, BR-20 | Hủy ly sau bắt đầu pha nhưng trước giao, có tiền đã nhận | Tồn không tăng lại; chi phí vào tổn thất hủy; tiền hoàn theo dõi riêng; chưa đóng khi hoàn chưa xong |
| TC-20 | B / P0 | FR-16; BR-17, BR-29 | Dùng D-02 làm lại sau giao, gửi lệnh pha lại hai lần; chạy thêm trường hợp ly đầu hỏng trước giao | Sau giao: giá vốn cũ giữ nguyên, lần làm lại là tổn thất. Trước giao: lần hỏng là tổn thất, lần thực giao đầu tiên là giá vốn; chỉ một doanh thu. Cả hai không trừ kho lần ba do gửi lặp |
| TC-21 | B / P0 | FR-06, FR-16; BR-18, BR-19 | Đã trả 50.000đ; gửi hai yêu cầu hoàn 50.000đ đồng thời, mô phỏng nhà cung cấp chưa rõ kết quả | Tổng hoàn và đang giữ chỗ không vượt 50.000đ; không tự ghi thành công; theo dõi được trạng thái để xử lý tiếp |
| TC-22 | B / P0 | FR-16; BR-16, BR-18, BR-36 | Hoàn tiền một ly đã giao vào ngày sau; một đơn trả trước chưa giao cũng được hoàn | Ly đã giao giảm doanh thu ở ngày hoàn, không hoàn kho/đếm thêm tổn thất cùng lượng; đơn chưa giao không tạo doanh thu âm |
| TC-23 | C / P0 | FR-18; BR-39, BR-43 | Đơn 3 ly có ưu đãi; tách theo ly, 2 người trả cùng ly đồng thời | Tổng ưu đãi không tăng khi tách, không ly nào trả hai lần, tổng thu không vượt tiền phải trả; phần còn thiếu vẫn hiện |

## 3. Kho, công thức và giá vốn

| ID | Bản / mức | Yêu cầu / quy tắc | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-24 | A / P0 | FR-09; BR-01, BR-02 | Nhập kg dùng công thức g; thử g↔ml không có hệ số; cộng các giá vốn lẻ | Quy đổi đúng, chặn quy đổi không có cơ sở; tổng giá vốn không sai do làm tròn từng thành phần |
| TC-25 | A / P0 | FR-04, FR-09; BR-11, BR-22 | Chỉ đủ 1 ly, nhận 2 đơn khác nhau đồng thời | Đúng một đơn nhận được; đơn còn lại báo thiếu; không âm tồn/giữ; không có chứng từ nửa chừng |
| TC-26 | B / P0 | FR-09, FR-13; BR-21, BR-22 | Nhập nhiều lô cùng nguyên liệu, hạn khác nhau; một ly cần dùng qua 2 lô | Xuất FEFO có thứ tự ổn định, lưu lượng và chi phí từng lô, truy được phiếu nhập và nhà cung cấp |
| TC-27 | B / P0 | FR-13; BR-23, BR-25 | Lô hết hạn nhưng còn số lượng; xem khả dụng rồi ghi phiếu hủy | Trước hủy đã không khả dụng nhưng vẫn còn trên sổ; hủy mới giảm lượng và ghi tổn thất một lần |
| TC-28 | B / P0 | FR-13; BR-24, BR-25 | Lô đã giữ hết hạn trước pha; thử với có/không đủ lô thay thế; thử hủy lượng đang giữ | Tái phân bổ hợp lệ hoặc chặn pha rõ ràng; không xuất lô hết hạn; không hủy làm thiếu cam kết |
| TC-29 | B / P0 | FR-14; BR-26, BR-27 | Sơ chế 10kg xoài trị giá 300.000đ, thực thu 6kg puree | Xoài giảm 10kg, puree tăng 6kg giá 50đ/g; tỷ lệ 60%; không cộng thêm 120.000đ tổn thất vỏ/hạt |
| TC-30 | B / P0 | FR-14; BR-26, BR-27 | Mẻ sơ chế hỏng hoàn toàn, đầu ra bằng 0; thử ghi lại cùng chứng từ | Ghi tổn thất đầu vào đúng một lần, không chia cho 0, không tạo lô có đơn giá vô nghĩa |
| TC-31 | B / P0 | FR-08, FR-14; BR-28 | Bán ly dùng puree từ TC-29; xem kho xoài/puree và truy nguồn | Chỉ giảm puree và thành phần trực tiếp; xoài không giảm lần hai; vẫn truy được xoài đầu vào |
| TC-32 | B / P0 | FR-15; BR-29 | Hủy 300g puree; thử hủy vượt khả dụng hoặc ghi lại lượng đã dùng pha | Giảm đúng lượng còn tồn và ghi lý do/chi phí; chặn vượt kho; không ghi hủy trùng lượng đã tiêu hao |
| TC-33 | B / P0 | FR-15; BR-30 | Kiểm kê lô đang có giữ kho; sau xử lý phần giữ, khóa lô kiểm và thử bán/sơ chế đồng thời | Chưa được chốt kiểm kê khi còn giữ; trong lúc kiểm lô bị khóa giao dịch liên quan, không so số đếm cũ với sổ đã thay đổi |
| TC-34 | B / P0 | FR-15; BR-30, BR-31 | Sổ 5.500g, đếm 5.450g giá 50đ/g; kho đề nghị, quản lý duyệt | Ghi thiếu 50g trị giá 2.500đ, tồn mới 5.450g; nhãn chưa rõ nguyên nhân, không tự gán gian lận |
| TC-35 | B / P1 | FR-15; BR-31 | Kiểm kê thừa ở lô có giá và lô không xác định được cơ sở giá | Lô có giá tạo điều chỉnh tăng, không tăng doanh thu; lô chưa rõ giá chặn duyệt để khai báo cơ sở |
| TC-36 | B / P0 | FR-08, FR-13, FR-17; BR-06, BR-24, BR-32 | Bán xong rồi sửa giá nhập/công thức, thử xóa nguyên liệu/đảo phiếu nhập đã được dùng | Chi phí ly cũ không đổi; giữ quan hệ lịch sử; chặn đảo gây sai kho, cần chứng từ điều chỉnh có tham chiếu |

## 4. Báo cáo, thành viên và ưu đãi

| ID | Bản / mức | Yêu cầu / quy tắc | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-37 | A / P0 | FR-11; BR-33, BR-34 | Đơn đã trả chưa giao, đã giao chưa trả và đang pha; xem báo cáo ngày | Trả trước chưa giao tách khỏi doanh thu; ly giao có doanh thu và giá vốn; ly đang pha có chi phí đang thực hiện, không lẫn lợi nhuận đã ghi nhận |
| TC-38 | B / P0 | FR-11, FR-17; BR-34, BR-35 | Chạy D-01 và D-02; xem báo cáo thuần/gộp/tổn thất | D-01 lãi gộp 39.900đ; D-02 vẫn lãi gộp 39.900đ, tổn thất 27.600đ, sau tổn thất 12.300đ; không gọi là lãi ròng |
| TC-39 | B / P0 | FR-17; BR-35, BR-36 | Từ chi phí 5.000đ puree của 1 ly mở chi tiết đến nguồn; lọc theo ngày và đơn gốc | Có đơn, ly, công thức, lần xuất, lô puree, mẻ sơ chế, lô xoài và phiếu nhập; tổng chi tiết khớp báo cáo |
| TC-40 | B / P1 | FR-17; BR-35, BR-48 | Quản lý xuất CSV báo cáo; pha chế gọi cùng chức năng | CSV giữ đúng bộ lọc và tổng, mở được tiếng Việt; pha chế bị từ chối ở máy chủ và không nhận dữ liệu chi phí |
| TC-41 | C / P0 | FR-19; BR-41 | Khách đặt không đăng nhập; thành viên mở lịch sử, đặt lại món đã đổi giá/tắt topping | Khách vẫn đặt được; chỉ xem lịch sử của mình; đặt lại dùng giá hiện tại, yêu cầu chọn lại phần không còn hợp lệ |
| TC-42 | C / P0 | FR-19; BR-42, BR-45 | Thành viên hoàn tất đơn đủ điều kiện 50.000đ, gửi lặp sự kiện hoàn tất | Tích đúng 5 điểm một lần; đơn chưa giao/trả đủ chưa tích; lần làm lại miễn phí không tích thêm |
| TC-43 | C / P0 | FR-19, FR-20; BR-42, BR-43 | Có 20 điểm, đơn 50.000đ; đổi điểm vượt 20%, dùng đồng thời mã/điểm/giảm tay; dùng mã hợp lệ giảm toàn bộ đơn | Tối đa 10 điểm giảm 10.000đ từ đổi điểm; chặn vượt số dư/giới hạn và cộng dồn trái chính sách; không âm tiền. Đơn net=0 không tạo intent thu 0đ nhưng vẫn nhận/giữ kho/giao đúng luồng |
| TC-44 | C / P0 | FR-20; BR-43, BR-44 | Mã còn 1 lượt, 2 đơn nhận đồng thời; lặp với 2 đơn trả trước bắt đầu thanh toán đồng thời; thử mã hết hạn, chưa đủ ngưỡng và mã theo người khi chưa đăng nhập | Một đơn giữ được lượt; đơn trả trước giữ từ trước thanh toán và không giữ lần hai lúc tiếp nhận; các điều kiện sai bị chặn; hủy hợp lệ giải phóng quyền lợi đúng một lần |
| TC-45 | C / P0 | FR-19, FR-20; BR-18, BR-43, BR-45 | Hoàn một ly trong đơn có giảm giá/điểm, có điểm tích đã dùng; thử lại yêu cầu hoàn | Hoàn theo giá phân bổ; trả điểm đổi và đảo điểm tích đúng phần; ghi số dư âm nếu cần và chặn đổi thêm; không đảo hai lần |

## 5. Bàn, quyền và phục hồi

| ID | Bản / mức | Yêu cầu / quy tắc | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-46 | A / P0 | FR-03, FR-10; BR-46, BR-48 | Hai khách dùng cùng QR; khách B đoán mã đơn A, dùng liên kết phiên bàn cũ hoặc gọi chức năng nội bộ | Không xem/sửa đơn khác hoặc phiên cũ; QR không trao quyền nhân viên; máy chủ kiểm tra quyền đối tượng |
| TC-47 | C / P0 | FR-18; BR-07, BR-47 | Chuyển phiên sang bàn trống, thử chuyển sang bàn đang có phiên; đóng phiên còn tiền chờ hoàn | Chuyển hợp lệ giữ nguyên đơn/tiền/kho; chặn đích đang phục vụ và đóng phiên chưa kết toán |
| TC-48 | A / P0 | FR-10; BR-48 | Thu ngân gọi trực tiếp API chỉnh kho/hoàn tiền, pha chế gọi báo cáo, nhân viên tự cấp chủ quán | Tất cả bị từ chối; phản hồi không lộ giá vốn/bí mật; không chỉ ẩn nút giao diện |
| TC-49 | A / P0 | FR-10; BR-48 | Chủ quán khóa tài khoản hoặc thu hồi vai trò khi nhân viên còn phiên đăng nhập | Yêu cầu tiếp theo bị chặn theo quyền mới; nhật ký có người/thời gian/đối tượng, không chứa mật khẩu/token |
| TC-50 | A / P0 | FR-12; BR-49, BR-50 | Mất mạng ngay sau gửi đơn nhưng trước nhận phản hồi; reload, nối lại, thử gửi lại cùng yêu cầu | Giỏ còn, UI báo chưa rõ kết quả; tra cứu đơn cũ, không tạo đơn trùng hoặc hiển thị thành công giả |
| TC-51 | A / P0 | FR-06, FR-12; BR-40, BR-49, BR-50 | Mất mạng khi trả sandbox, giao dịch đã thành công phía nhà cung cấp; trở lại từ trình duyệt khác | Xác minh được giao dịch cũ theo quyền; không bắt trả lần hai trước xác minh, không lưu dữ liệu thanh toán nhạy cảm trong giỏ |
| TC-52 | A / P1 | FR-01, FR-12; BR-03, BR-50 | Giỏ lưu từ trước có món vừa tắt/đổi giá; mở lại sau reconnect | Máy chủ kiểm tra lại, nêu mục thay đổi và cần khách xác nhận, không dùng menu hoặc giá cũ âm thầm |

## 6. Chất lượng và phát hành

| ID | Bản / mức | Yêu cầu | Điều kiện và thao tác | Kết quả phải quan sát được |
|---|---|---|---|---|
| TC-53 | A / P0 | FR-10, FR-12; NFR-01, NFR-02, NFR-03 | Gây lỗi sau một bước nội bộ của tiếp nhận/xuất/thu tiền, rồi thử lại | Không có ghi nhận một phần; hoặc kết quả cũ được phục hồi nhất quán; quyền không bị bỏ qua khi thử lại |
| TC-54 | C / P1 | FR-21; NFR-04, NFR-05 | Chạy khách ở 360px, nhân viên ở 768px/1280px; dùng bàn phím; mở trạng thái tải/trống/lỗi/có dữ liệu | Không mất hành động chính/tràn ngang toàn trang; nhãn và focus rõ, tương phản đạt chuẩn đã chọn, lỗi có cách tiếp tục |
| TC-55 | A / P1 | FR-05; NFR-06 | Hai thiết bị khác vai trò; nhận đơn trên thu ngân, theo dõi thời điểm xuất hiện tại pha chế | Trong điều kiện đo đã ghi, cập nhật tối đa 5 giây; stale/mất kết nối có chỉ báo |
| TC-56 | C / P1 | FR-21; NFR-07 | Nạp dữ liệu 10.000 đơn, 20 phiên đồng thời; đo các thao tác nội bộ chính trên cấu hình công bố | Báo cáo p95 và lỗi; đạt dưới 1 giây không tính nhà cung cấp hoặc ghi rõ giới hạn trước phát hành |
| TC-57 | C / P0 | FR-21; NFR-08 | Triển khai sạch từ hướng dẫn, tạo backup và khôi phục vào môi trường trống | App chạy qua HTTPS; số lượng chứng từ, tồn, tiền và quyền sau restore khớp; không cần bí mật nằm trong mã nguồn |
| TC-58 | C / P0 | FR-17, FR-21; NFR-08 | Chạy D-01/D-02/D-03 từ bộ demo sạch; rà soát tài khoản demo, log và hướng dẫn | Dữ liệu tái tạo đúng, có bằng chứng gắn phiên bản; dữ liệu là giả lập, sandbox/mô phỏng được ghi nhãn; không tuyên bố có quán thật dùng |

## 7. Ghi nhận kết quả khi có ứng dụng

Mỗi lần chạy lưu: ID ca, phiên bản mã nguồn, môi trường, dữ liệu đầu vào, ngày giờ, người chạy, PASS/FAIL/CHƯA KIỂM TRA và bằng chứng. Bằng chứng có thể là log kiểm thử, ảnh/video, truy vấn đối chiếu hoặc mã chứng từ; che bí mật và dữ liệu nhạy cảm.

- PASS: đã chạy thực tế và đúng tất cả kết quả mong đợi.
- FAIL: chạy nhưng kết quả sai; nêu lỗi và mức ảnh hưởng.
- CHƯA KIỂM TRA: chưa chạy/thiếu môi trường/dịch vụ; không chuyển thành PASS vì build thành công.

Khi có tích hợp sandbox thật, ca tích hợp phải chạy với sandbox đó. Bộ giả lập chỉ chứng minh logic nội bộ và được ghi riêng. Ca không thể chạy do nhà cung cấp không hỗ trợ phải được công bố giới hạn, không đánh dấu PASS tích hợp.
