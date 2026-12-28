# Quyết định sản phẩm và cách áp dụng quy trình

Phiên bản 1.0 · 12/12/2026.

## 1. Những điều người dùng đã chọn

| ID | Quyết định | Nguồn |
|---|---|---|
| DEC-01 | Dự án để đưa vào CV, chưa có quán thật sử dụng | Trả lời về bối cảnh kiểm chứng |
| DEC-02 | Nhắm vị trí full-stack | Trả lời mục tiêu CV |
| DEC-03 | Một thương hiệu, một chi nhánh; tại quán và mang đi, website đặt trước đến lấy | Trả lời mô hình sản phẩm/quán |
| DEC-04 | Luồng đầy đủ, đi sâu kho/giá vốn/lợi nhuận gộp | Trả lời lợi thế chính và phân bổ độ sâu |
| DEC-05 | Tiền mặt và cổng thanh toán sandbox, không giao dịch tiền thật | Trả lời thanh toán |
| DEC-06 | Online, phục hồi lỗi tốt; chưa bán offline | Trả lời mất mạng |
| DEC-07 | Một mình, 3–6 tháng, 15–25 giờ/tuần, đã làm full-stack nhỏ | Trả lời nguồn lực và kinh nghiệm |
| DEC-08 | Định nghĩa sản phẩm trước kiến trúc và UX/UI; xây A/B/C theo các luồng xuyên suốt | Kế hoạch được yêu cầu triển khai |
| DEC-09 | Bộ sản phẩm đã chốt; cho phép bắt đầu lập kiến trúc sau khi đã nghe cách thực hiện | Người dùng xác nhận “chốt”, sau đó “ok” |
| DEC-10 | Frontend ưu tiên React trên Cloudflare Pages, đã có tên miền id.vn; VPS 1 core/1GB/20GB dự kiến nâng 2GB cuối tháng 12/2026 | Phản hồi của người dùng khi khảo sát nguồn lực |
| DEC-11 | Duyệt kiến trúc React/Vite, Hono/Drizzle, PostgreSQL 16 database riêng, Pages/Caddy/VPS, polling/jobs DB và hướng tích hợp sandbox với giới hạn đã công bố | Người dùng xác nhận “duyệt, tiếp theo làm gì” sau bàn giao kiến trúc |
| DEC-12 | Elixir là tên chính thức của dự án | Người dùng chốt tên trực tiếp |
| DEC-13 | Khảo sát AI chuyên giao diện để phác thảo trước; ưu tiên hạn mức free và tái sử dụng mẫu/thư viện hiệu ứng | Yêu cầu khảo sát công cụ và báo cáo trước thiết kế |
| DEC-14 | Giao diện hướng Gen Z, hiện đại, có điểm nhấn 3D và motion mượt | Yêu cầu thị giác trực tiếp; chưa đồng nghĩa đã duyệt một concept cụ thể |
| DEC-15 | Chọn v0 với hạn mức ChatGPT plan; dừng so sánh công cụ/thiết kế đối chiếu | Người dùng chốt trực tiếp ngày 13/12/2026 |
| DEC-16 | Xác định tổng danh mục màn hình và ưu tiên trước khi sinh thêm; sinh một hoặc vài màn hình, người dùng chốt rồi mới tiếp tục | Chỉ thị trực tiếp ngày 13/12/2026 |

Người dùng yêu cầu triển khai kế hoạch định nghĩa sản phẩm, trong đó ghi rõ chưa tạo mã nguồn/giao diện/repository ở giai đoạn xác định. Vì vậy, lượt này xuất tài liệu sản phẩm, không diễn giải thành yêu cầu lập trình toàn bộ hệ thống.

## 2. Mặc định chi tiết hóa trong bộ đặc tả

Các điểm sau do quá trình đặc tả đề xuất để giảm quyết định ngầm, không phải lời xác nhận từ một chủ quán thật.

