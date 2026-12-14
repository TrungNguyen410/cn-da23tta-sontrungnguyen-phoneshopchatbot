# Findings
- Docker 14/12 chiều: migrate:ratings --write (75 điện thoại + 75 phụ kiện về 0 sao vì chưa có đánh giá đã duyệt nào), migrate:labels --write (5 danh mục, 3 spec Type, 5 đánh giá mẫu), migrate:payment-deadlines --write → TP2612070001/0002 bị job huỷ (payment_timeout).
- Trình duyệt: nổi bật vẫn 8 món (theo số bán), /reviews gửi 201, gợi ý tìm kiếm nền trắng + dòng chọn tím nhạt, Esc rồi gõ tiếp thì danh sách hiện lại, danh mục có dấu.
- Chatbot "đơn hàng của tôi giao tới đâu rồi?": Gemini quá 25 s → dự phòng trả đúng 5 đơn của tài khoản (get_my_orders), latency 25,3 s (trước 42–85 s). Gemini hôm nay vẫn chậm nên chưa đạt "vài giây".
- backend/.env của người dùng vẫn GEMINI_TIMEOUT_MS=40000 (chỉ ảnh hưởng khi chạy npm run dev, Docker không đọc file này).
- Test: BE 484/484, FE 356/356, lint sạch.
