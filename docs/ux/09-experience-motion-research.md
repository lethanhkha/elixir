# Elixir — Nâng trải nghiệm hình ảnh và chuyển động

Ngày: 15/12/2026 · Phạm vi: nghiên cứu và đề xuất cho C01 · **Chưa duyệt thiết kế mới, chưa gửi lượt sinh v0 mới.**

## 1. Kết luận thiết kế

R2.1 đã chứng minh cảnh WebGL có thể chạy trên Edge; chất lượng trải nghiệm vẫn chưa đạt kỳ vọng của người dùng. Ly còn đơn giản, vật liệu thiếu cảm giác lạnh và ngon, bố cục thiên về trưng bày một vật thể. Đổi vị chủ yếu thay màu/chất liệu và phụ kiện; chưa tạo được một khoảnh khắc đặc trưng đáng nhớ. Xem [bằng chứng R2.1](08-c01-r2-flavor-burst.md).

Đề xuất phát triển hướng A đã chốt thành **Flavor Burst — Bật vị, đổi mood**: phối hợp typography, màu, hình ảnh đồ uống, chiều sâu và chuyển cảnh theo một kịch bản. Tên chiến dịch/copy mới là đề xuất, chưa thay thông điệp đã duyệt. Không thay nhận diện Elixir hoặc tự mở thêm màn hình.

Ba điểm nhấn cần làm rõ: **mở màn có lực → đổi vị biến đổi toàn cảnh → đồ uống chuyển liền mạch vào phần khám phá món**. Những đoạn còn lại tạo khoảng nghỉ để các điểm nhấn nổi bật.

## 2. Tham chiếu mới và điều có thể học

