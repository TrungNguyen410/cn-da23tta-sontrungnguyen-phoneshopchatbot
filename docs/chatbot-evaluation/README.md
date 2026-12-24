# Đánh giá Chatbot AI

## Cách tính thời gian

Mọi trung vị và P95 trong tệp này tính trên các lượt có câu trả lời, bằng nội suy tuyến tính: sắp xếp n giá trị tăng dần, phân vị p nằm ở hạng p·(n−1) tính từ 0, nội suy giữa hai giá trị kề nhau. Báo cáo [toc-do-chatbot-2026-12-23.html](toc-do-chatbot-2026-12-23.html) được giữ nguyên như lúc tạo. Báo cáo này lấy P95 theo thứ hạng gần nhất (giá trị thứ ⌈0,95·n⌉), nên P95 trong đó lệch vài trăm mili giây so với tệp này, ví dụ Gemini ngày 23/12 là 7.473 ms thay cho 7.218 ms.

## Đánh giá bản cuối, commit c6c1982, ngày 24/12/2026

[Dữ liệu gốc](bench-all-live-1798127955521.json) · so với [lần chạy ngày 23/12](bench-all-live.json) và [lần chạy giữa đợt 6](bench-all-live-1798099974843.json)

Lần chạy này đo đúng mã của commit c6c1982: thư mục backend không có thay đổi nào chưa commit lúc chạy, từ 22:59 đến 23:05 ngày 24/12 (giờ Việt Nam). Lệnh, bộ 124 lượt hỏi và cách chạy giống hai lần trước (`node scripts/benchChat.cjs --all-live`, MongoDB tạm, Gemini thật). Dữ liệu là bản seed của commit này: giá, phiên bản và tồn kho mẫu như cũ, thông số có nguồn trong `backend/src/seed/phoneSpecs.js`, pin iPhone 16 Pro Max 4.685 mAh theo phiếu EPREL của model A3296.

| Chỉ số | 23/12 | 24/12, giữa đợt 6 | 24/12, bản cuối |
|---|---:|---:|---:|
| Mã nguồn | 74acce5 cộng thay đổi chưa commit | 0341364 cộng thay đổi chưa commit | c6c1982 |
| Lượt có câu trả lời | 122 | 122 | 122 |
| Đầu vào bị từ chối đúng (HTTP 422) | 2 | 2 | 2 |
| Trả lời tại chỗ (offline) | 89 | 89 | 89 |
| Gemini trả lời | 33 | 27 | 30 |
| Trả lời dự phòng | 0 | 6 | 3 |
| Lấy từ bộ nhớ đệm | 0 | 0 | 0 |
| Lượt gọi Gemini: thành công / 429 / quá 4 giây | 58 / 2 / 0 | 51 / 4 / 9 | 55 / 1 / 7 |
| Đạt tiêu chí tự động, lưu trong tệp kết quả | 41/42 | 41/42 | 42/42 |
| Đạt tiêu chí tự động, chấm lại bằng tiêu chí phí ship mới | 42/42 | 42/42 | 42/42 |
| Thấy chữ trong 1 giây và xong trong 3 giây | 91/122 | 90/122 | 92/122 |
| Trung vị đến hết, toàn bộ | 57,5 ms | 76,5 ms | 43 ms |
| P95 đến hết, toàn bộ | 4.963 ms | 5.156 ms | 4.553 ms |
| Trung vị đến hết, tại chỗ | 54 ms | 67 ms | 38 ms |
| P95 đến hết, tại chỗ | 75 ms | 94 ms | 91 ms |
| Trung vị đến chữ đầu, Gemini | 3.679 ms | 2.583 ms | 2.592,5 ms |
| Trung vị đến hết, Gemini | 4.048 ms | 3.374 ms | 3.012 ms |
| P95 đến hết, Gemini | 7.218 ms | 6.620 ms | 8.522 ms |
| Trung vị đến hết, dự phòng | — | 6.067 ms | 8.048 ms |

Có 30 câu được Gemini trả lời cả ngày 23/12 lẫn lần cuối. Trên đúng 30 câu này, trung vị đến hết giảm từ 4.134 ms xuống 3.012 ms (khoảng 27%). P95 của Gemini lần cuối cao hơn vì có hai lượt mất hơn 9 giây. Ở cả hai lượt (13 và 96), một lần gọi model quá 4 giây nên phải gọi lại bằng model khác. Thời gian của Gemini còn tùy tải dịch vụ của Google lúc chạy, nên đây là số đo của các lần chạy, chưa phải mức cải thiện chắc chắn.

Ba lượt dự phòng (14, 94 và 97) xảy ra khi các lần gọi Gemini đều quá 4 giây. Cả ba lượt đều có phản hồi đúng dữ liệu. Hai lượt đáp ứng đúng yêu cầu. Lượt 14 liệt kê ba máy dưới 32 triệu xếp theo camera nhưng không chọn máy và không giải thích lý do như khách hỏi. Lượt 94 (chống nước) lại do chế độ dự phòng trả lời, nên vẫn chưa kiểm chứng được câu trả lời của Gemini cho câu này. Lượt 102 lần này do Gemini trả lời: Gemini không còn báo sai phí như ngày 23/12 nhưng hỏi thêm phường/xã, trong khi đơn 12 triệu đã được miễn phí giao hàng theo chính sách.

