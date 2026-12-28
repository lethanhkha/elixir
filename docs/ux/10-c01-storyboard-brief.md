# C01 — Storyboard Bật vị, đổi mood

Ngày: 15/12/2026 · Người dùng đã đồng ý thực hiện ba keyframe sau nghiên cứu ở [tài liệu 09](09-experience-motion-research.md). Công cụ: v0, ChatGPT plan. Đây là bước duyệt thị giác, chưa phải duyệt triển khai animation hoặc C02.

## Đầu ra

Một route review riêng `/design/c01-storyboard`, gồm ba keyframe lớn và ghi chú motion; không thay trang chủ R2.1. Các frame là ba thời điểm của cùng C01, không phải ba màn hình sản phẩm mới. Có điều khiển đổi frame, chọn vị và bố cục review mobile. Không cần build đầy đủ timeline/WebGL ở bước này.

## Prompt gửi v0

```text
The user verified R2.1 WebGL works in native Edge, but says the scene is too basic and wants much stronger art direction, beyond 3D. The user approved making THREE VISUAL KEYFRAMES BEFORE implementing the new homepage motion. Create that concrete review deliverable now in the existing project, using the connected ChatGPT plan only. Do not upgrade, buy credits, switch billing, publish production or generate other product screens.

SCOPE: Add a separate draft review route /design/c01-storyboard. Do not replace the current / homepage, menu, customizer, cart or staff POS. The three frames represent moments of screen C01, not three new app screens. Sync the review route into the existing App Preview and return its actual link. Stop after the storyboard.

DIRECTION: Elixir Flavor Burst: "Bật vị, đổi mood". A bold Vietnamese beverage brand for Gen Z. Premium product campaign craft plus playful editorial typography. Warm cream, dark ink, mango/coral, coffee brown and avocado green. Vietnamese-capable type, large confident word shapes, intentional asymmetry and surprising transitions. Not a dashboard, generic SaaS cards, basic geometric cup demo or noisy neon cyberpunk. No fabricated awards, testimonials, addresses, customer counts, health benefits or business capabilities.

REFERENCES, take principles rather than copying layouts/assets:
- https://landonorris.com/ : kinetic oversized type, sharp editorial rhythm, bold color shifts.
- https://unseen.co/ : coherent atmosphere, tactile lighting, material quality and depth.
- https://animejs.com/ : coordinated choreography and exploded assembly.
- https://www.shopify.com/editions/winter2026 : unexpected collage, whole-composition transformation, clear navigation.
Do not waste time recreating those sites or installing their technology stacks.

THE THREE KEYFRAMES, each wide ~16:10 art-directed composition, large enough to evaluate rather than tiny dashboard thumbnails:
1 OPENING / BAT VI. A dramatically tilted, appetizing mango iced-tea cup in a studio campaign composition, detailed mango slices, believable translucent ice and condensation, one controlled curved burst of ingredients. Huge Vietnamese "Bật vị." typography in negative space, supporting "Pha chút khác biệt.", small Elixir header, visible "Khám phá menu" CTA. Create depth and directional energy; do not obscure headline/CTA. Specify entrance beats in separate review notes: macro glimpse -> camera pullback -> ingredients burst and settle, proposed 1.5-2s. No animation is required to pretend the still already does this.
2 FLAVOR TRANSFORMATION / DOI MOOD. Capture the most distinctive midpoint of switching mango to coffee: coherent sweeping liquid-shaped mask, composition changing from mango/coral to cream/espresso, stronger coffee cup/beans and type moving in the same direction. This is a transition keyframe, not two unrelated cups floating side by side. Label the midpoint clearly in the review chrome. Flavor controls support mango / iced milk coffee / avocado smoothie, show selected state and change the imagery/palette of the review where feasible; no cart mutation. Timing notes: proposed 0.7-1s, latest selection wins, accessible buttons remain primary. Optional drag is secondary.
3 SCROLL TO DISCOVERY / BEN TRONG MOT NGUM. An exploded but beautiful composition of the same cup and ingredients above a clean editorial product teaser. Show the visual destination where the cup becomes the featured-drink image; short tasteful Vietnamese ingredient/flavor labels only, no invented recipe quantities. Suggest continuity from hero to product teaser, not a sudden switch into a grid of generic cards. Include a small mobile composition alongside or a working mobile review mode; adapt hierarchy, do not simply shrink the desktop.

QUALITY GATE: The current upright primitive cup is explicitly insufficient. Prioritize delicious, detailed image/model materials, purposeful lighting and composition over extra effects. Use your available image generation/assets capability for high-quality concept imagery if possible. If imagery is generated, label it as concept imagery and record provenance; do not claim it is an implemented WebGL scene or a licensed production GLB. Do not invent asset URLs, fake droplets from dozens of emoji/SVG shapes, copy unlicensed site images or pay for assets. Existing posters may be reused only if visually suitable; don't let fallback assets force low-quality art direction. If premium imagery is unavailable, state that limitation rather than presenting an unchanged primitive cup as a new design.

REVIEW UI: three frame selectors, spacious full-size frame area, concise Vietnamese motion notes outside each composition, asset/provenance and feasibility notes. Clearly label "Storyboard / hình concept — chưa phải animation hoàn chỉnh". Essential content and CTA readable; keyboard controls, visible focus, no horizontal overflow at 390px. Keep automatic motion minimal in this review page and respect reduced motion. Avoid a long animation implementation or exhaustive unrelated app tests. Check the new route, all three frames, image loading, flavor controls and mobile layout; provide actual screenshots in your QA attachment if possible. No need to export/download a ZIP.

TECH REUSE for later feasibility: existing R3F/Drei and Motion; GSAP/SplitText/MorphSVG/ScrollTrigger only if genuinely needed later. Poly Haven CC0 for suitable HDRIs/textures. Do not hand-code a liquid simulation or add several duplicate animation engines for a storyboard. Preserve the prototype framework; the real app architecture remains React/Vite + Hono/Drizzle/PostgreSQL.

Return: exact synced storyboard preview URL, the 3 keyframes, proposed motion beats, actual image/asset provenance and license limitations, checks really performed, and any visual-quality gaps. Do not call the design approved. Stop for user review of C01.
```

