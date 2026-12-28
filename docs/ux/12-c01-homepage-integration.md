# C01 — Hoàn thiện trang chủ từ motion pilot

Ngày: 16/12/2026 · Người dùng đã chốt [motion pilot](11-c01-motion-pilot.md).

## Phạm vi

Hoàn thiện C01 ở `/` trong draft v0: header/hero, ba lựa chọn vị theo brief C01, phần khám phá, nhận diện nhóm đồ uống, câu chuyện thương hiệu, hướng dẫn pickup và footer. Giữ menu/tùy chỉnh/giỏ hiện hữu làm bối cảnh; chưa tách hoặc thiết kế C02. Storyboard và route motion pilot được giữ làm mốc đối chiếu. Không thay backend, kiến trúc hoặc màn POS.

Quyết định thị giác mới thay yêu cầu WebGL của R1/R2: người dùng đã chốt ảnh concept kết hợp motion 2.5D trong pilot. Giữ cách mô tả trung thực; không gắn nhãn cảnh này là WebGL/3D thời gian thực. Model 3D production không thuộc lượt ghép trang.

## Prompt v0

```text
The user explicitly approved the C01 Motion Pilot ("chốt"). Complete the CUSTOMER HOMEPAGE C01 in the existing draft at / using that approved visual direction and working motion. Do the work now, not another plan/storyboard. Use connected ChatGPT plan only; no purchase, upgrade, v0-credit switch or production deploy. Stop/report a plan limit if encountered.

SCOPE: Integrate /design/c01-motion (b94cb19) into the actual draft homepage / and finish the remaining C01 brand sections as one coherent page. Preserve /design/c01-storyboard and /design/c01-motion for comparison. Do not generate/redesign C02 or staff screens, backend, authentication, payments or business logic. The existing #menu/catalog/customizer/cart stay working with current fixtures/state; do not turn this into a menu redesign or change option prices. Keep /staff/pos and its unrelated working-tree edits intact. Use locally scoped styling/components; don't commit unrelated global/POS edits. Sync the actual root draft Preview and return its exact link; no production publishing.

APPROVED DIRECTION: Elixir Flavor Burst, "Pha chút khác biệt." / "Bật vị, đổi mood", cream/ink/coral/mango/espresso/avocado, premium appetizing imagery, bold Vietnamese type and fluid purposeful motion. Reuse the pilot's intro/mask/flavor/depth approach and its discovery-heading visibility fix. This is pre-rendered concept art plus DOM/mask/transform motion, NOT a new real-time WebGL scene. Don't bring back the primitive R2.1 cup or label flat imagery as WebGL. Use a small prototype/demo strip for technical/review disclosures, not explanations in the customer journey.

COMPLETE THIS C01 STRUCTURE:
1 Header: Elixir logo, menu, story, pickup, existing cart. Keep navigation/CTA stable, responsive mobile navigation with focus/close behavior. Staff/demo links only in a discreet prototype strip. No account requirement to explore or buy.
2 Hero: approved mango opening with readable brand/copy/CTA immediately available. Intro once per visit after asset readiness, optional discreet replay, the approved curved-mask flavor switch with latest-input-wins and no cart mutation. Preserve safe Vietnamese diacritic/CTA spacing. Three accessible flavors as originally defined for C01: mango tea, iced milk coffee, avocado smoothie. Keep approved mango/coffee images. For avocado, use an existing asset only if it matches campaign quality; otherwise generate at most ONE matching concept still (detailed appetizing smoothie, avocado, cream/green lighting, suitable type negative space) with the available image tool, record provenance. No paid asset or new 3D-model work. Avocado joins the same reliable switch logic; don't create a new animation system.
3 Discovery: use the approved "Bên trong một ngụm" imagery/reveal and continuation into a featured-drink teaser. It's a mango story, label it clearly; selecting coffee/avocado must not mislabel mango ingredients as theirs. The heading must always become visible and remain readable after reduced-motion/replay/scroll changes. Natural scroll, short section, no pinned scroll jail.
4 Beverage range: an editorial, compact introduction to the FIVE existing categories: trà trái cây, cà phê, nước ép, sinh tố, đồ uống đóng chai. Distinctive type/crop/color, no generic dashboard cards, no new product-detail screens, no fake properties/health claims. Category links must lead to the existing menu; if setting an existing category filter is supported, reuse it, otherwise use a truthful generic menu link. No broken new routes. Reuse suitable assets; no bulk image-generation batch.
5 Brand story: "Gu riêng, vị quen." with short Vietnamese copy connecting variety and personal taste to the Elixir identity. Do not invent operational certifications, sourcing/quality guarantees, shop history, reviews, awards, statistics, locations or opening hours. Avoid the false claim that recipes are not fixed.
6 Pickup explanation: choose drink and requested pickup time -> sandbox payment -> store confirms -> collect. No guaranteed automatic acceptance, instant ETA, delivery or table-booking claims. Customer-facing text should be short; keep prototype/sandbox disclaimer visible but unobtrusive. CTA opens only an existing truthful destination; don't build or fake a new successful checkout here.
7 Footer: coherent brand signature, navigation, demo label. No fabricated contact information or dead social links.

MENU CONTEXT: The old prototype embeds #menu in /. Preserve it as an existing functional block so CTA/cart/customizer continue to work; do not create /menu or redesign it in this C01 task. Integrate spacing/section boundaries cleanly so the brand page feels unified. New C02 design happens after C01 review.

QUALITY: Motion is for the brand experience, not staff workflow. Use existing Motion and CSS/SVG helpers; don't add duplicate engines, fluid simulation, heavy blur loops or autoplay sound. Customer hero remains useful before image/animation loads. Respect OS reduced-motion plus visible toggle, keep flavor selection/replay consistent, pause offscreen nonessential movement, no invisible text when observers fail. Responsive layout must be designed for phone, not only scaled desktop; readable Vietnamese, correct diacritics, no overflow/CTA/image collision, keyboard focus and touch controls.

FOCUSED CHECKS: Root / really renders the new homepage; all 3 flavors including rapid alternating taps/replay; reduced-motion ON/OFF followed by discovery scroll; working header/mobile nav, anchor links/menu/cart/customizer context; correct pickup wording; no fake/new routes; layout at desktop and 390/360px. Run relevant typecheck and targeted browser checks; record actual results/limits. One concise QA capture is enough if useful, no lengthy repeated videos, ZIP/download workflow, broad backend audits or unrelated fixes. No FPS/CWV claims without measuring.

DELIVER: usable synced root preview URL, concise list of sections and changes, new avocado asset provenance if any, actual libraries/checks, any remaining quality limits. Commit only this C01 work and preserve unrelated edits. Stop for review of the COMPLETE C01, don't advance to C02/S03.
```

