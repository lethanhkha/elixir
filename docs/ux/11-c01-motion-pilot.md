# C01 — Bản thử chuyển động Flavor Burst

Ngày: 16/12/2026 · Người dùng đã đồng ý tiếp tục sau khi nhận [storyboard ba keyframe](10-c01-storyboard-brief.md).

## Phạm vi đã nhận

Dựng một đoạn trải nghiệm C01 chạy thật: mở màn xoài, chuyển xoài/cà phê và phần cuộn nối vào teaser. Dùng route review riêng `/design/c01-motion` để đối chiếu với storyboard và R2.1. Chưa mở rộng C02/S03 hoặc toàn bộ ba vị. Đây là bước duyệt nhịp chuyển động sau duyệt hướng hình ảnh, chưa phải nghiệm thu toàn trang.

Hình ảnh đã duyệt là raster concept. Bản thử dùng hình dựng sẵn với chuyển động DOM/mask/depth; không gọi đó là model GLB hoặc toàn cảnh WebGL thời gian thực. Chất lượng model/vật liệu production vẫn cần đầu bài riêng nếu phát triển cảnh tương tác 3D thực sự.

## Prompt v0

```text
The user approved the three C01 storyboard keyframes and said to continue. Build a focused WORKING MOTION PILOT now, not more storyboard images or a written plan. Use the connected ChatGPT plan only; never switch to v0 credits, purchase, upgrade or deploy production. If the plan blocks, report it.

Add /design/c01-motion in the existing prototype. Keep /design/c01-storyboard as the approved visual reference and keep /, menu/customizer/cart and staff POS intact. This is a pilot of one C01 sequence, not additional product screens. Sync the route into the existing App Preview; provide the exact usable preview link. Do not spend a long run exporting assets, creating repeated QA videos or testing unrelated flows.

ART DIRECTION: Preserve the approved Flavor Burst imagery, warm cream/dark ink/coral/mango/espresso territory, oversized Vietnamese typography, premium appetizing drink materials and asymmetric composition. The three generated stills in the storyboard are the visual baseline. Keep the fixed Vietnamese descender/CTA gap from b4616ad. The full experience should feel like a drink campaign, not a review dashboard, plain slideshow or generic SaaS cards.

HONEST RENDERING: This pilot is a hybrid of pre-rendered concept imagery and real browser motion (DOM, masks, transforms and optional texture layers). Do not label a moving flat image as actual WebGL or claim the generated still contains independently animated 3D objects. Do not reuse the old primitive R2.1 cup as the visual centerpiece. The small reviewer/prototype strip can explain "Bản thử motion · hình dựng sẵn + chuyển động giao diện"; keep technical implementation notes out of customer-facing hero copy. Do not build a heavy fluid simulator or hand-write a complex shader. Do not generate new imagery unless indispensable, and do not invent asset URLs. No paid assets/integrations.

IMPLEMENT THREE CONNECTED BEATS:
1 OPENING / BAT VI: Immediately show Elixir identity and usable menu CTA while imagery loads. After the primary image is ready, run a deliberate 1.5-2s entrance once: a close crop/scale glimpse, reveal the stage with a sweeping mask, pull back/settle the cup composition, and stagger the giant headline as whole Vietnamese words or grapheme-safe segments. Preserve dots/diacritics and accessible full text. Use transforms and compositing to create impact rather than opacity-only fade. No blocked loader, no flash/strobe, no requirement to watch the intro before using CTA. Add a discreet "Xem lại mở màn" control for review; replay must be optional and must not scroll or clear chosen flavor.
2 FLAVOR SWITCH: Two accessible buttons only for this pilot: "Trà xoài" and "Cà phê sữa đá". Selecting the other flavor must orchestrate the whole scene in ~0.7-1s: imagery swept by a curved liquid-inspired SVG/CSS mask, background palette shift, headline transition and accent motion together. Use the approved coffee midpoint art as a bridge/destination with a clear resolved coffee state. The state is actual flavor selection, not screenshot frame tabs. Both directions work. Fast repeated selection must settle on the last input; cancel superseded animations without stacking timeouts, stale callbacks or flicker. Keep selected/focus state clear and don't mutate cart. Avoid animating the same DOM property with two engines.
3 SCROLL TO DISCOVERY: A short, continuous narrative section using the approved discovery composition and editorial labels. Coordinate image scale/position, word reveal and the featured-drink teaser so the hero connects visually to the content. No hard cut into unrelated cards and no long scroll jail. Aim for roughly 1-1.5 additional viewports on desktop, with natural scrolling. A matching-element/image transition can suggest continuity, but don't claim separate moving ingredients if using one raster. On phone, use a readable vertical sequence and lighter transforms without trapping touch scroll. Teaser CTA goes to the existing /#menu, not a new C02 build.

CRAFT: Large readable typography, clear contrast on all imagery, restrained supporting text, no overlapping CTA/diacritics. Header/navigation/CTA remain stable enough to click. Tiny tactile button feedback and subtle bounded pointer depth are optional, not required on touch. No fake reviews, addresses, opening times, awards, health claims, recipe quantities, checkout success, automatic order acceptance or ETA. No autoplay audio. This is a fictional beverage prototype.

REUSE LIBRARIES: Start with existing Motion for React and CSS/SVG masks. Use GSAP/ScrollTrigger/MorphSVG/SplitText only if they materially simplify the shared timeline; GSAP tools are available free for commercial use under GSAP's license, not MIT. Do not install several competing engines, a new design platform, smooth-scroll framework or physics engine. Respect prefers-reduced-motion plus a visible "Giảm chuyển động" toggle: full usable content, stable selected flavor image/palette, no automatic intro/continuous parallax/scrub. Pause nonessential offscreen motion; don't animate heavy blur/filter continuously. No infinite ambient loops needed for impact.

FOCUSED VALIDATION: Test the new route at desktop and 390px phone; intro/replay; mango->coffee->mango; rapid alternating taps ending in each flavor; reduced motion on/off and keyboard controls; normal touch/scroll and working menu link; no horizontal overflow, missing images, console errors or CTA clipping. A few meaningful checks and one short QA recording/screenshots are enough; no repeated broad audits, ZIP/download workflow or lengthy re-recordings. Separate observed outcomes from performance estimates; don't invent FPS/CWV results. State actual libraries added, image provenance and limitations. Make the draft preview usable, stop for user review of this motion pilot, and do not advance to other screens or full 3-flavor production.
```

