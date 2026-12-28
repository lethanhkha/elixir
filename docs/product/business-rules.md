# Quy tắc nghiệp vụ

Phiên bản 1.0 · 12/12/2026 · Chi tiết của [PRD](../01-product-prd.md).

Các quy tắc dưới đây là mặc định triển khai được ghi rõ để tránh người viết code tự quyết ngầm. Chúng chưa qua thử nghiệm thực địa. ID BR là định danh ổn định để liên kết ca nghiệm thu.

## 1. Thuật ngữ và đơn vị xử lý

| Thuật ngữ | Nghĩa trong dự án |
|---|---|
| Đơn | Một yêu cầu mua, kênh phục vụ, các ly/mặt hàng và nghĩa vụ thanh toán |
| Đơn vị món/ly | Đơn vị nhỏ nhất được pha, hủy, làm lại hoặc tách thanh toán; mua 3 ly tạo 3 đơn vị có thể tiến triển riêng |
| Lần pha | Một lần tiêu hao theo công thức cho một ly; làm lại tạo lần mới, không ghi đè lần đầu |
| Phiên bản công thức | Cấu hình nguyên liệu bất biến đã gắn với ly được tiếp nhận |
| Tồn trên sổ | Lượng đầu kỳ cộng/trừ chứng từ; không phải số đo vật lý tự động |
| Giữ kho | Lượng đã cam kết cho món nhưng chưa tiêu hao; vẫn thuộc tồn trên sổ |
| Khả dụng | Phần tồn sử dụng được, chưa bị giữ; loại trừ hết hạn/khóa sử dụng |
| Chứng từ | Bằng chứng nhập, xuất, sơ chế, hủy, kiểm kê, thu/hoàn tiền; không xóa sau ghi sổ |
| FEFO | Ưu tiên xuất lô hết hạn sớm nhất còn hợp lệ; lô không hạn dùng xếp sau các lô có hạn |

BR-01: Tiền bán hàng/thanh toán thể hiện bằng đồng VND nguyên. Giá vốn có thể có phần lẻ do chia giá lô; không làm tròn từng thành phần rồi cộng gây sai tổng. Quy tắc độ chính xác/làm tròn phải được chốt ở kiến trúc và áp dụng đồng nhất; tổng hiển thị có dòng sai số làm tròn nếu cần đối chiếu.

BR-02: Số lượng nhập, quy đổi, tồn và định lượng phải dương hoặc bằng không theo loại nghiệp vụ. Mỗi nguyên liệu có một đơn vị chuẩn: g, ml hoặc đơn vị đếm. Quy đổi kg↔g và l↔ml được cấu hình; không tự quy đổi g↔ml khi chưa có hệ số riêng được khai báo. Không nhận tỷ lệ bằng không/âm.

## 2. Menu, giá và công thức

BR-03: Mỗi món khai báo các tùy chọn được phép. Máy chủ xác nhận món đang bán, tổ hợp hợp lệ, số lượng và giá; không tin tổng tiền hoặc định lượng khách gửi lên. Ghi chú tự do không được tự thay đổi giá/công thức.

BR-04: Size có công thức riêng hoặc mức thay đổi định lượng rõ ràng; topping có định lượng và giá cộng. Mức đường tác động vào thành phần đường/syrup đã cấu hình. Ít đá không mặc nhiên làm tăng sữa/trà. Đồ đóng chai là hàng xuất theo đơn vị, không đi qua sơ chế giả.

BR-05: Khi gửi đơn, lưu báo giá và cấu hình khách đã xác nhận; khi tiếp nhận, chốt giá và phiên bản công thức. Nếu giá/tùy chọn thay đổi trước tiếp nhận, yêu cầu khách xác nhận lại hoặc từ chối đơn; không tự thu thêm. Với tiền trả trước, số tiền đã trả phải khớp số phải trả trước khi tiếp nhận.

