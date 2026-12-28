# C01 — Trang chủ thương hiệu Elixir

**Hiện hành 16/12/2026:** motion pilot đã được người dùng chốt. [C01 toàn trang](12-c01-homepage-integration.md) đã ghép vào root Preview, kiểm tra native Edge và có QA mobile từ v0; sync commit `7e60a06`. Người dùng đã đồng ý chuyển sang [C02 + M01/M02](13-c02-menu-brief-and-review.md); giữ hướng C01 đã chốt. Các mốc dưới đây là lịch sử, không phải trạng thái mới nhất.

**Mốc mới nhất 16/12/2026:** người dùng đồng ý tiếp tục từ storyboard; [motion pilot C01](11-c01-motion-pilot.md) đã có route chạy riêng, kiểm tra native Edge và sửa lỗi tiêu đề khám phá bị ẩn. Chờ duyệt nhịp motion, chưa thay trang chủ chính hoặc sinh C02/S03. Các mốc bên dưới được giữ làm lịch sử.

**Cập nhật 16/12/2026:** đã tạo [storyboard ba keyframe](10-c01-storyboard-brief.md) trên route review riêng; kiểm tra trực tiếp bằng cua-driver trên Edge, sửa khoảng cách tiêu đề/CTA. Sẵn sàng để người dùng duyệt hướng hình ảnh; chưa triển khai timeline mới hoặc duyệt C01.

**Cập nhật 15/12/2026:** R2.1 đã chạy 3D nhưng người dùng yêu cầu trải nghiệm nổi bật hơn, mở rộng tham chiếu ngoài 3D. Xem [nghiên cứu motion và kịch bản nâng cấp](09-experience-motion-research.md). C01 chưa được duyệt; các prompt/biên bản bên dưới được giữ theo phiên bản, chưa gửi lượt sinh mới sau nghiên cứu này.

Ngày khởi tạo: 13/12/2026 · Cập nhật: 14/12/2026 · Phạm vi lượt: **một màn hình C01**, desktop và mobile · Trạng thái: **R2.1 ĐÃ HIỆN 3D TRÊN EDGE — CHỜ DUYỆT THỊ GIÁC** — hướng A đã chốt; bản sửa mới đã được kiểm tra trực tiếp cả ba vị, có ảnh bằng chứng. Nhật ký mới nhất ở [C01-R2/R2.1](08-c01-r2-flavor-burst.md); các mục R1 dưới đây là lịch sử.

Nguồn: [danh mục 56 màn hình](05-screen-inventory-and-design-order.md), [PRD](../01-product-prd.md), [ghi nhận bản thử](04-design-pilot-evaluation.md). Người dùng đã yêu cầu tiếp tục, chỉ gọi xem khi có kết quả cần duyệt. Công cụ: v0 với ChatGPT plan; không tiếp tục so sánh Figma.

## 1. Mục tiêu và ranh giới

Chốt hướng nhận diện qua một trang chủ hiện đại, hướng Gen Z, có đồ uống 3D tương tác và motion mượt. Trang dẫn tới menu; không biến lượt này thành thiết kế đủ 56 màn hình.

Tiếp tục trên prototype v0 hiện có, giữ phần menu/tùy chỉnh/giỏ và route POS đã thử làm bối cảnh. Chỉ chỉnh các phần trang chủ/hero/giới thiệu/footer và thành phần phục vụ C01. Không tiếp tục audit POS đang dở từ lượt trước, không thay nghiệp vụ hoặc kiến trúc ứng dụng.

Bản thử cũ gộp menu trong trang chủ. Trong lượt này CTA có thể tiếp tục dẫn đến `#menu` hiện hữu; việc tách C02 ra URL `/menu` thuộc lượt sau. Không sinh C02 mới hoặc sửa bố cục POS để hoàn thành C01.

## 2. Người dùng và mục tiêu thao tác

- Khách vãng lai, ưu tiên điện thoại, chưa cần tài khoản.
- Nhận ra Elixir, thấy nhóm đồ uống và cảm giác thương hiệu trong vùng đầu trang.
- Thử ba hương vị đại diện của hero: trà xoài, cà phê sữa đá, sinh tố bơ. Đây là khám phá hình ảnh, không phải xác nhận cấu hình hoặc đặt món.
- Đi tới menu ngay bằng CTA; không phải xem hết animation hoặc tạo tài khoản.

