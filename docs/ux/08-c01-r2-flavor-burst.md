# C01-R2 — Flavor Burst

Ngày: 14/12/2026. Người dùng đã chốt **A — Flavor Burst** trong chat. Đây là duyệt hướng dàn cảnh; bản thiết kế cuối vẫn cần được xem lại. Chỉ sửa hero C01 và các thành phần trực tiếp liên quan, chưa sinh C02/S03.

## 1. Mục tiêu và tiêu chí

Chuyển hero từ ly trong card sang cảnh đồ uống rộng, chữ ELIXIR ở hậu cảnh, ly rõ chất liệu ở tiền cảnh, nguyên liệu ở nhiều lớp chiều sâu. Ba vị xoài/cà phê/bơ có chuyển cảnh thống nhất và nhận diện riêng. Ưu tiên vật liệu/model, bố cục và một chuyển động có chủ đích trước số lượng hiệu ứng.

- Intro khoảng 1,8 giây sau khi asset sẵn sàng; chữ/CTA đọc được ngay từ HTML.
- Đổi vị khoảng 0,8–1,2 giây; chọn liên tiếp phải kết thúc ở vị cuối, không xếp hàng animation hoặc đổi giỏ.
- Mobile chạm đổi vị, cuộn tự nhiên; reduced motion là một bố cục đẹp với hành vi trực tiếp.
- Một canvas chính; xác định rõ WebGL, loading và poster fallback. Không gọi poster là cảnh 3D đã chạy.
- Kiểm tra 1440px, 390px, 360px, bàn phím, CTA/menu và thao tác đổi vị nhanh. Chưa đặt nhãn 60fps/CWV nếu chưa đo.

## 2. Nguồn và asset đầu vào

