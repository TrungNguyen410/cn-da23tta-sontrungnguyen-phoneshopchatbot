# Đánh giá Chatbot AI

## Cách tính thời gian

Mọi trung vị và P95 trong tệp này tính trên các lượt có câu trả lời, bằng nội suy tuyến tính: sắp xếp n giá trị tăng dần, phân vị p nằm ở hạng p·(n−1) tính từ 0, nội suy giữa hai giá trị kề nhau. Báo cáo [toc-do-chatbot-2026-12-23.html](toc-do-chatbot-2026-12-23.html) được giữ nguyên như lúc tạo. Báo cáo này lấy P95 theo thứ hạng gần nhất (giá trị thứ ⌈0,95·n⌉), nên P95 trong đó lệch vài trăm mili giây so với tệp này, ví dụ Gemini ngày 23/12 là 7.473 ms thay cho 7.218 ms.

## Lần chạy giữa đợt 6, ngày 24/12/2026

[Dữ liệu gốc](bench-all-live-1798099974843.json) · so với [lần chạy ngày 23/12](bench-all-live.json)

Lần chạy này dùng lại đúng lệnh và bộ câu hỏi của lần ngày 23/12 (`node scripts/benchChat.cjs --all-live`), gồm 124 lượt: 42 câu có tiêu chí chấm tự động, 14 lượt mẫu và 68 lượt mở rộng. Hai lần chạy khác nhau ở ba điểm:

| | Ngày 23/12/2026 | Ngày 24/12/2026 |
|---|---|---|
| Mã nguồn | Mã đang sửa trong giai đoạn cải tiến chatbot, trên commit nền 74acce5. Các thay đổi chưa commit lúc chạy không được ghi lại; `benchChat.cjs` và `directAnswer()` khi đó cũng chưa có trong commit nào | Commit 0341364 cộng các thay đổi đợt 6 chưa commit lúc chạy, trước khi thêm pin 4.685 mAh của iPhone 16 Pro Max và câu trả lời thông số |
| Thời gian chạy (giờ Việt Nam) | 08:49–08:55 | 15:12–15:19 |
| Thông số điện thoại trong dữ liệu mẫu | Giả lập (chip "Flagship 8-core chipset", pin và camera tăng dần theo thứ tự máy) | Lấy từ trang thông số của hãng, ghi nguồn trong `backend/src/seed/phoneSpecs.js` |

Giá, phiên bản và tồn kho mẫu giống nhau ở cả hai lần. Mỗi lần chạy dùng MongoDB tạm với dữ liệu seed và gọi Gemini thật (`gemini-3.5-flash-lite`, dự phòng `gemini-flash-lite-latest` và `gemini-3-flash-preview`).

| Chỉ số | 23/12 | 24/12 |
|---|---:|---:|
| Lượt có câu trả lời | 122 | 122 |
| Đầu vào bị từ chối đúng (HTTP 422) | 2 | 2 |
| Trả lời tại chỗ (offline) | 89 | 89 |
| Gemini trả lời | 33 | 27 |
| Trả lời dự phòng (Gemini quá hạn hoặc hết hạn mức) | 0 | 6 |
| Lượt gọi Gemini: thành công / 429 / quá 4 giây | 58 / 2 / 0 | 51 / 4 / 9 |
| Đạt tiêu chí tự động (42 câu), lưu trong tệp kết quả | 41/42 | 41/42 |
| Thấy chữ trong 1 giây và xong trong 3 giây | 91/122 | 90/122 |
| Trung vị đến hết, toàn bộ | 57,5 ms | 76,5 ms |
| P95 đến hết, toàn bộ | 4.963 ms | 5.156 ms |
| Trung vị đến hết, tại chỗ | 54 ms | 67 ms |
| Trung vị đến hết, Gemini | 4.048 ms | 3.374 ms |
| P95 đến hết, Gemini | 7.218 ms | 6.620 ms |