| Nguồn | Bằng chứng đã xem | Bài học cho Elixir |
|---|---|---|
| [Lando Norris](https://landonorris.com/) | Xem trực tiếp hero chân dung, chuyển nền, chữ lớn với các khối reveal và điểm nhấn lime. [OFF+BRAND mô tả dự án](https://www.itsoffbrand.com/our-work/lando-norris); [Awwwards liệt kê Site of the Year 2025](https://www.awwwards.com/websites/sites_of_the_year/). | Chữ cũng là nhân vật chính; dùng tỷ lệ, nhịp xuất hiện và đổi miền màu để tạo năng lượng. Không cần mỗi khoảnh khắc đều là 3D. |
| [Unseen Studio](https://unseen.co/) | Vào bằng lựa chọn không âm thanh; xem không gian pastel, mặt nước phản chiếu, khối kiến trúc và chữ serif/sans tương phản. | Tạo một thế giới có ánh sáng và không khí thống nhất. Với Elixir: cảm giác mát, có hơi ẩm, ánh sáng xuyên ly; chọn chất liệu phù hợp đồ uống thay vì sao chép bối cảnh. |
| [Anime.js](https://animejs.com/) | Xem bố cục tối, cơ cấu dạng vòng và phần trình diễn timeline với hình cấu kiện tách lớp. Chưa xác minh mỗi phần là video hay render thời gian thực. | Chuyển động nhiều thành phần có thể được điều phối như một tiết mục: nguyên liệu tách ra, chữ vào nhịp rồi ly được lắp lại. Không bê phong cách máy móc sang thương hiệu nước uống. |
| [Shopify Editions Winter ’26](https://www.shopify.com/editions/winter2026) | Xem hero tranh Renaissance pha vật thể màu hồng hiện đại; cuộn làm các lớp tách dịch và xuất hiện hiệu ứng phân rã dạng hạt, điều hướng vẫn hiện diện. Đây là mô tả hình ảnh quan sát, không kết luận kỹ thuật bên trong. | Sự kết hợp bất ngờ tạo cá tính; chuyển cảnh có thể biến cả bố cục, đồng thời giữ đường đi tới nội dung rõ ràng. |
| [Bruno Simon](https://bruno-simon.com/) | Tham khảo mô tả chính chủ về portfolio lái xe tương tác; chưa kiểm thử thao tác lái trong lượt này. | Cho khách một hành động vui có phản hồi rõ. Áp dụng thành nút/chọn vị ngắn, dễ hiểu; không bắt khách chơi game để đặt nước. |

[Igloo](https://www.igloo.inc/) và [Lusion](https://lusion.co/) đã khảo sát ở [vòng trước](07-hero-3d-reference-and-art-direction.md), tiếp tục là chuẩn tham chiếu vật liệu/ánh sáng và bố cục. Danh sách Awwwards xác nhận Igloo ở nhóm SOTY 2024, Lusion v3 ở nhóm SOTY 2023; điều này không chứng minh bản live hôm nay giống nguyên phiên bản đoạt giải.

Đây là nguồn học cách dàn dựng, không phải template được quyền sao chép. Không có số liệu chứng minh các hiệu ứng này làm tăng chuyển đổi cho Elixir.

## 3. Kịch bản đề xuất cho C01

### Khoảnh khắc 1 — Bật vị

Ngay khi vào trang, khách thấy Elixir, câu giới thiệu và nút khám phá menu. Hình chủ đạo là một ly được chụp/dựng theo chất lượng ảnh quảng cáo: miệng ly có độ dày hợp lý, đá có chiều sâu, chất lỏng ngon mắt, trái cây có chi tiết và ánh sáng ăn nhập.

Sau khi tài nguyên sẵn sàng, một nhịp mở màn khoảng **1,5–2 giây**: chữ lớn mở qua mask; khung hình cắt cận vào đá/trái cây; rồi góc máy lùi ra, các thành phần bung theo một đường cong có chủ đích và dừng thành bố cục quảng cáo. Đây là mục tiêu thời lượng, chưa phải kết quả đo.

Không chạy lại intro sau mỗi lần cuộn. Có thể đi tới menu ngay; không dùng màn hình chờ toàn trang để ép xem hết. Không chớp trắng hoặc nhấp nháy nhanh.

### Khoảnh khắc 2 — Một lần chọn, đổi cả thế giới vị

Giữ ba lựa chọn trà xoài, cà phê sữa đá và sinh tố bơ. Một lần bấm làm đổi **đồng bộ** nền, chữ, ánh sáng, vị trí phụ kiện và trạng thái ly:

- **Xoài:** miền màu vàng/coral, lát xoài chạy vòng cung, giọt/khối hình bắn ra theo hướng chuyển động.
- **Cà phê:** chuyển sang kem/nâu đậm, camera đổi góc nhỏ, đường chuyển hình gợi vòng xoáy cà phê, chữ có nhịp chắc hơn.
- **Bơ:** miền xanh/kem, khối hình mềm và chuyển động có độ đàn hồi nhẹ; ảnh trái bơ phải đủ chi tiết để không giống đồ chơi.

Một hình mask gợi chất lỏng quét qua sân khấu để nối hai vị. Không cần mô phỏng dòng chất lỏng thật: dùng SVG/clip-path, timeline và asset dựng sẵn. Thời lượng mục tiêu **0,7–1 giây**, có khả năng ngắt và chuyển sang lựa chọn mới nhất nếu bấm nhanh.

Có thể bổ sung kéo một núm “Bật vị” như tương tác phụ. Ba nút bấm vẫn là đường chính, dùng được bằng chạm và bàn phím. Chọn vị chỉ đổi hình ảnh, không tự đặt món hoặc đổi giỏ.

### Khoảnh khắc 3 — Từ ly chủ đạo tới món muốn thử

Khi cuộn, ly nghiêng và các thành phần tách ra trong một đoạn ngắn: đá, nền đồ uống, trái cây/topping. Nhãn ngắn xuất hiện theo từng lớp. Chỉ mô tả hương vị/thành phần đã xác nhận; không bịa định lượng hoặc công dụng sức khỏe.

Sau đó ly thu nhỏ và nằm vào một thẻ giới thiệu món: người xem cảm thấy đang theo cùng một đồ uống xuyên suốt trang. Đoạn kể chuyện chiếm khoảng **1–1,5 chiều cao màn hình** làm mục tiêu ban đầu; không khóa cuộn hoặc ép đi qua nhiều chương.

Lượt này chỉ thiết kế phần teaser trong C01 và điểm nối tới menu hiện hữu. C02 vẫn cần lượt duyệt riêng.

### Các tương tác nhỏ hỗ trợ

Chữ tiêu đề đổi nhịp theo vị; card teaser mở ảnh bằng mask và thay đổi chiều sâu nhẹ khi hover; nút có trạng thái nhấn rõ, focus ổn định. Hiệu ứng phản hồi giỏ chỉ xuất hiện sau thao tác thêm món hợp lệ ở màn hình liên quan, không giả lập thành công nghiệp vụ.

Không bật âm thanh tự động. Nếu sau này có tiếng đá/chạm ly, âm thanh là lựa chọn tự nguyện và không cần thiết để hiểu giao diện. Không mang motion trang quảng bá sang màn POS/pha chế gây chậm thao tác.

## 4. Chất lượng tài nguyên là điều kiện trước khi làm motion

Không tiếp tục dùng thêm các khối hình sơ khai để bù cho model ly còn thô. Trước lượt dựng tiếp theo, cần kiểm tra ba ảnh tĩnh chủ đạo: ly xoài, cà phê và bơ, ở đúng ánh sáng/camera dự kiến.

Ảnh cần đạt: hình ly hợp lý, bề mặt có chi tiết, chất lỏng phân biệt được, trái cây dễ nhận ra, bóng/ánh sáng nhất quán và khoảng trống cho chữ. Nếu hình tĩnh chưa đẹp thì chưa đầu tư timeline dài.

Có hai cách khả thi:

1. **WebGL chủ đạo:** asset có chất lượng và quyền sử dụng rõ; dùng helper ánh sáng/material sẵn có, giảm chất lượng phù hợp thiết bị.
2. **Kết hợp:** đoạn mở màn dựng sẵn bằng video/chuỗi ảnh, sau đó chuyển sang cảnh tương tác nhẹ. Ghi rõ phần dựng sẵn và phần WebGL; không gọi toàn bộ là 3D thời gian thực.

Ưu tiên thử cách 1 ở phạm vi một vị trước. Nếu tài nguyên miễn phí không đạt hình ảnh mong muốn, chọn phong cách 2D/2.5D có chủ đích hoặc phương án kết hợp; không mặc định phải mua asset hay tự viết mô phỏng chất lỏng. Thư viện miễn phí không đồng nghĩa tự có model đồ uống quảng cáo đẹp.

## 5. Nguồn sẵn có và cách tái sử dụng

| Nguồn | Vai trò đề xuất | Miễn phí/quyền sử dụng |
|---|---|---|
| [GSAP và plugins](https://gsap.com/blog/3-13/) | Timeline mở màn/chuyển vị; ScrollTrigger; SplitText cho reveal; MorphSVG cho mask | Nhà cung cấp công bố miễn phí cả thương mại. Dùng theo license GSAP, không gắn nhãn MIT. Không cần Webflow trả phí. |
| [Codrops — Cinematic 3D Scroll](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/) | Tham khảo cách nối scroll với camera, ánh sáng và chữ | Bài hướng dẫn đọc miễn phí. Kiểm tra license của demo/asset cụ thể trước khi lấy code; chưa coi toàn bộ nội dung là gói asset miễn phí. |
| [Motion for React](https://motion.dev/docs/react) | Trạng thái nút, layout và tương tác UI hiện có | Giữ core đang dùng; không mặc định mọi thành phần Motion+ hoặc Motion UI đều miễn phí. |
| [Anime.js](https://github.com/juliangarnier/anime/blob/master/LICENSE.md) | Phương án thay thế cho timeline nếu hợp kỹ thuật | Engine có license MIT. Không suy ra editor/Animator Kit và mọi dịch vụ liên quan đều miễn phí; không cài đồng thời với GSAP chỉ để thử. |
| [Poly Haven](https://polyhaven.com/license) | HDRI, texture/model nếu đúng yêu cầu hình ảnh | Asset CC0. Chưa chọn được model ly/trái cây đạt yêu cầu; không hứa thư viện có sẵn trọn bộ Elixir. |
| [Fizzi source](https://github.com/prismicio-community/course-fizzi-next) | Tham khảo cấu trúc website đồ uống có 3D và scroll, đã khảo sát ở vòng trước | Repository Apache-2.0; kiểm tra riêng tài nguyên kèm theo. Next/Prismic chỉ là tham khảo, không thay stack React/Vite/Hono đã chốt. |

Đề xuất kỹ thuật nếu được chốt: giữ R3F/Drei cho cảnh, Motion cho UI hiện có; chỉ thêm GSAP nếu timeline chung thực sự cần. Một thư viện phụ trách một nhóm thuộc tính, tránh Motion và GSAP cùng điều khiển transform của cùng phần tử. Không cài công cụ trong lượt nghiên cứu này.

## 6. Tiêu chí duyệt trải nghiệm tiếp theo

| Tiêu chí | Bằng chứng cần xem |
|---|---|
| Nhận diện rõ | Trong vài giây đầu hiểu là Elixir bán đồ uống, thấy đường tới menu; không nhầm thành demo công nghệ |
| Đồ uống hấp dẫn | Ba ảnh tĩnh đạt chất lượng thị giác trước animation; không lộ hình khối thô ở góc máy chính |
| Có dấu ấn riêng | Một tương tác đổi vị đủ rõ để người xem mô tả lại; hình ảnh/chữ/màu chuyển cùng nhịp |
| Chuyển cảnh liền mạch | Hero, phần kể chuyện và teaser món có liên hệ, không ghép một cảnh 3D vào trang tĩnh rời rạc |
| Cảm giác điều khiển tốt | Bấm đổi vị liên tiếp không kẹt, không cướp cuộn, CTA không chạy khỏi con trỏ |
| Desktop và điện thoại | Mobile có bố cục và chuyển động phù hợp; không chỉ thu nhỏ desktop; thử trực tiếp trên thiết bị đích |
| Chế độ ít chuyển động | Nội dung, lựa chọn vị và CTA đầy đủ; poster đẹp và có lý do sử dụng rõ |
| Hiệu năng có chứng cứ | Đo dung lượng, thời gian tải, độ phản hồi và chuyển động trên thiết bị thật trước nghiệm thu; hiện chưa có số đo mới |

## 7. Bước làm sau nghiên cứu

Chuẩn bị **ba keyframe cho đúng C01**: khung mở màn, khung đang đổi vị, khung ly nối xuống teaser; kèm sơ đồ chuyển động ngắn và danh mục asset. Đây là đầu bài cụ thể để duyệt hình ảnh trước khi giao v0 dựng timeline.

Sau khi hướng nâng cấp được chốt, dựng một vị và một chuyển cảnh hoàn chỉnh để kiểm chứng chất lượng, rồi mới mở rộng đủ ba vị. Tiếp tục dùng v0 với ChatGPT plan; không tự chuyển credit/nâng gói. Không sinh C02/S03, không xuất bản production, không thay nghiệp vụ đã duyệt.

Trạng thái sau lượt này: **3D R2.1 chạy được; thiết kế C01 chưa được duyệt; người dùng yêu cầu nâng mức ấn tượng và đang xem đề xuất mới.**
