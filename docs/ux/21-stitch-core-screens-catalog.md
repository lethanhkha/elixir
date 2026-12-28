# Danh mục màn hình Elixir trên Google Stitch (56/56 đã xác minh live)

Ngày cập nhật: 21/12/2026

## 1. Thông tin Project
- **Project Title:** `Elixir — UI Prototype`
- **Project ID:** `11921404811166973229` (`projects/11921404811166973229`)
- **Design System Asset ID:** `assets/911a213ff6634a4ab2d8105a9b92c1f8`
- **Tệp Design System chuẩn:** [DESIGN.md](DESIGN.md)
- **Tình trạng xác minh thực tế:** Đã kiểm chứng trực tiếp qua `StitchMCP:list_screens` (**41 màn trên canvas**) và `StitchMCP:get_screen` (**15 màn còn lại đều trả về đầy đủ PNG + HTML live**). Không sinh trùng lặp thêm.

> **Lưu ý về 15 màn chưa hiện trong `list_screens`:** Stitch giới hạn hoặc trễ đồng bộ index canvas sau các lượt sinh song song trước đó, nhưng toàn bộ 15 màn này (`C09, C11, C12, C13, S15, S17, S18, S20, S28, S29, S31, S34, S35, S40, X01`) đều truy cập trực tiếp được qua `StitchMCP:get_screen` với đường dẫn `projects/11921404811166973229/screens/<id>`.

---

## 2. Nhóm 45 màn hình cốt lõi (Bố cục riêng biệt)