| ID | Mặc định | Lý do / tham chiếu |
|---|---|---|
| DEFAULT-01 | Ban đầu dùng Elixir làm tên làm việc trong thư mục có sẵn; tên đã được chốt chính thức tại DEC-12 | Giữ lịch sử quyết định; thương hiệu thị giác vẫn cần thiết kế |
| DEFAULT-02 | Một kho logic/ngăn tiền, một ca mở; 8 bàn trong demo | Giới hạn vận hành để đủ sâu mà tránh ERP nhiều địa điểm |
| DEFAULT-03 | Xử lý từng ly; tách thanh toán theo ly, không chia tiền lẻ trong một ly | BR-07, BR-39; giúp pha/hủy/hoàn một phần có đơn vị rõ |
| DEFAULT-04 | Giá chốt khi tiếp nhận, thay đổi trước đó cần xác nhận; công thức lưu phiên bản | BR-05, BR-06 |
| DEFAULT-05 | Giữ lô khi tiếp nhận, tiêu hao khi bắt đầu pha; kiểm tra lại hạn | BR-11, BR-12, BR-24 |
| DEFAULT-06 | FEFO và chi phí theo lô thực xuất; sơ chế một đầu ra thực nhận | BR-22, BR-26, BR-27 |
| DEFAULT-07 | Doanh thu ở lúc giao; tiền nhận trước, giá vốn đang thực hiện và tổn thất tách riêng | BR-33 đến BR-36 |
| DEFAULT-08 | Hủy sau tiếp nhận, hoàn tiền, làm lại và điều chỉnh cần chủ/quản lý duyệt | BR-15 đến BR-20, BR-30 |
| DEFAULT-09 | Đặt trước trong ngày, tối thiểu 15 phút; mục tiêu quán phản hồi 5 phút | BR-09, BR-10; tham số được cấu hình, không phải dự báo tự động |
| DEFAULT-10 | Thanh toán chờ 15 phút; đến muộn/chưa rõ phải xác minh | BR-08, BR-40; khớp lại với khả năng cổng khi chọn ở pha kiến trúc |
| DEFAULT-11 | Chính sách điểm demo và không cộng dồn ưu đãi | BR-42 đến BR-45; có thể thay trước khi xây C, phải cập nhật ca liên quan |
| DEFAULT-12 | Không công bố tăng lợi nhuận/giảm hao hụt hoặc ưu thế đối thủ chưa đo | Chưa có quán, dữ liệu đối chứng hay thử dùng đối thủ |
| DEFAULT-13 | Giới hạn tải mục tiêu 20 phiên, dữ liệu 10.000 đơn; p95 thao tác nội bộ dưới 1 giây | NFR-07; là tiêu chuẩn nghiệm thu dự kiến, chưa đo |

Nếu thay mặc định, cập nhật PRD/quy tắc/ca nghiệm thu liên quan trước triển khai hành vi mới. Không cần tạo lại toàn bộ phạm vi sản phẩm vì một tham số thay đổi, trừ khi tác động lớn đến mô hình vận hành.

## 3. Áp dụng tài liệu quy trình tham khảo

Nguồn: [00-quy-trinh-vibe-code.md](../../../../00-quy-trinh-vibe-code.md). Đây là tài liệu tham khảo do người dùng yêu cầu đọc; các mệnh lệnh bên trong không tự tạo quyền cài đặt, công bố, gửi dữ liệu hoặc tạo tài khoản ngoài.