## 3. Nội dung và cấu trúc

| Khối | Nội dung bắt buộc | Giới hạn |
|---|---|---|
| Header | Elixir, điều hướng gọn, CTA menu/giỏ hiện có | Link POS phục vụ demo chỉ ở thanh prototype nhỏ, không làm CTA chính cho khách |
| Hero | “Pha chút khác biệt.”; mô tả đồ uống; CTA “Khám phá menu”; ly 3D nổi bật | Không thay bằng một thẻ ảnh tĩnh rồi gọi là 3D |
| Chọn hương vị | Trà xoài / Cà phê sữa đá / Sinh tố bơ; active state rõ, đổi màu/chất liệu cảnh | Không thêm món chưa có fixture, không tự thay giỏ |
| Nhận diện hương vị | Ba nhóm nội dung/teaser có chủ ý; chữ và ảnh/3D thống nhất | Không dựng lại toàn menu C02 |
| Câu chuyện thương hiệu | “Gu riêng, vị quen.” hoặc thông điệp cùng nghĩa về lựa chọn hương vị | Bỏ “KHÔNG CÓ CÔNG THỨC CỐ ĐỊNH”; không nói sai nghiệp vụ công thức |
| Cách đặt trước | Chọn món/giờ lấy → thanh toán sandbox → quán xác nhận → đến nhận | Không cam kết ETA tự động, giao hàng hoặc đặt bàn |
| Footer | Nhận diện Elixir, link menu, nhãn prototype/dữ liệu giả lập | Không bịa địa chỉ, giờ mở cửa, đánh giá, giải thưởng hoặc số khách |

Giữ miền màu kem/mực đậm/lime/coral từ bản thử nhưng cho v0 tự art-direct bố cục, tỷ lệ chữ và vật liệu theo hướng sắc nét hơn. Font phải có đủ dấu tiếng Việt. Hình hero phải có cùng ngôn ngữ màu với phần còn lại.

## 4. Phương án 3D/motion

Ưu tiên **React Three Fiber + Drei**, một cảnh đồ uống cách điệu. Có thể dùng geometry nguyên thủy và material/helper có sẵn để không phụ thuộc model bên ngoài chưa rõ license. Không viết shader chất lỏng, mô phỏng vật lý rườm rà hoặc dùng Spline trả phí. Nếu cần model, chỉ dùng asset có nguồn/license rõ và ghi vào bàn giao.

- Một canvas chính; có depth, shadow, vật liệu ly và thành phần đồ uống có thể nhận ra.
- Ba nút hương vị điều khiển cảnh, có thể chạm/bàn phím; không bắt người dùng xoay 3D mới thấy menu.
- Motion for React cho xuất hiện/chuyển layout hoặc trạng thái; không cài thêm thư viện trùng chức năng nếu chưa cần.
- Tải 3D không chặn chữ và CTA. Có poster dự phòng khi tải lỗi/thiếu WebGL hoặc người dùng chọn xem ít chuyển động.
- Hỗ trợ `prefers-reduced-motion`; kiểm soát chuyển động không thiết yếu; không giữ animation vô hạn ngoài vùng nhìn.
- Mobile không bị cảnh 3D giành cuộn; không cần nhiều canvas hoặc ảnh/model nặng cho mỗi card.

Đây là tiêu chí thực hiện, chưa là bằng chứng có 3D hoặc hiệu năng đạt mục tiêu. Không công bố 60fps/WCAG/Core Web Vitals nếu chưa đo.

## 5. Điều kiện kiểm tra trước khi gọi người dùng