## Nhật ký

Đã gửi brief một lần trong chat Elixir hiện có. v0 bắt đầu kiểm tra cấu trúc homepage/menu state và lập lượt ghép root preview. Motion pilot đã được duyệt; C01 hoàn chỉnh chưa nghiệm thu. Không chuyển credit hoặc mở gói mới.

## Điều kiện bàn giao

| Mục | Cần xác nhận |
|---|---|
| Root | `/` mở trang mới, không chỉ route thử |
| Hero | Ba vị đúng ảnh/nhãn, bấm nhanh kết thúc đúng lựa chọn, replay không reset vị |
| Nội dung | Năm nhóm, câu chuyện, pickup đúng thứ tự và footer có nhãn demo |
| Reveal | Nội dung khám phá không bị ẩn sau giảm chuyển động bật/tắt |
| Điều hướng | Header/mobile menu/anchor/cart/customizer hiện có hoạt động |
| Bố cục | Desktop, 390px và 360px; dấu tiếng Việt/CTA và ảnh không chồng/tràn |
| Asset | Vị bơ có chất lượng nhất quán, ghi nguồn/tài nguyên mới và giới hạn |
| Phạm vi | Chưa có C02 mới/POS/backend/production; chỉ lưu phần C01 |

## Kiểm tra trong lúc ghép

v0 báo root draft đã thay hero và ghép đủ discovery, năm nhóm đồ uống, câu chuyện, pickup; TypeScript qua. Vị bơ tái sử dụng poster sẵn có, chưa sinh ảnh mới. Nguồn/quyền asset prototype vẫn cần rà soát khi xuất mã.

Kiểm tra độc lập bằng cua-driver trên native Edge:

