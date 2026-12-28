# Elixir — Tham chiếu hero 3D và hướng dàn cảnh

Ngày khảo sát: 14/12/2026. Phạm vi: nghiên cứu để sửa **C01**, chưa sinh lại trên v0, chưa có concept mới được duyệt. Yêu cầu của người dùng: hero phải có hiệu ứng nổi bật hơn, tham khảo website 3D thực tế trước khi thực hiện.

**Cập nhật sau khảo sát:** người dùng đã chốt **A — Flavor Burst**. Tiếp tục theo [brief C01-R2](08-c01-r2-flavor-burst.md); các lựa chọn/nhận định ở dưới được giữ làm lịch sử nghiên cứu. Duyệt hướng không thay việc duyệt bản thiết kế cuối.

## 1. Kết luận đề xuất

Đề xuất **A — Flavor Burst**: ly đồ uống trở thành chủ thể của cả vùng hero, với trái cây/đá ở nhiều lớp chiều sâu, ánh sáng trên thành ly và một chuyển cảnh thống nhất khi đổi vị. Học chất liệu lạnh từ Igloo, bố cục và ánh sáng từ Lusion, cách chuyển vị từ Kinza; dùng Fizzi như tham chiếu mã nguồn có license.

Điểm cần nâng so với C01-R1 là chất lượng model/vật liệu và cách cả cảnh chuyển động. Chỉ cho một ly hình trụ lơ lửng trong khung, đổi màu và thêm nhiều particle sẽ khó đạt cảm giác cao cấp người dùng đang yêu cầu. Bỏ giới hạn dùng geometry nguyên thủy làm phương án mặc định nếu nó khiến ly giống đồ chơi; ưu tiên một asset tốt, nguồn và quyền sử dụng rõ ràng.

Đây là đánh giá thiết kế và đề xuất, không phải kết quả đo hiệu năng hoặc cam kết tái tạo chất lượng studio bằng một prompt v0.

## 2. Các mẫu đáng học