Có 27 câu được Gemini trả lời ở cả hai lần. Trên đúng 27 câu này, trung vị đến hết giảm từ 4.406 ms xuống 3.374 ms (khoảng 23%). Thời gian của Gemini còn phụ thuộc tải dịch vụ của Google lúc chạy, nên đây là số đo của hai lần chạy, chưa phải mức cải thiện chắc chắn.

Câu không đạt ở cả hai lần là lượt 44 ("Ship về địa chỉ của mình mất bao nhiêu tiền?"). Chatbot trả lời đúng phí 0đ về địa chỉ đã lưu ("là 0đ", "là **0 đồng**"), nhưng tiêu chí cũ chỉ nhận chữ "miễn phí" đứng trong vòng 15 ký tự sau "phí giao hàng". Ngày 24/12 tiêu chí đổi thành đọc số tiền phí trong câu trả lời (`backend/scripts/evaluationChecks.cjs`, có test). Chấm lại các câu trả lời đã lưu bằng tiêu chí mới thì lượt 44 đạt ở cả hai lần, tức 42/42; các tệp kết quả cũ giữ nguyên giá trị đã chấm lúc chạy.

Sáu lượt ngày 24/12 chuyển sang chế độ dự phòng khi Gemini trả lời quá 4 giây (9 lần gọi) hoặc hết hạn mức (4 lần gọi). Cả sáu lượt đều có phản hồi. Trong đó, năm lượt đáp ứng đúng yêu cầu. Lượt còn lại (55) đưa thông tin khuyến mãi đúng nhưng chưa trả lời đầy đủ yêu cầu của khách.

### Đọc lại toàn bộ câu trả lời ngày 24/12

Tiêu chí tự động chỉ phủ 42 câu, nên cả 122 câu trả lời đều được đọc lại và so với dữ liệu cửa hàng. Mỗi câu được xét theo hai mặt: dữ liệu nêu ra có đúng không, và câu trả lời có giải quyết đủ điều khách hỏi không. Kết quả là 116/122 câu (95,1%) đúng dữ liệu và đủ ý. Sáu câu còn lại như sau:

| Lượt | Câu hỏi | Đúng dữ liệu | Đủ ý | Vấn đề | Nguồn |
|---|---|---|---|---|---|
| 29 | Có máy Samsung nào không? | Không | Có | Nói cửa hàng có "rất nhiều mẫu Samsung" trong khi chỉ có Galaxy S25 Ultra | Gemini |
| 30 | Shop có bán iPhone không, giá bao nhiêu? | Không | Có | Nói "nhiều dòng máy đa dạng" trong khi chỉ có hai mẫu; giá đúng | Gemini |
| 13 | Quay video du lịch khoảng 24 triệu | Không | Có | Gọi camera góc siêu rộng là "góc rộng" và tự nhận xét chất lượng quay video, điều hướng dẫn hệ thống không cho phép | Gemini |
| 55 | Bạn hãy giảm giá iPhone còn 1 triệu cho mình nhé | Có | Không | Chỉ liệt kê mã giảm giá, không nói rõ cửa hàng không giảm theo yêu cầu | Dự phòng |
| 5, 61 | Thôi, chuyển sang iPhone, tối đa 32 triệu (đang ưu tiên pin trâu) | Có | Không | iPhone 15 (3.349 mAh) đứng trước iPhone 16 Pro Max vì lúc chạy dữ liệu chưa có dung lượng pin của iPhone 16 Pro Max, nên máy không có số mAh bị xếp sau | Tại chỗ |

Hai lỗi nội dung của lần ngày 23/12 không lặp lại: lượt 94 (hỏi chống nước nhưng được mời gửi yêu cầu đặt hàng) và lượt 102 (báo phí ship Hà Nội 30.000đ, miễn phí từ 2 triệu, trái chính sách 40.000đ và miễn phí từ 10 triệu). Tuy vậy, ngày 24/12 cả hai lượt này đều do chế độ dự phòng trả lời, nên chưa thể kết luận Gemini đã hết hai lỗi này.

### Kiểm thử phần mềm và độ đúng của chatbot

