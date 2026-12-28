# Elixir — Khảo sát AI giao diện, mẫu miễn phí và tiêu chí thị giác

Ngày kiểm tra: 12/12/2026 · Giai đoạn: nghiên cứu trước thiết kế.

> Cập nhật 13/12/2026: người dùng đã chọn v0 dùng hạn mức ChatGPT plan và dừng so sánh AI. Báo cáo này giữ làm nguồn nghiên cứu lịch sử. Công việc tiếp theo theo [danh mục màn hình](05-screen-inventory-and-design-order.md).

Tên Elixir đã được người dùng chốt chính thức. Người dùng yêu cầu AI chuyên giao diện phác thảo trước, ngân sách free, ưu tiên mẫu và thư viện có sẵn, phong cách hiện đại hướng Gen Z với 3D/motion nổi bật. Báo cáo này đề xuất lựa chọn; chưa có bản thiết kế được duyệt.

## 1. Kết luận và mức độ bằng chứng

Đề xuất thử **v0 và Figma Make** cho bản phác thảo có tương tác, dùng cùng brief và dữ liệu mẫu. **Stitch** rất đáng chú ý về công cụ khám phá hướng thiết kế và hạn mức miễn phí, nhưng chỉ đưa vào vòng thử nếu đủ điều kiện truy cập của dịch vụ. Không mặc định dùng được mọi công cụ trong bảng.

Tôi đã đọc pricing/help chính thức, kiểm tra trực tiếp trang tài liệu và bộ đếm Stitch, xem trực quan demo Fizzi và Poppi. Chưa dùng credit sinh giao diện, chưa chạy cùng prompt trên các AI, chưa kiểm tra chất lượng export bằng một dự án thật. Vì vậy, đây là xếp nhóm theo mức phù hợp với Elixir, không phải benchmark chất lượng hay bằng chứng một AI chắc chắn giỏi hơn trợ lý hiện tại.

Một AI chuyên thiết kế có thể giúp khám phá bố cục, biến thể và chỉnh trực quan thuận tiện hơn cách làm qua chat. Việc chọn bản tốt hơn phải dựa trên sản phẩm tạo ra. Vai trò dự kiến của trợ lý là chuẩn bị brief, đối chiếu nghiệp vụ, phản biện thiết kế và tích hợp bản được chọn.

Không có nhà cung cấp nào ở đây bảo đảm miễn phí đủ hoàn thiện toàn bộ hệ thống Elixir qua số vòng sửa không giới hạn. Mục tiêu khả thi là dùng free để chọn hướng và dựng prototype tiêu biểu; tái sử dụng hệ thống component cho các màn hình còn lại.

## 2. AI đáng cân nhắc và hạn mức free

Các con số là hạn mức ở ngày khảo sát. Credit, message và token là ba đơn vị khác nhau; không quy đổi chúng thành số màn hình nếu chưa đo.