BR-06: Sửa công thức hoặc giá tạo phiên bản hiệu lực mới, không thay dữ liệu ly đã nhận. Menu/nguyên liệu đã có giao dịch chỉ ngừng sử dụng, không xóa quan hệ lịch sử. Món chưa có công thức hợp lệ không được tiếp nhận để bán.

## 3. Vòng đời đơn và món

BR-07: Các vòng đời được theo dõi riêng, không dùng một trạng thái để suy ra mọi khía cạnh.

| Đối tượng | Luồng bình thường | Nhánh khác |
|---|---|---|
| Tiếp nhận đơn | Đã gửi → Đã tiếp nhận | Chờ thanh toán; từ chối; hủy; yêu cầu xác nhận lại |
| Mỗi ly | Chờ pha → Đang pha → Sẵn sàng → Đã giao | Hủy trước pha; hủy sau pha; lần làm lại gắn với ly gốc |
| Thanh toán | Chưa trả → Đang xử lý → Đã trả | Thất bại; hết thời gian; chờ xác minh; hoàn một phần/toàn phần |
| Hoàn tiền | Được duyệt → Đang xử lý → Thành công | Thất bại/chưa rõ, cần xác minh hoặc thử lại cùng yêu cầu |
| Phiên bàn | Trống → Đang phục vụ → Chờ kết toán → Đóng | Chỉ đóng khi mọi đơn đã xử lý và không còn số tiền cần thu/hoàn |

Một đơn hoàn tất phục vụ khi mọi ly đã giao hoặc đã hủy. Kết toán tài chính là điều kiện riêng; đơn đã giao có thể còn tiền phải thu. Không gọi đơn hoàn tất toàn bộ nếu còn ly chờ hoặc khoản hoàn tiền chưa xử lý.

BR-08: Đơn website/QR chưa tiếp nhận không đi vào hàng đợi pha và không giữ nguyên liệu. Đơn đặt trước chỉ được tiếp nhận khi máy chủ xác nhận sandbox đã trả. Mặc định phiên thanh toán sống 15 phút; giao dịch thành công đến muộn phải được xác minh và giải quyết, không bỏ qua chỉ vì giao diện đã hết giờ.

BR-09: Quán phản hồi đơn đã gửi/đã trả trong mục tiêu vận hành 5 phút. Đơn chờ lâu được cảnh báo, không tự biến thành đã tiếp nhận hoặc đã pha. Quản lý có thể từ chối và giải quyết tiền đã nhận. Không tự hoàn/hủy mù khi nhà cung cấp chưa cho kết quả rõ.

BR-10: Khách đặt giờ lấy cùng ngày, ít nhất 15 phút sau hiện tại và nằm trong giờ nhận đơn cấu hình. Quán được đề xuất giờ khác; cần khách chấp thuận, nếu không thì từ chối/hoàn tiền. Không giữ đơn đặt trước qua ngày trong bản này.

BR-11: Tiếp nhận là hành động tất cả-hoặc-không cho các ly mới trong lần tiếp nhận: kiểm tra tiền/giá/quyền và giữ đủ mọi nguyên liệu trong một giao dịch nhất quán. Thiếu bất kỳ thành phần nào thì không giữ dở dang. Hai người cùng tiếp nhận một đơn chỉ tạo một kết quả.

BR-12: Bắt đầu pha từng ly phải chuyển phần giữ tương ứng sang xuất tiêu hao đúng một lần; lệnh lặp trả về kết quả cũ. Không bắt đầu pha đơn chưa được tiếp nhận. Hai nhân viên cùng bấm không được tạo hai lần pha.

BR-13: Món đã pha không sửa cấu hình trực tiếp. Muốn đổi món phải hủy/làm lại hoặc thêm ly mới theo quyền; lưu lý do. Thêm ly vào đơn đang phục vụ là một lần tiếp nhận mới, không thay các ly đã chốt. Không thêm món vào đơn đã kết toán; tạo đơn mới gắn cùng phiên bàn nếu phiên còn mở.

