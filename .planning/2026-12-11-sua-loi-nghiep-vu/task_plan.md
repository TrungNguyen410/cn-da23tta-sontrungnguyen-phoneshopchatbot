# Task Plan: Sửa lỗi nghiệp vụ A1–A6 (so sánh với các chuỗi lớn, 11/12/2026)

## Goal
Sửa 6 lỗi nghiệp vụ tìm được khi so với TGDĐ/CellphoneS/FPT Shop, ở cả backend và chế độ mock của frontend, có test, test cũ vẫn xanh.

## Current Phase
Done

## Next Step
Chờ người dùng: commit/push, sửa bài kho kiến thức trên Atlas, cập nhật số test trong README/báo cáo.

## Phases

### Phase 1: A1 — Đơn chuyển khoản tự huỷ sau 15 phút (backend)
- [x] Order: `paymentDueAt` (đơn bank = lúc tạo + 15 phút), `cancelReason`
- [x] env `BANK_TRANSFER_TIMEOUT_MINUTES` mặc định 15; trả về trong `/payments/config`
- [x] orderService.expireUnpaidBankOrders(now): chỉ đơn bank, status pending, paymentStatus pending/failed, paymentDueAt <= now; huỷ qua cancelOrderInSession (chỉ cho phép pending) → trả hàng, trả voucher, đánh dấu cần hoàn tiền nếu đã nhận một phần
- [x] Job chạy mỗi 60 giây trong server.js (không chạy trong test)
- [x] Test
- **Status:** complete

### Phase 2: A2 + A4 — COD đã giao thì đã thanh toán; doanh thu theo ngày giao (backend)
- [x] updateStatus: sang delivered/completed → set `deliveredAt` (nếu chưa có); COD pending → paid + paymentAudit
- [x] Doanh thu nhóm theo `deliveredAt`, đơn cũ không có thì dùng `createdAt`
- [x] Seed: đơn delivered/completed có deliveredAt, COD paid; đơn bank confirmed/shipping paid
- [x] Test
- **Status:** complete

### Phase 3: A3 — Dashboard thêm trạng thái delivered
- [x] backend statusKeys + mock STATUS_KEYS (bỏ gộp delivered vào completed), thêm màu thứ 6
- [x] Test
- **Status:** complete

### Phase 4: A5 + A6 — Trả góp ghi "chưa hỗ trợ", địa chỉ cửa hàng 2 cấp
- [x] seed kb-installment, kb-payment (hạn 15 phút), kb-store (Phường Sài Gòn)
- [x] Header topbar + chip trang chủ bỏ "Trả góp 0%"
- [x] storeSettings.js địa chỉ; trang chính sách thanh toán nhắc hạn 15 phút
- [x] evaluateChatbot.mjs: câu trả góp phải nói chưa hỗ trợ
- **Status:** complete

### Phase 5: Frontend mock + giao diện hạn thanh toán
- [x] mockDb: paymentDueAt, tự huỷ khi đọc đơn, COD paid + deliveredAt, doanh thu theo deliveredAt
- [x] BankTransferPanel: hiện hạn chuyển khoản; đơn đã huỷ do quá hạn thì báo rõ
- [x] Test frontend
- **Status:** complete

### Phase 6: Kiểm tra
- [x] backend `npm test`, frontend `npm test` + `npm run lint` + `npm run build`
- [x] Ghi lại việc cần làm trên Atlas (bài kho kiến thức không tự đổi)
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|---|---|
| Hạn chuyển khoản 15 phút | Người dùng chọn (11/12) |
| Trả góp: ghi rõ chưa hỗ trợ | Người dùng chọn (11/12) |
| Chỉ tự huỷ đơn có `paymentDueAt` và còn `pending` | Đơn cũ không có hạn thì admin xử lý tay; đơn admin đã xác nhận là admin chủ động chờ |
| A3: repository `countByStatus` cố ý gộp delivered vào completed (tổng vẫn khớp); báo cáo trước nói "bỏ sót" là sai. Vẫn tách riêng delivered vì đơn đã giao còn chờ hoàn thành | Phải nói lại với người dùng |
| Thêm seed setting `address` (Phường Sài Gòn) và mục "Trả góp" trong trang chính sách thanh toán | Cùng lỗi A5/A6 ở chỗ khác |
| Không sửa địa chỉ khách mẫu ("Quận 1", "District 3") | A6 chỉ là địa chỉ cửa hàng; giữ phạm vi |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Bash chặn lệnh python có chuỗi `$` (tưởng lệnh xoá) | 1 | Dùng Edit, không xoá gì |
| node replace thất bại do CRLF trong seed.js | 1 | Dùng Edit |
| abuse-limits.test.js lỗi khi chạy song song với test frontend | 1 | Chạy riêng: 8/8 pass (lỗi do máy bận) |
| build cần VITE_SITE_URL + VITE_API_URL không phải localhost | 2 | Truyền URL ví dụ khi build kiểm tra |
