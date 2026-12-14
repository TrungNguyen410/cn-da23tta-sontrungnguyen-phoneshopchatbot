# Sửa lỗi sau rà soát 14/12/2026

## Goal
Sửa các lỗi web còn mở theo lựa chọn của người dùng 14/12, có test, kiểm tra trên Docker. Không commit/push khi chưa được hỏi.

## Current Phase
Phase 7 (xong)

### Phase 1: Đánh giá dịch vụ chung ở /reviews
- [x] reviewService.create: productId 'general' + không accessoryId → bỏ tra sản phẩm, vẫn chặn trùng, chờ duyệt; test backend
**Status:** complete

### Phase 2: Điểm sao tính từ đánh giá đã duyệt
- [x] Cập nhật rating + reviewCount của sản phẩm/phụ kiện khi duyệt/từ chối/sửa/xoá đánh giá
- [x] Script tính lại toàn bộ (dry-run mặc định, --write để ghi) + chạy trên Mongo Docker
- [x] Seed không gán sẵn điểm; frontend hiện "Chưa có đánh giá" khi 0
- [x] featuredAccessories: theo sold ≥20, loại món có đánh giá < 4 sao; mock khớp
**Status:** complete

### Phase 3: Đơn chuyển khoản thiếu hạn thanh toán
- [x] Script gán paymentDueAt cho đơn bank chưa trả, chưa huỷ, thiếu hạn (dry-run/--write); chạy trên Docker → đơn quá hạn tự huỷ
**Status:** complete

### Phase 4: Chatbot
- [x] Timeout mỗi model ~15 s + tổng thời gian tối đa; quá thì trả lời dự phòng
- [x] Đã đăng nhập hỏi đơn → get_my_orders, không gọi lookup_order khi thiếu SĐT
- [x] Cập nhật docs/phoneshopai-analysis-design.md
**Status:** complete

### Phase 5: Ô tìm kiếm header (bàn phím)
- [x] Tab vào gợi ý không mất danh sách; Enter không chọn dòng chuột lướt qua; gõ tiếp thì danh sách hiện lại
**Status:** complete

### Phase 6: Lỗi nhỏ
- [x] Danh mục có dấu (seed + DB)
- [x] Đánh giá mẫu tiếng Việt (seed + DB)
- [x] Đếm ký tự kiểu server (emoji), hiện lý do lỗi từ server
- [x] aria-label cho nút sao, xoá ảnh, tìm kiếm mobile
**Status:** complete

### Phase 7: Test, Docker, kiểm tra trình duyệt, báo cáo
**Status:** complete

## Next Step
Báo cáo người dùng; chờ quyết định commit/push.

## Decisions Made
| Decision | Rationale |
|---|---|
| Giữ form /reviews, cho đánh giá chung | Người dùng chọn 14/12 |
| Sao tính thật; nổi bật theo số bán | Người dùng chọn 14/12 |
| Gán hạn cho đơn bank cũ, để hệ thống tự huỷ | Người dùng chọn 14/12 |
| Rút timeout Gemini + sửa tra đơn | Người dùng chọn 14/12 |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