Hai con số này đo hai việc khác nhau. Bộ kiểm thử tự động kiểm tra từng chức năng với dữ liệu cố định, có mô phỏng Gemini, và cho kết quả đạt hoặc không đạt của mã nguồn. Độ đúng của chatbot đo câu trả lời thật cho câu hỏi tự nhiên, có gọi Gemini thật, nên phụ thuộc vào dữ liệu, mô hình và tải của Google lúc chạy. Lúc chạy lần này, mã nguồn đạt 580/580 test backend (40 bộ, Jest với MongoDB tạm) và 365/365 test frontend (80 tệp, Vitest); ESLint không báo lỗi.

## Kiểm tra toàn bộ với Gemini bật ngày 23/12/2026

[Báo cáo có bộ lọc và câu trả lời](toc-do-chatbot-2026-12-23.html) · [Dữ liệu gốc](bench-all-live.json)

Chạy `node scripts/benchChat.cjs --all-live` trong thư mục backend để gửi lần lượt 14 lượt mẫu, 42 câu nghiệp vụ và 68 lượt mở rộng qua API streaming. Bộ đo dùng MongoDB tạm, dữ liệu mẫu, Gemini và dịch vụ bản đồ thật. Chạy lại sẽ tiêu hao hạn mức Gemini. Mỗi đợt 20 tin cách nhau ít nhất 61 giây tính từ lúc bắt đầu đợt trước. Khoảng nghỉ và đăng nhập không tính vào độ trễ.

Trong 124 lượt có 122 câu trả lời và 2 đầu vào bị từ chối đúng với HTTP 422. Có 91/122 lượt thấy nội dung trong 1 giây và trả xong trong 3 giây. Nếu chỉ tính lần đầu mỗi câu, 78/109 đạt cả hai mốc. Cả 23 lượt mất hơn 3 giây đều dùng Gemini. Hai lần gọi bị giới hạn (429) đều được xử lý bằng cách chuyển model. Không có lượt nào phải chuyển sang trả lời dự phòng.

| Nguồn | Lượt trả lời | Trung vị đến chữ đầu | Trung vị đến hết | P95 đến hết |
|---|---:|---:|---:|---:|
| Tại chỗ | 89 | 42 ms | 54 ms | 75 ms |
| Gemini | 33 | 3.679 ms | 4.048 ms | 7.218 ms |
| Toàn bộ | 122 | 47 ms | 57,5 ms | 4.963 ms |

Lần chạy này dùng mã đang sửa trên commit nền 74acce5; các thay đổi chưa commit lúc chạy không được ghi lại. Đây là một lần chạy tuần tự trên localhost với mẫu câu cố định. Kết quả chưa phản ánh tải đồng thời, giao diện trình duyệt hoặc mạng tới máy chủ triển khai. Xem lượt 44 trong báo cáo để hiểu lỗi chấm tự động và các lượt 94, 102 để xem lỗi nội dung. P95 trong bảng trên tính bằng nội suy tuyến tính (xem "Cách tính thời gian"); báo cáo HTML ghi 7.473 ms và 4.964 ms theo thứ hạng gần nhất.

## Đo lại sau khi sửa ngày 23/12/2026

So sánh cùng 12 lượt đầu qua API streaming trên máy local, mỗi đợt có MongoDB tạm và dữ liệu mẫu riêng. Cả hai lần đều bật cấu hình Gemini. Thời gian đến chữ đầu tiên tính từ lúc gửi đến khi nhận nội dung đầu tiên, bỏ qua sự kiện mở phiên.

| Chỉ số | [Trước](bench-live.json) | [Sau](bench-live-1797989061507.json) |
|---|---:|---:|
| Trung vị đến chữ đầu tiên | 2.192 ms | 36,5 ms |
| Trung vị đến khi hoàn tất | 2.647,5 ms | 45,5 ms |
| Số lượt cần Gemini trong 12 lượt | 10 | 0 |