- `/` hiển thị hero mới, không phải chỉ route motion pilot.
- Bấm cà phê → xoài → bơ nhanh: sau khi ổn định, bơ được chọn và đúng ảnh/nhãn. Đổi về xoài qua chuỗi bật/tắt giảm chuyển động được; toggle OFF ở cuối.
- Ảnh bơ rõ và ngon mắt nhưng bố cục yên tĩnh, ly nhỏ hơn tương đối so với hai hình campaign; chưa coi ba ảnh có cùng mức năng lượng. Đây là nhận xét để duyệt toàn trang, không phải lỗi chức năng.
- Header Cách nhận món dẫn tới `#pickup`; thấy đủ bốn bước đúng thứ tự và nhãn sandbox/prototype. Footer có nhận diện và điều hướng, không bịa địa chỉ.
- Menu ở footer dẫn tới `#menu`; mở tùy chỉnh trà xoài được, có đường/đá/topping và tổng 50.000đ ở cấu hình mặc định demo. Không thêm món hoặc tạo đơn. Mức này là quan sát fixture, không phải quy tắc giá sản phẩm chính thức mới.
- Nút giỏ ở header mở được drawer rỗng “Một chút ngon lành / Giỏ đang chờ món ngon”; đã đóng lại. Chưa kiểm tra thêm/xóa hoặc thanh toán trong lượt C01.

Ảnh: `c01-integrated-edge-mango.png`, `c01-integrated-edge-avocado.png`, `c01-integrated-edge-pickup.png`, `c01-integrated-edge-menu.png`. Đang chờ bản lưu và QA responsive cuối; chưa chốt C01 toàn trang.

v0 báo kiểm tra 390px/360px không tràn ngang; menu mobile mở và focus vào liên kết đầu, Escape đóng và trả focus. Không có regression C01 cần sửa sau lượt phone check. Đây là kết quả môi trường browser của v0, chưa thử trên điện thoại vật lý. Bố cục/luồng giỏ và customizer cũ chưa được nghiệm thu như C02/C03 mới; lượt C01 chỉ kiểm tra vẫn mở/đóng và sử dụng bối cảnh được.

Đã gửi một phản hồi giới hạn phạm vi sau kiểm tra độc lập: không mở rộng audit styling dialog cũ hoặc global/POS nếu C01 không gây regression; hoàn tất lưu/đồng bộ trang chủ và báo giới hạn. Không sinh màn mới hoặc tạo thêm video trong phần kết thúc này.

## Bàn giao C01 tích hợp

- [Trang chủ đầy đủ ở root preview](https://elixir-ui-prototype-elixir-app-preview-6582986e5ab00cad.v0.build/).
- v0 xác nhận hoàn tất/sync sau 27m15s, commit `7e60a06` trên `v0/refine-c01-homepage`. Chưa xuất source vào workspace; không coi mã commit do v0 báo là kết quả kiểm tra Git độc lập local.
- v0 báo TypeScript và `git diff --check` qua; browser 390px/360px không tràn ngang, focus/Escape của menu mobile hoạt động. Kiểm tra Edge độc lập được liệt kê riêng phía trên, không thay cho kiểm thử trên điện thoại vật lý hoặc benchmark hiệu năng.
- Các thay đổi cũ chưa stage ở `app/globals.css` và `components/staff-pos.tsx` được v0 báo đã giữ nguyên, không đưa vào commit C01. Styling modal giỏ/customizer chưa thiết kế lại. Thanh giỏ mobile cũ có thể che mép dưới viewport trước khi cuộn; cần xử lý trong lượt giỏ/menu phù hợp, không coi toàn bộ luồng mua đã hoàn thiện.
- Checkout/pickup vẫn là prototype; không có đơn/thanh toán thật. Shared blueprint không lưu được vì chat chưa nối Vercel project; root draft Preview đã có và không triển khai production.
- Không tạo model/ảnh production mới. Hero dùng ảnh concept + DOM/mask/motion 2.5D theo pilot đã duyệt; ảnh vị bơ là poster kế thừa, nguồn/quyền chi tiết cần rà soát khi xuất mã.

**Trạng thái hiện hành:** người dùng trả lời “tiếp đi” sau bàn giao C01 và yêu cầu chuyển tiếp; ghi nhận đồng ý chuyển sang [C02](13-c02-menu-brief-and-review.md). C01 giữ hướng đã chốt; các hạn chế prototype ở trên vẫn còn hiệu lực. Chưa thiết kế mới S03/C03/C04.
