# Task Plan: Sửa lỗi sau rà soát 10/12/2026

## Goal
Sửa các lỗi website, chatbot và báo cáo Word tìm được ở lần rà soát 10/12/2026, rồi kiểm tra lại toàn bộ (test, crawl website, bộ câu hỏi chatbot, máy quét Word).

## Current Phase
Done

## Phases

### Phase 1: Chatbot — công cụ tìm phụ kiện
- [x] "sạc dự phòng"/"power bank" khớp danh mục Pin dự phòng, không khớp "Sạc"
- [x] "đồng hồ thông minh"/"smartwatch" ra Apple Watch (bộ luật đang coi là điện thoại)
- [x] "ốp lưng" khi shop không có: nói rõ là chưa có, không đưa điện thoại
- [x] Test backend cho từng ca
- **Status:** complete

### Phase 2: Chatbot — bộ luật dự phòng (offline)
- [x] Viết tắt: "ip" → iPhone, "ss" → Samsung; tìm theo tên máy ("16 pro max", "s25 ultra")
- [x] "Cửa hàng ở đâu" → bài Thông tin cửa hàng (đang bị từ chối)
- [x] Cảm ơn / ok / ? → câu đáp lịch sự, không phải câu từ chối
- [x] "Đơn 2 triệu dùng TECH10 được không?" → kiểm tra mã voucher (mã viết hoa nhưng không có chữ "mã")
- [x] "Hủy đơn hàng thế nào?" → hướng dẫn hủy (không hỏi mã đơn)
- [x] Câu ngoài phạm vi (giải toán, giá vàng, sửa điện thoại, liệt kê SĐT khách, `<script>`, OTP) → từ chối, không đưa điện thoại; số điện thoại không bị đọc thành giá
- [x] So sánh với máy shop không bán → nói rõ máy không có
- [x] Câu "X với Y cái nào ... hơn" → so sánh
- [x] Không có điện thoại gập / thu cũ đổi mới → nói rõ
- [x] Test backend cho từng ca
- **Status:** complete

### Phase 3: Chatbot — Gemini
- [x] Chỉ dẫn hệ thống: xưng "mình", gọi khách "bạn"; không thêm thông tin ngoài công cụ ("Mới 100%")
- [x] Thẻ sản phẩm: chỉ gửi thẻ của công cụ khớp câu hỏi (đồng hồ kèm 5 điện thoại)
- **Status:** complete

### Phase 4: Website
- [x] Thanh toán: ẩn dòng "Giảm giá" khi bằng 0
- [x] Nút nổi "Tư vấn AI" che khung tóm tắt đơn ở 1366×900
- [x] Điện thoại: nút "Hỗ trợ" + thanh điều hướng dưới che chữ cuối trang
- [x] Trang Đăng ký trên điện thoại: logo đè dòng "Tạo tài khoản mới"
- **Status:** complete

### Phase 5: Báo cáo Word (bản mới, giữ bản _1012)
- [x] Bỏ khẳng định "luôn nhận được câu trả lời đúng dữ liệu"
- [x] 91,8% → 91,87% (khớp mục 4.2)
- [x] Số ngày giao: thống nhất với code (shippingService) và bài kho kiến thức
- [x] "đóng vai trò chế độ dự phòng" → "là chế độ dự phòng"
- [x] Ghi các lỗi chatbot đã sửa / hạn chế còn lại cho đúng sau Phase 1–3
- [x] Cập nhật số test nếu đổi; cập nhật mục lục, xuất PDF
- **Status:** complete

### Phase 6: Kiểm tra lại toàn bộ
- [x] npm test backend + frontend, lint, build
- [x] Crawl website lại (101 lượt) + xem ảnh các trang đã sửa
- [x] Chạy lại 70 câu chatbot offline + đánh giá 42 câu offline
- [x] Máy quét humanize + check_docx cho Word mới
- **Status:** complete

## Key Questions
1. Xưng hô của chatbot: chọn "mình – bạn" theo lời chào và bộ luật hiện có.

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Không sửa /compare?ids= | Không có link nào trong web dùng tham số này; crawler tự đặt URL |
| Xưng "mình", gọi "bạn" | Khớp lời chào mặc định và câu trả lời offline |
| Word sửa trên bản mới BAOCAOCHUYENNGANH_sua_1012b.docx, giữ _1012 | Giữ được bản trước |
| Màu máy ("có những màu nào") không sửa | Dữ liệu sản phẩm không có trường màu |
| Chatbot báo thời gian giao "3-4 ngày" (ngoài vùng) | Khớp trang thanh toán và bài kho kiến thức; code dùng 4 làm cận trên |
| Không commit/push | Người dùng chưa yêu cầu |
| Nút "Tư vấn AI" trên máy tính: không đổi vị trí | Chỉ chạm góc trống của thẻ; sau khi ẩn dòng Giảm giá 0đ thì không còn chạm |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| Checkout.test.jsx 'sends cart items' trượt lúc chạy riêng khi máy tải nặng | 1 | Mã gốc cũng trượt 5/6 lần → test sẵn có không ổn định về thời gian; chạy cả bộ 306/306 đạt |
| Đo coverage bằng glob riêng cho số khác | 1 | Dùng cấu hình package.json + cách làm tròn cũ (floor) |
| Tham chiếu sai mục 4.3.4 trong đoạn mới | 1 | Sửa thành "nêu ở trên" (cùng mục 4.3.5) |

## Next Step
Báo cáo người dùng; chờ quyết định commit/push.