| Hạng mục | Nguồn/định hướng | License/trạng thái | Dung lượng |
|---|---|---|---|
| Tham chiếu choreography | [Fizzi source](https://github.com/prismicio-community/course-fizzi-next) | Apache-2.0; repo archive; không bê nhãn soda hoặc CMS | Chưa tải, chỉ tham chiếu phần phù hợp |
| Ánh sáng studio, nếu cần HDRI | [Studio Small 03 — Greg Zaal/Poly Haven](https://polyhaven.com/a/studio_small_03) | CC0 theo trang asset và [license](https://polyhaven.com/license) | Chọn bản 1K để thử, chưa tải/chưa đo; không dùng mặc định bản 4K/16K |
| Ly/nhãn | Ưu tiên nâng asset hiện có thành ly có profile, miệng/thành/đáy/nhãn đúng; dùng model ngoài chỉ khi rõ nguồn/license | Hình học và nhãn tự tạo trong prototype phải được v0 liệt kê; chưa xác nhận chất lượng mới | Chưa có bản R2 |
| Xoài, cà phê, bơ, đá | Dùng asset phù hợp hoặc hình học đã dàn/sửa có chủ đích qua helper; không lấy model chanh thay xoài hoặc dùng GLB không tồn tại | Chưa có asset ngoài được chọn; v0 phải bàn giao nguồn/license của asset thực dùng | Chưa có bản R2 |
| Poster | Render/hình tự chuẩn bị đồng bộ với từng cảnh | Cần ghi nguồn thực tế khi v0 bàn giao; ảnh dự phòng không thay bằng chứng 3D | Chưa có bản R2 |

Các nguồn là đầu vào, không phải xác nhận asset đã được đưa vào scene. Chưa tải model hoặc ảnh bên ngoài vào dự án local. Có thể dùng helper ánh sáng dựng sẵn thay HDRI nếu chất lượng phù hợp, giảm phụ thuộc mạng.

## 3. Prompt C01-R2

```text
The user has approved art direction A — FLAVOR BURST for ELIXIR. Implement one focused revision, C01-R2, in this existing v0 project. Refine ONLY the homepage hero and directly related flavor controls/header spacing. Keep the existing story, menu/customizer/cart, pickup section and /staff/pos functional. Do not create other screens, backend/auth/payments, deploy/publish, or audit unrelated POS workflows. The final design still needs user review.

Use the connected ChatGPT plan. Do not upgrade, subscribe, purchase assets, activate a trial, switch billing or click Continue with v0 credits if the plan is blocked. Stay with the available model. Report a real limit instead of bypassing it.

WHY THIS REVISION: R1 feels like a small procedural cup in a framed card. The user wants a striking, crafted 3D beverage campaign hero. Raise model/material quality, composition and camera choreography together. More particles alone will not satisfy the brief. Reference the material/lighting craft of https://www.igloo.inc/ and https://lusion.co/ without copying their branding/assets; beverage handoff inspiration: https://rasas.co/resources/kinza-build/ (an independent concept, not free source). Reusable code reference: https://github.com/prismicio-community/course-fizzi-next (Apache-2.0, archived). Do not transplant its Next/Prismic CMS or soda brand. The eventual app remains React/Vite; keep the current prototype framework for this revision.

ART DIRECTION: cream/ink with vivid mango amber, coffee caramel and avocado green. A full-width, immersive scene rather than an outlined product card. Oversized ELIXIR typography behind the cup, intentional negative space, one hero cup tilted slightly toward the viewer, ice and ingredients at distinct depths. Strong editorial hierarchy and appetizing materials. Headline remains "Pha chút khác biệt." and CTA "Khám phá menu" -> existing #menu. Keep Vietnamese font support. Text and CTA must remain legible and unoccluded on both screen sizes. Do not add generic neon grids, SaaS cards, an ice-world portal or a long pouring sequence; the approved direction is Flavor Burst.

PRODUCT QUALITY FIRST: before choreographing many objects, inspect the cup close-up. It needs a convincing tapered/curved silhouette, rim and visible wall/base thickness, readable ELIXIR label, liquid depth/meniscus, controlled transparency, ice variation, a plausible straw/lid if included and deliberate soft reflections/shadows. Avoid a plain opaque cylinder with white cube ice, floating label text or toy-like oversized ingredients. Use a suitable licensed model if available and keep the source; do not invent a GLB URL or assume an asset is free because its page is public. A carefully authored profile/geometry is acceptable with existing Three/Drei helpers if that produces a better beverage. Reuse material/staging helpers; do not build a custom liquid shader, physics engine or water simulation.

Mango tea: translucent amber tea, recognizable golden mango pieces with peel/flesh distinction and ice. Milk coffee: dark coffee/caramel and milk contrast, ice and restrained coffee accents. Avocado smoothie: opaque creamy green drink with avocado flesh/pit accents. Give each flavor an authored scene/material composition, not just a hue swap. Do not silently substitute citrus for mango. Use one strong cup asset and controlled accessories rather than adding many weak objects. Existing posters can be replaced with coherent prepared images if needed, but images/CSS tilt are not the requested real-time 3D.

CHOREOGRAPHY (targets, tune to the actual result): HTML title/CTA and a matching poster are visible immediately, independently of the WebGL chunk. Once ready, a short approx 1.8-second intro: cup enters from depth, camera arcs gently, near/far ingredients follow distinct curved paths, a studio highlight reveals the rim/materials, then the whole scene settles into a striking advertising composition. Avoid endlessly spinning the cup or constant explosions. Gentle desktop pointer parallax is optional and constrained; touch must not depend on hover. On flavor selection, a single approx 0.8–1.2-second sequence coordinates the outgoing/incoming ingredients, cup angle/material, background accent and active label. Latest selection wins immediately in semantic state; cancel/replace an in-flight transition cleanly. No animation queues, stale labels or cart changes. Scroll should hand off naturally to the existing content; do not lock or hijack scrolling.

IMPLEMENTATION: one real R3F canvas with Drei staging/material helpers. Prefer existing motion infrastructure if sufficient. GSAP is available free under its license for a coordinated 3D timeline if needed; do not have GSAP and Motion both drive the same properties. Use helper-based lighting or, if useful, a low-resolution studio HDRI such as https://polyhaven.com/a/studio_small_03 (CC0; start at 1K and retain source). Verify actual file URLs before use, host necessary assets locally, do not depend on remote hotlinks or fetch a default huge environment. Do not fabricate downloaded byte sizes. Bound device pixel ratio, transparent layers, particles and draw work; stop unnecessary updates when the hero is offscreen. A transmission helper can be used selectively; do not stack expensive glass passes everywhere. Keep accessible text/UI outside the canvas.

ROBUSTNESS: three keyboard/touch flavor controls with selected state and visible focus: Trà xoài, Cà phê sữa đá, Sinh tố bơ. Keep "Không thêm vào giỏ" as subtle helper text. Controls remain available while transitioning. Honor OS reduced motion and the existing manual reduce-motion control; use a beautiful stable composition/direct flavor change with no intro/parallax when reduced. Provide an error boundary/loading timeout and a deliberate flavor-matched poster if WebGL is unsupported or assets fail, never an infinite spinner or blank hero. Keep fallback status accurate and unobtrusive; do not put implementation jargon in the main marketing copy. Let mobile scroll normally. On 390/360px, adapt scene arrangement/typography/ingredient count, keep CTA visible and controls large enough. No autoplay audio.

CHECK AND HAND OFF: verify the final built preview, not only an intermediate canvas. Review desktop 1440px and mobile 390/360px screenshots, quick repeated flavor selections, keyboard focus/Enter, reduce-motion mode, scrolling, menu CTA and a minimal existing-menu smoke check. Fix material/composition defects visible in your screenshots before wrapping up. Report whether the final test environment actually rendered WebGL 2 or used the poster; do not call a fallback recording proof of 3D success. No FPS, CWV or accessibility compliance claim without measurement. If WebGL 2 cannot be tested here, state the limit clearly and still finish the implementation/fallback.

Return a working C01-R2 preview, concise changes versus R1, actual libraries/assets/source/license and measured file sizes where available, real checks performed and remaining limits. Stop after this one homepage revision for user review. Do not generate C02/S03.
```

## 4. Nhật ký và kiểm tra

Trước khi gửi: giao diện v0 ngày 14/12 cho biết Use ChatGPT plan bật, model v0 Mini, monthly credit 4.84, gifted/purchased 0.00. Chưa suy ra quota ChatGPT còn lại từ số credit này.

Trạng thái: **V0 HOÀN TẤT — CHỜ XEM R2, 3D CHƯA ĐƯỢC XÁC NHẬN**. Đã gửi đúng prompt mục 3 một lần trong [chat Elixir hiện có](https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6). Giao diện đóng gói thành “[Pasted 21 lines]”. v0 hiển thị “finished responding”, thời gian 15m9s; không có thông báo quota chặn lượt này. Kết quả R1 không được dùng làm PASS cho lượt này.

## 5. Bàn giao R2 và giới hạn

Mở [chat Elixir trên v0](https://v0.app/lethanhkhas-projects/chat/elixir-ui-prototype-mcJFShhKku6), chọn **Workspace / App Preview** ở bản Latest. Preview nháp trong workspace mở và tương tác được. Kiểm tra link gốc từng dùng cho R1 trả về Proxy unauthorized trong phiên này; không dùng link đó làm link bàn giao R2, không vượt chặn truy cập hoặc tự publish để thay thế.

v0 báo đã chuyển sang hero rộng, dựng ly thuôn có profile, vật liệu/phụ kiện riêng ba vị, chuyển vị có thể ngắt và fallback theo vị. Đây là mô tả triển khai từ v0, không phải xác nhận thị giác độc lập về cảnh 3D. Có video QA “C01-R2 homepage review” báo **6 passed**, kiểm tra poster/điều khiển/bàn phím/reduced motion/menu. v0 báo TypeScript và whitespace checks đạt; chưa chạy lại trong workspace local vì chưa xuất mã nguồn ứng dụng.

**Giới hạn 3D còn mở:** cả môi trường QA v0 và preview trong trình duyệt đánh giá đều không hiện canvas cuối, đang dùng ảnh dự phòng. v0 xác nhận không có WebGL 2. Đã thử truy cập Edge native để có môi trường khác nhưng cửa sổ đang thu nhỏ và công cụ không lấy được trạng thái; chưa điều khiển trang hoặc thay cấu hình máy/flag bảo mật. Cần xem bản Latest trong trình duyệt hỗ trợ WebGL 2 trước khi chốt độ đẹp, camera, vật liệu hoặc độ mượt của cảnh thật. Không công bố cảnh 3D đã PASS, 60fps hoặc đạt Core Web Vitals.

### Kiểm tra độc lập trên bản R2

| Kiểm tra | Quan sát | Trạng thái |
|---|---|---|
| Preview nháp cuối | Trang mở, chữ/CTA/poster hiển thị | PASS phần HTML/poster |
| Desktop 1440px | documentWidth 1425px; CTA cao 54px, không thấy tràn ngang | PASS trong viewport đã thử |
| Mobile 390×844 | documentWidth 375px; CTA y≈344px, cao 48px; nút vị 113×66px | PASS layout đã thử |
| Mobile 360×800 | documentWidth 345px; CTA y≈359px, cao 48px; xem trực tiếp ảnh trang | PASS layout đã thử |
| Chọn vị liên tiếp | Cà phê → bơ → xoài → bơ: cuối cùng chỉ bơ aria-pressed=true, nhãn bơ đúng | PASS trạng thái/poster; chưa thử animation WebGL |
| Bàn phím | Enter chọn cà phê; focus nằm ở nút; outline 3px màu coral | PASS thao tác đã thử, chưa kiểm tra screen reader |
| Giảm chuyển động | Enter bật trạng thái Đã giảm chuyển động rồi tắt lại được | PASS toggle; chưa xác nhận OS preference/scene 3D |
| Giỏ sau đổi vị | Nút giỏ vẫn ghi 0 món | PASS |
| CTA/menu | CTA dẫn #menu; customizer trà xoài mở/đóng được, L + trân châu = 50.000đ | PASS smoke check; không gửi đơn hoặc thanh toán |
| Ảnh dự phòng | Xoài/cà phê đã thấy tải xong; bơ đã đổi nhãn/active và quan sát thay ảnh trong luồng chọn; thời điểm mới đổi có khoảng chờ tải | PARTIAL: chưa đo tải mạng hoặc xử lý lỗi ảnh |
| Cảnh thật và hiệu năng | Không có canvas cuối trong môi trường đánh giá | CHƯA XÁC NHẬN |

Viewport tạm đã reset sau khi kiểm tra. Không sinh C02/S03 hoặc sửa POS trong lượt này. Bản R2 chưa được người dùng duyệt.

### Thư viện, asset và hạn mức thực dùng

Theo bàn giao của v0: dùng dependency đã có **React Three Fiber 9.8.2, Drei 10.7.9, Three.js 0.187.0**; không thêm package hoặc model 3D bên thứ ba. Không dùng HDRI Poly Haven hoặc mã Fizzi mới trong lượt này; chúng là nguồn tham khảo/ứng viên, không được ghi thành asset đã tích hợp.

v0 báo poster kế thừa: xoài **1.170.739 bytes**, cà phê **1.423.763 bytes**, bơ **1.446.226 bytes**. Chưa đo lại độc lập; metadata nguồn/license của các ảnh không có trong repo theo v0. Khi xuất mã sang ứng dụng thật cần làm rõ nguồn và tối ưu ảnh, chưa coi bộ asset đã sẵn sàng để phát hành.

v0 báo lưu local commit `a905e60`, chưa push/deploy, giữ các chỉnh sửa global/POS có sẵn ngoài phạm vi. Đây là commit trong môi trường v0, không phải repository đã tạo trong `T:\Projects\web\Elixir`.

Sau lượt: Use ChatGPT plan vẫn bật, monthly credit hiển thị **4.84**, gifted/purchased **0.00** như trước lượt. Không suy ra quota ChatGPT còn lại hoặc đảm bảo không có cập nhật credit trễ. Không nâng gói, mua credit hoặc chuyển billing.

## 6. Kiểm tra trực tiếp Edge — phát hiện lỗi cần sửa

Theo yêu cầu người dùng, đã điều khiển cửa sổ Edge đang mở Elixir, mở link **Open preview** từ workspace thành tab riêng. Trang R2 vẫn hiện **Ảnh sản phẩm** khi mở mới và đổi sang cà phê; chưa thấy cảnh 3D. Nút giảm chuyển động không ở trạng thái đã bật. Không dùng bản ghi QA v0 làm bằng chứng cho Edge.

Đã đọc `edge://gpu`: WebGL và WebGPU báo hardware accelerated. Kiểm tra độc lập [WebGL 2](https://get.webgl.org/webgl2/) trên cùng Edge hiện **Your browser supports WebGL2** và khối lập phương; vì vậy không được quy lỗi native Edge thiếu WebGL 2 như môi trường QA. Không thay flag, quyền, driver hoặc cấu hình bảo mật.

Đã mở DevTools đọc console của preview: thấy HMR, React DevTools và cảnh báo ảnh LCP; không thấy lỗi render giải thích sự cố ở các thông báo đã đọc. Đã xem source map của `drink-scene-canvas.tsx` và `drink-showcase.tsx` qua Sources; chưa xác định nguyên nhân từ đoạn mã quan sát được. Chưa thực thi JavaScript trong console hoặc sửa live source. Đã đóng DevTools và các tab kiểm tra GPU/WebGL; giữ tab Elixir để kiểm tra lại.

Kết luận mới: **R2 FAIL yêu cầu hiển thị 3D trên Edge có WebGL 2**. Cần sửa tải/khởi tạo scene, không yêu cầu người dùng tự kiểm tra thay ở bước này. Thiết kế A vẫn giữ nguyên; không mở rộng màn hình.

### Prompt sửa lỗi R2.1

```text
C01-R2 has a confirmed rendering bug on the user's real Microsoft Edge. Fix ONLY scene initialization/loading/fallback for the approved Flavor Burst hero in this existing project. Do not redesign the art direction, touch other screens/POS/business logic, publish/deploy, upgrade, purchase or change billing. Use the connected ChatGPT plan; stop if it is blocked.

Independent reproduction: I controlled native Edge, opened your workspace's Open preview link in a separate tab, left reduced motion OFF, and waited. The initial mango scene and coffee selection both remain at "Ảnh sản phẩm". Edge's GPU page reports WebGL hardware accelerated. On the SAME Edge, https://get.webgl.org/webgl2/ explicitly reports "Your browser supports WebGL2" and renders its cube. Therefore native Edge capability is confirmed; your QA browser's missing WebGL 2 is a separate environment limitation, not the explanation for this app failing on Edge. Reading the preview console showed HMR/React messages and an LCP image warning, no useful scene error. The drink-scene-canvas and drink-showcase source maps are loaded. No browser flags/settings were changed.

Diagnose rather than guess. Inspect drink-showcase.tsx and drink-scene-canvas.tsx for capability probes, mount/visibility conditions, dynamic import, Canvas/Suspense readiness callbacks, timeout cleanup/stale closures, Strict Mode cleanup and error boundaries. Check whether Drei Environment presets, Text fonts or other "helpers" silently fetch external assets and suspend forever. The previous brief required no fragile remote dependencies: replace such dependencies with local verified files or helper lighting/textures that do not require external fetches if necessary. Do not force-enable rendering on an unsupported browser or remove legitimate fallback protections. A small explicit safe scene should be able to reach first-frame readiness before optional effects/assets are introduced.

Keep truthful diagnostics in development/prototype only: distinguish unsupported WebGL 2, reduced motion, import/asset failure, render error and initialization timeout; preserve useful errors instead of silently collapsing them all to an image. Keep marketing copy free of implementation jargon. Ensure the final scene readiness is based on a real rendered frame, handles rapid flavor changes, and does not get disabled by a stale timer after it becomes ready.

Check the root cause with meaningful targeted tests or reproducible checks. Your QA environment may still lack WebGL 2; do not claim a full 3D visual pass from a poster. Finish the repair and keep Preview available so I can reload the same native Edge tab to verify the actual result. Preserve desktop/mobile layout, the three flavors, reduced motion, fallback and menu/cart. Return the actual root cause, specific repair, dependencies/assets that were involved and what was verified. Stop after this focused bug fix.
```

Trạng thái R2.1: **ĐÃ LƯU SỬA LỖI — CHỜ KIỂM TRA LẠI EDGE**. Lượt đầu dừng sau 9m32s vì ChatGPT usage limit reached; không chuyển sang v0 credits. Ngày 15/12, theo yêu cầu tiếp tục, đã gửi một yêu cầu ngắn tiếp tục đúng lượt sửa bằng ChatGPT plan; v0 nhận và hoàn tất sau 8m13s.

v0 báo chuyển readiness từ lúc tạo renderer sang sau frame thực, bỏ qua callback cũ khi timeout/đổi vị; không có remote font/texture cảnh hoặc dependency mới. TypeScript, git diff --check và QA “C01-R2.1 Scene QA” 3 passed là kết quả v0 báo; QA chỉ chạy fallback do thiếu WebGL 2. Không push/deploy hoặc mở rộng màn hình. Chưa khẳng định lỗi Edge đã hết.

Lần thử nối lại native Edge ngày 15/12 bị chặn vì cửa sổ Elixir đang thu nhỏ. Đã thử khôi phục qua taskbar Seelen nhưng công cụ không đưa được cửa sổ lên; không tiếp tục dùng tọa độ sau lỗi. Cần người dùng khôi phục cửa sổ Elixir trên Edge một lần, sau đó agent tự reload/đổi vị/kiểm tra scene. C01 tiếp tục CHƯA DUYỆT.


## 7. Kiểm tra bằng cua-driver ngày 15/12/2026

Theo yêu cầu dùng cua-driver, đã dùng bản 0.73.0 và daemon hiện có ở chế độ standard. CLI trong sandbox không thấy desktop thật; chạy CLI qua quyền được cấp thì kết nối daemon thành công. Không cài lại, nâng cấp, đổi permission profile hoặc dừng daemon.

Cửa sổ Edge Elixir cũ không còn trong inventory. Đã mở cửa sổ Edge mới bằng launch_app, truy cập đúng URL Open preview của workspace. Chụp [ảnh kiểm tra Edge](edge-r21-check.png). Trang vẫn hiện “Ảnh sản phẩm”, giảm chuyển động=false. Đổi sang cà phê bằng foreground delivery thành công (nút cà phê selected=true, nhãn cà phê đúng), vẫn là ảnh dự phòng. Background click ban đầu không đổi trạng thái nên không tính là thành công.

**Kết quả: preview hiện hành vẫn FAIL yêu cầu cảnh 3D.** Chưa coi R2.1 đã sửa được lỗi native Edge. Giả thuyết cần kiểm tra tiếp: code đã lưu trong checkout chưa đồng bộ vào preview đang phục vụ; trang hiện hành không có chẩn đoán mới được v0 mô tả. Chưa đủ bằng chứng kết luận đây là nguyên nhân.

Đã mở chat v0 bằng Edge và chuẩn bị nội dung yêu cầu kiểm tra đồng bộ bản sửa vào Preview. Chưa gửi yêu cầu đó: UI thay đổi kích thước/vị trí khi foreground, thao tác chọn Chat chưa xác nhận được kết quả. Không tính thông báo input sent là bằng chứng gửi prompt. Có thể còn nội dung nháp trong composer. [Ảnh workspace hiện hành](v0-sync-check.png) cho thấy vẫn đang ở Workspace với ảnh dự phòng. Không phát sinh lượt AI mới trong bước cua-driver này. Chưa publish/deploy hoặc duyệt thiết kế.


## 8. Đã xác nhận cảnh 3D thật trên Edge — 15/12/2026

Theo yêu cầu tiếp tục đến khi 3D hiện được, đã gửi một prompt yêu cầu đồng bộ bản sửa vào draft Preview, cho phép commit/push nội bộ cần thiết cho Preview, không deploy production hoặc đổi billing. v0 hoàn tất sau 10m23s, báo sync nhánh `v0/refine-c01-homepage` ở commit `d36f9b9`. Đây là commit môi trường v0, không phải Git repo local.

Nguyên nhân cụ thể v0 xác định: nội dung `Canvas fallback` của React Three Fiber có thể được mount cả trong nhánh thành công; effect trong fallback đánh dấu scene là render-error. Đã bỏ side effect đó. Readiness/timeout sửa ở lượt trước được giữ. Dải prototype có ID C01 · R2.1 để nhận diện. v0 báo QA WebGL 2 5 passed và TypeScript đạt; có push để cập nhật draft, không deploy production.

**Kiểm tra độc lập bằng cua-driver trên Edge đã PASS hiển thị 3D:** mở mới đúng URL từ Open preview, thấy ly dựng có hình học/vật liệu/nhãn và nguyên liệu rời trong cảnh, trạng thái Cảnh 3D; chọn cà phê và bơ thành công, nhãn/selected state khớp, model/màu/phụ kiện tương ứng vẫn render. Không dựa riêng vào nhãn Cảnh 3D: đã xem ảnh chụp trực tiếp cả ba vị.

- [Trà xoài 3D trên Edge](edge-r21-3d-mango.png).
- [Cà phê 3D trên Edge](edge-r21-3d-coffee.png).
- [Sinh tố bơ 3D trên Edge](edge-r21-3d-avocado.png).

Cửa sổ được đặt 1440×1000 để xem cảnh. Đã thử nút giảm chuyển động nhưng thao tác native chưa xác nhận được selected=true; không tính PASS cho bước đó. v0 có QA reduced-motion, nhưng không thay kết quả độc lập. Chưa đo FPS, Core Web Vitals, mobile WebGL hoặc screen reader. Không ghi thành nghiệm thu toàn bộ motion/accessibility.

Đường xuất ZIP bị treo dù đã đặt timeout; đã dừng và reset kết nối, không tải lại. Chưa xuất được mã nguồn local. Hướng sửa trực tiếp trên v0 đã thành công nên chưa tạo app thay thế hoặc đổi kiến trúc.

**Trạng thái hiện hành: lỗi không hiện 3D đã được giải quyết trên Edge trong phiên kiểm tra. C01 vẫn CHỜ DUYỆT THỊ GIÁC.** Model/vật liệu hiện cách điệu; chưa coi là đạt chất lượng tham chiếu Igloo/Lusion hoặc đã đáp ứng toàn bộ mong muốn thẩm mỹ của người dùng. Các mục FAIL ở trên là lịch sử trước commit sửa.