BR-14: Pha chế được báo tạm hết món để ngăn nhận mới, nhưng không tự hủy đơn đã nhận. Các đơn đã giữ nguyên liệu vẫn cần được giải quyết. Hàng đợi mặc định theo thời điểm nhận; đơn hẹn lấy có nhãn giờ hẹn, quản lý được ưu tiên lại và có nhật ký.

## 4. Hủy, làm lại và hoàn tiền

BR-15: Khách gửi yêu cầu hủy, không tự duyệt thay nhân viên. Thu ngân xử lý hủy đơn chưa tiếp nhận; hủy ly đã tiếp nhận hoặc đã pha cần chủ/quản lý duyệt. Nếu hủy trước pha, giải phóng phần giữ; không tạo phiếu hoàn kho vì chưa tiêu hao.

BR-16: Hủy sau bắt đầu pha không trả nguyên liệu vào tồn. Nếu chưa giao, chi phí lần pha được phân loại tổn thất do hủy; nếu đã giao và hoàn tiền vì chất lượng, giá vốn món đã bán vẫn giữ, không cộng cùng lượng nguyên liệu vào tổn thất lần thứ hai.

BR-17: Làm lại do lỗi cần duyệt và lý do; tạo lần pha mới, dùng phiên bản công thức của ly gốc nếu nguyên liệu còn hợp lệ. Kiểm tra/giữ/tiêu hao thêm đúng một lần. Không thu thêm tiền hoặc điểm cho lần làm lại miễn phí. Nếu làm lại sau khi đã giao ly đầu, chi phí lần mới là tổn thất vận hành. Nếu ly đầu hỏng trước khi giao, chi phí lần hỏng chuyển thành tổn thất; lần thực sự được giao đầu tiên trở thành giá vốn ly bán. Không tính cùng chi phí vào cả giá vốn và tổn thất, không che hao hụt vào định lượng chuẩn.

BR-18: Hoàn tiền tối đa bằng tiền đã nhận trừ tổng đã hoàn thành và đang giữ chỗ cho yêu cầu hoàn khác. Đơn có thể hoàn từng ly hoặc toàn bộ; số hoàn từng ly theo giá sau giảm đã phân bổ cho ly đó. Chưa hỗ trợ hoàn một phần tùy ý trong một ly.

BR-19: Tiền mặt hoàn bởi ca đang mở, có phê duyệt và chi ra thực tế. Sandbox ưu tiên hoàn qua nhà cung cấp; nếu không có API hoàn thử nghiệm thì dùng bộ mô phỏng hoàn được ghi nhãn rõ, không gọi là API đã tích hợp. Yêu cầu hoàn thất bại/chưa rõ giữ dấu vết và trạng thái để xử lý tiếp.

BR-20: Hủy đơn đã trả chỉ đóng khi tiền cần hoàn đã hoàn thành hoặc có tình trạng ngoại lệ rõ cho quản lý. Không đánh dấu hoàn tiền thành công chỉ dựa vào nút bấm hoặc trang chuyển hướng của khách.

## 5. Lô, giữ kho và hạn dùng

BR-21: Nhập hàng có nhà cung cấp hoặc nguồn nhập ban đầu, chứng từ, ngày nhận, nguyên liệu, số lượng thực nhận, tổng giá nhập và lô. Giá lô lấy từ giá thực nhập; chưa phân bổ vận chuyển/thuế đầu vào. Giá bán demo là giá cuối khách trả, chưa tách nghiệp vụ thuế.

BR-22: Chỉ lô khả dụng được giữ/xuất. FEFO theo thời điểm hết hạn; hòa thì theo thời điểm nhập rồi mã lô. Có thể chia một thành phần qua nhiều lô; lưu lượng và chi phí mỗi lô. Không cho âm tồn hoặc quản lý bỏ qua kiểm tra tồn.

BR-23: Nguyên liệu dễ hỏng/bán thành phẩm cần thời điểm hết hạn. Khi nhập hạn dạng ngày, coi hết ngày đó theo giờ Việt Nam; khi hệ thống nhận thời điểm cụ thể thì dùng đúng thời điểm. Hạn dùng là dữ liệu cấu hình demo, không phải khuyến nghị bảo quản thực phẩm.

