# S03 — Thu ngân/POS + M01/M05

Ngày 18/12/2026. Người dùng chốt C01 ce1b727 và yêu cầu tiếp tục. Lượt hiện tại chỉ một màn S03, không tăng tổng 56 màn hình. Vai trò thu ngân/phục vụ và quản lý; prototype chưa có auth backend. Theo chặng 1b của danh mục hiện hành.

Bố cục: catalog/tìm/nhóm và đơn hiện tại; desktop/tablet là chính, phone có chuyển catalog/đơn hợp lý. Nhận diện Elixir, ưu tiên tốc độ thao tác, không hero/3D quảng cáo. Tái sử dụng fixture và pricing/tùy chọn khách, giỏ POS độc lập giỏ khách. Bối cảnh tại bàn/mang đi/đặt trước; tiếp nhận, pha và tiền tách riêng. Cash thiếu/đủ/thừa, ca đóng chặn thu; pickup chỉ sandbox trả trước, không bypass bằng tiền mặt. Mọi giao dịch trạng thái ở lượt này là mô phỏng có nhãn, không backend/stock write/cổng thanh toán thật. Discount/hoàn tiền/ca/KDS/inbox không triển khai rộng trong lượt này.

Đầu vào: /staff/pos hiện có trong prototype; chỉnh có chọn lọc và giữ C01/C02. Đầu ra: preview S03 + dialog M01 và M05, người dùng duyệt trước màn sau. Phép thử tập trung và ràng buộc chi tiết trong prompt dưới đây.

## Prompt đã chuẩn bị

```text
The user APPROVED C01 single hero (ce1b727) and asked to continue. Build the next design batch S03 cashier/POS at /staff/pos with M01 customizer and M05 collection panel, in this existing prototype. First inspect the existing POS and reuse/refine it, do not generate a whole staff system. Preserve approved C01, shelves, C02 and customer cart. Connected ChatGPT plan only: no upgrades, purchases, credit-billing switch or production deployment. Stop/report a quota block.

Scope: ONE S03 screen, desktop/tablet primary with usable phone fallback. Cream/ink/coral Elixir identity, compact purposeful staff workspace, clear Vietnamese and VND, touch-friendly controls and readable prices. No marketing hero, decorative 3D or heavy motion. Reuse installed UI/dialog/form helpers; no new heavy UI engines. Desktop catalog + current-order panel, clear header for cashier/shift and prototype status; categories/search and dense attractive product rows/cards, no placeholder dashboard metrics. At narrower widths keep totals/actions reachable and offer accessible catalog/order tabs rather than crushing columns. No dead navigation masquerading as implemented staff screens; mark future links unavailable.

Reuse SAME product/option/price fixtures and calculation helpers as customer menu; do not clone rules or silently change defaults/prices. POS draft/cart state must be separate from the guest cart. Five groups, accentless Vietnamese search, sold-out blocked. M01 directly opens correct variants/sugar/ice/toppings/note/qty; fixed water can add once directly. Show chosen configuration per line, edit qty/config, remove with intentional confirmation for discarding a whole draft. Price breakdown includes selected topping, stable total; edits update intended line. No cost price/profit or privileged destructive action surfaced to ordinary cashier.

Order context: cashier entry channels dine-in (select a fixture table), takeaway and scheduled pickup (fixture customer contact/requested time and clearly unverified confirmation). Do not imply a QR/table/customer ownership/backend validator exists. Dine-in can submit to shop for later payment; takeaway at counter supports cash. Pickup must remain prepaid sandbox-only: not accepted without verified paid status, do not permit cash override. Requested pickup times same-day, >=15 minutes and inside configured demo hours, validated against Asia/Ho_Chi_Minh; fixture label explicit. Do not build S04 inbox or S05 detail/KDS now.

Keep order acceptance, item preparation and payment as separate statuses. This is UI prototype: a persistent notice and explicit labels/actions must distinguish local simulations from server-confirmed order/payment/stock writes. A local simulated receipt/status is fine only explicitly labeled, never a fake real order/payment success. New draft can be reviewed, then simulate shop acceptance; repeated activation must not append duplicate local order/payment events. Freeze accepted draft prices/configuration locally; no editing prepared items or automatic paid/prepared conversion. Keep transient failure/unknown outcome distinct; retain draft and don't show success without simulated evidence. No backend, real transactions or fake stock/recipe side effects.

M05: cash amount due, amount tendered, denomination shortcuts, live change; reject nonnumeric/negative/insufficient cash. Confirmation requires sufficient cash, an open demo shift and an eligible local accepted order; disabled action gives a reason. No cash collection/refund on closed shift. Include a clearly labeled review-only demo shift closed state without building shift management. One payment method per attempt. Sandbox panel should show not-started/pending/verified/failed/unknown designs via explicitly labeled local demo controls, not call a payment provider or invent working QR. Only verified fixture state may display simulated paid; retries from unknown must first check the simulated result and not duplicate. Cash receipt is separate from revenue/handed-over preparation; don't show revenue/profit claims.

Discount/member controls: do not invent coupon rules or arbitrary applied discounts. Show entry as later capability or an explicit manager-approval-required state; no functioning promo/member system in this batch. Refund, cancel after preparation, remake, split settlement and stock functions are out of scope. Any simulated role selector is a review control, not implemented authentication/security. Use demo fixture contexts only, no personal data.

Focused checks then finish: default POS empty/draft; category/search and unavailable; configurable mango and fixed water add once, exact fixture math, edit/remove and independent guest cart; required table and pickup validation/prepaid guard; dine-in unpaid distinct from prep; cash 40k due with 50k tendered gives 10k change, insufficient/closed shift blocked, double activation no duplicate local payment; sandbox pending/unknown not paid and safe simulated verification; 1366/1024 and 390/360px no overflow/hidden critical actions, dialog focus/Escape. TypeScript and diff check, plus C01/C02 no regressions where feasible. Use ONLY the existing browser page/context; never launch another browser/window/profile/session, never use user's pointer or foreground their other windows. If existing browser cannot be used, report test limits. No videos/artifacts/ZIP or broad audit. Commit/sync only scoped S03 work preserving unrelated edits. Deliver exact /staff/pos preview, commit, actual checks, limits and source notes; stop for user review, do not begin C03/C04/S04/S07.
```

