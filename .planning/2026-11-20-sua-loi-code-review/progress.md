# Progress

## 20/11/2026 — hoàn tất (chưa commit)
Đã sửa đủ 10 lỗi + phí ship theo bán kính:
- Lỗi 1: hủy đơn bank đã nhận chuyển khoản một phần -> refund_required (orderService.flagPartialTransfersForRefund); webhook vào đơn đã hủy -> paymentService.recordTransferForCancelledOrder.
- Lỗi 2: orderRepository.lockForPayment ($inc paymentLockVersion) trong webhook và hủy đơn.
- Lỗi 3: reconcileManualPayment đơn đã hủy + paid -> refund_required.
- Lỗi 4: updateStatus chặn giao đơn bank chưa paid (COD vẫn giao được).
- Lỗi 5: chặn paymentMethod bank khi chưa cấu hình ngân hàng.
- Lỗi 6: shippingService + geocodingService (Nominatim, cache, 1 req/s); settings storeProvince/storeWard/freeShippingRadiusKm(5)/provinceShippingFee(40000)/freeShippingThreshold; GET /api/orders/shipping-quote; FREESHIP miễn toàn bộ phí, từ chối khi phí=0; frontend Checkout gọi API, tự bỏ FREESHIP khi đã free; admin Cài đặt có mục Vận chuyển.
- Lỗi 7: Order.customer.email không bắt buộc.
- Lỗi 8: voucher percent<=100, endDate>=startDate (validator + service, kể cả khi update), whitelist field.
- Lỗi 9: utils/vietnamTime.js cho hạn voucher + mã đơn.
- Lỗi 10: webhook + 429 dùng successResponse/errorResponse.

Test: backend 386 (mới: tests/order-payment-rules.test.js, viết lại tests/shipping.test.js, +2 test webhook) — mỗi lần chạy full có 1-3 test timeout ngẫu nhiên (chat/catalog), chạy riêng đều qua. Frontend 300 test + lint sạch. Build frontend cần biến môi trường Render (VITE_SITE_URL...) nên không chạy được ở máy.
Kiểm tra thật Nominatim: Sài Gòn 0km, Bến Thành 1.1, Bình Thạnh 3.6, Tân Sơn Nhất 5 (free); Thủ Đức 10.2, Cần Thơ 130 (40.000đ).

Chưa làm (mục nhẹ của review, chờ người dùng): giới hạn đăng nhập theo tài khoản, rate limit + giới hạn độ dài /api/contacts, webhook kiểm tra số tài khoản nhận.

## 20/11/2026 — session 2
- Sửa 3 mục nhẹ: khoá đăng nhập sai theo tài khoản+IP (5 lần/15 phút, đúng thì xoá), /api/contacts rate limit 5/15 phút + giới hạn độ dài, webhook kiểm tra số tài khoản nhận.
- code-review lần 1 (10 phát hiện) đã sửa hết: hàng đợi geocoding tối đa 3 + không cache lỗi tạm thời; khoá đăng nhập theo tài khoản+IP; Checkout chỉ cho đặt khi phí ship khớp địa chỉ hiện tại, có nút Thử lại; mã ship value>0 là trần, 0 = miễn toàn bộ (admin hiển thị "Miễn toàn bộ"); chatbot mô tả "miễn phí giao hàng"; tiền về đơn đã hủy luôn vào nhánh hoàn tiền (cộng dồn sumAllTransfers); kiểm tra bank sau idempotent replay; mock getShippingQuote trong Checkout.test; chatTools list_promotions theo ngày VN.
- Test: backend 395 + order-payment-rules 12, frontend 302, lint sạch.
- Đang chạy code-review lần 2 trước khi commit + push.

## 30/11/2026 — sửa phát hiện code-review lần 2
- Checkout chỉ tính phí khi phường khớp danh sách chính thức (hoặc danh sách không tải được).
- Tra toạ độ lỗi tạm thời -> GeocodingUnavailableError -> quote/đặt đơn trả 503 (frontend hiện Thử lại), không báo nhầm 40.000đ.
- Phường cửa hàng không có trên bản đồ -> dùng địa chỉ chữ (storeCentre) + cảnh báo log.
- Webhook chấp nhận số tài khoản ở accountNumber hoặc subAccount (tài khoản ảo VA).
- Đăng nhập: đếm lần thử nguyên tử trước khi so mật khẩu (consumeRateLimit max 5), đúng thì xoá; bỏ peekRateLimit.
- Ghi chú hoàn tiền: ghi rõ số tiền cần hoàn của lần chuyển này.
- Ngưỡng miễn phí 0 = không có ngưỡng (backend + mock).
- Voucher validator so theo ngày lịch VN.
- placeOrder trả đơn trùng (idempotency) trước khi tra toạ độ.
- Form liên hệ: giới hạn tần suất chạy sau validate.
- Test mới: 503, store fallback, threshold 0, VA, đăng nhập song song, liên hệ gõ sai, phường gõ dở.
- Test cuối: backend 399/401 (2 test chat timeout 5s do máy chậm, chạy riêng 48/48 qua), frontend 302/303 (1 test auth timeout, chạy riêng qua), lint sạch.
- Commit + push main.