BR-24: Giữ theo lô khi tiếp nhận. Bắt đầu pha phải kiểm tra lại hạn và khóa sử dụng. Nếu lô hết hạn/bị khóa, thử phân bổ lại sang lô hợp lệ trong cùng giao dịch; không đủ thì chặn pha và báo quản lý. Giá vốn dùng lô thực xuất khi bắt đầu pha, không phải ước tính lúc giữ.

BR-25: Hết hạn tự loại khỏi khả dụng nhưng chưa tự xóa số lượng trên sổ. Cần phiếu hủy để ghi giảm và ghi tổn thất. Không cho hủy/điều chỉnh làm thiếu phần đang giữ; trước tiên giải quyết hoặc tái phân bổ các cam kết liên quan.

## 6. Sơ chế, hủy nguyên liệu và kiểm kê

BR-26: Một mẻ sơ chế trong bản này có nhiều đầu vào nhưng một bán thành phẩm đầu ra; chưa phân bổ giá trị cho nhiều đồng sản phẩm. Ghi lượng thực xuất, lượng thực thu và tỷ lệ thu hồi; không lấy lượng đầu ra lý thuyết làm tồn thực tế.

BR-27: Giá trị nguyên liệu đầu vào được chuyển vào lô bán thành phẩm. Tỷ lệ thu hồi thấp làm tăng đơn giá đầu ra; phần vỏ/hạt/hao hụt thường lệ không đồng thời ghi thêm cùng chi phí vào tổn thất. Một mẻ hỏng hoàn toàn không có đầu ra ghi thành tổn thất toàn bộ đầu vào, không chia cho số lượng bằng không.

BR-28: Bán ly dùng bán thành phẩm thì chỉ tiêu hao bán thành phẩm và những thành phần trực tiếp khác. Giá vốn có thể truy ngược từ lô bán thành phẩm về đầu vào, nhưng không xuất lại nguyên liệu gốc khi bán ly.

BR-29: Phiếu hủy ghi lô, số lượng, lý do, người đề nghị/duyệt và chi phí. Không cho hủy lại lượng đã xuất pha/sơ chế. Làm đổ một ly đã pha được ghi vào lần pha đó, không trừ thêm cùng nguyên liệu bằng phiếu hủy kho.

BR-30: Kiểm kê theo lô trong một thời điểm chốt. Mặc định khóa các lô đang kiểm trong thời gian ngắn, yêu cầu không còn giữ kho trên các lô đó; không đồng thời cho bán/sơ chế rồi so với số đếm cũ. Ghi số trên sổ, số đếm và chênh lệch; quản lý duyệt trước ghi điều chỉnh.

BR-31: Thiếu kiểm kê được ghi thành tổn thất chưa rõ nguyên nhân; thừa là điều chỉnh tăng, không phải doanh thu. Giá trị tăng dùng đơn giá lịch sử của lô nếu có; không xác định được thì chặn duyệt để khai báo cơ sở giá. Không tự kết luận trộm cắp hoặc nhân viên gây lỗi.

BR-32: Chứng từ đã ghi sổ không sửa/xóa trực tiếp. Lập chứng từ đảo hoặc điều chỉnh có tham chiếu, lý do và quyền duyệt; không đảo nhập/sơ chế làm mất lượng đã dùng ở chứng từ sau. Trường hợp đã có tiêu hao phải dùng quy trình điều chỉnh tương ứng, không viết lại lịch sử.

## 7. Tiền, ca và doanh thu

BR-33: Tiền thanh toán và doanh thu là hai luồng. Trả trước nhưng chưa giao là tiền nhận trước; không tính doanh thu bán hàng chỉ vì sandbox báo thành công. Doanh thu ghi khi bàn giao ly, theo giá sau giảm; có thể có tiền còn phải thu đối với tại bàn.

