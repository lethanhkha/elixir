# Elixir — Hệ thống vận hành thương hiệu đồ uống

Elixir là tên chính thức của dự án portfolio full-stack cho một thương hiệu đồ uống giả định tại Việt Nam. Một chi nhánh phục vụ tại bàn, mang đi và đặt trước đến lấy.

**Trạng thái ngày 21/12/2026:** Toàn bộ 56/56 màn hình UI trên Google Stitch đã hoàn tất và xác minh live tại [danh mục màn hình](docs/ux/21-stitch-core-screens-catalog.md) cùng [DESIGN.md](docs/ux/DESIGN.md). Dự án đang chuyển sang pha triển khai kỹ thuật Giai đoạn 1 (Foundation + Lát cắt A1: React/Vite, Hono/Drizzle, PostgreSQL 16 Docker cục bộ). Dữ liệu minh họa vẫn là giả lập.

## Đọc tài liệu

| Tài liệu | Mục đích |
|---|---|
| [PRD](docs/01-product-prd.md) | Mục tiêu, người dùng, quyền hạn, yêu cầu chức năng, phạm vi A/B/C và điều kiện hoàn thành |
| [Kiến trúc hệ thống](docs/02-system-architecture.md) | Phương án stack, cấu trúc module, sơ đồ triển khai, đánh đổi và ước lượng |
| [Danh mục màn hình và thứ tự thiết kế](docs/ux/05-screen-inventory-and-design-order.md) | Đầu mối UX hiện hành: 56 màn hình, 18 nhóm thành phần, thứ tự và điều kiện sinh từng lượt |
| [C01 — Trang chủ thương hiệu](docs/ux/06-c01-homepage-brief-and-review.md) | Brief lượt hiện tại, yêu cầu 3D/motion, nhật ký v0 và kết quả kiểm tra trước duyệt |
| [Tham chiếu hero 3D](docs/ux/07-hero-3d-reference-and-art-direction.md) | Mẫu đã khảo sát, ba hướng dàn cảnh, đề xuất Flavor Burst và nguồn miễn phí |
| [C01-R2 — Flavor Burst](docs/ux/08-c01-r2-flavor-burst.md) | Hướng A đã chốt, brief/prompt sửa hero và kết quả lượt mới |
| [Nâng trải nghiệm và motion](docs/ux/09-experience-motion-research.md) | Nghiên cứu mới: Lando, Unseen, Anime.js, Shopify; đề xuất ba khoảnh khắc cho C01 |
| [Storyboard C01](docs/ux/10-c01-storyboard-brief.md) | Ba keyframe đã có preview, sửa CTA và kiểm tra trên Edge; người dùng đã đồng ý tiếp tục motion |
| [Motion pilot C01](docs/ux/11-c01-motion-pilot.md) | Đã được người dùng chốt; mở màn, chuyển vị, cuộn và lỗi reveal đã kiểm tra trên Edge |
| [Hoàn thiện C01](docs/ux/12-c01-homepage-integration.md) | C01 đã ghép/lưu và kiểm tra; người dùng đồng ý chuyển sang C02 |
| [C02 — Menu và tìm món](docs/ux/13-c02-menu-brief-and-review.md) | R2 full menu cuộn theo nhóm, nhảy nhanh và thêm trực tiếp món cố định; đã lưu, chờ duyệt |
| [Khảo sát AI thiết kế và hướng thị giác](docs/ux/01-ai-tools-and-visual-research.md) | Hạn mức free, mẫu có nguồn, thư viện motion/3D và tiêu chí chọn bản phác thảo |
| [Brief vòng thử thiết kế](docs/ux/02-design-pilot-brief.md) | Hai màn hình đại diện, dữ liệu chung và yêu cầu tương tác |
| [Prompt thử AI ban đầu](docs/ux/03-design-pilot-prompt.md) | Lưu lịch sử đầu bài v0/Figma; không dùng để tự sinh tiếp cả hai màn hình |
| [Kết quả vòng thử](docs/ux/04-design-pilot-evaluation.md) | Link prototype, hạn mức đã quan sát, kết quả kiểm tra UI và các điểm cần sửa |
| [Mô hình dữ liệu](docs/architecture/data-model.md) | ERD, nhóm bảng, ràng buộc, precision và migration |
| [Giao dịch và phục hồi](docs/architecture/transactions.md) | Giữ/xuất kho, chống lặp, thanh toán, hoàn tiền, jobs và ledger |
| [API và bảo mật](docs/architecture/api-and-security.md) | Hợp đồng chính, quyền từng đối tượng, session, CORS/CSRF và khôi phục truy cập đơn |
| [Triển khai và kiểm chứng](docs/architecture/deployment-and-verification.md) | Pages/VPS, tài nguyên, sandbox, backup/restore và đối chiếu 58 TC |
| [Quy tắc nghiệp vụ](docs/product/business-rules.md) | Vòng đời đơn/món/tiền, công thức, kho, giá vốn, khuyến mãi và ngoại lệ |
| [Ca nghiệm thu](docs/product/acceptance-tests.md) | Điều kiện, thao tác, kết quả quan sát được và yêu cầu liên quan |
| [Khảo sát thị trường](docs/product/market-research.md) | Bằng chứng từ nhà cung cấp, giới hạn khảo sát và giả thuyết khác biệt |
| [Kịch bản demo](docs/product/demo-scenarios.md) | Bộ dữ liệu mẫu và phép đối chiếu đơn hàng–nguyên liệu–báo cáo |
| [Quyết định và quy trình](docs/product/decisions-and-workflow.md) | Điều đã chốt, mặc định nghiệp vụ và điều chỉnh quy trình tham khảo |

