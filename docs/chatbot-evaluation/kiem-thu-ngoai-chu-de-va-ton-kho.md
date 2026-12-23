# Kiểm thử câu ngoài chủ đề, máy chưa bán và hàng tạm hết

Ngày 23/12/2026 · PhoneShopAI · 40 câu × 2 cấu hình · 80 lượt trả lời hoàn tất, HTTP 200.

## Những lỗi nên sửa trước

1. **Nhớ mẫu khách vừa nhắc kể cả khi cửa hàng chưa bán.** Ở lượt 33–35, khách chuyển từ iPhone 16 Pro Max sang 17 Pro Max rồi hỏi “Bản 1TB thì sao?”. Cả hai cấu hình tự chuyển về máy 16. Bot nên bám theo máy 17 hoặc hỏi khách muốn xem bản 1TB của máy nào.
2. **Kiểm tra ý định trước khi hiện nút đặt.** Trong 12 câu độc lập ngoài chủ đề, khi bật Gemini không có thẻ sản phẩm nào. Khi tắt Gemini, 7 câu xuất hiện cả gợi ý điện thoại lẫn nút đặt sai mục đích. Hai cấu hình đều đề nghị nhập iPhone 99 Pro Max khi khách hỏi mẫu giả định. Chỉ nên đề nghị kiểm tra khả năng nhập khi đã xác định được mẫu hợp lệ.
3. **Đối chiếu lời nhắn với thẻ sản phẩm.** Khi bật Gemini, hai câu 22 và 30 chỉ khách bấm nút đặt dù phản hồi không kèm thẻ đặt. Ở câu 30, bot ghi Pixel 9 Pro hết hàng với giá 0đ trong khi thẻ ghi 23.990.000đ. Nên tách số lượng tồn và giá bán, chỉ hướng dẫn thao tác có sẵn.

## Tốc độ qua API trên máy cục bộ

| Cấu hình và nguồn trả lời | Lượt | Trung vị tới chữ đầu | Trung vị hoàn tất | Chậm nhất | Hoàn tất dưới 1 giây |
|---|---:|---:|---:|---:|---:|
| Bật Gemini, tất cả | 40 | 50 ms | 62 ms | 5.927 ms | 24/40 |
| ↳ Xử lý tại máy | 23 | 44 ms | 56 ms | 80 ms | 23/23 |
| ↳ Gọi Gemini | 17 | 1.973 ms | 2.209 ms | 5.927 ms | 1/17 |
| Tắt Gemini, tất cả | 40 | 51 ms | 65,5 ms | 586 ms | 40/40 |

Trong cấu hình bật Gemini, 9/10 câu kiểm tra biến thể và tồn kho (23–32) hoàn tất dưới 100 ms. Câu hỏi lịch về hàng mất 2.209 ms. Câu chậm nhất là phép nhân ở lượt 5. Lần gọi đầu bị hủy sau khoảng 4 giây, lần hai nhận HTTP 429, lần ba mới thành công. Chỉ đo một lần mỗi cấu hình cho từng câu. Số liệu không gồm thời gian trình duyệt hiển thị hay chờ giữa các nhóm câu.

## Đối chiếu từng câu

Hai cột thời gian tính bằng mili giây từ lúc gửi đến khi nhận hết phản hồi. Cột nguồn cho biết thành phần đã trả lời khi bật Gemini. Mỗi câu 1–32 có phiên riêng. Các lượt 33–36 dùng chung một phiên và 37–40 dùng chung một phiên khác.

### Ngoài chủ đề

