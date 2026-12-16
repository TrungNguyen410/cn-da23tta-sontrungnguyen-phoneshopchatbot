# Findings

## Chatbot (15/12/2026)
- Log Atlas (chatmessages): 3 câu "youtuber", "chống nước", "ram 32gb" lúc 12:30-12:33 UTC đều `source: fallback`, latency 25.361-25.583 ms = GEMINI_TURN_BUDGET_MS 25000. Câu Gemini trả được trong ngày: 14-85 s.
- Đo trực tiếp bằng key hiện tại: gemini-3.5-flash generateContent "Chào bạn" 16,3 s; stream không xong trong 30 s; header và chunk đầu tới cùng lúc (24,7 s). 3.5-flash-lite 0,8-1,2 s; flash-lite-latest 0,9 s; 3-flash-preview 2,1 s; gemini-flash-latest > 30 s.
- Nguyên nhân: post() cho mỗi model chờ tới min(timeoutMs, thời gian còn lại của lượt) nên model chính ăn hết 25 s, model dự phòng không bao giờ được gọi.
- Dữ liệu sản phẩm (75 máy active trên Atlas): specifications chỉ có Màn hình, RAM, Bộ nhớ trong, Pin, Camera, Chip. Không máy nào ghi chống nước/IP68/âm thanh. RAM cao nhất 16GB (4 máy).
- Model nhanh vẫn bịa "chống nước" vì search_products trả máy bán chạy kèm note mềm → đã thêm keywordMatched=false + note bắt buộc + luật 2b.

## Mã nguồn liên quan "Đặt hàng theo yêu cầu"
- SePay: `paymentService.processSepayWebhook` lấy mã đơn bằng `extractOrderNumber` (regex `TP\d{6,12}`), cộng dồn chuyển khoản thiếu (`sumPartialTransfers`), khoá đơn (`lockForPayment`) trong transaction, tiền tới đơn đã hủy → `refund_required`. PaymentTransaction.orderId bắt buộc, provider 'sepay'.
- Mẫu yêu cầu có trạng thái: `ReturnRequest` (code, history[{status,note,at}], adminNote, refundAccount{bankName,accountNumber,accountName}), luật chuyển trạng thái trong utils/returnPolicy.js (`nextReturnStatuses`), nhãn `RETURN_STATUS_LABELS`.
- `InstallmentRequest`: form khách → admin xử lý (status new/contacted...).
- Thông báo: notificationService.notify({userId,email,type,title,message,link,orderId}); có orderStatusChanged, paymentReceived, returnStatusChanged.
- Job định kỳ: backend/src/jobs/expireUnpaidBankOrders.js (setInterval).
- Frontend API kiểu kép: `returnApi` gọi `mockDb.*` khi USE_MOCK, ngược lại axiosClient.
- Tài khoản: tabs profile/orders/returns/notifications/vouchers/password trong pages/Account.jsx.
- BankTransferPanel gắn với orderApi (poll đơn); `buildVietQrUrl(display, amount, content)` dùng lại được.
- ChatWidget: thẻ sản phẩm từ message.products (ChatMessage.products.type enum ['product','accessory']); RichText chỉ có **đậm**, gạch đầu dòng, xuống dòng (không có link) → nút đặt hàng nên là loại thẻ mới.
- Admin: pages/admin/ReturnManagement.jsx (142 dòng), InstallmentManagement.jsx; routes adminRoutes.js.

## Chi tiết backend để dùng lại (đọc 15/12)
- Số đơn: `orderService.generateOrderNumber` = "TP" + vietnamDatePart (yymmdd) + seq 4 số từ `orderRepository.nextSequence(datePart)` (OrderCounter `_id: datePart`). Mã yêu cầu dùng counter riêng `_id: 'YC' + datePart`.
- Khoá thanh toán: `lockForPayment` = findOneAndUpdate `$inc paymentLockVersion` trong session; `updateState(id, filter, $set)`.
- `paymentTransactionRepository.sumPartialTransfers(orderId)` lọc responseCode 'UNDERPAID'; `sumAllTransfers`; `findByReference`. PaymentTransaction.orderId là String (không ràng buộc), dùng id yêu cầu được.
- `shippingService.quote(customer{ward,province,...}, subtotal)` → {fee, days, inZone,...}; settings keys trong bảng settings (không theo group).
- Validator địa chỉ đơn: customer.fullName/phone(normalizeVietnamesePhone)/email/address/province/ward.
- `returnRequestRepository.transition(id, fromStatus, $set, historyEntry, session)` — mẫu chuyển trạng thái an toàn.
- Notification.type enum ['order','payment','return','stock','installment'] → thêm 'special_order'. notify({userId,email,type,title,message,link,orderId}).
- Job: jobs/expireUnpaidBankOrders.js (setInterval 60 s, unref), khởi động trong server.js.
- ChatMessage.products.type enum ['product','accessory'] → thêm 'special_order'.