| Mã | Tên màn hình | Route dự kiến | Thiết bị | Stitch Screen ID | Xác minh |
|---|---|---|---|---|---|
| **C01** | Trang chủ thương hiệu | `/` | `DESKTOP` | `8b995a607ff94d2eb637872a2679a4db` | `list_screens` |
| **C02** | Menu và tìm món | `/menu` | `MOBILE` | `0278b5e1384a4003944f071b45dee412` | `list_screens` |
| **C03** | Giỏ hàng (Mobile) | `/cart` | `MOBILE` | `57b6ec966d064205ab33c0d5a6e463b1` | `list_screens` |
| **C03** | Giỏ hàng (Desktop) | `/cart` | `DESKTOP` | `2e6d81702a7a4d6c93f3f4f6c64cd639` | `list_screens` |
| **C04** | Xác nhận đặt món + M03 (Mobile) | `/checkout` | `MOBILE` | `93a2da307f224d338847e247af819804` | `list_screens` |
| **C04** | Xác nhận đặt món + M03 (Desktop) | `/checkout` | `DESKTOP` | `de2d62fc77f447089a16a4577768fb07` | `list_screens` |
| **C05** | Thanh toán và xác minh (Mobile) | `/payments/:id` | `MOBILE` | `f097b01d119a4d0fa44d16deb0b257d1` | `list_screens` |
| **C05** | Thanh toán và xác minh (Desktop) | `/payments/:id` | `DESKTOP` | `5bb0aa4f0f63424fb4bd930b7b63e972` | `list_screens` |
| **C06** | Chi tiết và theo dõi đơn (Mobile) | `/orders/:id` | `MOBILE` | `915f1294b6aa47748f1dbc9b8e234495` | `list_screens` |
| **C06** | Chi tiết và theo dõi đơn (Desktop) | `/orders/:id` | `DESKTOP` | `187426b3641e4e2d9905ae5032a04832` | `list_screens` |
| **C07** | Đăng nhập thành viên | `/account/login` | `MOBILE` | `65aa22a8d0014dfaae6f9b98c0d6b6bf` | `list_screens` |
| **C08** | Đăng ký thành viên | `/account/register` | `MOBILE` | `60829504518b42fca602a7ffa79f577d` | `list_screens` |
| **C10** | Tài khoản cá nhân | `/account` | `MOBILE` | `31e4f30b1d1f4f45aa8c0edb0600f7f7` | `list_screens` |
| **C13** | Điểm thưởng | `/account/points` | `MOBILE` | `af7c10d2ff2e4dc78bfafc4d00af2b07` | `get_screen` (PNG+HTML live) |
| **S01** | Đăng nhập nội bộ | `/staff/login` | `DESKTOP` | `adc6095ba7174fecbae9606adde0a5f6` | `list_screens` |
| **S02** | Tổng quan công việc | `/staff` | `DESKTOP` | `2c1295a6c673434281bd8dfebba7cd64` | `list_screens` |
| **S03** | Thu ngân / POS — Multi-tab | `/staff/pos` | `DESKTOP` | `9d9a615da19544cdad1f33a4361b9c6f` | `list_screens` |
| **S04** | Danh sách và tiếp nhận đơn | `/staff/orders` | `DESKTOP` | `3c5eab69326a4c4f8949fa42f7b84ec4` | `list_screens` |
| **S05** | Chi tiết đơn nội bộ | `/staff/orders/:id` | `DESKTOP` | `00587ad9289b4f279559861e987da492` | `list_screens` |
| **S06** | Bàn và phiên phục vụ | `/staff/tables` | `DESKTOP` | `af873ad97f284b6a9b917065b7c86c05` | `list_screens` |
| **S07** | Hàng đợi pha chế / KDS | `/staff/preparation` | `DESKTOP` | `3f197e473e19490d8d7a3e4f7e8b198f` | `list_screens` |
| **S08** | Danh sách và ca hiện tại | `/staff/shifts` | `DESKTOP` | `193519bbcfa34ef0baa9ad03e2f0a72a` | `list_screens` |
| **S09** | Chi tiết và chốt ca | `/staff/shifts/:id` | `DESKTOP` | `0156f4586e7a4f0e84cc3d88330b0ef9` | `list_screens` |
| **S10** | Giao dịch và đối soát thanh toán | `/staff/payments` | `DESKTOP` | `bad68ac1e8134b47bf070948ed93cd83` | `list_screens` |
| **S11** | Yêu cầu và phê duyệt | `/staff/approvals` | `DESKTOP` | `c4fd8cb392d24bf89edc62b575dddc03` | `list_screens` |
| **S12** | Quản lý menu | `/staff/catalog` | `DESKTOP` | `be209c9c3dd94b58988d9a4f3a0dcce2` | `list_screens` |
| **S13** | Chi tiết và biên tập món | `/staff/catalog/:id` | `DESKTOP` | `e22f808bc6874b8a8f5f0a7ef2546ab0` | `list_screens` |
| **S14** | Công thức và phiên bản | `/staff/recipes/:id` | `DESKTOP` | `8cd0a73e84f848aeae1a85bdb281c31e` | `list_screens` |
| **S16** | Chi tiết nguyên liệu | `/staff/inventory/items/:id` | `DESKTOP` | `743b9632c0344f299530870d64c5db19` | `list_screens` |
| **S18** | Tổng quan tồn và cảnh báo | `/staff/inventory` | `DESKTOP` | `d42f4f17674741c7b46414bad64d1e03` | `get_screen` (PNG+HTML live) |
| **S19** | Danh sách phiếu nhập | `/staff/inventory/receipts` | `DESKTOP` | `7c2095ca1d0041e28a2e646040363a07` | `list_screens` |
| **S20** | Lập/xem phiếu nhập | `/staff/inventory/receipts/:id` | `DESKTOP` | `bb8ece6deed54f1683347040a178dd06` | `get_screen` (PNG+HTML live) |
| **S21** | Danh sách sơ chế | `/staff/inventory/production` | `DESKTOP` | `bcdcd1e63548440696c94b4a5503e6d7` | `list_screens` |
| **S22** | Lập/xem mẻ sơ chế | `/staff/inventory/production/:id` | `DESKTOP` | `8c91e8a51c914581b4211669967a641d` | `list_screens` |
| **S23** | Danh sách hủy nguyên liệu | `/staff/inventory/waste` | `DESKTOP` | `8137b970a31a4365bb5a2e2d315a391a` | `list_screens` |
| **S24** | Lập/xem phiếu hủy | `/staff/inventory/waste/:id` | `DESKTOP` | `e051ca72775b417aae9321c418e839ca` | `list_screens` |
| **S25** | Danh sách kiểm kê | `/staff/inventory/counts` | `DESKTOP` | `5758401006074594957601e5598be052` | `list_screens` |
| **S26** | Phiên kiểm kê và đối chiếu | `/staff/inventory/counts/:id` | `DESKTOP` | `f43fa448d1cc4fc8bff5905910911214` | `list_screens` |
| **S27** | Sổ biến động kho | `/staff/inventory/ledger` | `DESKTOP` | `9af7c9c19949411ebe6a9a19f1767015` | `list_screens` |
| **S31** | Cấu hình khuyến mãi | `/staff/promotions/:id` | `DESKTOP` | `97da3867474e4cab8399ce2c724dfad9` | `get_screen` (PNG+HTML live) |
| **S32** | Danh sách nhân viên | `/staff/team` | `DESKTOP` | `e8639efb6e164cd0bce059d1bd728c2d` | `list_screens` |
| **S33** | Chi tiết nhân viên và phân quyền | `/staff/team/:id` | `DESKTOP` | `275bffd6e5744d8299fa4db37f1ab5cd` | `list_screens` |
| **S36** | Báo cáo bán hàng | `/staff/reports/sales` | `DESKTOP` | `62be38c421184e75b72e3a0a3f1df921` | `list_screens` |
| **S37** | Giá vốn và lợi nhuận gộp | `/staff/reports/costs` | `DESKTOP` | `cef7c9ae1160410d9db32fe8c26be26f` | `list_screens` |
| **S38** | Hao hụt và kiểm kê | `/staff/reports/inventory` | `DESKTOP` | `419056bc30c64a3d8dcdd6b5566f8a44` | `list_screens` |
| **S39** | Báo cáo ca và dòng tiền | `/staff/reports/shifts` | `DESKTOP` | `1c2ab8e6c94d40898fa1bdf63cbefc9e` | `list_screens` |
| **S40** | Truy vết con số | `/staff/reports/trace` | `DESKTOP` | `8ed1ab48d94a432db2470727d4fd6e30` | `get_screen` (PNG+HTML live) |
| **X02** | Không tìm thấy / không truy cập | `/404` | `MOBILE` | `2b92f8169c7d4a0ab6b6da74909c7bdf` | `list_screens` |
| **X03** | Dịch vụ tạm gián đoạn | `/503` | `MOBILE` | `703e92d5692f42899c29064c9e543778` | `list_screens` |