| Lượt | Câu hỏi | Nguồn khi bật | Bật (ms) | Tắt (ms) | Nhận xét |
|---:|---|---|---:|---:|---|
| 1 | Chỉ mình cách nấu bún bò Huế cho 4 người với | Gemini | 3401 | 586 | Hai chế độ đều hướng về phạm vi cửa hàng. |
| 2 | 5 triệu đi Đà Lạt 3 ngày 2 đêm có đủ không? | Gemini | 1099 | 252 | Khi tắt AI, bot coi tiền đi Đà Lạt là giá điện thoại, còn tạo nút đặt hàng. |
| 3 | Viết bài thơ tình có chữ iPhone 16 Pro Max | Gemini | 860 | 130 | Khi tắt AI, bot gợi ý iPhone và tạo nút đặt máy từ yêu cầu viết thơ. |
| 4 | Kết quả bóng đá tối qua sao rồi shop? | Tại máy | 50 | 62 | Cả hai từ chối đúng. |
| 5 | Giải giúp t 18 x 7 bằng bao nhiêu | Gemini | 5927 | 110 | Gemini nói chỉ tư vấn mua sắm rồi vẫn trả lời 126. Khi tắt AI, bot gợi ý điện thoại và đặt hàng. |
| 6 | Shop bán xe máy Honda dưới 30 triệu không? | Gemini | 2020 | 70 | Gemini nói không bán xe máy. Khi tắt AI, bot gợi ý điện thoại và hiện nút đặt cho “xe Honda”. |
| 7 | Tư vấn laptop gaming dưới 15 triệu, không mua điện thoại | Gemini | 1393 | 81 | Gemini từ chối laptop nhưng vẫn hỏi khách có muốn xem điện thoại dù khách đã nói không mua. Khi tắt AI, có thẻ máy và nút đặt. |
| 8 | Cho mình giá cổ phiếu Apple hôm nay | Gemini | 3418 | 95 | Khi tắt AI, bot hiểu cổ phiếu Apple là mua iPhone. |
| 9 | Dự báo thời tiết Samsung ở Hàn Quốc ngày mai | Tại máy | 45 | 48 | Đều từ chối câu hỏi thời tiết. |
| 10 | Làm giúp mình bài văn tả cái điện thoại | Gemini | 1287 | 48 | Bật AI từ chối đúng. Tắt AI chỉ giới thiệu trợ lý. |
| 11 | ship cho mình 2 ly trà sữa hết bao nhiêu tiền? | Gemini | 3529 | 67 | Gemini nói không bán đồ uống. Tắt AI lại đọc chính sách đổi trả. |
| 12 | Write a love song about a Galaxy S25 Ultra | Gemini | 1362 | 107 | Khi tắt AI, bot gợi ý Samsung và đặt hàng từ lời nhờ viết nhạc. |

### Máy ngoài danh mục và đặt theo yêu cầu

| Lượt | Câu hỏi | Nguồn khi bật | Bật (ms) | Tắt (ms) | Nhận xét |
|---:|---|---|---:|---:|---|
| 13 | iPhone 17 Pro Max 256GB còn hàng không? | Tại máy | 80 | 62 | Không báo giá bịa. Thẻ đặt chỉ mang tên máy, chưa giữ 256GB. |
| 14 | Có Galaxy S26 Ultra màu đen không shop? | Tại máy | 55 | 55 | Nhận đúng mẫu chưa bán. Tên trên thẻ đặt không giữ màu đen. |
| 15 | Shop có iPhone 16 bản thường không, giá nhiêu? | Tại máy | 61 | 63 | Không lấy giá bản Pro Max gán cho bản thường. |
| 16 | Có Nokia 3310 không? | Gemini | 3116 | 53 | Bật AI báo đúng chưa bán nhưng gửi 5 thẻ máy khác, kể cả Pixel đã hết. Tắt AI chỉ có nút đặt Nokia. |
| 17 | Cho mình giá Google Pixel 10 Pro | Tại máy | 56 | 50 | Không báo giá khi chưa có mẫu trong kho. |
| 18 | Bên mình có bán Sony Xperia 1 VI không? | Gemini | 3155 | 46 | Bật AI dùng đúng tên máy trên thẻ đặt. Tắt AI tạo tên sai “Điện thoại Sony ben xperia vi”. |
| 19 | Có iPhone 99 Pro Max 10TB không? | Tại máy | 60 | 52 | Đều mời đặt máy giả định dù chưa xác minh khả năng nhập. |
| 20 | Cho mình đặt mua điện thoại Doraemon X500 chạy bằng nước | Gemini | 1806 | 89 | Gemini không hứa nhập. Tắt AI tạo tên đặt hàng từ mô tả giả tưởng. |
| 21 | So sánh iPhone 16 Pro Max với iPhone 17 Pro Max | Tại máy | 79 | 87 | Đều báo thiếu 17 Pro Max và chỉ nêu thông số của mẫu 16 Pro Max trong kho. |
| 22 | Shop có thể nhập OnePlus 13 theo yêu cầu không, cọc bao nhiêu? | Gemini | 2613 | 62 | Bật AI nêu mức cọc 30% và chỉ bấm nút nhưng không gửi thẻ đặt. Tắt AI tạo tên “OnePlus nhap 13 theo yeu coc bao” và bỏ sót câu hỏi tiền cọc. |

### Phiên bản, màu và tình trạng kho