| Mẫu | Bằng chứng đã xem | Điểm áp dụng cho Elixir | Giới hạn tái sử dụng |
|---|---|---|---|
| [Igloo Inc](https://www.igloo.inc/) | Mở trực tiếp, quan sát cảnh băng, sương, ánh sáng và chuyển động của khối băng | Cảm giác lạnh có thể được tạo bằng chất liệu, phản sáng và không khí chung; đá cần có chiều sâu, không chỉ là khối trắng | Tham chiếu thị giác; chưa có quyền dùng model/shader. Không xác nhận toàn bộ hành trình camera theo cuộn |
| [Lusion](https://lusion.co/) | Mở trực tiếp, quan sát các khối 3D bóng chuyển động trong sân khấu tối, tương phản sáng rõ | Bố cục lớn, vật thể cắt mép khung, nhiều lớp gần–xa và ánh sáng có chủ đích | Tham chiếu thị giác; chưa xác nhận cơ chế vật lý/tương tác con trỏ hay quyền dùng asset |
| [Kinza — bản concept của Ahmad Rasas](https://rasas.co/work/kinza/) và [case study của tác giả](https://rasas.co/resources/kinza-build/) | Đọc case study và trang dự án; tác giả mô tả chuyển lon giữa các vị, rót và cách xử lý mobile | Chuyển vị nên đồng bộ sản phẩm, góc nhìn, thành phần và sắc độ; mỗi vị có một cảnh hoàn chỉnh | Là concept độc lập, không phải bằng chứng triển khai chính thức của thương hiệu. Chưa thử một website WebGL đầy đủ, chưa có license để sao chép |
| [Fizzi](https://fizzi.vercel.app/) — [mã nguồn](https://github.com/prismicio-community/course-fizzi-next) | Đã quan sát hero lon đồ uống với chữ lớn và màu mạnh; repo tự mô tả là landing page 3D của thương hiệu giả định | Tham chiếu bố cục trẻ, độ lớn sản phẩm và chuyển động đồ uống có thể học từ mã | Repo Apache-2.0, đã archive; Next/Prismic không thay stack React/Vite của Elixir. Rà riêng quyền model, ảnh và nhãn trước khi tái dùng |

Không xếp hạng chỉ theo huy chương hay ảnh thumbnail. Igloo/Lusion là chuẩn tham chiếu về cảm giác; Fizzi hữu ích hơn cho việc học cấu trúc triển khai. SPYLT hiện chuyển tới trang mật khẩu/coming soon nên không dùng để kết luận về hero hiện hành. Chưa đo FPS, tải trang hoặc khả năng tiếp cận của các mẫu.

## 3. Ba hướng cho hero C01

### A — Flavor Burst: bùng vị, đề xuất chọn

**Cảm giác:** quảng cáo đồ uống cao cấp, tươi và có năng lượng. Nền kem sáng, một màu chủ đạo mạnh theo vị; typography ELIXIR lớn nằm sau sản phẩm. Ly nghiêng nhẹ vượt khỏi khung bố cục, trái cây và đá tạo đường chéo dẫn mắt về ly.

**Khoảnh khắc đặc trưng:** ly và nguyên liệu tiến vào từ các lớp gần–xa rồi dừng thành một bố cục như khung hình quảng cáo. Khi chọn cà phê, xoài rời cảnh theo đường cong, ly đổi góc và cà phê/đá vào cùng một nhịp; không chỉ đổi màu chất lỏng.

Storyboard dự kiến, không phải số đo bản chạy:

| Thời điểm | Hành vi |
|---|---|
| Ngay khi có HTML | Tiêu đề, CTA và poster đọc được; khách có thể đi tới menu |
| Khi asset sẵn sàng, khoảng 0–0,4 giây của intro | Sản phẩm xuất hiện từ chiều sâu; chữ chuyển rất nhẹ |
| Khoảng 0,4–1,2 giây | Camera vòng nhẹ, trái cây/đá đi theo các đường cong khác nhau, ánh sáng lướt thành ly |
| Khoảng 1,2–1,8 giây | Cảnh ổn định, thấy nhãn ly và đồ uống rõ; ngừng các chuyển động lớn |
| Chọn vị | Một timeline khoảng 0,8–1,2 giây điều phối cảnh ra/cảnh vào; nút vẫn dùng được |
| Cuộn xuống | Cảnh rút gọn/nhường chỗ cho menu; không giữ cuộn hoặc bắt xem hết intro |

Desktop có parallax nhỏ theo con trỏ; mobile dùng chuyển vị bằng chạm và bố cục gọn hơn. Không dùng hover làm điều kiện xem sản phẩm. Cần xử lý chọn liên tiếp để cảnh cuối khớp nút đang chọn, không chồng nhiều animation.

### B — Ice Portal: lạnh, trong và khác lạ

Một khối băng lớn có độ khúc xạ đặt gần camera; ly và màu đồ uống hiện ra qua băng, sau đó camera dịch nhẹ để lộ sản phẩm. Có ánh sáng ấm của xoài hoặc xanh của bơ xuyên qua cảnh lạnh.

Ưu điểm: một hình ảnh nhận diện rõ, có thể tạo cảm giác sang và lạ. Thách thức: kính/đá chồng lớp dễ tốn GPU và che sản phẩm; phải thử trên mobile trước. Không sao chép igloo/tuyết hoặc nhận diện của mẫu.

### C — Pour Ritual: một ly được hoàn thiện trước mắt

Một nhịp kể chuyện ngắn: đá xuất hiện → trà/cà phê được rót → trái cây hoặc lớp sữa hoàn thiện → ly vào tư thế kết thúc. Camera cận cảnh miệng ly và vật liệu, thay vì chỉ nhìn toàn ly từ xa.

Ưu điểm: dễ tạo cảm giác ngon miệng và có câu chuyện. Thách thức: sản xuất asset/cảnh rót khó hơn. Có thể dùng đoạn 3D render sẵn kết hợp phần tương tác thời gian thực; phải ghi rõ phần nào là video/ảnh chuỗi, không gọi đó là mô phỏng chất lỏng WebGL tương tác. Không tự viết bộ mô phỏng nước để đạt hiệu ứng này.

### Đánh giá tương đối cho Elixir

| Hướng | Độ hợp thương hiệu trẻ | Tiềm năng tạo dấu ấn | Khối lượng asset/kỹ thuật | Nhận định |
|---|---|---|---|---|
| A — Flavor Burst | Cao | Cao | Trung bình đến cao | Cân bằng tốt nhất cho mục tiêu hiện tại |
| B — Ice Portal | Khá cao | Cao | Cao, nhạy hiệu năng kính | Thích hợp nếu muốn lạnh và sang hơn sắc thái vui |
| C — Pour Ritual | Cao | Cao nếu cảnh rót tốt | Cao nhất, có thể cần render sẵn | Dùng khi ưu tiên tính điện ảnh và chấp nhận thêm công sản xuất |

Đánh giá trên là nhận định trước thử nghiệm, không phải điểm benchmark. Chọn một chuyển động đặc trưng cho hero; không ghép cả ba thành một đoạn intro dài.

## 4. Nguồn miễn phí và cách thực hiện

| Nhu cầu | Nguồn/thư viện | Cách dùng dự kiến |
|---|---|---|
| Mẫu đồ uống 3D có mã | [Fizzi / Prismic](https://github.com/prismicio-community/course-fizzi-next) | Đọc cấu trúc scene và choreography; giữ thông báo license khi tái sử dụng phần phù hợp; không bê cả CMS/framework |
| Scene React | [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Drei](https://github.com/pmndrs/drei) | Dùng loader, môi trường sáng và helper hiện có; kiểm tra phiên bản trước khi đưa vào app |
| Vật liệu trong | [Drei MeshTransmissionMaterial](https://drei.docs.pmnd.rs/shaders/mesh-transmission-material) | Thử cho một số bề mặt cần thiết; tài liệu cảnh báo thêm render pass, giảm sample/resolution khi cần |
| Timeline camera/sản phẩm | [GSAP](https://gsap.com/blog/3-13/) | Toàn bộ toolset được nhà cung cấp công bố miễn phí, kể cả thương mại; theo license GSAP. Nếu chọn thì phân vai rõ với Motion, không dùng hai thư viện cùng điều khiển một thuộc tính |
| Ánh sáng HDRI, texture/model | [Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/) | Asset CC0; chọn cụ thể, nén và lưu nguồn. Chưa chọn model ly/trái cây nào, chưa khẳng định các kho có sẵn đầy đủ asset đúng art direction |

Chất lượng ly là hạng mục phải kiểm tra trước khi gửi prompt sửa lớn: thành ly/miệng ly đủ chi tiết, nhãn không méo/ngược, đồ uống có độ sâu và màu ngon mắt, đá không che hết sản phẩm, ánh sáng làm rõ vật liệu. Library giúp tạo cảnh và chuyển động; vẫn cần chọn/sửa asset và dàn cảnh.

Không mua asset, dùng Spline trả phí, thay billing v0 hoặc đổi stack sản phẩm trong lượt nghiên cứu. Cũng không coi mọi asset trên website tham chiếu là miễn phí chỉ vì website mở xem được.

## 5. Điều kiện cho lượt C01-R2

1. Chốt A/B/C hoặc phối ngôn ngữ chất liệu vào một hướng chính; vẫn chỉ một màn hình C01.
2. Lập bảng asset cụ thể: URL nguồn, license, dung lượng và mục đích. Thử chất lượng một ly trước; nếu không đạt, đổi asset/hướng thể hiện trước khi thêm nhiều hiệu ứng.
3. Gửi v0 brief sửa tập trung vào hero với storyboard, vị trí chữ/CTA, ba vị và hành vi mobile/fallback. Chưa gửi ở lượt khảo sát này.
4. Xác nhận bản cuối thực sự chạy WebGL trên trình duyệt phù hợp; poster dự phòng không thay bằng chứng 3D. Kiểm tra đổi vị nhanh, tải lỗi, reduced motion, bàn phím và cuộn trên điện thoại.
5. Đo hiệu năng bản thực tế rồi mới đặt/chốt mức chất lượng; nội dung chính phải dùng được khi scene chưa tải. Không tuyên bố 60fps hoặc đạt Core Web Vitals từ cảm giác xem.
6. So sánh trực tiếp với R1: độ hấp dẫn của sản phẩm, vật liệu, chiều sâu, chuyển cảnh, độ rõ thương hiệu và khả năng đi tới menu. C01 chưa được duyệt; chưa sinh C02/S03.

Lượt này chỉ có nghiên cứu và tài liệu. Chưa sửa preview, gửi prompt v0, tiêu credit v0, cài thư viện hay tạo mã ứng dụng.
