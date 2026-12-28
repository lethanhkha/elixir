# ELIXIR — UI DESIGN PILOT 01

Create an interactive visual prototype for **Elixir**, a fictional Vietnamese beverage brand with one store. This is a design exploration for a full-stack portfolio project. All content and transactions are fictional. Visible product copy must be natural Vietnamese, prices in VND.

## Deliverable

Build TWO distinct views in one preview: (1) customer storefront with a drink customizer and cart; (2) staff POS. Use routes `/` and `/staff/pos` if supported, or a clearly labeled preview switch. Do not place the POS below the storefront in one long page. Provide responsive customer views for 390px and 1440px; the customer flow must also fit 360px. POS target is 1440px.

Use local fixture data and simulated responses only. No backend, authentication, database, real payment, deployment, analytics, paid integrations or subscriptions. Keep a small preview-level label “Prototype · dữ liệu giả lập”. Never claim an actual order, payment or stock reservation occurred.

## Art direction: ELIXIR FLAVOR LAB

Make a distinctive, contemporary beverage brand for young Vietnamese customers: expressive typography, appetizing drinks, warm cream surfaces, dark ink text, citrus/lime/coral flavor accents, playful dimensional composition and polished motion. Be ambitious about visual craft. Use asymmetry and product-led storytelling where appropriate while keeping ordering obvious. Staff POS should feel part of the same brand with a compact, readable working layout.

Customer headline: “Pha chút khác biệt.”
Supporting copy: “Trà trái cây, cà phê và những vị bạn thích — pha theo cách của bạn.”
Primary CTA: “Khám phá menu”. It must reveal or scroll directly to the usable menu without requiring an animation to finish.

The hero should have a compelling drink with believable depth, material and shadow. Prefer one real 3D scene using existing React Three Fiber/Drei helpers IF you have an appropriately licensed asset. Otherwise produce a strong art-directed image or dimensional illustration and explicitly document that it is a static/2.5D placeholder. Do not invent a broken model URL, claim a static illustration is interactive 3D, or hand-write an elaborate liquid shader.

References for principles only: https://fizzi.vercel.app/ (product depth and bold type), https://www.drinkpoppi.com/ (confident flavor identity). Do not copy their logos, copyrighted imagery, claims or layouts.

## Shared product fixtures

All of these must appear across the five categories. Prices are final for this prototype; do not add taxes or fees.

| Category | Product | Sizes/prices | Valid controls |
|---|---|---|---|
| Trà trái cây | Trà xoài | M 35.000đ, L 45.000đ | Sugar 0/50/100%, ice ít/bình thường, trân châu trắng +5.000đ |
| Trà trái cây | Trà đào cam sả | M 35.000đ, L 45.000đ | Sugar 0/50/100%, ice ít/bình thường, no topping |
| Cà phê | Cà phê đen đá | M 25.000đ only | Ice ít/bình thường only |
| Cà phê | Cà phê sữa đá | M 35.000đ only | Ice ít/bình thường only; no generic sugar slider |
| Nước ép | Nước ép cam | M 35.000đ, L 45.000đ | Ice ít/bình thường only |
| Nước ép | Nước ép dứa | M 30.000đ, L 40.000đ | Ice ít/bình thường only |
| Sinh tố | Sinh tố bơ | M 45.000đ, L 55.000đ | Size and quantity only in this fixture |
| Sinh tố | Sinh tố xoài | M 40.000đ, L 50.000đ | Size and quantity only in this fixture |
| Đóng chai | Nước suối 500ml | 12.000đ/chai | Quantity only |
| Đóng chai | Trà nhài đóng chai | 25.000đ/chai | Quantity only; temporarily unavailable |

Default selected customization when opening Trà xoài: L, 100% sugar, normal ice, topping enabled = **50.000đ**. Allow changing it and recalculate visibly. A free-text item note never changes price. Less ice does not imply extra tea or milk.

## Customer interactions