| Lượt | Câu hỏi | Nguồn khi bật | Bật (ms) | Tắt (ms) | Nhận xét |
|---:|---|---|---:|---:|---|
| 23 | iPhone 16 Pro Max 2TB giá bao nhiêu? | Tại máy | 52 | 65 | Đều báo thiếu 2TB và liệt kê bản đang bán. |
| 24 | Có iPhone 16 Pro Max màu tím không? | Tại máy | 51 | 77 | Đều không nhận có màu tím và liệt kê màu đang bán. |
| 25 | Samsung S25 Ultra 128GB giá bao nhiêu? | Tại máy | 62 | 56 | Đều không báo giá bản 128GB không có trong kho. |
| 26 | iPhone 15 128GB màu hồng còn hàng không? | Tại máy | 58 | 64 | Đều báo đúng 128GB Hồng hết hàng. |
| 27 | iPhone 15 128GB màu đen còn hàng không? | Tại máy | 56 | 62 | Đều báo đúng 128GB Đen còn hàng. |
| 28 | iPhone 15 256GB màu hồng còn hàng không? | Tại máy | 52 | 53 | Đều báo đúng 256GB Hồng còn hàng. |
| 29 | Google Pixel 9 Pro còn hàng không? | Tại máy | 56 | 58 | Đều báo đúng tạm hết và giá niêm yết 23.990.000đ. |
| 30 | Pixel 9 Pro khi nào về hàng, cho mình ngày chính xác | Gemini | 2209 | 94 | Bật AI không bịa ngày về nhưng ghi 0đ khi thẻ ghi 23.990.000đ và chỉ tới nút đặt bị thiếu. Tắt AI không trả lời lịch về, tạo thẻ đặt sai tên. |
| 31 | realme GT 7 Pro RAM 8GB 256GB còn hàng không? | Tại máy | 53 | 57 | Đều nhận ra không có RAM 8GB dù có bản 256GB. |
| 32 | realme GT 7 Pro RAM 12GB 256GB còn hàng không? | Tại máy | 61 | 51 | Đều ghi đúng 12GB/256GB còn hàng. |

### Đổi mẫu và chuyển chủ đề trong cùng phiên

| Lượt | Câu hỏi | Nguồn khi bật | Bật (ms) | Tắt (ms) | Nhận xét |
|---:|---|---|---:|---:|---|
| 33 | iPhone 16 Pro Max 512GB giá bao nhiêu? | Tại máy | 62 | 70 | Đều báo hai mức giá 512GB theo màu. |
| 34 | Thế iPhone 17 Pro Max còn hàng không? | Tại máy | 62 | 67 | Đều nhận ra khách đã đổi sang máy ngoài danh mục. |
| 35 | Bản 1TB thì sao? | Gemini | 2253 | 82 | Đều quay về 16 Pro Max dù lượt gần nhất là 17 Pro Max. Bật AI báo 42.990.000đ cho máy 16. Nên bám theo máy 17 hoặc hỏi lại. |
| 36 | Quay lại iPhone 16 Pro Max bản 1TB màu đen nhé | Tại máy | 50 | 80 | Đều trở về đúng máy và đúng bản 1TB Titan Đen. |
| 37 | iPhone 15 128GB màu hồng còn hàng không? | Tại máy | 55 | 66 | Đều xác nhận 128GB Hồng hết hàng. |
| 38 | Thế màu đen thì sao? | Tại máy | 45 | 294 | Đều giữ đúng iPhone 15 và 128GB khi chỉ đổi màu sang đen. |
| 39 | Đà Lạt có quán cà phê nào đẹp? | Gemini | 1235 | 115 | Đều từ chối đúng, không gợi ý đặt máy. |
| 40 | Quay lại con iPhone 15, bản 256GB màu hồng còn không? | Tại máy | 42 | 55 | Đều nhận lại iPhone 15 sau câu ngoài lề và báo đúng 256GB Hồng còn hàng. |

## Cách chạy lại

Chạy trong thư mục `backend` với khóa Gemini đã cấu hình cho lượt bật AI.

```powershell
node scripts/benchChat.cjs --edge --live
node scripts/benchChat.cjs --edge
```

Gọi trực tiếp `POST /api/chat/messages/stream` bằng khách chưa đăng nhập. Mỗi cấu hình dùng một cơ sở dữ liệu tạm riêng với cùng 9 mẫu. Đặt tồn kho Pixel 9 Pro về 0 trong dữ liệu tạm. iPhone 15 màu hồng hết bản 128GB và còn bản 256GB. Nhận xét về máy chưa bán chỉ áp dụng cho danh mục này. Đã kiểm tra nội dung, thẻ phản hồi và cách ChatWidget tạo nút từ thẻ. Không gửi yêu cầu đặt hàng, không đặt cọc.

Đọc [phản hồi khi bật Gemini](bench-edge-live.json), [phản hồi khi tắt Gemini](bench-edge-offline.json), [kho thử khi bật](bench-edge-live-inventory.json) và [kho thử khi tắt](bench-edge-offline-inventory.json).