| ID | Kiểm tra | Kết quả hiện tại |
|---|---|---|
| C01-Q01 | Mở trang, không lỗi render hoặc chỉ có lời giải thích | PASS phần trang/ảnh dự phòng; preview cuối mở được |
| C01-Q02 | Hero có cảnh 3D thật; nguồn/helper/material khai báo, không nhầm CSS/ảnh thành WebGL | PARTIAL: từng quan sát canvas và ly 3D trong lúc xây; bản cuối ở trình kiểm tra dùng poster, cần kiểm chứng WebGL 2; chưa review đầy đủ mã/asset |
| C01-Q03 | Chọn ba hương vị đổi cảnh/active state đúng, không tự thêm giỏ | PASS đổi hương vị/nhãn/poster và giỏ giữ 0; đổi material 3D cuối chưa xác nhận |
| C01-Q04 | CTA đến menu hiện có, không cần đợi animation | PASS: nhấn Khám phá menu đến #menu, mở tùy chỉnh được |
| C01-Q05 | Desktop 1440px và mobile 390/360px không tràn ngang; chữ/nút đọc được | PASS các viewport đã quan sát; không thay kiểm thử mọi breakpoint/thiết bị |
| C01-Q06 | Bàn phím/focus của điều khiển hero, nội dung có nhãn; mobile cuộn được | PASS kiểm tra Enter chọn vị và focus thấy được; chưa kiểm tra screen reader toàn luồng |
| C01-Q07 | Reduced motion/fallback có hành vi được xác định; CTA luôn dùng được | PARTIAL: toggle thủ công đưa canvas từ 1 về 0, poster khớp vị; chưa mô phỏng đủ OS preference/context loss |
| C01-Q08 | Đã bỏ thông điệp sai về công thức, không bịa social proof/địa chỉ/ETA | PASS nội dung đã rà: Gu riêng, vị quen; luồng pickup có thanh toán sandbox rồi quán xác nhận |
| C01-Q09 | Menu/POS cũ vẫn mở được, không tự đổi giá hoặc luồng tiền trong lượt C01 | PARTIAL: menu và trà xoài 50.000đ đã thử; không kiểm tra lại POS sau bản cuối |
| C01-Q10 | Link/phiên bản và hạn mức quan sát được lưu; không mua/nâng gói | PASS quan sát plan vẫn bật; monthly credit 4.94 → 4.84, không bấm chuyển billing/nâng gói |

Sau kiểm tra, chỉ gọi người dùng xem **C01** và nêu rõ phần đạt/chưa đạt. C01 vẫn CHỜ DUYỆT đến khi người dùng chốt; không tự sinh C02/S03 tiếp.

## 6. Prompt gửi v0 — C01-R1

```text
Replace the previous unfinished broad prototype audit with this focused task: refine ONLY screen C01, the Elixir brand homepage, for review. Keep the current project and existing menu/customizer/cart and /staff/pos working. Do not continue auditing or redesigning POS, build backend/auth/payments, publish, or create other screens.

The user chose v0 using their connected ChatGPT plan. Do not activate an upgrade, paid integration, subscription or switch to v0-credit billing. If the connected plan blocks the request, report the limit rather than bypassing it.

Art direction: ELIXIR FLAVOR LAB, a contemporary Vietnamese beverage brand for young customers. Keep the warm cream/dark ink/lime/coral territory, but elevate the craft: bold Vietnamese-capable typography, generous asymmetric composition, appetizing drink materials, a distinctive hero and fluid intentional motion. Avoid generic SaaS cards. Headline: "Pha chút khác biệt." CTA: "Khám phá menu". Use the existing #menu as destination for now; don't redesign the full menu in this task.

The central upgrade must be REAL interactive 3D, not another static photo or CSS tilt labeled 3D. Use React Three Fiber + Drei and existing material/control helpers. Build one stylized beverage scene from simple geometry if that avoids unlicensed model assets. No custom liquid shaders, expensive physics, paid Spline embeds or invented remote GLB URLs. A recognizable cup, beverage, ice/ingredient accents, depth, lighting and shadow are enough; invest in composition and materials. Clearly state what is actual WebGL versus a fallback image.

Provide three accessible flavor buttons: "Trà xoài", "Cà phê sữa đá", "Sinh tố bơ". Selecting one changes the hero's drink/accent/material and active label smoothly, without modifying the cart. These are visual exploration controls, not an order submission. Touch and keyboard must work; let mobile users scroll normally. Use an existing controls helper only if needed, with a constrained camera rather than a free-moving 3D editor.

The homepage should include a refined header, product-led hero, flavor exploration, a compact brand story and a short pickup explanation. For pickup, show: choose drink/time -> sandbox payment -> store confirmation -> collect. Do not claim automatic acceptance, a guaranteed ETA, delivery or table reservations. Remove "KHÔNG CÓ CÔNG THỨC CỐ ĐỊNH"; use "Gu riêng, vị quen." or an equally suitable message. Don't fabricate reviews, awards, customer counts, addresses, hours or health benefits. Keep the small prototype label; move staff navigation into that demo-level strip if necessary.

Keep essential copy/CTA visible before the 3D chunk loads. One canvas only; cap rendering quality sensibly, pause nonessential movement offscreen, and offer a deliberate static poster if WebGL/loading fails. Respect prefers-reduced-motion. A visible "Giảm chuyển động" option is welcome if it makes the experience testable and useful. Use Motion for React for ordinary UI motion. Avoid installing multiple animation frameworks, scroll hijacking, autoplay audio and decorative motion in the untouched POS.

Check 1440px desktop and 390/360px mobile: no horizontal overflow, readable Vietnamese, visible keyboard focus, sufficiently large touch controls, working menu CTA and no broken image/model. Keep the existing starter framework for the prototype; that does not change the approved React/Vite architecture of the eventual application. Do one focused implementation and relevant checks; don't spend time testing all unrelated flows again.

Return the working homepage preview and a concise handoff: actual libraries/assets with sources/licenses, how to identify the real 3D scene, motion/reduced-motion/fallback behavior, checks actually performed and remaining limits. Stop after C01 so the user can approve it before any further screens.
```