PRD là đầu mối phạm vi; tài liệu nghiệp vụ là chi tiết hành vi; ca nghiệm thu kiểm chứng các hành vi đó. Khi sửa một yêu cầu, cập nhật cả quy tắc và ca liên quan trong cùng thay đổi. Không sửa riêng một tài liệu để tạo ra hai hành vi trái nhau.

## Giá trị muốn chứng minh

Từ báo cáo giá vốn hoặc hao hụt, quản lý lần được về món bán, phiên bản công thức, lần pha chế, lô nguyên liệu và chứng từ liên quan. Nhân viên và khách thao tác trên cùng một hệ thống nghiệp vụ.

Không tuyên bố đây là tính năng độc quyền hay sản phẩm đã vượt các nhà cung cấp thương mại. Mục tiêu là chứng minh chiều sâu triển khai bằng ứng dụng chạy được và bằng chứng kiểm thử.

## Bước tiếp theo

[C02 — menu và tìm món](docs/ux/13-c02-menu-brief-and-review.md) R2 đã lưu commit `17c1ae5`: mở `/menu` thấy đủ 10 món/5 nhóm nối tiếp, cuộn xem full menu; thanh nhóm chỉ nhảy vị trí. Tìm không dấu trên mọi nhóm, xóa về full menu; món có cấu hình mở M01 trực tiếp, nước suối thêm nhanh. Native Edge đã kiểm tra catalog/search/hash; v0 xác nhận thêm món, khóa món hết, không tràn ngang 360/390px, card cuối không bị thanh giỏ che và TypeScript/diff check qua. Chờ người dùng duyệt C02 R2 trước màn tiếp theo; chưa xuất source local, nối backend hoặc triển khai production.

Chưa có lệnh cài đặt, build hoặc test ứng dụng ở giai đoạn này. Mọi ca nghiệm thu chức năng hiện là **CHƯA KIỂM TRA**; đây là đặc tả kiểm thử, không phải kết quả chạy hệ thống.


Trang chủ đã sửa phần nhóm thành 5 dải sản phẩm theo [brief C01 product shelves](docs/ux/14-c01-homepage-product-shelves.md), commit `b540afa`; hero và menu C02 R2 giữ nguyên. Đã xác nhận hero và 5 nhóm qua native Edge; TypeScript/diff check qua theo v0. Chưa kiểm thử tương tác kéo ngang/mobile/add vì đường input nền bị chặn; không chiếm chuột hoặc mở thêm cửa sổ. Chờ người dùng xem trang chủ.


C01 đã gộp thành một hero carousel, bỏ discovery riêng, giữ 5 dải sản phẩm; commit `ce1b727`. [Kết quả kiểm tra và giới hạn](docs/ux/15-single-hero-and-next-design-plan.md). Chờ người dùng duyệt C01 trước S03 POS.


Người dùng đã chốt C01 `ce1b727`. Lượt hiện tại: [S03 POS + M01/M05](docs/ux/16-s03-pos-brief-and-review.md), đang thiết kế bằng v0, chưa backend/thanh toán thật.


S03 đã có [preview POS](https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/staff/pos), commit `e273356`, chờ người dùng duyệt. [QA và giới hạn S03](docs/ux/16-s03-pos-brief-and-review.md): cash/dine-in/local draft smoke qua; verified pickup với giờ hợp lệ còn chưa kiểm tra vì ngoài giờ demo. Chưa backend hoặc thanh toán thật.


19/12/2026: người dùng chốt S03. Đang thiết kế [C03 giỏ hàng/C04 xác nhận đặt món](docs/ux/17-c03-c04-cart-checkout-brief.md), đúng 2 màn, chưa làm C05/C06 hoặc thanh toán thật.