| Công cụ | Hạn mức free đã tìm thấy | Giá trị cho Elixir / đánh giá ngân sách |
|---|---|---|
| **Stitch** | 400 credits/ngày; đội hỗ trợ xác nhận ngày 09/12. Bộ đếm trong giao diện được kiểm tra cũng hiển thị tổng 400/ngày | Ứng viên mạnh để khám phá nhiều hướng thị giác và màn hình. Có triển vọng đủ cho pha phác thảo chia nhiều ngày, không bảo đảm 400 màn hình. Có giới hạn tuổi/truy cập; không dùng nếu không đủ điều kiện. [Nguồn hạn mức](https://discuss.ai.google.dev/t/request-for-a-higher-stitch-daily-credit-limit/210687), [tổng quan](https://stitch.google.com/docs/learn/overview/) |
| **v0** | Pricing hiện hành ghi 7 messages/ngày cho Free | Ưu tiên thử cho UI React và prototype tương tác. Đủ một vòng thử gọn rồi sửa theo ngày; hạn chế nếu yêu cầu AI dựng toàn hệ thống một lượt. Không mặc định chấp nhận framework/backend mà AI chọn. [Pricing](https://v0.app/pricing) |
| **Figma Make** | Starter: 150 AI credits/ngày, tối đa 500/tháng, dùng chung với các tính năng AI khác | Ưu tiên thử cho chỉnh trực quan và prototype; ngân sách tháng cần quản lý. 500 credits không phải 500 lần yêu cầu. Starter thiếu team libraries; Make không dành cho K-12 Education. [Pricing](https://www.figma.com/pricing/), [cách tính credit](https://help.figma.com/hc/en-us/articles/33459875669015-How-Figma-AI-credits-work), [FAQ](https://help.figma.com/hc/en-us/articles/31722591905559-Figma-Make-FAQs) |
| **Magic Patterns** | Có Free với monthly credits, pricing không công bố lượng cụ thể trong nội dung đã kiểm tra | Hợp thử thiết kế ứng dụng và giữ hệ thống component. Chưa đủ dữ liệu để kết luận free đủ cho Elixir; xếp sau nhóm có quota rõ. [Pricing](https://www.magicpatterns.com/pricing) |
| **Lovable** | 5 build credits/ngày, tối đa 30/tháng | Dùng cho một prototype nhỏ; ngân sách sửa dài hạn chặt. Cloud credits là mục khác, không cộng vào build credits. Không cần để công cụ sinh backend mới cho Elixir. [Pricing](https://lovable.dev/pricing) |
| **Bolt** | 300.000 tokens/ngày, 1 triệu/tháng | Hợp thử một lát cắt UI chạy được. Token dành cả cho ngữ cảnh và sửa mã; dự án lớn sẽ tiêu nhanh. Không coi 1 triệu token là bảo đảm hoàn thiện full-stack. [Pricing](https://bolt.new/pricing) |
| **Claude Design** | Hiện có trên Free, chia sẻ hạn mức Claude; không có quota riêng cố định để dự toán | Đáng theo dõi cho prototype, nhưng chưa thể bảo đảm ngân sách. Có yêu cầu 18+. Tài liệu hiện thông báo chuyển từ trang Design riêng sang Design artifact trong Claude vào 14/12/2026. [Hướng dẫn](https://support.claude.com/en/articles/14604416-get-started-with-claude-design), [điều kiện](https://www.anthropic.com/legal/consumer-terms) |

Các sản phẩm không ưu tiên cho ngân sách này:

- **Uizard Free:** 3 AI generations/tháng, 2 projects, tối đa 5 screens/project; không đủ linh hoạt cho nhiều vai trò và nhiều vòng thử. [Pricing](https://uizard.io/pricing/).
- **Aura.build:** FAQ mô tả trial 3 ngày/20 prompts và cần phương thức thanh toán; không tính trial thành phương án AI miễn phí bền vững. [FAQ](https://www.aura.build/learn/faq).
- **Spline:** Free có editor 3D nhưng **0 AI credits**, web export có watermark và một số dạng export cần trả phí. Không chọn làm AI tạo 3D miễn phí chính. [Pricing](https://spline.design/pricing).

### Các điểm cần kiểm tra trước khi tiêu credit

- v0 có chênh lệch giữa trang pricing và một số tài liệu cũ ghi credit tiền; báo cáo ưu tiên pricing đang hiển thị 7 messages/ngày. Không hứa hạn mức tiền từ tài liệu cũ.
- Với Figma Make, tài liệu nói download ZIP cần Full/Dev seat; một hướng khác là push GitHub được hỗ trợ cho mọi người dùng Make. Phải xác nhận quyền của tài khoản trước khi chọn đường bàn giao. Không hứa Starter xuất ZIP không giới hạn. Make có tính năng copy preview thành design layers, nhưng không chuyển toàn bộ prototype chức năng sang Figma Design hay đồng bộ ngược các sửa đổi. [Lấy mã và chuyển thiết kế](https://help.figma.com/hc/en-us/articles/35710574222487-Beyond-the-basics-Using-Figma-Make), [download code](https://help.figma.com/hc/en-us/articles/33649966245783-Edit-the-code-of-a-functional-prototype-or-web-app).
- Các dịch vụ có điều kiện tài khoản/tuổi riêng. Stitch có hạn chế tuổi được thảo luận trên diễn đàn chính thức; Claude yêu cầu 18+. Lovable có quy định riêng về người dùng chưa đủ tuổi và sự cho phép của phụ huynh/người giám hộ. Không tạo tài khoản, đổi thông tin hoặc tìm cách vượt hạn chế trong khảo sát này. [Stitch](https://discuss.ai.google.dev/t/known-issues-with-stitch/83848/116), [diễn đàn hiện hành](https://discuss.ai.google.dev/c/stitch/61), [Lovable](https://lovable.dev/terms).

## 3. Mẫu cụ thể nên mở xem

### Fizzi — mẫu đồ uống có 3D gần yêu cầu nhất trong khảo sát

[Xem demo](https://fizzi.vercel.app/) · [Mã nguồn](https://github.com/prismicio-community/course-fizzi-next).

Quan sát demo: màu nền mạnh, chữ lớn, lon đồ uống 3D làm tâm điểm, bố cục có chiều sâu và chuyển cảnh kể câu chuyện sản phẩm. Có thể học cách làm sản phẩm nổi bật, màu theo hương vị và phối chữ với vật thể 3D.

Repository dùng Apache-2.0 và đã archive. Đây là mã khóa học Next.js/Prismic, không phải starter React/Vite sẵn phù hợp Elixir. Chỉ lấy mẫu tương tác hoặc thành phần phù hợp sau khi kiểm tra dependency và nguồn asset; giấy phép mã không tự chứng minh quyền sử dụng mọi logo, mô hình hay ảnh đi kèm. Không sao chép tuyên bố sức khỏe từ thương hiệu giả định trong demo.

### Mẫu vận hành và component

| Nguồn | Cách dùng dự kiến | Lưu ý |
|---|---|---|
| [shadcn/ui Blocks](https://ui.shadcn.com/blocks) | Dashboard, sidebar, bảng, form, filter, dialog cho quản lý/kho | Mã nguồn [MIT](https://github.com/shadcn-ui/ui); chọn block rồi tùy biến nghiệp vụ |
| [shadcn-admin](https://github.com/satnaing/shadcn-admin) / [demo](https://shadcn-admin.netlify.app/) | Tham khảo shell quản trị React/Vite và cách tổ chức bảng/form | MIT; dùng TanStack Router, trong khi Elixir đã chọn React Router. Tái sử dụng có chọn lọc, không thay stack tự động |
| [React Bits Tilted Card](https://reactbits.dev/components/tilted-card) | Card đồ uống có cảm giác chiều sâu trên desktop | Cần trạng thái tương đương trên cảm ứng; không đặt thông tin thiết yếu sau hover |
| [Aceternity 3D Card](https://ui.aceternity.com/components/3d-card-effect) | Một phương án card có chiều sâu để so sánh | Trang có component free, nhưng template/blocks khác có thể trả phí; kiểm tra điều khoản mục thực dùng |

### Website tham chiếu thị giác, không phải kho asset miễn phí

- [Poppi](https://www.drinkpoppi.com/): quan sát trực tiếp màu sắc mạnh, nội dung sản phẩm lớn và cá tính vui. Bài học là độ tự tin của nhận diện, không mặc định sao chép màu hồng hay video thương hiệu.
- [Chamberlain Coffee](https://chamberlaincoffee.com/): tham khảo hướng thương hiệu cà phê, ảnh sản phẩm và phong cách sống.
- [OLIPOP](https://drinkolipop.com/): tham khảo tổ chức hương vị và màu sắc sản phẩm.

Chưa thực hiện kiểm thử usability, accessibility hay đo hiệu năng các website tham chiếu. Không gọi chúng là bằng chứng mọi người dùng Gen Z thích một kiểu thiết kế; các hướng đề xuất vẫn là giả thuyết cần thử.

## 4. Thư viện và asset miễn phí ưu tiên

| Công cụ | Vai trò | Giấy phép / giới hạn cần biết |
|---|---|---|
| [Motion for React](https://motion.dev/docs/react) | Chuyển layout, drawer giỏ hàng, phản hồi chọn size/topping, trạng thái | Core [MIT](https://github.com/motiondivision/motion); Motion+ có sản phẩm trả phí |
| [React Bits](https://reactbits.dev/) | Chọn một vài hiệu ứng sản phẩm, text hoặc nền có sẵn | [MIT + Commons Clause](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md), không ghi thành MIT thuần. Giữ notice, kiểm tra hạn chế bán/phân phối component như sản phẩm độc lập |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) + [Drei](https://github.com/pmndrs/drei) | Một hero hoặc mô hình ly 3D có tương tác | Cả hai MIT; dùng helpers có sẵn, kiểm tra riêng license mô hình và texture |
| [GSAP](https://gsap.com/blog/3-13/) | Timeline/ScrollTrigger khi concept cần kể chuyện bằng cuộn | Bộ công cụ và bonus plugins hiện miễn phí cả commercial; giấy phép riêng, không phải MIT. Không thêm nếu Motion đã đáp ứng |
| [Magic UI](https://magicui.design/) | Một số accent và hiệu ứng nhỏ có sẵn | [Repository MIT](https://github.com/magicuidesign/magicui); Pro templates là mục khác |
| [shadcn/ui](https://ui.shadcn.com/) | Form, dialog, table, tabs và nền component vận hành | MIT; vẫn phải kiểm tra accessibility khi ghép thành luồng thật |
| [Kenney Food Kit](https://kenney.nl/assets/food-kit) | Asset 3D phong cách cách điệu để thử concept | Pack CC0; hợp thử nghiệm, không bảo đảm có ly Elixir hoặc chất lượng photoreal mong muốn |
| [Poly Haven](https://polyhaven.com/license) | HDRI/texture/model cho cảnh 3D | Asset CC0; không suy rộng sang logo/nội dung toàn website. Tối ưu kích thước trước khi dùng web |

[21st.dev](https://21st.dev/) là nơi tìm thêm component. Giấy phép và tình trạng free/paid cần xem từng mục, không mặc định cả kho miễn phí. Phân biệt trang shadcn/ui chính thức `ui.shadcn.com` với các nhà cung cấp bên thứ ba có tên tương tự.

**Bộ tối thiểu đề xuất:** shadcn/ui + Motion; thêm React Three Fiber/Drei cho điểm nhấn 3D đã chọn, lấy component React Bits phù hợp. GSAP chỉ bổ sung nếu timeline cụ thể cần nó. Không cài tất cả thư viện trong bảng.

3D chạy chủ yếu trên GPU thiết bị khách; nâng VPS từ 1GB lên 2GB không tự làm WebGL mượt hơn. Phải tối ưu asset, tải frontend và thiết bị thực tế. React/Vite, router, backend và mô hình nghiệp vụ đã duyệt vẫn là ràng buộc của bản triển khai.

## 5. Ba hướng thị giác để đưa vào vòng thử

| Hướng | Ý tưởng | Điểm mạnh dự kiến | Điều cần kiểm tra |
|---|---|---|---|
| **Elixir Flavor Lab — ưu tiên đề xuất** | Nền kem, chữ mực đậm, màu citrus/lime/coral theo nhóm hương vị; ly/fruit 3D, chất liệu trong mát; chữ lớn hỗ trợ tiếng Việt | Hợp cả trà trái cây, cà phê và sinh tố; có đất cho tương tác chọn hương vị | Đừng biến thành phòng thí nghiệm y khoa; chữ phải đọc rõ trên màu mạnh |
| **Night Bar** | Cocoa/charcoal, cream, một accent sáng; ánh sáng và vật liệu ly 3D | Cá tính, hợp nhóm cà phê và trải nghiệm buổi tối | Menu nước ép/trái cây vẫn cần tươi; không lạm dụng nền tối trong bảng vận hành |
| **Pop Playground** | Color blocking, typography tròn, sticker minh họa và chuyển cảnh vui | Dễ tạo ấn tượng và truyền thông | Kiểm soát cảm giác trẻ con, độ rối và khả năng đọc giá/tùy chọn |

Đây là đề xuất sáng tạo, chưa phải kết quả nghiên cứu người dùng hoặc phong cách đã được duyệt. Tên Elixir là tên dự án đã chốt; chưa kiểm tra đăng ký nhãn hiệu hay tên miền riêng cho thương hiệu.

## 6. Tiêu chí đánh giá giao diện

| Tiêu chí | Cách nhận biết đạt |
|---|---|
| Cá tính riêng | Có hệ chữ, màu hương vị, ảnh/3D và ngôn ngữ hình khối nhận ra được; có thể áp dụng đồng nhất nhiều màn hình |
| Tạo cảm giác muốn uống | Đồ uống, màu nguyên liệu, độ lạnh và chất liệu ly là tâm điểm; ảnh thật/3D có chất lượng nhất quán |
| 3D có mục đích | Hero hoặc preview sản phẩm là điểm nhấn; card còn lại dùng ảnh/perspective khi phù hợp. Không cần một canvas trên mỗi món |
| Motion giúp hiểu | Thấy rõ món vừa thêm, giá đổi theo cấu hình, chuyển giữa trạng thái; animation không làm chậm lần chạm tiếp theo |
| Đặt món dễ | Tìm được món, thấy giá cuối, tùy chọn hợp lệ, ghi chú và nút thêm giỏ; không để hiệu ứng che các quyết định |
| Hợp vận hành thật | POS/KDS/kho/báo cáo rõ mật độ, trạng thái và thao tác; cùng nhận diện nhưng motion ngắn và ít chuyển động nền |
| Mobile và cảm ứng | Kiểm tra ở 360/390px; không chỉ đẹp ở desktop. Đề xuất vùng chạm chính khoảng 44px, hỗ trợ bàn phím và focus rõ |
| Tiếng Việt | Font đủ dấu và dễ đọc, số tiền VND dễ quét, nhãn nghiệp vụ nhất quán; không dùng text tiếng Anh mẫu để che lỗi bố cục |
| Tiếp cận | Mục tiêu WCAG AA; không dùng riêng màu để báo trạng thái, dialog có focus hợp lý và thông báo đọc được |
| Giảm chuyển động | Tôn trọng prefers-reduced-motion, có bản tĩnh cho parallax/idle motion; không buộc cuộn theo một timeline dài mới tới menu |
| Hiệu năng | Đo trên điện thoại mục tiêu và mạng giả lập; có poster fallback khi WebGL không phù hợp, không giấu nội dung chính chờ 3D |
| Trạng thái thực tế | Có hết món, giỏ trống, mất mạng, lỗi gửi lại, chờ quán tiếp nhận, pha từng ly, thanh toán chưa xác nhận; prototype không giả làm backend đã xử lý |

Mục tiêu Core Web Vitals dự kiến: LCP ≤ 2,5 giây, INP ≤ 200ms, CLS ≤ 0,1. Đây là ngưỡng tốt tại phân vị 75 theo dữ liệu người dùng thực, không thể tuyên bố đạt chỉ bằng một lần Lighthouse trên prototype. [Web.dev](https://web.dev/articles/vitals).

Ngân sách thử ban đầu: một điểm nhấn 3D chính; model/texture hero nén hướng tới khoảng 1–2MB rồi điều chỉnh qua đo thực tế. Đây là đề xuất kỹ thuật, không phải tiêu chuẩn chung hay kết quả đã đo. Lazy-load phần 3D, giảm chất lượng thích ứng, dừng khi ra khỏi vùng nhìn/tab nền và dùng on-demand rendering khi phù hợp. [R3F performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance).

Mục tiêu motion là mượt trên thiết bị được chọn, ưu tiên 60fps khi có thể đo được; không hứa mọi thiết bị đều đạt. Thời lượng theo ngữ cảnh: phản hồi thao tác nhanh, chuyển cảnh hero có thể dài hơn. Giảm motion vẫn phải giữ thông tin và trạng thái. [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion).

## 7. Cách chọn AI và hướng thiết kế trước khi triển khai

1. Lập brief chung từ PRD: thương hiệu Elixir, nhóm đồ uống, dữ liệu giả lập, vai trò, quy tắc giá/tùy chọn/trạng thái và stack đã duyệt. Không gửi backup, secret hay thông tin VPS sang AI thiết kế.
2. Kiểm tra quyền truy cập hợp lệ, quota hiện tại và một đường export dùng được. Không tiêu nhiều credits trước khi biết có thể lấy kết quả ra.
3. Vòng đầu chỉ thử hai bề mặt đại diện: trang khách có hero/menu/tùy chỉnh món ở mobile và desktop; POS desktop có đơn tùy chỉnh, ghi chú và trạng thái. Dùng cùng món và cùng nội dung trên các công cụ.
4. Thử một hướng trên hai bề mặt trước, ghi lại credits/messages thực tế và thời gian sửa. Dựa số đo này mới ước tính ngân sách cho ba hướng; nếu sát hạn mức thì giảm số biến thể, chia ngày hoặc giữ một công cụ chính.
5. So ba concept trên cùng khung nội dung. Thang đề xuất 100 điểm: nhận diện 25; sức hấp dẫn sản phẩm 15; dễ đặt/vận hành 20; motion/3D khả thi 15; mobile/hiệu năng 15; tiếng Việt/tiếp cận 10. Chưa có điểm chất lượng của công cụ nào.
6. Chọn concept dựa trên bản nhìn được và prototype bấm được. Sau đó mở rộng cấu trúc màn hình theo vai trò, các trạng thái lỗi và luồng ngoại lệ trước khi chốt DESIGN.md.
7. Bàn giao tokens, typography, component states, nguồn asset/license và motion specification; tái sử dụng thư viện đã chọn. Sau mốc duyệt thiết kế mới đưa vào ứng dụng React/Vite và nối backend.

Kết quả của lượt này là báo cáo nghiên cứu và ghi nhận yêu cầu. Chưa có prototype, DESIGN.md chính thức, mã ứng dụng, cài đặt, tài khoản mới hoặc kết quả kiểm thử UI. Toàn bộ 58 ca nghiệm thu nghiệp vụ hiện vẫn CHƯA KIỂM TRA.