BR-34: Giá vốn chuẩn ghi cho lần pha tạo ra ly được giao, ở thời điểm giao để đối ứng doanh thu; tiêu hao đã bắt đầu nhưng chưa giao hiện ở mục đang thực hiện. Lần làm lại miễn phí và hủy trước giao là tổn thất riêng, chỉ phân loại một lần. Không tính chi phí vừa vào giá vốn vừa vào tổn thất.

BR-35: Chỉ số và đối chiếu:

| Chỉ số | Cách tính |
|---|---|
| Doanh thu gộp | Giá bán trước ưu đãi của các ly đã giao trong kỳ |
| Doanh thu thuần | Doanh thu gộp − ưu đãi phân bổ − hoàn tiền liên quan doanh thu đã ghi nhận |
| Giá vốn hàng bán | Chi phí lần pha chuẩn của các ly đã giao, giữ nguyên khi hoàn tiền sau giao |
| Lợi nhuận gộp | Doanh thu thuần − giá vốn hàng bán |
| Tổn thất nguyên liệu | Hủy kho + hủy sau pha trước giao + lần làm lại miễn phí + thiếu kiểm kê, không đếm trùng |
| Sau tổn thất đã ghi nhận | Lợi nhuận gộp − tổn thất; không gọi là lợi nhuận ròng |
| Tồn cuối | Tồn đầu + nhập/đầu ra sơ chế/điều chỉnh tăng − xuất pha/đầu vào sơ chế/hủy/điều chỉnh giảm |
| Khả dụng | Phần tồn còn dùng được − lượng đang giữ trên phần tồn đó |

BR-36: Báo cáo theo thời điểm sự kiện ở giờ Việt Nam. Hoàn tiền sau giao ghi giảm doanh thu tại thời điểm hoàn thành hoàn tiền và liên kết giao dịch gốc; không âm thầm viết lại kỳ cũ. Hoàn khoản trả trước cho đơn chưa giao là trả tiền nhận trước, không tạo doanh thu âm. Có thể lọc theo đơn gốc để đối chiếu toàn vòng đời.

BR-37: Mỗi ngăn tiền logic chỉ có một ca mở. Ghi tiền đầu ca; các thu ngân được phân công dùng chung ca. Mọi thu/chi tiền mặt gắn với ca và người thao tác. Số tiền dự kiến cuối ca = đầu ca + tiền mặt thực thu ròng − hoàn tiền mặt + thu khác − chi khác. Tiền khách đưa và tiền thừa được lưu, nhưng chỉ số thực thu ròng đi vào công thức.

BR-38: Tiền sandbox không cộng vào ngăn kéo. Đóng ca phải khai báo tiền thực đếm, chênh lệch và lý do nếu lệch; quản lý xác nhận. Không nhận thu/hoàn tiền mặt vào ca đóng. Đơn tại bàn chưa thanh toán được bàn giao sang ca kế tiếp có người nhận, không bị tự đánh dấu đã trả.

BR-39: Mỗi lần thanh toán chỉ có một phương thức. C cho tách theo các ly còn phải thu, không tách một phần tiền của một ly. Tổng các phần trả không vượt số phải thu; thử trả cùng ly đồng thời phải có một kết quả hợp lệ. Không áp dụng lại giảm giá mỗi lần tách.

BR-40: Thông báo từ nhà cung cấp được kiểm tra tính xác thực, giao dịch, số tiền, loại tiền và trạng thái theo hợp đồng ở pha kiến trúc. Thông báo lặp không tạo thêm thu tiền. Kết quả lệch tiền hoặc không rõ chuyển ngoại lệ; không tự chấp nhận, không yêu cầu khách trả lần hai khi chưa xác minh lần trước.

## 8. Thành viên và ưu đãi

BR-41: Thành viên tự nguyện. Đơn khách vãng lai không công khai chỉ vì biết số điện thoại; nhận lại lịch sử cần chứng minh quyền sở hữu theo cơ chế xác thực chốt ở kiến trúc. Đặt lại tạo giỏ theo menu/giá hiện tại và yêu cầu xác nhận, không dùng giá lịch sử như giá bán mới.