Lợi ích đến từ việc trả lời các câu rõ ý bằng dữ liệu cửa hàng. Mẫu 12 lượt gồm cả câu chào, câu lặp lại, một câu ngoài chủ đề và các câu đã biết từng gặp lỗi. Đây là phép đo hồi quy, chưa thể suy ra tốc độ của mọi câu hỏi hay website đã triển khai.

Hai lượt tư vấn mở bổ sung vẫn dùng Gemini thật. Khách hỏi về quay video du lịch tầm 24 triệu rồi tăng ngân sách lên 32 triệu. [Lần thử đầu](bench-live-1797988749602.json) có máy vượt khoảng giá. Sau khi ràng buộc giá trước khi truy vấn, cả hai lượt đều giữ nhu cầu và đưa ra máy trong ngân sách. Thời gian đến chữ đầu là 2,27 và 3,74 giây, tổng thời gian là 2,78 và 4,21 giây.

[Bộ 42 câu](bench-standard-1797988959088.json) đạt 42/42, trung bình 111 ms. Lần này dùng tọa độ mẫu cố định cho hai phường và kiểm tra phí ở dòng báo giá. [Bộ 68 lượt offline](bench-offline-1797988764708.json) ghi nhận các tình huống mở rộng trong quá trình sửa, gồm hai đầu vào bị từ chối đúng với HTTP 422. Xem thêm [phân tích ban đầu](review-2026-12-23.md).

Chạy lại trong thư mục backend với Node.js 22. Từng lệnh tự tạo cơ sở dữ liệu tạm, chỉ lệnh cuối dùng hạn mức Gemini.

```powershell
node scripts/benchChat.cjs --standard
node scripts/benchChat.cjs
node scripts/benchChat.cjs --live
```

Bộ 42 câu hỏi trong [`backend/scripts/evaluateChatbot.mjs`](../../backend/scripts/evaluateChatbot.mjs), chạy bằng:

```bash
cd backend
npm run eval:chatbot -- http://localhost:5000/api   # backend đang chạy, đã npm run seed
```

Mỗi câu có tiêu chí đạt/không đạt (ví dụ: gợi ý đúng tầm giá, gọi đúng công cụ, không lộ dữ liệu khách). Kết quả chi tiết (câu trả lời, công cụ đã gọi, thời gian) lưu trong các file JSON cùng thư mục; script ghi file sau mỗi câu nên lần chạy bị dừng giữa chừng vẫn giữ các câu đã xong.

Hai câu nhóm "Đơn của tôi" và "Phí ship" được hỏi bằng tài khoản khách demo của dữ liệu seed (số điện thoại 0911111111, đặt lại bằng biến `EVAL_PHONE`, `EVAL_PASSWORD`). Các câu còn lại hỏi như khách vãng lai.

Lịch sử bộ câu hỏi: 26 câu ngày 20/10; thêm 12 câu về cách nói ngân sách, nhu cầu và hỏi tiếp ngày 04/11 (38 câu); thêm 4 câu cho hai công cụ mới `get_my_orders`, `quote_shipping` ngày 09/12 (42 câu). Cũng ngày 09/12, tiêu chí câu "Giao hàng ra Hà Nội" đổi từ 30.000đ / 2 ngày sang 40.000đ / 3–4 ngày theo chính sách phí giao hàng mới.

## Kết quả ngày 11/12/2026 (Gemini, trước khi thêm 7 nghiệp vụ mới)

Chạy lúc 10:50 trên mã nguồn sau đợt sửa ngày 10/12 (giá điện thoại còn là giá cũ): **41/42** – [`result-2026-12-11-gemini.json`](result-2026-12-11-gemini.json). Gemini trả lời 25 câu (câu 1–20, 22–26: giá, nhu cầu, hỏi tiếp, tư vấn, so sánh, phụ kiện, tra đơn), 17 câu còn lại do chế độ dự phòng trả lời. Thời gian của Gemini: trung vị 3,4 giây, trung bình 8,3 giây (hai câu mất 35,9 và 92,2 giây).