### Đọc lại toàn bộ câu trả lời của bản cuối

Cả 122 câu trả lời được đọc lại và so với dữ liệu cửa hàng theo ba tiêu chí:

- Đúng dữ liệu: giá, tồn kho, thông số, chính sách và danh mục nêu ra đều khớp dữ liệu cửa hàng.
- Đủ ý: câu trả lời giải quyết điều khách hỏi.
- Không nhận xét ngoài dữ liệu: không tự khẳng định chất lượng chụp, quay, màn hình, độ mượt, thời lượng pin hay sự dễ dùng mà dữ liệu không ghi (quy tắc 1b của hướng dẫn cho Gemini). Lời khen chung như "chip mạnh mẽ" không tính.

Không câu nào sai dữ liệu. 119/122 câu (97,5%) đúng dữ liệu và đủ ý. 115/122 câu (94,3%) đạt cả ba tiêu chí. Bảy câu còn lại như sau:

| Lượt | Câu hỏi | Đủ ý | Không nhận xét ngoài dữ liệu | Vấn đề | Nguồn |
|---|---|---|---|---|---|
| 14 | Nếu nâng ngân sách lên 32 triệu thì bạn chọn mẫu nào và vì sao? | Không | Có | Liệt kê ba máy, không chọn và không giải thích | Dự phòng |
| 72 | hello, any phone under 10 million VND? | Không | Có | Hỏi lại hãng và nhu cầu, không tra kho nên không nói cửa hàng chưa có máy dưới 10 triệu | Gemini |
| 102 | Đơn 12 triệu ship ra Hà Nội hết bao nhiêu? | Không | Có | Hỏi phường/xã dù đơn từ 10 triệu đã được miễn phí giao hàng | Gemini |
| 13 | Quay video du lịch khoảng 24 triệu | Có | Không | "nổi tiếng với độ ổn định cao khi quay video", "thao tác mượt mà" | Gemini |
| 18 | Máy hơn 20 củ | Có | Không | "camera chất lượng cao" | Gemini |
| 28 | Chụp ảnh đẹp, khoảng 24 triệu | Có | Không | "chụp ảnh cực kỳ sắc nét", "quay chụp ổn định" | Gemini |
| 80 | Máy cho mẹ 65 tuổi màn hình to dễ dùng | Có | Không | "màn hình sắc nét", "giao diện Samsung dễ tùy biến hiển thị chữ to", "pin dùng lâu" | Gemini |

Lượt 43 ghi "đơn hàng trên 10 triệu" được miễn phí giao hàng, còn chính sách ghi "từ 10.000.000đ". Đây là khác biệt câu chữ ở đúng mốc 10 triệu, chưa tính là sai.

Theo cùng ba tiêu chí, lần chạy giữa đợt 6 có 3 câu sai dữ liệu. Ở lần đó, 116/122 câu đúng dữ liệu và đủ ý, 109/122 câu đạt cả ba tiêu chí (xem mục sau).

### Kiểm thử phần mềm của commit c6c1982

Bộ kiểm thử tự động đo việc khác với độ đúng của chatbot. Nó kiểm tra từng chức năng với dữ liệu cố định và mô phỏng Gemini, nên kết quả là đạt hoặc không đạt của mã nguồn. Commit c6c1982 đạt 585/585 test backend (41 bộ, Jest với MongoDB tạm) và 365/365 test frontend (80 tệp, Vitest); ESLint không báo lỗi. Test frontend "sends cart items in the checkout request" (`Checkout.test.jsx`) chập chờn: lần chạy cả bộ đầu tiên, chạy cùng lúc với test backend, có đúng test này không đạt vì `orderApi.create` chưa được gọi; chạy riêng tệp đó ba lần thì hai lần đạt, và lần chạy lại cả bộ đạt 365/365. Commit này không sửa frontend.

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

Theo tiêu chí thứ ba dùng cho bản cuối (không nhận xét ngoài dữ liệu), lần này có 8 câu Gemini tự khẳng định chất lượng: lượt 13, 14 ("quay chụp cực kỳ linh hoạt, chi tiết sắc nét"), 18 ("camera chất lượng cao"), 28 ("chụp sắc nét"), 31 ("pin rất bền bỉ"), 34 ("đa nhiệm cực mượt mà"), 74 ("camera rất chất lượng") và 80 ("pin dùng lâu", "iOS mượt mà, dễ làm quen"). Lượt 13 đã bị tính ở tiêu chí đúng dữ liệu, nên có thêm 7 câu không đạt, còn 109/122 câu đạt cả ba tiêu chí.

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
