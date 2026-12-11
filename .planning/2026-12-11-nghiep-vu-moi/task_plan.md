# Task Plan: Bổ sung nghiệp vụ còn thiếu so với các chuỗi lớn (11/12/2026)

## Goal
Làm 7 nghiệp vụ: thông báo (web + email), phiên bản sản phẩm, báo khi có hàng, đổi trả, nhận tại cửa hàng, hoá đơn công ty, đăng ký tư vấn trả góp. Mỗi task xong phải test xanh rồi commit cục bộ; cuối cùng test lại toàn bộ rồi push một lần. Không làm thu cũ đổi mới.

## Current Phase
Phase 7

## Next Step
Phase 7: đăng ký tư vấn trả góp (InstallmentRequest, không thu CCCD), form + bảng ước tính ở trang sản phẩm, danh sách cho admin; đổi KB/chính sách/Header từ 'chưa hỗ trợ' sang 'nhận đăng ký tư vấn trả góp'.

## Phases

### Phase 1: Thông báo (trong web + email)
- [x] Cài nodemailer (người dùng đồng ý 11/12); env SMTP_*; chưa cấu hình thì bỏ qua email
- [x] Model Notification, repository, service; API /api/notifications (list, unread count, mark read)
- [x] Gửi khi: đổi trạng thái đơn, nhận tiền SePay/đối soát tay, đơn tự huỷ do quá hạn
- [x] Frontend: chuông trên Header + tab Thông báo ở Tài khoản; mock mode
- [x] Test backend + frontend → commit
- **Status:** complete

### Phase 2: Phiên bản sản phẩm (dung lượng × màu)
- [x] Product.variants; price/stock/oldPrice ở cấp sản phẩm suy ra từ phiên bản
- [x] reserve/release theo phiên bản; order item có variantId, variantLabel
- [x] Giỏ hàng khoá theo productId:variantId; chuyển giỏ cũ
- [x] Trang chi tiết chọn phiên bản; form admin bảng phiên bản; chatbot
- [x] Dữ liệu seed + mock: giá từng phiên bản lấy từ trang nguồn, ghi nguồn
- [x] Script chuyển dữ liệu Atlas (mỗi sản phẩm → 1 phiên bản)
- [x] Test → commit
- **Status:** complete

### Phase 3: Báo tôi khi có hàng
- [x] Model StockAlert (sản phẩm/phiên bản, user hoặc email)
- [x] Đăng ký trên trang sản phẩm hết hàng; báo khi tồn kho 0 → >0 (admin nhập, huỷ đơn trả hàng)
- [x] Admin thấy số người chờ
- [x] Test → commit
- **Status:** complete

### Phase 4: Đổi trả / bảo hành
- [x] Model ReturnRequest + luồng trạng thái; quy tắc 7 ngày (trả, phí 10%) / 30 ngày (đổi lỗi NSX) từ deliveredAt
- [x] Khách gửi yêu cầu ở Tài khoản; admin trang Đổi trả; hoàn tiền → paymentStatus refunded, bỏ khỏi doanh thu
- [x] Thông báo khi cập nhật; chatbot thấy trạng thái
- [x] Test → commit
- **Status:** complete

### Phase 5: Nhận tại cửa hàng
- [x] fulfillmentMethod delivery|pickup; phí 0, không cần địa chỉ; trạng thái ready_for_pickup; giữ hàng 3 ngày
- [x] Checkout, admin, tra cứu đơn, chatbot
- [x] Test → commit
- **Status:** complete

### Phase 6: Hoá đơn công ty
- [x] order.invoice (tên công ty, MST 10/13 số, địa chỉ, email); admin đánh dấu đã xuất + số hoá đơn
- [x] Test → commit
- **Status:** complete

### Phase 7: Đăng ký tư vấn trả góp
- [ ] InstallmentRequest (không thu CCCD); form + bảng ước tính trên trang sản phẩm; admin danh sách
- [ ] Đổi lại kho kiến thức/chính sách: nhận đăng ký tư vấn, nhân viên liên hệ
- [ ] Test → commit
- **Status:** pending

### Phase 8: Kiểm tra lại toàn bộ + push
- [ ] backend npm test, frontend test + lint + build, bộ câu hỏi chatbot offline
- [ ] README số test + tính năng; push main; theo dõi CI
- **Status:** pending

## Decisions Made
| Decision | Rationale |
|---|---|
| Thông báo trong web + email (nodemailer) | Người dùng chọn 11/12 |
| Giá phiên bản lấy từ trang web nguồn | Người dùng chọn 11/12; ghi nguồn từng giá |
| Không làm thu cũ đổi mới | Người dùng nói không làm |
| Commit mỗi task, push cuối | Người dùng chọn |
| Thứ tự: thông báo trước (nền cho báo khi có hàng, đổi trả), phiên bản trước báo khi có hàng | Phụ thuộc giữa các task |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| nodemailer 7 có lỗ hổng high (npm audit) | 1 | Cài nodemailer 10.6.6, audit 0 |