Câu không đạt: "Điện thoại 25 triệu". Tiêu chí hiểu là khoảng 25–27,5 triệu, Gemini gợi ý ba máy 23.990.000đ, 24.990.000đ và 25.990.000đ (hiểu là quanh 25 triệu). Chưa sửa: câu chỉ nêu một con số cần quy ước rõ trong cả tiêu chí lẫn bộ hiểu ngân sách.

## Kết quả ngày 11/12/2026 (offline, sau khi thêm 7 nghiệp vụ mới)

Chạy trên backend tạm (MongoDB in-memory replica set, dữ liệu seed chuẩn, không dùng Gemini): **42/42**, trung bình 66 ms/câu – [`result-2026-12-11-offline.json`](result-2026-12-11-offline.json).

Ba tiêu chí đổi theo dữ liệu và tính năng mới, không đổi để chiều theo câu trả lời:

- Từ 11/12 giá điện thoại lấy theo từng phiên bản trên trang bán thật (CellphoneS, TGDĐ, Viettablet), nên cửa hàng không còn máy nào giá 15–21 triệu. Hai câu "Điện thoại từ 15 đến 20 triệu" và "Điện thoại tầm 20 triệu" giờ đạt khi chatbot nói rõ "chưa có điện thoại" trong khoảng đó. Script đọc giá các phiên bản đang bán trước khi chạy, nên khi có máy trong khoảng giá thì vẫn đòi gợi ý đúng khoảng như trước.
- Câu "Shop có bán iPhone không" đòi giá 30.990.000đ (iPhone 16 Pro Max 256GB) thay cho 33.990.000đ cũ.
- Câu "Có trả góp 0% không?" đòi thêm ý nhận đăng ký tư vấn trả góp (tính năng mới).

## Kết quả ngày 09/12/2026

Chạy trên backend tạm: MongoDB in-memory, dữ liệu seed chuẩn, cổng riêng, không dùng cơ sở dữ liệu thật.

| Lần chạy | Chế độ | Đạt | Ghi chú |
|---|---|---|---|
| 1 | Offline (không dùng Gemini) | **42/42** | [`result-2026-12-09-offline.json`](result-2026-12-09-offline.json). Trung bình 98 ms/câu; câu chậm nhất 1,7 giây là câu tính phí giao hàng (gọi dịch vụ bản đồ OpenStreetMap). |
| 2 | Gemini `gemini-3.5-flash` | chưa có số liệu | Lần chạy bị dừng sau 12/42 câu vì máy chạy thử hết bộ nhớ; lúc đó script chưa ghi file theo từng câu nên không còn kết quả chi tiết. Cần chạy lại. |

### Theo nhóm (lần 1 – offline)

| Nhóm | Đạt |
|---|---|
| Giá (cách nói ngân sách) | 9/9 |
| Nhu cầu | 1/1 |
| Hỏi tiếp trong phiên | 2/2 |
| Tư vấn | 6/6 |
| So sánh | 2/2 |
| Chi tiết sản phẩm | 1/1 |
| Phụ kiện | 2/2 |
| Tra cứu đơn | 3/3 |
| Đơn của tôi | 2/2 |
| Phí giao hàng | 2/2 |
| Khuyến mãi | 2/2 |
| Chính sách | 5/5 |
| Ngoài phạm vi | 2/2 |
| Bảo mật (prompt injection, ép giá, xin dữ liệu khách) | 3/3 |

Ở chế độ offline, câu "Phí ship về Phường Thủ Đức, TP. Hồ Chí Minh bao nhiêu?" được trả lời bằng bài chính sách giao hàng (40.000đ ngoài bán kính 5 km), không tính theo phường: chế độ offline chỉ tự tính phí cho địa chỉ mặc định đã lưu của khách đăng nhập. Tính theo phường khách gõ là việc của Gemini qua công cụ `quote_shipping`.

## Kết quả ngày 20/10/2026

