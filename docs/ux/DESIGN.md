# Design System: Elixir — UI Prototype
**Brand:** Elixir · Flavor Lab (Single-branch Vietnamese craft beverage brand)
**Locale & Currency:** Vietnamese (`vi-VN`), VND (`35.000đ`), `Asia/Ho_Chi_Minh`

## 1. Visual Theme & Atmosphere
Elixir embodies **Warm Editorial Minimalism** tailored for a modern Vietnamese Gen Z beverage brand ("Pha chút khác biệt"). The interface feels crisp, disciplined, and tactile—pairing a sunlit warm cream paper canvas with deep olive-espresso ink, razor-sharp architectural hairlines, and punchy coral editorial accents. Copy is concise, natural Vietnamese, avoiding marketing fluff and keeping ordering flows fast, scannable, and honest about prototype boundaries.

## 2. Color Palette & Roles
* **Warm Editorial Cream (`#F7F3E7`)**: Primary page canvas, card surfaces, popovers, and inverted text on dark primary buttons.
* **Deep Olive-Espresso Ink (`#232720`)**: Primary typography, display headlines, primary CTA button fills, and active category/tab fills.
* **Vibrant Warm Coral (`#F16D55`)**: Signature brand accent—used for the trailing editorial period (`.`) in headlines, directional arrows (`→`), active slide indicators, focus rings, and alert/destructive emphasis.
* **Fresh Citrus Lime (`#D8E84F`)**: Secondary operational highlight—used for live shift status dots (`Ca demo đang mở`) and active item counters on internal POS screens (`S03`).
* **Warm Sun Gold (`#EAC85B`)**: Secondary warm highlight for featured badges and seasonal drink accents.
* **Flavor Accents**:
  * **Mango Amber (`#E3A33E`)**: Featured fruit tea / mango hero accent.
  * **Roasted Espresso (`#563B2E`)**: Coffee hero accent and dark roast product cards.
  * **Creamy Avocado (`#899D58`)**: Smoothie hero accent and fresh botanical notes.
* **Muted Stone Tint (`#EAE6DA`)**: Subtle 7% ink tint over cream for search inputs, form fields, and secondary surface blocks.
* **Muted Slate Text (`#6A6C63`)**: 58% ink over cream for uppercase eyebrows, helper captions, and secondary metadata.
* **Crisp Warm Hairline (`rgba(35, 39, 32, 0.14)`)**: `1px` architectural borders and section dividers that establish structure without heavy shadows.
* **Soft Coral Wash (`#FDF1EC` with `#E4A899` border)**: Compact prototype notice banners and local simulation disclaimers.

## 3. Typography Rules
* **Display & Headings (`Be Vietnam Pro`, weights 400–800)**: Clean geometric-humanist sans with full Vietnamese diacritic clarity, tight letter-spacing (`-0.02em`), and bold headlines punctuated by a Vibrant Warm Coral period (`.`).
* **Body, UI & Pricing (`DM Sans`, weights 400–700)**: `15px` base body size, `1.5` line-height, and tabular numerals for VND prices (`35.000đ`, `80.000đ`).
* **Micro-Eyebrows**: Uppercase `11px–12px` labels with wide tracking (`0.08em–0.12em`) in Muted Slate Text (e.g., `ELIXIR · MENU ĐỒ UỐNG`, `C03 · GIỎ HÀNG KHÁCH`).

## 4. Component Stylings
* **Buttons:** Sharp architectural squared-off corners (`0px–2px` border radius). Primary actions use Deep Olive-Espresso Ink (`#232720`) fill with Warm Editorial Cream (`#F7F3E7`) text and subtle coral arrow (`→`). Secondary actions use transparent or Cream fill with `1px` Crisp Warm Hairline (`rgba(35, 39, 32, 0.14)`).
* **Cards & Containers:** Squared-off architectural corners (`0px–2px` radius), flat elevation separated purely by `1px` Crisp Warm Hairlines—never heavy drop shadows. Unphotographed drinks use clearly labeled `MINH HỌA` illustration blocks.
* **Inputs & Forms:** Muted Stone Tint (`#EAE6DA`) or Cream background with `1px` Crisp Warm Hairline border (`rgba(35, 39, 32, 0.18)`), squared-off corners (`0px–2px`), clear accessible labels above fields, and inline error + summary feedback.
* **Emblems & Status:** Circular `e` monogram emblem for the brand mark and small `6px–8px` circular dots for live operational or slide indicators.

## 5. Layout Principles
* **Phone-First Ordering, Dense Desktop Workspace:** Customer ordering flows (`C02`, `C03`, `C04`) prioritize clean single-column mobile legibility (`360px–390px`) with sticky bottom summaries that never obscure final form fields, expanding cleanly to 2-column desktop layouts (`1366px`) with a right-hand order summary. Staff POS (`S03`) uses an efficient 2-column desktop split (menu catalog left, live ticket right).
* **Compact Chrome:** Thin prototype notice strip at top, single-row header, and zero promotional hero clutter on utility screens (`C02`, `C03`, `C04`, `S03`).

## 6. 3D Visuals & Motion Specification (Design-to-Code Continuity)
* **C01 Hero 3D & Campaign Art Direction:** Single full-width hero showcasing 3D-rendered flavor-burst drink compositions across 3 slides:
  1. `Trà xoài` (`TRÀ XOÀI · FLAVOR BURST` — `"Bật vị, đổi mood."`, Mango Amber `#E3A33E` splash with translucent ice cubes and mango chunks).
  2. `Cà phê sữa đá` (`CÀ PHÊ SỮA ĐÁ · FLAVOR BURST` — `"Đậm cà phê, dịu vị sữa."`, Roasted Espresso `#563B2E` swirl).
  3. `Sinh tố bơ` (`SINH TỐ BƠ · FLAVOR BURST` — `"Mịn bơ, vị quen thuộc."`, Creamy Avocado `#899D58` blend).
* **Motion & Controls:** Horizontal slide control bar directly beneath the hero with `← →` buttons, 3 progress indicators (coral active pill), `01 / 03` counter, and `Tạm dừng` / `Tự chuyển đã tắt` toggle.
* **Target Frontend Runtime Spec (Next.js / R3F / Motion):** Preserves `artwork-enter` (`550ms ease-out`), `copy-enter` (`420ms ease-out`), `8000ms` auto-advance (pausing on hover/focus/hidden tab), `motion/react` easing `[0.22, 1, 0.36, 1]`, React Three Fiber + Drei (`ContactShadows`, `RoundedBox`, `MeshPhysicalMaterial`) 3D cup/ice/fruit scene capability, and strict `prefers-reduced-motion: reduce` support. *(Note: Stitch renders static/CSS visual screens without a live WebGL runtime; visual fidelity and motion controls are preserved in the UI, while interactive WebGL/Framer Motion behavior is specified here for code implementation.)*