## Trạng thái

Đã chốt brief trước khi gửi sinh; đang gửi trong đúng cửa sổ Elixir đã xác minh (19008/31918352). Không tạo cửa sổ mới hoặc dùng foreground/chuột.


Đã gửi brief một lần và xác nhận v0 bắt đầu worker `VNYijbScjlneTZHk7SWdPQ6LQcgXv3rJ`. Dùng background set_value/click trong tab v0 đang có, không tạo tab/cửa sổ mới. Đang kiểm tra POS hiện hữu và shared fixtures; chưa có kết quả nghiệm thu.


## Kiểm tra/sửa giữa lượt

Native Edge đã mở `/staff/pos` qua link nhân viên trong iframe preview của đúng cửa sổ Elixir; thấy đơn hiện tại 0 và menu 10. Ở khung khoảng 690px, header/notice/title chiếm nhiều vùng đầu nên đã gửi một steering yêu cầu thu gọn trong S03. v0 sửa header và cũng xác nhận/fix lỗi panel đơn bị ẩn ở desktop do mobile tab state. Native ảnh `s03-compact-edge.png` sau đó cho thấy ô tìm kiếm cao bất thường; v0 đã tự phát hiện cùng lỗi ở 690px và đang sửa responsive constraint, không gửi thêm yêu cầu trùng.

Chưa xác nhận add/customizer/thu tiền native PASS: lần click vào nút món ngoài viewport chưa mở dialog trong kết quả đọc, không chuyển foreground hay dùng chuột. Ảnh `s03-edge.png`/`s03-compact-edge.png` là bằng chứng giữa lượt, chưa phải bản cuối. Core transaction QA phải được báo riêng, không suy từ kiểm tra bố cục.


## Bản layout đã lưu và kiểm tra giao dịch còn lại

v0 báo commit/push `e273356` trên v0/c02-menu-cart, SyncGit theo nhánh, working tree clean. TypeScript/diff check qua; 690/360px: đơn rỗng, menu 10, không tràn ngang, search 44px, shift control 42px, disclosure notice hoạt động. Báo cáo này là layout, không thay core transaction QA. Đã gửi một follow-up giới hạn kiểm tra giao dịch nguyên phạm vi S03 (không lặp viewport/audit/video): trà 40k, cash 50k/thừa10k, thiếu/ca đóng/double action; fixed/unavailable; tại bàn unpaid; pickup pending/unknown/verified; giỏ khách độc lập. Chỉ sửa failure nếu có, không sinh màn mới.


