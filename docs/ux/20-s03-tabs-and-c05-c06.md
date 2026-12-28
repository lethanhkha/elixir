# Cập nhật S03 POS Multi-Tab & Thiết kế C05 / C06 trên Google Stitch

Ngày cập nhật: 20/12/2026

## 1. Mốc đã chốt
- **C01, C02, C03, C04 + M03:** Đã được người dùng duyệt chốt trên Stitch.
- **3D / Three.js & Animation:** Thống nhất dời phần dựng hiệu ứng 3D tương tác sang pha code (Three.js / `@react-three/fiber` / `motion/react`) theo đặc tả đã lưu trong [DESIGN.md](DESIGN.md).

## 2. Cập nhật S03 POS — Nhiều tab đơn hàng
- **Màn hình mới trên Stitch:** `Elixir S03 · Thu ngân POS — Multi-tab (Desktop)`
- **Screen ID:** `9d9a615da19544cdad1f33a4361b9c6f` (chỉnh sửa từ `d23430aa8cc444129eadc88c17cf3e71`)
- **Cải tiến UX:** Thêm thanh tab đơn hàng ngay phía trên phiếu quầy (`Đơn #1 · Tại bàn (2)`, `Đơn #2 · Chờ TT (1)` đánh dấu chấm san hô chờ thanh toán, `Đơn #3 · Mang đi (3)`, và nút `+ Đơn mới`). Mỗi tab giữ nháp độc lập để thu ngân chuyển sang phục vụ khách tiếp theo khi khách trước đang chờ thanh toán.

## 3. Batch mới: C05 Thanh toán & C06 Theo dõi đơn (Chờ duyệt)

| Mã | Tên màn hình trên Stitch | Screen ID | Thiết bị | Ghi chú |
|---|---|---|---|---|
| **C05** | `Elixir C05 · Thanh toán và xác minh kết quả (Mobile)` | `f097b01d119a4d0fa44d16deb0b257d1` | `MOBILE` | 5 trạng thái xác minh sandbox; không kết luận từ redirect |
| **C05** | `Elixir C05 · Thanh toán và xác minh kết quả (Desktop)` | `5bb0aa4f0f63424fb4bd930b7b63e972` | `DESKTOP` | Layout 2 cột, tóm tắt đơn `#ELX-2612-004 · 92.000đ` |
| **C06** | `Elixir C06 · Chi tiết và theo dõi đơn (Mobile)` | `915f1294b6aa47748f1dbc9b8e234495` | `MOBILE` | Tách riêng tiến độ pha chế, trạng thái tiền, M03, M06 hủy món & M16 link xem đơn |
| **C06** | `Elixir C06 · Chi tiết và theo dõi đơn (Desktop)` | `187426b3641e4e2d9905ae5032a04832` | `DESKTOP` | Layout 2 cột, chi tiết từng ly + M16 chuyển thiết bị |

## 4. Bước tiếp theo
- Chờ người dùng kiểm tra **S03 Multi-tab**, **C05** và **C06** trên Stitch project `Elixir — UI Prototype` (`11921404811166973229`).
- Sau khi chốt **C05/C06**, chuyển sang nhóm vận hành nội bộ tương ứng theo [05-screen-inventory-and-design-order.md](05-screen-inventory-and-design-order.md): **S04 Tiếp nhận đơn**, **S05 Chi tiết đơn nội bộ**, và **S07 Hàng đợi pha chế/KDS**.
