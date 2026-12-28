# Chuyển giao thiết kế Elixir sang Google Stitch (Batch 1 + C03/C04)

Ngày cập nhật: 20/12/2026

## 1. Thông tin Project trên Google Stitch
- **Project Title:** `Elixir — UI Prototype`
- **Project ID:** `11921404811166973229` (`projects/11921404811166973229`)
- **Design System Asset ID:** `assets/911a213ff6634a4ab2d8105a9b92c1f8` (tạo từ `DESIGN.md` qua `upload_design_md` + `create_design_system_from_design_md`)
- **Tệp Design System chuẩn:** [DESIGN.md](DESIGN.md)
- **Nguồn đối chiếu từ v0:** `https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6` (preview `https://elixir-ui-prototype-elixir-c03-c04-proto-6582986e5ab00cad.v0.build/`, mốc commit gần nhất `e273356` cho S03).

## 2. Danh sách màn hình đã dựng trên Stitch

| Mã Elixir | Tên màn hình trên Stitch | Screen ID | Thiết bị | Trạng thái |
|---|---|---|---|---|
| Design System | `DESIGN.md` | `3681278365300091302` | Document | Đã khóa |
| **C01** | `Elixir C01 · Trang chủ (Desktop)` | `8b995a607ff94d2eb637872a2679a4db` | `DESKTOP` | Dựng lại theo bản đã chốt (`ce1b727`), chờ kiểm tra trên Stitch |
| **C02** | `Elixir C02 · Menu đồ uống (Mobile)` | `0278b5e1384a4003944f071b45dee412` | `MOBILE` | Dựng lại theo bản đã chốt (`17c1ae5`), chờ kiểm tra trên Stitch |
| **S03** | `Elixir S03 · Thu ngân POS (Desktop)` | `d23430aa8cc444129eadc88c17cf3e71` | `DESKTOP` | Dựng lại theo bản đã chốt (`e273356`), chờ kiểm tra trên Stitch |
| **C03** | `Elixir C03 · Giỏ hàng khách (Desktop)` | `2e6d81702a7a4d6c93f3f4f6c64cd639` | `DESKTOP` | Sinh mới, **chờ người dùng duyệt** |
| **C03** | `Elixir C03 · Giỏ hàng khách (Mobile)` | `57b6ec966d064205ab33c0d5a6e463b1` | `MOBILE` | Sinh mới, **chờ người dùng duyệt** |
| **C04 + M03** | `Elixir C04 · Xác nhận đặt món & M03 Cách nhận (Mobile)` | `93a2da307f224d338847e247af819804` | `MOBILE` | Sinh mới, **chờ người dùng duyệt** |
| **C04 + M03** | `Elixir C04 · Xác nhận đặt món & M03 Cách nhận (Desktop)` | `de2d62fc77f447089a16a4577768fb07` | `DESKTOP` | Sinh mới, **chờ người dùng duyệt** |

## 3. Ghi chú về 3D & Animation
- **Trên Stitch:** Stitch sinh giao diện tĩnh/CSS, không chạy runtime WebGL/Three.js trực tiếp. Vì vậy, màn hình **C01** trên Stitch giữ nguyên bố cục 1 hero 3D flavor-burst (Trà xoài), thanh điều khiển slide (`← →`, 3 chấm tiến độ với pill san hô, `01 / 03`, `Tạm dừng`) và toàn bộ bảng màu/typography từ v0.
- **Đặc tả kỹ thuật cho pha code sản phẩm:** Toàn bộ thông số animation và 3D từ v0 (`artwork-enter 550ms`, `copy-enter 420ms`, `8000ms` auto-advance, `motion/react` easing `[0.22, 1, 0.36, 1]`, `prefers-reduced-motion: reduce`, và `@react-three/fiber` + `@react-three/drei`) đã được lưu đầy đủ trong mục **6. 3D Visuals & Motion Specification** của [DESIGN.md](DESIGN.md).

## 4. Bước tiếp theo
1. Người dùng mở project **`Elixir — UI Prototype`** trên Stitch để xem và duyệt 7 màn hình trên (đặc biệt là **C03** và **C04 + M03**).
2. Nếu cần tinh chỉnh bố cục/nội dung màn hình nào, dùng `edit_screens` ngay trên màn hình đó.
3. Chỉ sau khi chốt **C03/C04**, mới tiếp tục sinh batch kế tiếp: **C05 Thanh toán (`/payments/:id`)** và **C06 Theo dõi đơn (`/orders/:id`)**.