- Guest ordering; no required login. Start in “Đặt trước đến lấy”. Provide a prominent menu/category navigation and search. Search “xoài” must find Trà xoài and Sinh tố xoài. Include a useful no-results state.
- Product card → accessible customizer dialog/sheet → choose valid options, quantity and note → add to cart. Show the configured final price before adding. Do not expose invalid controls for bottled drinks or other products.
- Add the default mango drink once: cart total 50.000đ. Add it again: two drinks/100.000đ, not an overwritten item. Keep different notes/configurations distinct or preserve them unambiguously.
- Open cart, edit/remove items, show correct totals and an empty state. Unavailable product cannot be added. Customer checkout ends at a clearly simulated next step, never a fake payment-success page.
- Pickup requires sandbox payment confirmation before store acceptance; table orders pay later. Keep payment and preparation status separate if you show them. Do not show automatic store acceptance or guaranteed preparation ETA.
- Include a preview control to demonstrate offline/unknown-result feedback while preserving cart. A retry must not visually create another order. It is acceptable to keep actual checkout out of scope.

## POS interactions

- Separate desktop working view: menu/search/category area and current order area; clear “Tại bàn / Mang đi / Đặt trước” modes, open-shift indicator and connection status. Use “Mang đi” for the sample.
- Seed the draft with one default Trà xoài L + topping 50.000đ (note “Gọi tên An khi xong”), one Cà phê sữa đá M 35.000đ, one Sinh tố bơ M 45.000đ. Total **130.000đ**, no discount.
- Each line shows configuration, note, quantity and price. Keep store acceptance, payment and preparation statuses distinct. Cashier cannot see purchase costs or profit.
- Provide a cash dialog: due 130.000đ, cash received 150.000đ, change 20.000đ. Entering 120.000đ shows a 10.000đ shortage and prevents confirming full payment. Use numeric validation rather than concatenating display strings.
- Accepting a draft simulates a request and response. If accepted, don't silently allow edits to an already accepted drink. Show submitting/disabled state to prevent repeat clicks. A simulated successful cash response may say “Đã nhận tiền — mô phỏng”; don't mark the drink prepared or delivered as a side effect.
- Provide preview scenarios for insufficient stock and offline/unknown outcome. Insufficient stock preserves the draft and names the affected drink; no success toast. Unknown payment outcome asks to check status, not to charge again. An unpaid pickup request cannot be accepted.

## Libraries and quality

Prefer existing components and motion primitives: shadcn/ui for forms/dialogs, Motion for React for cart/layout feedback, a suitable React Bits card effect, React Three Fiber + Drei only for the chosen 3D centerpiece. Do not install every library for show. React Bits has MIT + Commons Clause; check the license of actual components/assets. Do not use paid templates or Spline paid exports. Use source-controlled reusable components rather than one huge page.

Preferred implementation target is React + TypeScript + Vite with React Router. If your preview environment imposes another framework, state that limitation and keep presentation components easy to port. Do not introduce a replacement backend or change the project's architecture.

Use Vietnamese-capable fonts, readable prices, visible keyboard focus, labeled inputs, proper dialog focus handling and useful error messages. Essential controls must work without hover. Aim for approximately 44px touch targets. Avoid horizontal overflow at 360px.

Motion should be fluid and meaningful. Respect prefers-reduced-motion, provide a static poster when 3D is unavailable, and keep product content visible while assets load. Avoid forced scroll, autoplay audio, many active canvases and continuous background motion in POS. Real 3D and performance claims need evidence; do not claim measured 60fps, WCAG compliance or passing Core Web Vitals without testing.

Do not fabricate testimonials, user counts, awards, health benefits, store addresses, live stock, payment integrations or production-readiness claims.

## Handoff

After showing the working preview, briefly list: chosen fonts/colors, actual libraries used, image/model sources and licenses, real 3D versus placeholder, implemented interactions versus simulated/omitted states, and how to export the result. Include the preview link if the tool provides one. If a requirement cannot be met, describe the actual limit rather than silently claiming completion.
