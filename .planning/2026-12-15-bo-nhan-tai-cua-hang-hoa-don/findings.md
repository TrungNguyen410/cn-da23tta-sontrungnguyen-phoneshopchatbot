# Findings

## Nguồn gốc
- Nhận tại cửa hàng: commit 75a7c9c (35 file). Trạng thái ready_for_pickup và câu thông báo của nó có từ trước ở notificationService (a8d96a1).
- Hóa đơn công ty: commit ab3b9c3 (24 file): order.invoice, PUT /api/admin/orders/:id/invoice, notificationService.invoiceIssued, utils/companyInvoice.js, InvoiceNote.jsx.
- ProductDetail khung quyền lợi có dòng "Nhận tại cửa hàng miễn phí, giữ hàng 3 ngày" (27ccfb6, test ProductDetail.promo.test.jsx).
- Sơ đồ: 95125c9 thêm vào erd.drawio, usecase-khach-hang.drawio, usecase-quan-tri.drawio (+ PNG).
- Backend pickup: Order (fulfillmentMethod, pickupStore, pickupDeadline, customer.address default '' thay vì required, cancelReason pickup_timeout, status ready_for_pickup), orderRepository.findOverduePickupOrders, job expireUnpaidBankOrders (nhánh pickup), orderService (PICKUP_HOLD_DAYS, transitions, placeOrder, voucher FREESHIP, updateStatus, cancel statuses, expireUncollectedPickupOrders, lookup trả fulfillment), validators (isDelivery), adminRoutes status list, dashboard statusKeys, chatTools fulfillmentInfo + label, notification ready_for_pickup + pickup_timeout, seed KB shipping.
- Thư mục thesis/doc, html, pdf trống; docs/report không nhắc. chatbot-evaluation/*.json là kết quả lịch sử: không sửa.

## Dữ liệu (15/12)
- Sao lưu: F:\CHUYENNGANH\backups\docker-techphone_store-20261215-truoc-bo-pickup-invoice.gz (78 KB), atlas-techphone_store-20261215-truoc-bo-pickup-invoice.gz (85 KB); cả hai đọc lại được (mongorestore --dryRun).
- Docker: 20 đơn, 2 đơn có trường cũ; TP2612130002 (nhận tại cửa hàng + hóa đơn, đã huỷ). KB Docker không nhắc 2 tính năng. Đã chạy --write: 0 đơn còn trường cũ.
- Atlas (dry run): 4 đơn có trường cũ; TP2612130002 (đã huỷ) và TP2612150001 (nhận tại cửa hàng, COD, ĐÃ XÁC NHẬN, khách "Huy Phan", tạo 15/12 14:24, không có địa chỉ, Xiaomi 15 5G 16.990.000đ). Dọn xong đơn này thành đơn giao hàng không địa chỉ → cần người dùng quyết. Web Render còn chạy code cũ (vẫn tạo được đơn nhận tại cửa hàng) cho tới khi deploy bản mới → nên chạy Atlas sau deploy.
