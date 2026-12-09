# Hoàn thiện chatbot AI

## Goal
Bổ sung 4 điểm còn thiếu của chatbot rồi chạy lại đánh giá và cập nhật tài liệu. Làm từng việc; việc nào xong phải chạy test/kiểm tra rồi mới sang việc sau.

## Next Step
Phase 5: khi người dùng đồng ý, chạy lại eval Gemini (node scratchpad/eval-backend.cjs backend 5055, rồi npm run eval:chatbot -- http://127.0.0.1:5055/api ../docs/chatbot-evaluation/result-2026-12-09-gemini.json), ghi kết quả vào README.

## Phases

### Phase 1: Tra "đơn hàng của tôi" khi đã đăng nhập
**Status:** complete
- [x] chatTools: công cụ `get_my_orders` (chỉ đọc đơn của user đang chat, không nhận userId từ model)
- [x] chatService: truyền user vào context công cụ; prompt; chế độ offline hiểu "đơn của tôi"
- [x] Mock frontend: chatApi mock chỉ là demo tối giản, không cần sửa
- [x] Test backend: chat.test.js 50/50

### Phase 2: Báo phí ship theo địa chỉ
**Status:** complete
- [x] chatTools: `quote_shipping` dùng shippingService.quote (phường/xã + tỉnh; không có thì địa chỉ mặc định đã lưu)
- [x] prompt rule 5b; offline: khách đăng nhập hỏi phí ship → báo theo địa chỉ mặc định, còn lại trả bài chính sách
- [x] Test: chat.test.js 53/53

### Phase 3: Gắn hội thoại khách vãng lai vào tài khoản khi đăng nhập
**Status:** complete
- [x] claimForUser (atomic, userId null + visitorId khớp) gọi trong resolveSession và getSession
- [x] Frontend: đăng xuất / đổi tài khoản → khung chat bắt đầu hội thoại mới (trước đây tin đầu tiên sau đăng xuất báo lỗi 404)
- [x] Test: backend chat 55/55, frontend chat 11/11, lint sạch

### Phase 4: Admin chat không tính vào thống kê
**Status:** complete
- Quyết định (người dùng chọn 09/12): admin vẫn chat được; phiên của admin không tính vào thống kê và không hiện trong danh sách hội thoại.
- [x] Không thêm trường: lấy id các tài khoản admin hiện có → loại phiên/tin nhắn của họ ở stats, recentQuestions, danh sách (cả phiên cũ, không cần migrate)
- [x] Trang admin: nhãn cho get_my_orders, quote_shipping; ghi chú "không tính tài khoản quản trị"
- [x] Test: backend toàn bộ 414/414, frontend 306/306, lint sạch

### Phase 5: Chạy lại đánh giá + cập nhật docs
**Status:** in_progress
- [x] Eval: 42 câu (thêm 4 câu Đơn của tôi / Phí ship, hỗ trợ { auth: true } đăng nhập khách demo); sửa tiêu chí câu "Giao hàng ra Hà Nội" (40.000đ, 3-4 ngày)
- [x] Backend đánh giá riêng: scratchpad/eval-backend.cjs (MongoDB in-memory + seed, cổng 5055), không đụng DB thật / backend cổng 5000
- [x] Offline: 42/42, TB 98 ms → docs/chatbot-evaluation/result-2026-12-09-offline.json
- [ ] Gemini: bị Claude Code dừng (máy thiếu RAM) sau 12/42 câu (11 đạt, câu "Điện thoại 25 triệu" trượt), không còn JSON. Đã sửa script ghi file sau mỗi câu. CHỜ người dùng cho chạy lại.
- [x] Design doc: CB-10/11 bổ sung, CB-14, CB-15, bảng công cụ (+2, sửa tham số need/minPrice), 42 câu, sơ đồ "9 công cụ"; README.md gốc; xuất lại 2 PNG draw.io
- [x] docs/chatbot-evaluation/README.md: kết quả 09/12 (offline 42/42, Gemini chưa có số liệu)

## Decisions Made
| Quyết định | Lý do |
|---|---|
| Việc 4: cho admin chat, loại khỏi thống kê | Người dùng chọn |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Seed treo vô hạn khi chạy qua runner | 1 | spawnSync chặn tiến trình cha đọc log mongod → deadlock; đổi sang spawn bất đồng bộ |