## Nhật ký và kết quả

Đã gửi prompt một lần trong chat Elixir hiện có. v0 nhận xử lý bằng luồng ChatGPT plan, xác nhận Motion for React đã có và tái sử dụng asset/storyboard. Sau một phản hồi sửa lỗi reveal, bản thử đã hoàn tất và kiểm tra tương tác trên Edge. Chờ người dùng duyệt nhịp chuyển động; không xuất source local hoặc triển khai production.

## Kiểm tra độc lập trên Edge trong lúc dựng

Đã mở route `/design/c01-motion` bằng cua-driver. Thấy mask cong ở giữa chuyển cảnh; khi kết thúc, ảnh/chữ/nút selected khớp vị mới. Chuỗi bấm nhanh kết thúc ở cà phê và ở xoài đều về đúng vị sau khi ổn định. Xem lại mở màn khi đang chọn cà phê không tự reset vị. Bật giảm chuyển động vẫn chọn vị và hiển thị nội dung được; tắt lại được. Đây là kiểm tra thao tác và quan sát, chưa đo FPS/CWV.

Phát hiện lỗi sau chuỗi đổi vị/replay/giảm chuyển động bật-tắt: tiêu đề “Bên trong một ngụm.” không hiện dù ảnh, đoạn mô tả và teaser đã có, cả khi cuộn tới đáy. Đã gửi một phản hồi tập trung trong lượt đang chạy, kèm chuỗi tái hiện để v0 sửa. Chưa coi đoạn cuộn đạt.

Ảnh quan sát: `c01-motion-edge-switch.png`, `c01-motion-edge-coffee.png`, `c01-motion-edge-replay.png`, `c01-motion-edge-reduced.png`, `c01-motion-edge-discovery.png`. Ảnh tĩnh không chứng minh độ mượt trên mọi thiết bị.

### Kiểm tra lại sau sửa

Đã thấy tiêu đề xuất hiện trên Edge sau bản sửa. Sau đó lặp lại đúng chuỗi: đổi vị nhanh kết thúc cà phê → xem lại mở màn → giảm chuyển động ON → chọn xoài → giảm chuyển động OFF → cuộn xuống khám phá. Tiêu đề hai dòng vẫn hiện đầy đủ; toggle ở trạng thái OFF và xoài được chọn. Ảnh bằng chứng: [khám phá sau sửa](c01-motion-edge-discovery-fixed.png).

CTA của teaser đã được bấm và đưa về `/#menu`; native Edge hiện “Menu hôm nay.” cùng danh mục món, không chỉ kiểm tra href. Đã quay lại bản thử bằng nút Back. Không tạo đơn, không thêm món hoặc kiểm tra thanh toán trong lượt motion.

Giới hạn hình ảnh: vùng coffee dùng ảnh concept chuyển vị đã duyệt, có cả xoài/sữa trong cùng bố cục. Discovery hiện là câu chuyện trà xoài với nhãn riêng, không tự nhận là cấu tạo cà phê khi hero chọn cà phê. Chưa mở rộng vị bơ hoặc model 3D production.

## Bàn giao bản thử

- [Mở C01 Motion Pilot](https://elixir-ui-prototype-elixir-app-preview-6582986e5ab00cad.v0.build/design/c01-motion).
- Mở màn có crop/scale, mask và chữ chuyển động; chuyển hai vị làm đổi ảnh, chữ và sắc độ; có replay và giảm chuyển động; đoạn khám phá nối tới teaser/menu.
- v0 báo hoàn tất sau 16m22s, commit `b94cb19` đã push lên `v0/refine-c01-homepage`. Link Preview trả về khớp route đã mở và kiểm tra trên Edge. Mã nguồn chưa xuất vào workspace, chưa kiểm tra độc lập diff/license của toàn bộ dependency.
- v0 báo chuỗi replay cà phê → reduced ON → xoài → reduced OFF → cuộn đáy qua ở desktop và 390px, có ảnh tải, hai dòng tiêu đề hiện và mobile không tràn ngang. Kiểm tra độc lập Edge và lỗi đã sửa được tách riêng ở trên; chưa thử trên điện thoại vật lý, đo FPS/CWV hoặc nghiệm thu khả năng tiếp cận toàn trang.
- Hình là concept dựng sẵn; motion chạy bằng giao diện/mask/transform. Không phải mô phỏng chất lỏng hoặc cảnh 3D mới thời gian thực. Không có ảnh/model production mới được nghiệm thu trong lượt này.
- Trạng thái: **ĐÃ DUYỆT MOTION PILOT C01** — người dùng trả lời “chốt”. Tiếp tục [hoàn thiện C01](12-c01-homepage-integration.md) theo hướng đã duyệt; toàn trang C01 vẫn cần kiểm tra/bàn giao riêng. Chưa sinh C02/S03 hoặc mở rộng luồng nghiệp vụ.