### Native Edge smoke sau compact layout

Qua iframe `/staff/pos`, set search “500ml” → 1 kết quả. Bấm Thêm một chai Nước suối 500ml một lần → Đơn hiện tại 1, dòng và tổng 12.000đ; khung hẹp tự mở tab đơn. Mặc định kênh Mang đi. Trạng thái Bản nháp/chưa thu/chưa tiếp nhận hiển thị riêng, nhận tiền mặt chỉ sau tiếp nhận mô phỏng. Đã bấm Bỏ bản nháp, thấy hộp Xóa toàn bộ món?/Giữ bản nháp/Xóa bản nháp, xác nhận bỏ đúng dòng thử → đơn 0, tổng 0đ. Không tạo đơn đã tiếp nhận/thanh toán, đã dọn dữ liệu thử native. Ảnh `s03-water-order.png` ghi bản 1 chai trước dọn. Tất cả input background trong đúng cửa sổ/tab v0 có sẵn; không mouse/foreground hoặc cửa sổ mới.


## Bàn giao S03 — kết quả cuối

Preview: https://elixir-ui-prototype-elixir-c02-r2-6582986e5ab00cad.v0.build/staff/pos . Bản source đã commit/push `e273356` trên `v0/c02-menu-cart`; SyncGit theo nhánh, v0 báo working tree clean. Không có thay đổi mã sau smoke nên không tạo commit rỗng.

### QA do v0 thực hiện

- Trà xoài M 35.000 + topping 5.000 = 40.000đ; thêm/sửa/xóa, nước suối một chai 12.000đ; món hết disabled; “xoai” không dấu trả 2 món; đóng dialog edit giữ nháp.
- Giỏ POS độc lập giỏ khách (giỏ khách 0 trong phép thử).
- Mang đi: một trà 40.000đ tiếp nhận một lần, kích hoạt lặp nhanh bị chặn trong lúc chờ; 39.999đ bị chặn vì thiếu; ca đóng khóa thu; 50.000đ đưa ra 10.000đ tiền thừa.
- Tại bàn bắt buộc chọn bàn, sau tiếp nhận vẫn chưa thanh toán và chưa bắt đầu pha.
- Sandbox pending/unknown hiển thị đúng là chờ/chưa rõ, không coi đã trả; acceptance bị disabled.
- Layout report trước: 690/360px không tràn ngang, input search 44px, shift control 42px, notice disclosure hoạt động; TypeScript/diff check qua. Desktop panel đã được sửa lỗi ẩn do mobile tab. Không suy kết quả các kích thước/keyboard chưa báo từ kết quả này.

### Giới hạn thực tế

v0 không cô lập được phép thử tiếp nhận pickup với giờ lấy hợp lệ vì đồng hồ browser là 23:08 Asia/Ho_Chi_Minh, sau cutoff demo 21:00. Acceptance khóa và pending/unknown chưa trả là quan sát hợp lệ, nhưng không chứng minh đường verified pickup acceptance với thời gian hợp lệ. Chưa thực hiện kiểm tra điện thoại vật lý, xác thực/phân quyền backend, payment provider, tồn kho hay persistence thật. Mọi giao dịch đều fixture local có nhãn. Đơn thử trên browser v0 đã reset rỗng, ở `/staff/pos`; native Edge cũng dọn đúng nháp thử như mục trước. Một số artwork POS dùng minh họa, không khẳng định bộ ảnh/giấy phép production hoàn tất.

Không chạy lại audit rộng, quay video, xuất artifact/ZIP, triển khai production, đổi billing hoặc tạo màn mới. Chỉ dùng cửa sổ Edge Elixir đã xác minh, input background, không mở thêm window/tab/profile, không chiếm chuột. Các trang C01/C02 được giữ.

**Điểm dừng: S03 chờ người dùng xem/chốt.** Chưa bắt đầu C03/C04/S04/S07. Có thể điều chỉnh thị giác/tương tác trong cùng S03 theo nhận xét, không coi bản ứng tuyển hoàn tất chỉ vì UI prototype đã có.


19/12/2026: người dùng “ok chốt đơn, tiếp đi”, ghi nhận duyệt S03. Chuyển sang [C03/C04](17-c03-c04-cart-checkout-brief.md), không coi đây là nghiệm thu backend hay tất cả giới hạn pickup đã được giải quyết.
