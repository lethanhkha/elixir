# Elixir — Sổ vòng thử thiết kế 01

Ngày: 12/12/2026 · Brief: [02](02-design-pilot-brief.md) · Prompt: [03](03-design-pilot-prompt.md).

> Cập nhật 13/12/2026: dừng so sánh theo quyết định của người dùng. Các trạng thái và bảng dưới đây là lịch sử vòng thử, không phải yêu cầu tiếp tục tác vụ Figma. Chỉ v0 được chọn cho công việc tiếp theo theo [danh mục màn hình](05-screen-inventory-and-design-order.md); chưa sinh thêm UI trong lượt lập danh mục.

## 1. Trạng thái hiện tại

Người dùng đã đồng ý tiếp tục vòng thử. Đã gửi prompt chung một lần trên v0 và một lần trên Figma Make. v0 có preview khách/POS và đã được kiểm tra một phần; Figma Make đang sinh bản đối chiếu. Chưa chốt công cụ hoặc thiết kế cuối.

| Công cụ | Kết quả kiểm tra truy cập | Trạng thái thử | Quota trước/sau | Preview / export | Điểm thiết kế |
|---|---|---|---|---|---|
| v0 | Đăng nhập và kết nối ChatGPT plan đã được xác nhận trong giao diện; model dùng được là v0 Mini. Chọn v0 Max dẫn tới lời mời nâng gói, đã đóng | PREVIEW_REVIEWED_PARTIALLY — khách và POS mở được; một số phép kiểm tra đã chạy | Trước: “Using ChatGPT plan. v0 credit balance $5”; sau: chưa quan sát | [Chat thử](https://v0.app/lethanhkhas-projects/chat/mcJFShhKku6), [khách](https://elixir-ui-prototype-6582986e5ab00cad.v0.build/), [POS](https://elixir-ui-prototype-6582986e5ab00cad.v0.build/staff/pos); export chưa kiểm tra | Chưa đủ bằng chứng để chấm toàn bộ |
| Figma Make | Người dùng cho phép đăng nhập Google/Figma trực tiếp trong chat; đã vào workspace Free và tạo Make file | GENERATING — prompt chung đã gửi, model Auto | Trước: 0/500 monthly và 0/150 daily credits used; sau: chưa quan sát | [Make file](https://www.figma.com/make/SZ53ZEZFdPKX5kkKbCvByi/Untitled); chưa kiểm tra preview/export | CHƯA CHẤM |

Không lưu email, mã đăng nhập, token, URL OAuth có state hoặc thông tin nhận diện tài khoản. Không dùng điểm 0 để thay kết quả chưa thử. Không có kết luận AI nào thiết kế tốt hơn từ tình trạng truy cập này.

### Kiểm tra lại sau khi người dùng đăng nhập

Người dùng thông báo đã chọn dùng ChatGPT plan trong v0. Kiểm tra trực tiếp thấy v0 đăng nhập thành công, nhưng hộp kết nối còn “Continue with ChatGPT”. Sau khi tiếp tục, dịch vụ yêu cầu mã email để xác minh. Đã yêu cầu mã một lần; chờ người dùng cung cấp hoặc tự hoàn tất, không tự truy cập hộp thư.

Thông báo của v0 nói plan bao gồm các phản hồi AI đủ điều kiện; tools và tác vụ khác có thể dùng v0 credits. Vì chưa kết nối xong nên chưa xác định quota ChatGPT thực tế, model đủ điều kiện hoặc tác vụ tạo preview được bao gồm đến đâu. Không đổi bộ đếm $5 thành kết luận đã liên kết ChatGPT, không bật mua thêm credit hay trial.

### Kết nối hoàn tất và gửi lượt đầu

Sau bước xác minh, dịch vụ hiển thị kết nối ChatGPT/Vercel và quyền dùng hạn mức plan theo yêu cầu của người dùng. v0 xác nhận “You’re using your ChatGPT plan”; sidebar sau đó ghi “Using ChatGPT plan. v0 credit balance $5”. Chưa quan sát được số quota còn lại của ChatGPT; không ghi nhận hoặc lưu mã xác minh.

Danh sách model có Mini/Pro/Max; thử chọn Max mở màn hình nâng gói Plus. Không kích hoạt Plus, không mua credit. Đã quay lại Mini và gửi prompt 03 một lần. v0 tự đóng gói nội dung dán thành attachment “[Pasted 75 lines]”; phản hồi công cụ cho thấy đã đọc file và bắt đầu kiểm tra starter/framework để dựng hai view với dữ liệu mô phỏng. Chưa gửi prompt sửa hoặc tạo backend/triển khai dự án.

## 2. Quy trình ghi bằng chứng

1. Sau khi người dùng hoàn tất truy cập hợp lệ, quan sát plan/model/quota nếu công cụ hiển thị. Không hứa quota cá nhân từ bảng pricing chung.
2. Gửi nguyên văn prompt 03 một lần vào dự án/chat mới của từng công cụ. Không thêm yêu cầu có lợi riêng cho một công cụ trước vòng chấm bản gốc.
3. Lưu thời điểm gửi/hoàn tất, tên model nếu hiển thị, quota trước/sau hoặc ghi KHÔNG HIỂN THỊ. Nếu không có số đo thì không suy ra giá mỗi màn hình.
4. Lưu link preview và output có thể lấy; kiểm tra đường export thực tế. Không tự tạo GitHub repository, cấp quyền GitHub rộng hoặc publish công khai chỉ để xuất bản thử khi chưa cần.
5. Chụp customer desktop, customer mobile, customizer, cart, POS và cash dialog. Ghi điều kiện viewport, phiên bản và trạng thái.
6. Chạy các thao tác ở phần 4, đánh dấu PASS/FAIL/NOT RUN và gắn bằng chứng. Các thao tác mô phỏng chỉ xác nhận UI prototype.
7. Chấm bản gốc, sau đó nếu cần mới gửi một prompt sửa theo lỗi đã quan sát; lưu cả hai bản để so chi phí và mức tiến bộ.

## 3. Thang đánh giá đề xuất

| Hạng mục | Trọng số | Bằng chứng cần có |
|---|---|---|
| Nhận diện Elixir | 25 | Bố cục/chữ/màu có chủ ý, nhất quán khách và POS, có thể mở rộng |
| Hấp dẫn sản phẩm | 15 | Ly/ảnh/3D chất lượng, thứ bậc giúp thấy món và giá |
| Dễ đặt món và vận hành | 20 | Thử tùy chỉnh, giỏ, search, đơn POS và tiền mặt |
| Motion/3D khả thi | 15 | Quan sát tương tác, xác định asset/thư viện thật, fallback/reduced motion |
| Mobile và hiệu năng | 15 | Quan sát 360/390px, lỗi overflow, đo tải/đáp ứng khi khả thi |
| Tiếng Việt và tiếp cận | 10 | Dấu, nhãn, focus, bàn phím, dialog, tương phản được kiểm tra |
| **Tổng** | **100** | Chưa có điểm cho công cụ nào |

Chỉ chấm phần có bằng chứng. Nếu một mục chưa thử thì để N/A, báo tổng điểm quan sát được/tổng trọng số đã đánh giá; không quy đổi thành điểm 100 để che phần thiếu. Nhận xét thẩm mỹ là đánh giá của người rà soát, không phải khảo sát đại diện Gen Z.

Lỗi chặn chọn bản: giá/tổng sai, không vào được một trong hai màn hình, luồng chính không bấm được, bắt buộc trả phí để xem kết quả, không có phương án bàn giao, hoặc có asset chưa rõ quyền dùng mà không có phương án thay. Lỗi chặn phải được sửa trước khi chốt thiết kế, dù điểm thị giác cao.

## 4. Checklist thao tác trên prototype

Đây là danh mục kỳ vọng. Kết quả đã quan sát của từng công cụ được ghi ở phần 6; mục không được ghi kết quả vẫn là **NOT RUN**. Chúng là kiểm tra UI pilot, không thay 58 TC nghiệp vụ trong đặc tả.

| ID | Thao tác | Kỳ vọng |
|---|---|---|
| UI-P01 | Chuyển hai màn hình | Customer và POS tách biệt, mở được |
| UI-P02 | Customer 360/390/1440px | Menu và CTA dùng được, không tràn ngang, dấu tiếng Việt đủ |
| UI-P03 | Tìm “xoài”, sau đó từ không tồn tại | Có trà/sinh tố xoài; rỗng có hướng xử lý |
| UI-P04 | Mở trà xoài mặc định | L + topping = 50.000đ; option hợp lệ và nhãn rõ |
| UI-P05 | Bỏ topping, đổi M | 45.000đ khi bỏ topping ở L, 35.000đ khi đổi M không topping |
| UI-P06 | Thêm ly chuẩn hai lần | 2 ly, tổng 100.000đ; giữ được cấu hình/ghi chú |
| UI-P07 | Sửa/xóa giỏ đến trống | Tổng cập nhật đúng, trạng thái trống không mắc kẹt |
| UI-P08 | Mở nước suối, thử món tạm hết | Nước chỉ số lượng, món tạm hết không thêm được |
| UI-P09 | Dùng keyboard mở/đóng customizer | Focus thấy được, dialog giữ/trả focus phù hợp, không kẹt |
| UI-P10 | Chọn giảm chuyển động / thiếu WebGL | Nội dung và nút vẫn có; motion không thiết yếu được giảm hoặc tĩnh |
| UI-P11 | POS đơn mẫu | 3 ly, ghi chú đúng, tổng 130.000đ; không có giá vốn/lợi nhuận |
| UI-P12 | Tiền mặt 150.000đ / 120.000đ | Thừa 20.000đ / thiếu 10.000đ; không xác nhận đủ tiền khi thiếu |
| UI-P13 | Bấm nhận đơn/tiền liên tiếp | Loading rõ, chặn lặp; không thêm hai kết quả mô phỏng |
| UI-P14 | Thiếu nguyên liệu / offline | Giữ nháp/giỏ, chỉ ra lỗi, không hiện nhận thành công |
| UI-P15 | Giao dịch chưa rõ | Có kiểm tra trạng thái, không đề nghị thu lại mù |
| UI-P16 | Trả trước chưa xác nhận | POS không tiếp nhận đơn pickup chưa trả; thanh toán/pha chế tách trạng thái |
| UI-P17 | Kiểm tra hero/asset | Nguồn hợp lệ; phân biệt 3D thật và placeholder; không ảnh/model hỏng |
| UI-P18 | Thử export thực tế | Lấy được kết quả theo quyền hiện có; ghi giới hạn cụ thể |

Chỉ đo Core Web Vitals/lab metrics khi preview cho phép và có công cụ phù hợp; kết quả trong iframe/preview không tương đương bản production. Không công bố security/idempotency/stock concurrency PASS từ UI pilot.

## 5. Lượt sửa có kiểm soát

Mẫu dùng sau khi có lỗi quan sát được, không gửi ngay:

> Keep the current Elixir art direction and both views. Fix only these observed issues: [list evidence-backed issues and expected outcomes]. Reuse the existing components and libraries. Preserve the fixture prices and business-state separation. Do not add backend, paid integrations or new scope. Show the updated preview and list exactly what changed and what is still unverified.

Chưa gửi prompt sửa. Phần 6 ghi nhận lỗi bản gốc để chọn một lượt sửa có kiểm soát sau đối chiếu. Cập nhật nguồn/bằng chứng thay vì viết lại lịch sử thành “đã hoàn tất”.

## 6. Bằng chứng bản gốc v0

Quan sát trực tiếp bằng trình duyệt trên hai URL preview ở bảng trên. Đây là dữ liệu trong một phiên UI mô phỏng; không có thanh toán hoặc giữ kho thật. Đã xem ảnh hero, menu, customizer và cash dialog trong phiên công cụ; chưa lưu ảnh độc lập vào workspace. Chưa tải mã nguồn/export, chưa kiểm chứng license asset hoặc đọc toàn bộ mã do v0 tạo.

v0 công bố dùng starter Next.js 16, hero là ảnh đồ uống/2.5D tĩnh. Không đổi kiến trúc React/Vite đã duyệt của Elixir theo starter này. Preview là sandbox do công cụ tạo, không phải bản triển khai ứng dụng Elixir lên Pages/VPS.

| Mục | Kết quả quan sát |
|---|---|
| UI-P01 | PASS: trang khách và `/staff/pos` mở được, có chuyển qua lại |
| UI-P02 | PARTIAL: xem 390px/360px; documentWidth lần lượt 375/345, không vượt viewport. 1440px: documentWidth 1425. Ảnh desktop của công cụ bị giới hạn vùng chụp; chưa rà soát mọi component/breakpoint |
| UI-P03 | PASS: “xoài” còn trà xoài/sinh tố xoài; từ không tồn tại hiện trạng thái rỗng và Xóa bộ lọc |
| UI-P04/05 | PASS: mặc định L + topping 50.000đ; bỏ topping 45.000đ; đổi M không topping 35.000đ |
| UI-P06 | PARTIAL: thêm cùng cấu hình hai lần thành 2 món/100.000đ; chưa thử hai ghi chú khác nhau |
| UI-P07 | PARTIAL: giảm từ 2 xuống 1 ra 50.000đ; xóa ra giỏ trống. Chưa thử sửa cấu hình từ trong giỏ |
| UI-P08 | PASS về option: nước suối chỉ số lượng và ghi chú; trà nhài tạm hết có nút disabled. Có lỗi đơn vị ở V0-03 |
| UI-P09 | PARTIAL: Escape đóng customizer và trả focus về nút món; focus ring nhìn được. Chưa thử đủ Tab/Shift+Tab và trình đọc màn hình |
| UI-P11/12 | PASS trong phạm vi hiển thị/tính tiền: đơn 3 ly đúng ghi chú và tổng 130.000đ; nhập 150.000đ thấy thừa 20.000đ; nhập 120.000đ thấy thiếu 10.000đ và nút xác nhận disabled. Chưa xác nhận thu tiền thành công |
| UI-P14 | PARTIAL: mô phỏng lỗi kết nối giỏ giữ nguyên 2 món/100.000đ; tình huống thiếu tồn ở POS tại bàn báo Trà xoài thiếu và giữ nháp, chưa tiếp nhận. Chưa thử POS offline đầy đủ |
| UI-P17 | PARTIAL: ảnh hero tải và hiển thị; chưa có 3D thật, chưa kiểm chứng nguồn/license asset |
| UI-P10/13/15/16/18 | NOT RUN: chưa giảm motion, kiểm tra lặp, kết quả tiền chưa rõ, pickup chưa trả và export |

### Các điểm cần sửa/đối chiếu

- **V0-01 — khoảng cách thị giác:** hero 2.5D tĩnh; chưa đáp ứng điểm nhấn 3D tương tác và motion nổi bật. Cần chọn asset/phương án khả thi trước khi coi yêu cầu này hoàn thành.
- **V0-02 — thông điệp:** câu “KHÔNG CÓ CÔNG THỨC CỐ ĐỊNH” gây hiểu sai với sản phẩm có công thức/định lượng phiên bản. Đề nghị đổi thành thông điệp về gu/hương vị.
- **V0-03 — đơn vị:** customizer Nước suối 500ml ghi “1 ly” và “/ ly”; phải là chai. Không làm sai giá 12.000đ nhưng chưa đúng nội dung.
- **V0-04 — tiếp nhận mang đi:** nháp Mang đi chưa trả bị chặn với thông báo “Đơn mang đi hoặc đặt trước cần xác nhận thanh toán sandbox trước khi quán tiếp nhận”. Cần tách điều kiện pickup trả trước khỏi đơn tại quầy được nhận tiền mặt; chưa thử toàn bộ nhánh sau thanh toán để kết luận mức ảnh hưởng.

Nhận xét thị giác sơ bộ: màu kem/coral/lime và typography tạo được hướng Flavor Lab; menu, customizer và POS có nhận diện chung. Hình sản phẩm chưa đồng đều giữa ảnh hero và minh họa card. Chưa có kết quả đối chiếu Figma nên chưa xếp hạng hai công cụ.

## 7. Đăng nhập và lượt đầu Figma Make

Sau khi người dùng chỉ thị “đăng nhập figma”, đã tiếp tục đăng nhập Google vào tài khoản Figma hiện có. Không tạo tài khoản mới, không bật trial/nâng gói. Workspace xác nhận Free; Starter hub hiển thị 0/500 monthly và 0/150 daily credits used trước khi sinh giao diện.

Đã tạo file Make mới và dán cùng nội dung prompt 03, giữ model Auto, gửi một lần. File có Browser/Files/Preview và đang xử lý; chưa publish công khai hoặc kết nối backend/GitHub. Tình trạng từ chối tự động trước đó về quyền đăng nhập đã được giải quyết bằng chỉ thị rõ của người dùng; không cần yêu cầu lại quyền này.