## Nhật ký

- Trước gửi: menu model v0 hiển thị **Using ChatGPT plan**, model **v0 Mini**.
- Đã gửi brief một lần trong chat Elixir hiện có; v0 hiển thị “Reviewing your request...” và bắt đầu xử lý. Không chấp nhận lời mời bật thông báo trình duyệt.
- Đã có route review trực tiếp và ba keyframe; ghi nhận kiểm tra ở dưới.

## Kiểm tra bản phác

- [Route review trực tiếp](https://elixir-ui-prototype-elixir-app-preview-6582986e5ab00cad.v0.build/design/c01-storyboard).
- Đã mở độc lập trên native Edge bằng cua-driver: cả ba lựa chọn frame chuyển đúng trạng thái và tải ảnh concept tương ứng. Khung 02 tự chọn cà phê; khung 03 trở về xoài.
- 01: ly trà xoài nghiêng, đá/condensation và vòng xoài/splash trên nền màu ấm. 02: cà phê/sữa với dải chuyển hình, miền màu chuyển xoài sang espresso. 03: ly xoài và nguyên liệu lơ lửng trên nền kem, phía dưới có teaser nối tiếp.
- Đánh giá: chất lượng hình đồ uống cao hơn model nguyên thủy R2.1; chưa chứng minh có thể dựng lại nguyên hình ảnh bằng WebGL nhẹ. Ba ảnh là concept do công cụ tạo ảnh trong v0 chuẩn bị, không phải model GLB đã nghiệm thu hoặc tài nguyên production đã rà soát đầy đủ quyền sử dụng.
- Giới hạn: các vị phụ dùng poster prototype cũ, có nhãn; không coi là ba concept mới cho mỗi vị. Khung 03 thể hiện đích đến của chuyển cảnh hơn là một sơ đồ tách cấu kiện vật lý của ly.
- Phát hiện khoảng cách dấu dưới của chữ mở màn với CTA còn quá sát trên desktop. Đã gửi một phản hồi tập trung để sửa; kết quả xác nhận bên dưới.
- v0 tự báo TypeScript và browser 390px không tràn ngang, ảnh tải và đổi vị hoạt động. Chưa coi đó là kiểm chứng mobile/WebGL độc lập trên điện thoại thật.
- Ảnh Edge lưu cùng thư mục: `c01-storyboard-edge-opening.png`, `c01-storyboard-edge-transition.png`, `c01-storyboard-edge-discovery.png`. Đây là ảnh cửa sổ, có thể chỉ hiện một phần frame khi cuộn; không phải export nguyên ảnh concept.

## Tiếp tục ngày 16/12/2026

Lượt sửa khoảng cách trước đó bị dừng sau 25 giây với thông báo **ChatGPT usage limit reached**. Không bấm Continue with v0 credits. Sau khi người dùng yêu cầu tiếp tục, đã gửi một yêu cầu resume bằng ChatGPT plan; v0 hoàn tất sau 4m15s và tăng line-height, thêm padding cho dấu dưới và khoảng cách CTA. Chỉ sửa stylesheet storyboard, không sinh ảnh mới.

v0 báo commit `b4616ad` đã push lên `v0/refine-c01-homepage`, SyncGit theo revision đó; kiểm tra mở màn ở 1592×764 và 390×844 có ảnh tải được, nguyên dấu tiếng Việt, CTA không chồng. Đây là báo cáo từ v0, không phải source đã xuất vào workspace.

**Đã xác nhận lại trực tiếp trên native Edge:** khung mở màn tải được, cả dấu dưới chữ “ậ” và “ị” hiện đầy đủ, có khoảng trống rõ trước CTA. Ảnh bằng chứng: [mở màn sau sửa](c01-storyboard-edge-opening-fixed.png). Không đo FPS, không gọi ba ảnh concept là animation/WebGL mới đã chạy.

Đã thử nút Điện thoại trên Edge: đổi sang khung hẹp và trạng thái selected đúng. Đây là chế độ bố cục trong trang review, không phải nghiệm thu trên điện thoại thật.

**Trạng thái hiện tại:** sau khi bàn giao ba keyframe, người dùng trả lời “ok tiếp đi”; đã chốt hướng hình ảnh để tiếp tục [motion pilot C01](11-c01-motion-pilot.md). Đây chưa phải duyệt animation/toàn trang. Chưa sinh C02/S03 hoặc triển khai production.
