# Findings

## Code
- Đơn bank: tạo đơn là giữ hàng (`reserveStock`), webhook trả đủ → paid + confirmed. Không có job huỷ đơn; `PaymentTransaction.status = expired` khai báo mà không dùng.
- Tiền tới đơn đã huỷ → paymentService đã đánh dấu `refund_required` (CANCELLED_ORDER). Huỷ đơn đã nhận một phần → `flagPartialTransfersForRefund`.
- `cancelOrderInSession(id, user, session)`: user rỗng = quyền admin, huỷ được pending + confirmed → job phải giới hạn chỉ pending.
- `updateStatus` chỉ set paid cho bank (orderService.js:446); COD giao xong vẫn pending.
- Dashboard backend `statusKeys` thiếu delivered; mock thì gộp delivered vào completed → hai chế độ lệch nhau.
- Doanh thu (`revenueBetween`) lọc và nhóm theo `createdAt`.
- Seed: đơn bank confirmed/shipping vẫn paymentStatus pending (mặc định) — sai quy tắc "bank phải paid mới giao".
- Mock orders không có `paymentStatus`; mock createOrder không set paymentStatus.
- "Trả góp 0%" còn ở: seed kb-installment, Header.jsx:132 (topbar), Home.jsx:147 (chip, class hero-chip-installment trong holo.css:1139, 4857), evaluateChatbot.mjs:56.
- Địa chỉ cửa hàng: seed.js:532 "Quận 1", frontend utils/storeSettings.js:8 "Quận 1", shippingService.js:12 "Phường Sài Gòn".
- server.js chỉ connectDB + listen; jobs/cleanupRefreshTokens.js chưa được gọi ở đâu.
- Deploy trên Render; dịch vụ có thể ngủ → job chạy lúc khởi động + mỗi 60 giây.

## Đối thủ (nguồn web, chỉ là dữ liệu)
- FPT Shop: 1 đổi 1 trong 30 ngày, phí khấu hao, phụ phí hộp/phụ kiện.
- CellphoneS/FPT: trả góp qua CTTC/thẻ; TGDĐ/CellphoneS: thu cũ đổi mới.
