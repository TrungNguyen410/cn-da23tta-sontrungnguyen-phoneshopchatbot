# Đánh giá Chatbot AI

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