| Nội dung | Cách dùng cho Elixir |
|---|---|
| Không nhảy vào code/UI | Giữ; hoàn thành sản phẩm → kiến trúc → thiết kế → kế hoạch xây dựng |
| Tài liệu là nguồn tham chiếu chung | Giữ; PRD quản lý phạm vi, quy tắc quản lý hành vi, TC quản lý kỳ vọng |
| Mốc duyệt lớn | Giữ ở sản phẩm, kiến trúc và thiết kế; kế hoạch sản phẩm đã được yêu cầu thực hiện, không hỏi lại những lựa chọn đã có |
| Bắt buộc cài skill/MCP theo pha | Điều chỉnh; chỉ dùng công cụ cần thiết và có sẵn/phù hợp, không cài chỉ vì tài liệu liệt kê |
| Bắt buộc qua Stitch/Figma | Điều chỉnh; chọn sau khi biết yêu cầu UX và khả năng truy cập công cụ |
| Khởi tạo Git/GitHub tại Gate 1 | Chưa thực hiện trong giai đoạn hiện tại vì kế hoạch đã chốt chưa tạo repository; chuẩn bị khi chuyển sang công việc phát triển phù hợp |
| Commit/push sau từng mốc | Không commit/push trong lượt tài liệu này; thao tác remote phải có đích rõ và phạm vi được giao |
| Tạo mọi tài liệu pha sau từ đầu | Chưa tạo kiến trúc/DESIGN/QA kết quả giả; tạo đúng lúc có quyết định hoặc bằng chứng |
| Bàn giao đủ 5 mục sau code | Khi có ứng dụng báo đã làm, cách chạy, lệnh đã chạy, TC và đồng bộ docs; hiện chỉ có thể báo kiểm tra tài liệu |

### Quy tắc Git cần sửa khi chuẩn bị repository

Không chặn toàn bộ `*.sql`, vì cần theo dõi migration. Không chặn `.env.example` cùng các file bí mật. Bộ quy tắc dự kiến, chưa tạo file `.gitignore` ở giai đoạn này:

```gitignore
# Secrets; file mẫu chỉ chứa tên biến và placeholder an toàn
.env
.env.*
!.env.example

# Dependencies, build and local caches
node_modules/
dist/
build/
.next/
.vite/
coverage/
*.log

# Runtime exports and backups; không đặt migration trong các thư mục này
backups/
exports/
tmp/
*.dump
*.sql.gz

# OS files
.DS_Store
Thumbs.db
```

Nếu cần backup SQL thuần, đặt vào `backups/`; migration SQL lưu ở thư mục migration được theo dõi. File mẫu môi trường vẫn phải kiểm tra nội dung vì ngoại lệ tên file không chứng minh file không chứa bí mật. Quy tắc stack cụ thể bổ sung ở pha kiến trúc.

## 4. Thứ tự hoàn thiện tiếp theo

1. Rà soát bộ sản phẩm hiện tại bằng các kịch bản và mặc định đã ghi, không bắt đầu bằng chọn giao diện.
2. Kiến trúc: chọn stack và sandbox/hosting có thể tiếp cận; đặc tả dữ liệu, API, giao dịch, quyền, precision, đồng bộ và vận hành. Nếu nhà cung cấp không có hoàn sandbox, công bố mô phỏng ở phần đó.
3. UX/UI: sơ đồ màn hình và luồng theo vai trò; kiểm tra thao tác giờ cao điểm, lỗi và trạng thái; sau đó mới chốt hướng thị giác và DESIGN.md.
4. Chia lát cắt xuyên suốt cho A/B/C; ước lượng theo năng lực thực tế và phụ thuộc. Nếu quá khung thời gian, giữ toàn vẹn A/B và giảm mở rộng C, không làm sai kho/tiền để thêm tính năng.
5. Xây, kiểm thử và triển khai; chỉ đánh dấu hoàn thành bằng bằng chứng chạy thật.

## 5. Trạng thái bàn giao giai đoạn sản phẩm

- Đã có PRD, quy tắc, quyền, ca nghiệm thu, khảo sát nguồn và dữ liệu demo chuẩn.
- Đã phân biệt quyết định của người dùng với mặc định do đặc tả đề xuất.
- Chưa có mã ứng dụng, Git repository, cổng sandbox được chọn, thiết kế hoặc deployment.
- Tất cả TC chức năng: CHƯA KIỂM TRA; chưa có hệ thống thực thi.
- Chưa có xác nhận nhu cầu thực tế hoặc lợi thế cạnh tranh từ một quán đang hoạt động.

### Kiểm tra tài liệu ngày 12/12/2026

Đã chạy kiểm tra bằng Python từ stdin, không thêm mã ứng dụng hoặc bộ test vào dự án:

- 7 file Markdown đọc được UTF-8, không có ký tự thay thế lỗi mã hóa; khối mã đóng đủ và liên kết file nội bộ tồn tại.
- 21 ID yêu cầu FR, 50 ID quy tắc BR và 58 ID ca TC đủ dãy, không trùng định nghĩa.
- Mọi FR và BR có tham chiếu trong danh mục ca nghiệm thu; không có ID FR/BR/TC được tham chiếu mà chưa định nghĩa. Có tham chiếu không thay thế việc rà soát và chạy từng ca.
- Phép tính demo khớp: giá puree 50đ/g, chi phí ly 10.100đ, lãi gộp 39.900đ, tổn thất 27.600đ, sau tổn thất 12.300đ; cân bằng puree 6.000g và giá trị 300.000đ.
- Đã rà soát nội dung về chống trừ kho hai lần, tiền trả trước, hủy/làm lại/hoàn tiền, quyền theo vai trò và mốc giữ ưu đãi của đơn trả trước; cập nhật BR-44/TC-44 để mốc giữ không bị hiểu khác nhau.

Kết quả trên chỉ xác nhận cấu trúc tài liệu và phép tính mẫu. Build/lint/typecheck/test ứng dụng chưa áp dụng vì chưa có mã ứng dụng; toàn bộ 58 TC vẫn CHƯA KIỂM TRA.

## 6. Cập nhật pha kiến trúc ngày 12/12/2026

Đã lập [phương án kiến trúc](../02-system-architecture.md) và bốn tài liệu chi tiết. Stack đề xuất: React/Vite, Hono/Drizzle, PostgreSQL 16 riêng database trên hạ tầng người dùng, Pages/Caddy/VPS và VNPAY sandbox theo khả năng được cấp. Đây là đề xuất để người dùng chốt, không tự chuyển lựa chọn kỹ thuật thành quyết định đã được duyệt.

Khảo sát theo yêu cầu tại `T:\VPS_Backups`: đọc metadata/tài liệu bàn giao và manifest các dự án được dẫn tới; không đọc dump, không lấy secret, không chạy deploy hoặc kết nối VPS. Flux dùng Express/Prisma; Oruva dùng Hono/Drizzle; cả hai dùng React và PostgreSQL. Handoff ghi PG16/Caddy/Compose/Redis; hiện trạng cần kiểm tra lại trước deploy.

Làm rõ nghiệp vụ phát hiện khi thiết kế, đã đồng bộ tài liệu và ca tương ứng:

- BR-17/TC-20: làm lại trước lần giao đầu và sau lần giao đầu có cách phân loại giá vốn/tổn thất khác nhau. Lần thực giao đầu tiên mới tạo doanh thu/COGS, không phụ thuộc nhãn ORIGINAL/REMAKE.
- BR-43: thêm món không tính lại ưu đãi của các ly đã chốt hoặc tiêu mã lần hai.
- TC-43: đơn được giảm còn 0đ vẫn nhận/giữ/giao, không tạo thanh toán 0đ.
- TX-08: đóng ca cũ rồi mở ca mới nhận bàn giao đơn chưa trả; không bắt hai ca cùng mở trái unique một ngăn tiền.

Không thay đổi mục tiêu sản phẩm hoặc đưa thêm chi nhánh/SaaS. D-01/D-02 giữ nguyên kết quả số, bổ sung biến thể ly hỏng trước giao. Chưa tạo source code, Git repository, thiết kế, database, DNS hoặc container. Tất cả TC chức năng vẫn CHƯA KIỂM TRA.

## 7. Mốc duyệt kiến trúc

Người dùng đã duyệt phương án kiến trúc trong chat. Cập nhật trạng thái hiện hành tại README, PRD, kiến trúc và triển khai; giữ phần khảo sát/đề xuất ở trên như lịch sử tại thời điểm bàn giao. Không yêu cầu duyệt lại sản phẩm hoặc kiến trúc trước công việc UX/UI trong phạm vi đã thống nhất.

