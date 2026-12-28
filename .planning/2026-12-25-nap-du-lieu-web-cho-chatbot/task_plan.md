# Nạp toàn bộ dữ liệu web cho chatbot, trả lời cả câu ngoài shop

## Goal
Bot trả lời được mọi nội dung có trên web (chính sách, tài khoản, thông số, phụ kiện, tổng quan cửa hàng) khớp với web; câu ngoài shop và câu kể hoàn cảnh cũng được trả lời nhanh, không bịa.

## Next Step
Chờ lệnh: commit, merge, đưa lên Render/Atlas (`npm run sync:knowledge -- --write` với MONGO_URI của Atlas).

### Phase 1: Bài kiến thức lấy từ trang web + script ghi có sao lưu
**Status:** complete
### Phase 2: Công cụ đọc đủ thông số máy, phụ kiện, đánh giá, tổng quan cửa hàng
**Status:** complete
### Phase 3: Câu ngoài shop, tính toán, ngày giờ, kể hoàn cảnh
**Status:** complete
### Phase 4: Test, chạy trên bản sao dữ liệu thật, ghi Docker, build, thử web
**Status:** complete

## Decisions
- Người dùng chọn: chỉ ghi Docker, Render để khi có lệnh merge.
- Không huấn luyện lại model; bot tra dữ liệu trực tiếp nên giá, tồn kho luôn mới.

## Kết quả
- Docker: 15 bài kiến thức (thêm 8, sửa 6); bản cũ ở backup-7-bai-cu-docker.json.
- Test backend: chat 181/181; 442 test còn lại đạt (chạy trước hai sửa nhỏ cuối trong chatService.js).
- Bản sao dữ liệu thật: 150 câu giá giữ nguyên kết quả, 118 câu hỗn hợp đã đọc phần khác.
- Chờ người dùng: FAQ trang Liên hệ ghi bảo hành 6-24 tháng, đổi trả 30 ngày (lệch với trang chính sách); địa chỉ trong cài đặt còn "District 1"; EB-P4520X giá 2.000đ; voucher 5K.