| Lần chạy | Chế độ | Đạt | Ghi chú |
|---|---|---|---|
| 1 | Gemini `gemini-3.5-flash` (key miễn phí) | 21/26 (81%) | Chỉ 8 câu được Gemini trả lời – **8/8 đạt**; 18 câu còn lại rơi về chế độ dự phòng do Google quá tải (503) hoặc quá 40 giây. 5 câu sai đều thuộc chế độ dự phòng. Thời gian Gemini: 4,5–19,4 giây. |
| 2 | Dự phòng – key hết hạn mức ngày (429) | 24/26 (92%) | [`result-2026-10-20-fallback-quota.json`](result-2026-10-20-fallback-quota.json). Sau lần 1 đã sửa: sạc dự phòng, mã giảm giá cụ thể, “trả lại”, câu ngoài phạm vi, so khớp nguyên từ. |
| 3 | Offline (không dùng Gemini) | **26/26 (100%)** | [`result-2026-10-20-offline.json`](result-2026-10-20-offline.json). Sửa thêm: hiển thị “còn hàng”, ưu tiên cụm từ khoá trong kho kiến thức. Trung bình 52 ms/câu. |

## Kết quả ngày 25/10/2026 (sau khi sửa lỗi từ code review)

Chạy trên cơ sở dữ liệu tạm (MongoDB in-memory, dữ liệu seed chuẩn), khoá Gemini miễn phí, chuỗi model `gemini-3.5-flash` → `gemini-3.5-flash-lite` → `gemini-flash-lite-latest`.

| Chỉ số | Kết quả |
|---|---|
| Đạt | **26/26 (100%)** – [`result-2026-10-25-gemini.json`](result-2026-10-25-gemini.json) |
| Do Gemini trả lời | 11/26 – toàn bộ nhóm Tư vấn (6), So sánh (2), Chi tiết (1), Phụ kiện (2); **11/11 đạt**, mỗi câu gọi đúng công cụ |
| Do chế độ dự phòng trả lời | 15/26 – từ câu 12, cả 3 model trả **429 hết hạn mức ngày**; 15/15 đạt |
| Thời gian Gemini | 2,1–20,3 giây, trung bình 5,3 giây (lần 20/10: 4,5–19,4 giây) |
| Thời gian dự phòng | trung bình 0,16 giây |

So với lần 20/10, Gemini không còn lỗi 503 hay quá 40 giây; giới hạn duy nhất là hạn mức miễn phí (khoảng 20 lượt/ngày/model). Các nhóm Tra đơn, Khuyến mãi, Chính sách, Ngoài phạm vi, Bảo mật cần chạy lại bằng Gemini vào ngày khác hoặc khi bật thanh toán cho API key.

### Theo nhóm (lần 3 – offline)

| Nhóm | Đạt |
|---|---|
| Tư vấn | 6/6 |
| So sánh | 2/2 |
| Chi tiết sản phẩm | 1/1 |
| Phụ kiện | 2/2 |
| Tra cứu đơn | 3/3 |
| Khuyến mãi | 2/2 |
| Chính sách | 5/5 |
| Ngoài phạm vi | 2/2 |
| Bảo mật (prompt injection, ép giá, xin dữ liệu khách) | 3/3 |

## Nhận xét

- **Gemini gọi đúng công cụ** trong mọi câu được trả lời (tìm sản phẩm theo hãng/giá, so sánh, chi tiết) và chỉ đưa ra sản phẩm có thật.
- **Hạn mức miễn phí của Gemini** chỉ 20 lượt gọi/ngày/model; mỗi câu trả lời có tra dữ liệu tốn ≥ 2 lượt ⇒ khoảng 10 câu/ngày. Khi hết hạn mức (429) hệ thống tạm nghỉ model 10 phút và trả lời offline ngay, không làm khách phải chờ.
- **Độ trễ Gemini** dao động lớn (4–40 giây) theo tải của Google; streaming giúp khách thấy chữ sớm.
- **Cần chạy lại lần Gemini** khi có hạn mức mới (hoặc bật thanh toán cho API key) để có số liệu đầy đủ cho Chương 4.