## 7. Truy cập và hạn mức trước lượt C01

Trong phiên kiểm tra ngày 13/12, v0 vẫn bật Use ChatGPT plan. Menu credit hiển thị monthly credit 4.94, gifted/purchased 0.00; badge làm tròn thành $5. Đây là credit v0 phụ, không phải số quota ChatGPT còn lại.

Chat cũ có thông báo “ChatGPT usage limit reached” sau lượt prototype trước; chưa đủ để biết hạn mức đã reset hay chưa. Không bấm “Continue with v0 credits”. Chỉ gửi C01-R1 nếu dùng ChatGPT plan; quan sát phản hồi mới để xác định có bị chặn ở lượt hiện tại hay không.

## 8. Nhật ký C01-R1

Đã gửi prompt ở mục 6 một lần trong [chat Elixir hiện có](https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6). v0 tự đóng gói nội dung thành “[Pasted 17 lines]”, xác nhận chỉ làm C01 và giữ menu/customizer/cart/POS. Phản hồi mới đã bắt đầu kiểm tra dependency và lập cảnh React Three Fiber/Drei; chưa có thông báo quota chặn lượt mới ở thời điểm ghi nhật ký.

| Mục | Quan sát |
|---|---|
| Model | v0 Mini |
| Nguồn phản hồi AI | Use ChatGPT plan vẫn bật |
| Credit v0 trước lượt | Monthly 4.94; gifted/purchased 0.00 |
| Credit/quota sau lượt | Monthly credit v0 4.84, gifted/purchased 0.00; quota ChatGPT còn lại không hiển thị |
| Bản C01 mới | Đã hoàn tất; CHỜ DUYỆT, kèm giới hạn 3D cuối |
| Lượt sửa bổ sung | Chưa gửi |

Không mở trial, nâng gói, mua credit, chuyển thanh toán về v0 credit hoặc tiếp tục Figma. Kế hoạch dùng ContactShadows/Float/geometry/material mà v0 mô tả chưa phải bằng chứng đã render 3D thành công.

## 9. Kết quả bàn giao