BR-42: Mặc định demo: mỗi 10.000đ tiền mua đủ điều kiện sau ưu đãi cho 1 điểm, làm tròn xuống trên tổng đơn đã hoàn tất giao và thanh toán; 1 điểm đổi 1.000đ giảm, tối đa 20% giá trị đơn trước đổi điểm. Không quy đổi thành tiền mặt. Chính sách có phiên bản, không sửa hồi tố.

BR-43: Chỉ chọn một trong ba: mã khuyến mãi, đổi điểm hoặc giảm thủ công có duyệt. Giảm giá không âm tiền phải trả. Phân bổ ưu đãi theo giá từng ly, xử lý phần dư làm tròn theo thứ tự ly ổn định; tổng phân bổ phải bằng ưu đãi của đơn. Ưu đãi chốt ở đợt tiếp nhận đầu; thêm món sau đó không tính lại giá ly cũ và không dùng mã/điểm thêm lần hai cho cùng đơn.

BR-44: Mã có thời hạn, mức tối thiểu, giới hạn tổng lượt và tùy chọn giới hạn mỗi thành viên. Mã giới hạn theo người phải yêu cầu đăng nhập. Đơn trả trước giữ lượt/điểm khi xác nhận báo giá để bắt đầu thanh toán; các kênh khác giữ khi tiếp nhận. Phần giữ gắn với cùng đơn để lần tiếp nhận không giữ thêm lần hai. Đơn trả trước giữ quyền lợi đến khi kết quả thanh toán và tiếp nhận được giải quyết. Tiếp nhận thất bại/hủy trước sử dụng giải phóng phần giữ; giao dịch không rõ chưa giải phóng mù.

BR-45: Điểm tích chỉ ghi một lần khi mọi ly của đơn đã giao/hủy và phần phải trả đã trả đủ. Khi hoàn từng ly, tính lại quyền lợi trên phần mua còn lại; trả lại điểm đã đổi phân bổ cho ly hoàn và đảo điểm đã tích thừa. Có thể tạo số dư điểm âm nếu điểm đã được dùng; chặn đổi thêm đến khi đủ số dư. Không xóa lịch sử điểm.

## 9. Bàn, quyền và phục hồi kết nối

BR-46: QR công khai chỉ định danh bàn và mở luồng gọi món; không chứa quyền quản trị hoặc quyền đọc các đơn ở phiên trước. Đơn mới được quán tiếp nhận để hạn chế gọi giả. Phiên bàn mới tách khỏi phiên cũ dù cùng mã QR.

BR-47: Chỉ chuyển toàn bộ phiên đang phục vụ sang bàn trống; không gộp hai bàn có phiên hoạt động trong bản này. Sửa vị trí không tạo lại đơn/giữ kho/thu tiền. Khách tiếp tục xem đơn của mình, không được đọc đơn của khách khác qua chuyển bàn.

BR-48: Quyền được kiểm tra tại máy chủ theo hành động và đối tượng. Khóa tài khoản/thu hồi vai trò phải có hiệu lực với yêu cầu tiếp theo sau khi máy chủ ghi nhận; không chỉ ẩn nút. Không trả giá vốn rồi mong frontend tự giấu. Nhật ký ghi người, hành động, đối tượng, thời gian, lý do và liên kết chứng từ; không ghi bí mật.

BR-49: Giỏ được giữ trên thiết bị; không lưu thông tin thanh toán nhạy cảm vào giỏ. Mất mạng hiển thị trạng thái rõ. Khi kết quả gửi đơn/tiền chưa rõ, dùng cùng định danh yêu cầu để tra cứu/thử lại an toàn. Không đổi sang định danh mới chỉ để vượt lỗi.

BR-50: Sau reconnect/reload, trạng thái máy chủ là nguồn xác nhận. Cập nhật menu/tồn/giá trước khi xác nhận lại giỏ. Các thay đổi từ thiết bị khác có thể làm yêu cầu hiện tại không còn hợp lệ; hiển thị nguyên nhân, không ghi đè im lặng.