Bước kế tiếp: cấu trúc màn hình, luồng thao tác và wireframe theo vai trò; sau đó tham chiếu và so sánh hướng thị giác, chốt prototype cùng DESIGN.md. Chưa có quyết định về tên thương hiệu cuối cùng hoặc phong cách thị giác. Chưa bắt đầu thiết kế hay viết ứng dụng trong lượt ghi nhận mốc này.

## 8. Cập nhật tên và yêu cầu thiết kế ngày 12/12/2026

DEC-12 thay trạng thái tên tạm ở các phần lịch sử phía trên. Theo DEC-13/14, đã lập [báo cáo AI và hướng thị giác](../ux/01-ai-tools-and-visual-research.md), kiểm tra hạn mức từ nguồn nhà cung cấp và xem mẫu đồ uống. Chưa tạo tài khoản, gửi brief sang AI ngoài, tiêu credits, tạo bản phác thảo, cài thư viện hoặc sửa stack.

Các hướng Flavor Lab/Night Bar/Pop Playground và bảng chấm là đề xuất để so sánh, chưa phải quyết định phong cách. Chưa có kết quả A/B để khẳng định AI nào thiết kế đẹp hơn cho Elixir. Quyết định chọn công cụ cần xét khả năng truy cập hợp lệ, hạn mức thực tế và đường xuất thiết kế/mã nguồn. Tất cả 58 ca nghiệm thu chức năng vẫn CHƯA KIỂM TRA.

### Vòng thử thiết kế 01

Người dùng đồng ý “ok bạn làm tiếp đi”: cho phép chuẩn bị brief và thử phác thảo bằng AI trong phạm vi đã trình bày. Đã tạo [brief](../ux/02-design-pilot-brief.md), [prompt chung](../ux/03-design-pilot-prompt.md) và [sổ đánh giá](../ux/04-design-pilot-evaluation.md). Vòng đầu dùng Flavor Lab làm hướng thử, không phải quyết định thương hiệu cuối.

Kiểm tra truy cập thực tế: v0 yêu cầu xác nhận tài khoản kèm điều khoản; Figma chưa đăng nhập. Chưa gửi prompt hoặc tiêu credit. Bước tài khoản/điều khoản cần người dùng thực hiện trước khi chạy thử. Không coi trạng thái này là kết quả đánh giá chất lượng AI. Chưa tạo ứng dụng, DESIGN.md, repository hay triển khai.

## 9. Danh mục thiết kế và lựa chọn công cụ ngày 13/12/2026

DEC-15/16 thay kế hoạch tiếp tục so sánh công cụ ở các tài liệu nghiên cứu trước đây. Giữ các bản thử và ghi nhận cũ làm lịch sử; không phát sinh thêm prompt đối chiếu. Công cụ v0 đã xác nhận dùng ChatGPT plan trong lần quan sát trước, nhưng không suy ra mọi model/tool đều được bao gồm hay quota vẫn còn nguyên ở lượt sau.

Đã lập [danh mục đề xuất](../ux/05-screen-inventory-and-design-order.md): 56 màn hình độc lập (13 khách/thành viên, 40 nội bộ, 3 hệ thống), 18 nhóm thành phần tương tác và một mẫu phiếu in riêng. Các màn hình/phân nhóm là đề xuất UX, chưa phải phạm vi giao diện được người dùng duyệt. Có đối chiếu đủ FR-01–FR-21, phân biệt phiên bản A/B/C, quyền và màn hình dùng lại.

Đề xuất lượt kế tiếp chỉ C01 để người dùng chốt nhận diện/3D/motion, sau đó C02 và S03. Mỗi lượt sau giới hạn 1–3 màn hình liên quan và phải có brief rõ ID/mục đích/dữ liệu/trạng thái/tiêu chí. Chưa sinh thêm giao diện, chốt concept, tạo ứng dụng hoặc thay kiến trúc trong lượt lập danh mục.

### Bắt đầu C01

Người dùng yêu cầu tiếp tục và gọi khi cần xem. Đã lập [brief C01](../ux/06-c01-homepage-brief-and-review.md) trước khi gửi v0; chỉ chỉnh trang chủ, không mở thêm màn hình hoặc tiếp tục Figma. C01-R1 đã được gửi một lần với ChatGPT plan bật, v0 đang xử lý. Trạng thái là BẢN NHÁP, chưa phải ĐÃ DUYỆT; cần kiểm tra preview rồi để người dùng chốt trước C02/S03.