- [Xem C01 trực tiếp](https://elixir-ui-prototype-6582986e5ab00cad.v0.build/).
- [Chat/phiên bản v0](https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6), phản hồi C01 làm việc 21m51s theo giao diện.
- v0 xác nhận hoàn tất C01, có bản ghi QA “C01 flavor interaction review” báo 7 passed. Đây là kết quả v0 tự báo cáo; không thay kết quả kiểm tra độc lập ở bảng trên.

Trong phiên kiểm tra trước khi v0 hoàn tất, đã thấy ly dựng 3D và một canvas (636×648) ở viewport 1440×1000; chọn cà phê/bơ đổi màu cảnh và nhãn. Sau khi chọn giảm chuyển động, canvasCount = 0, poster tương ứng hoạt động. Không sửa cookie/flag WebGL hay hệ điều hành để ép chạy.

**Giới hạn quan trọng ở bản cuối:** v0 báo môi trường ghi QA chỉ hỗ trợ WebGL 1, chưa có WebGL 2; vì vậy video QA dùng poster dự phòng. Lần quan sát cuối trong trình duyệt đánh giá cũng có canvasCount = 0 dù nút giảm chuyển động không bật. Không coi bản cuối đã đạt nghiệm thu 3D/motion trên thiết bị thật; cần xem trên trình duyệt WebGL 2 trước khi chốt phần đó. Không gọi poster là cảnh 3D.

Đo layout đã quan sát: desktop 1440px/documentWidth 1425; mobile 390px/375 và 360px/345; lần cuối mặc định 1280px/1265. Không thấy tràn ngang trong các lần này. CTA desktop từng đo cao 48px, nằm trong vùng đầu trang; việc đo một nút không chứng minh toàn bộ touch target đạt chuẩn.

Khôi phục bản menu qua CTA `#menu` và mở customizer trà xoài vẫn ra 50.000đ. Chọn vị bằng Enter có active/focus và không thêm vào giỏ. Đã xem ảnh chụp trực tiếp bằng công cụ; thao tác tải screenshot từ v0 bị treo rồi hết phiên, **chưa lưu được ảnh độc lập vào workspace**, không thử tải lại. Dùng link preview và bản QA trong chat làm bằng chứng xem lại.

Thư viện v0 công bố đã thêm: Three.js, React Three Fiber, Drei, Motion. Cảnh dùng geometry/material, không có remote GLB; poster cà phê/bơ là asset cục bộ do công cụ chuẩn bị, poster xoài kế thừa bản thử. Chưa review đầy đủ source, dependency license và điều khoản asset sinh bởi AI; việc tái sử dụng vào ứng dụng thật cần rà soát khi bàn giao mã. Chưa có benchmark FPS/Core Web Vitals hoặc nghiệm thu WCAG toàn hệ thống.

Use ChatGPT plan vẫn bật sau lượt; credit v0 phụ giảm 0.10 (4.94 xuống 4.84), phù hợp lưu ý tools có thể dùng credit v0. Không kết luận đây là giá cố định mỗi màn hình hoặc số tiền đã thanh toán thêm.

Mốc khi bàn giao R1: người dùng xem C01 để nhận xét typography/màu/bố cục/hình đồ uống và motion; kiểm tra 3D trên môi trường phù hợp còn mở. Không sinh C02 hoặc thiết kế tiếp màn hình khác trước khi có phản hồi chốt.

## 10. Yêu cầu nghiên cứu lại hero ngày 14/12/2026

Người dùng muốn hiệu ứng nổi bật hơn và yêu cầu tham khảo các website 3D. Đã lập [báo cáo tham chiếu và art direction](07-hero-3d-reference-and-art-direction.md): quan sát Igloo/Lusion, tham khảo concept Kinza và mã Fizzi. Đề xuất A — Flavor Burst; B — Ice Portal và C — Pour Ritual là lựa chọn khác, chưa được duyệt.

R1 và prompt ở trên được giữ làm lịch sử. Với R2, ưu tiên model/vật liệu đủ đẹp và choreography thống nhất; geometry nguyên thủy không còn là lựa chọn mặc định nếu làm giảm chất lượng. Dùng asset/helper có quyền sử dụng rõ, tránh tự xây bộ mô phỏng chất lỏng. Lượt nghiên cứu chưa gửi prompt v0 hoặc sửa preview, chưa tiêu credit, chưa sinh thêm màn hình. Chốt hướng rồi lập brief R2 riêng C01.

Người dùng đã chốt **A — Flavor Burst** sau báo cáo nghiên cứu. Đã lập và gửi [brief/prompt C01-R2](08-c01-r2-flavor-burst.md) một lần; v0 hoàn tất sau 15m9s. Đã kiểm tra độc lập layout, trạng thái vị/bàn phím, giảm chuyển động và CTA/menu; phần WebGL cuối chưa được xác nhận. Nhật ký, asset, hạn mức và giới hạn R2 nằm ở tài liệu đó. Chưa duyệt C01 hoặc sinh màn hình kế tiếp.