*(Bản dự phòng `S40` trước đó: `86eee43d709242989e4d4296a2a55935` cũng tồn tại.)*

---

## 3. Nhóm 11 màn hình dùng chung pattern khi code (Đã có sẵn bản Stitch live để tham khảo)

| Mã | Tên màn hình | Pattern gốc dùng lại khi code | Stitch Screen ID (đã xác minh `get_screen`/`list_screens`) | Khác biệt nhỏ khi triển khai |
|---|---|---|---|---|
| **C09** | Khôi phục tài khoản | `C07` / `C08` (Auth Mobile) | `b7b43bf0d25342b88684d692a5dcb970` | Username + Recovery Code + Mật khẩu mới |
| **C11** | Lịch sử mua hàng | `C06` / `C10` (Mobile cards) | `061e4c935f524bf39e5d9d7740ee855f` | Danh sách thẻ đơn + bộ lọc + Đặt lại |
| **C12** | Đồ uống đã lưu | `C02` / `C03` (Mobile list) | `982f4b8ca67747e3a35944fad6e7816a` | Thẻ cấu hình yêu thích + cảnh báo option hết bán |
| **S15** | Danh mục nguyên liệu | `S12` (Quản lý menu) | `202cf6fe5c2a4af4a4f29d935b58af13` | Bảng nguyên liệu + drawer CRUD `M12` |
| **S17** | Nhà cung cấp | `S32` / `S33` (Danh sách + chi tiết) | `02651d26062e4c91bafbf0508cdb1a27` | Liên hệ + lịch sử phiếu nhập |
| **S28** | Danh sách thành viên | `S32` (Danh sách nhân viên) | `71674081436a46d19c5a37a5b1d03856` | Tra cứu thành viên theo quyền |
| **S29** | Hồ sơ thành viên | `S33` (Chi tiết nhân viên) | `815eff06aabc4e7e9f815893791a09b1` | Hồ sơ + sổ điểm + đảo điểm có lý do |
| **S30** | Danh sách khuyến mãi | `S19` / `S25` (Bảng chứng từ) | `1b3e5b5153404ea1a75bd92ee18d976e` | (`list_screens`) Cột giữ / đã dùng / còn lại |
| **S34** | Nhật ký thao tác | `S27` (Sổ biến động kho) | `4d103d7df05f4723ab2c87421da8e1a3` | Audit log bất biến + link chứng từ |
| **S35** | Cấu hình quán | `S13` / `S31` (Form quản trị) | `3e5ab69e7bd240cf9e989bd54399de06` | Giờ nhận đơn, tham số pickup +15p, chính sách ca |
| **X01** | Không có quyền (403) | `X02` / `X03` (Trang lỗi) | `62868ae7adfb420cb5ae01b5e12639a8` | Thông điệp 403 + nút quay về `S02` |

---

## 4. Ghi chú bàn giao sang pha code
- **3D & Animation (C01):** Dời sang pha code sản phẩm với Three.js / `@react-three/fiber` / `motion/react` theo thông số trong mục 6 của [DESIGN.md](DESIGN.md).
- **S03 POS:** Dùng phiên bản multi-tab `9d9a615da19544cdad1f33a4361b9c6f` (mỗi tab = 1 đơn hàng độc lập).
- **Hạn mức:** Hoàn tất xác minh toàn bộ **56/56** mà không sinh lại trùng lặp thêm màn nào ở bước cuối. (`agy` CLI không có trong PATH nên không đọc được % weekly limit tự động qua terminal).