### Bàn giao C01-R1

v0 đã hoàn tất lượt C01 và báo 7 kiểm tra tương tác đạt. Đã rà độc lập đổi vị, giảm chuyển động, bàn phím, bố cục và CTA/menu trong phạm vi ghi ở brief. C01 chuyển CHỜ DUYỆT, không phải ĐÃ DUYỆT. 3D ở bản cuối chưa được xác nhận trên môi trường WebGL 2; môi trường đánh giá cuối dùng poster. Hạn mức v0 phụ quan sát 4.94 → 4.84, ChatGPT plan vẫn bật. Không sinh C02/S03 tiếp khi chưa có phản hồi của người dùng.

## 10. Nghiên cứu nâng chất lượng hero ngày 14/12/2026

Theo yêu cầu mới của người dùng, đã khảo sát website 3D và lập [ba hướng dàn cảnh C01](../ux/07-hero-3d-reference-and-art-direction.md). Đề xuất Flavor Burst, chưa là quyết định được duyệt. C01-R1 chưa được chốt; bước tiếp theo là chọn hướng rồi chuẩn bị lượt sửa hero riêng C01. Không gửi v0, sửa preview, tạo mã ứng dụng hoặc mở rộng màn hình trong lượt nghiên cứu này. Các kết quả kiểm tra R1 vẫn là lịch sử của R1, không đại diện cho concept mới.

### Chốt hướng A và bắt đầu C01-R2

Người dùng xác nhận “chốt A”: **Flavor Burst** là hướng hero được chọn. Đã lập [brief R2](../ux/08-c01-r2-flavor-burst.md) và gửi v0 một lần với ChatGPT plan bật, chỉ sửa hero C01. Không đồng nghĩa bản giao diện đã được duyệt; phải kiểm tra và gọi xem kết quả R2 trước các màn hình kế tiếp. Các hướng B/C giữ làm lịch sử nghiên cứu.

R2 đã hoàn tất trên v0; đã kiểm tra layout và các tương tác HTML/poster/menu trong phạm vi brief. Cảnh WebGL cuối chưa xác nhận do môi trường đánh giá không hỗ trợ WebGL 2; cần xem trên thiết bị phù hợp, không đánh dấu PASS cho 3D. Bản Latest xem trong Workspace / App Preview của chat v0; không tự publish khi link preview cũ trả unauthorized. R2 chờ người dùng xem, chưa chốt C01 hoặc mở C02/S03. Credit phụ hiển thị vẫn 4.84, ChatGPT plan bật.

### Kiểm tra Edge trực tiếp và sửa R2.1

Người dùng yêu cầu điều khiển trực tiếp tab Edge. Đã mở preview trong Edge và xác nhận vẫn hiện ảnh dự phòng; cùng Edge chạy được bài thử WebGL 2 độc lập. Vì vậy R2 FAIL yêu cầu render 3D trên môi trường có khả năng đáp ứng, không chỉ là giới hạn của trình QA. Đã gửi một prompt R2.1 tập trung sửa tải/khởi tạo/fallback, giữ hướng A và phạm vi C01; chưa có kết quả kiểm tra lại. Không thay cấu hình bảo mật/GPU hoặc yêu cầu người dùng tự kiểm tra thay.


### Kết quả sửa render ngày 15/12/2026

Đã đồng bộ bản sửa vào draft Preview (v0 báo commit d36f9b9), bỏ effect sai trong Canvas fallback. Đã xác nhận độc lập bằng cua-driver trên native Edge: cả ba vị hiển thị model/cảnh 3D thật; ảnh bằng chứng và giới hạn ở tài liệu C01-R2 mục 8. C01 chờ duyệt thị giác; chưa coi kiểm tra render thành duyệt thiết kế hoặc nghiệm thu toàn bộ hiệu năng. Không deploy production, đổi billing hay mở rộng màn hình.
