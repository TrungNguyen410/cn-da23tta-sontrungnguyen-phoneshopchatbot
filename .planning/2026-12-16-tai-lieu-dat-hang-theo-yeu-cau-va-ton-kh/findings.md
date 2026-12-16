# Findings

## Công cụ
- draw.io desktop: `C:\Users\thlon\AppData\Local\Programs\draw.io\draw.io.exe`
- Word 16 qua COM của PowerShell (python không có win32com). Word không mở lúc 16/12 sáng.
- python-docx 1.2.0, PyMuPDF có. Skill docx-layout: `C:\Users\thlon\.claude\skills\docx-layout` (word_style.py, check_docx.py).

## Tài liệu thiết kế (docs/phoneshopai-analysis-design.md, 292 dòng, sơ đồ Mermaid)
- 1.1 Tác nhân, 1.2 Yêu cầu chức năng (CB-01..15, PAY-01..03), 1.3 phi chức năng, 2 Use case (mermaid flowchart), 3 Kiến trúc, 4 Tuần tự (4.1 chatbot, 4.2 dự phòng, 4.3 SePay), 5 ERD phần mới (mermaid erDiagram), 6 Công cụ chatbot, 7 Đánh giá.
- Sơ đồ drawio: docs/diagrams/drawio/{erd, usecase-khach-hang, usecase-quan-tri, sequence-*, activity-*}.drawio + .png; README trong đó.

## Tính năng đặt hàng theo yêu cầu (code)
- Model SpecialOrder: code YC+yymmdd+stt (unique), userId, productName, variantNote, budget, note, customer{fullName,email,phone,address,province,ward}, source chatbot|web, status (requested, quoted, deposited, ordered, shipping, completed, cancelled), quote{price, shippingFee, depositPercent, depositAmount, estimatedDays, note, quotedAt, expiresAt}, depositStatus (none, paid, refund_required, refunded, forfeited), paidAmount, depositPaidAt, depositReference, refundAmount, refundAccount{bankName, accountNumber, accountName}, refundReference, refundedAt, cancelledBy, cancelReason, adminNote, history[], paymentLockVersion.
- Luật: cọc mặc định 30% (Setting specialOrderDepositPercent 1–100), làm tròn lên 1.000đ; báo giá hiệu lực 3 ngày, job 10 phút hủy báo giá quá hạn; tối đa 5 yêu cầu đang mở / khách; admin không tạo được (403).
- Hoàn cọc: hủy ở requested/quoted/deposited → hoàn 100%; khách hủy ở ordered → mất cọc (phần trả thêm ngoài cọc vẫn hoàn); khách không tự hủy khi shipping; admin hủy sau ordered chọn hoàn hoặc không hoàn.
- Webhook SePay: nội dung có mã YC → applyTransfer: quoted & đủ cọc → deposited (MATCHED); thiếu → UNDERPAID; requested → EARLY; cancelled → CANCELLED_ORDER (cần hoàn); đã cọc → PREPAID/OVERPAID. PaymentTransaction có targetType.
- Admin: báo giá, xác nhận cọc thủ công (mã giao dịch), chuyển trạng thái ordered → shipping → completed, hủy (lý do + hoàn/không hoàn), đánh dấu đã hoàn (mã giao dịch). Thông báo type special_order.
- Chatbot: orderRequest khi hãng/máy/RAM/tính năng không có; thẻ special_order "Gửi yêu cầu đặt hàng" → /dat-hang-theo-yeu-cau?product=...

## Tồn kho (code)
- dashboardService.inventory: slowStock = active, stock>0, tạo ≥30 ngày trước, không có đơn (trừ đơn hủy) trong 30 ngày, sắp tồn giảm dần; newProducts/newAccessories = tạo trong 7 ngày, mới nhất trước. Dashboard 8 mục/thẻ; GET /api/admin/inventory đủ danh sách; trang Sản phẩm/Phụ kiện lọc ?view=slow|new.

## Báo cáo BAOCAOCHUYENNGANH_sua_1112.docx
- 794 đoạn, 29 bảng, 23 ảnh, 4 section. Chú thích dùng trường STYLEREF + SEQ (Hình/Bảng), nhưng chữ "Hình 3.x"/"Bảng 3.x" trong bài là số cứng (130 chỗ) → chèn hình/bảng mới phải sửa số tham chiếu.
- Bản dump: scratchpad/report-dump.txt (P<i> = chỉ số đoạn, T<t>R<r> = bảng).
- Chỗ nhắc nhận tại cửa hàng / hóa đơn: P281, P318?, P419, P421, P467, P470, P546, P561?, P617, P632, P652, P702, P710, P730, P740; bảng T6R15 (F15), T6R19 (F19), T11R8 (orders), T18R10, T27R21 (API).
- Cấu trúc liên quan: 3.2 yêu cầu (Bảng 3.2 bán hàng, 3.3 chatbot+thanh toán), 3.2.4 use case (Hình 3.2, 3.3), 3.3 dữ liệu (Hình 3.4 ERD, Bảng 3.7 collection, 3.8–3.11), 3.4 xử lý (3.4.x đặt hàng Hình 3.6, SePay Hình 3.7, bảo mật, sau bán hàng), 3.5 hoạt động (Hình 3.8, 3.9), 3.6 cài đặt (Bảng 3.13, 3.14 API), Chương 4 giao diện (Hình 4.1–4.11), kiểm thử (Bảng 4.1 CI 11/12 commit 27ccfb6), 4.x bàn luận (Bảng 4.7, 4.8), Chương 5, Phụ lục B (Bảng B.1 API).

## Số liệu CI cho báo cáo (run 49683110036, commit b2b7886, 16/12/2026 07:24 giờ VN)
- Backend: 40 bộ, 520/520, Jest Time 209,702 s. Frontend: 80 tệp, 364/364 (Vitest 38,29 s). Docker build OK. Tổng 120 bộ/tệp, 884 ca.
- Coverage (CI): All 92,73 / 78,51 / 94,47 / 95,45; services 90,6/78,69/94,94/94,38; utils 97,95/80,93/99,07/99,39; validators 96,15/89,31/100/96,24; middlewares 91,81/77,19/93,75/94,94; repositories 94,58/65,8/97,03/98,95; models 100.
- Files: chatService 96,28/85,18/96,82/98,45; chatTools 97,33/81,38/98,64/98,04; geminiProvider 96,03/86,81/92,59/100; paymentService 94,64/91,73/100/95,14; shippingService 96,61/77,19/100/97,95; geocodingService 77,77/61,53/80/81,66; voucherService 90,12/85,07/100/93,44; specialOrderService 88,55/71,89/100/96,55; dashboardService 97,77/87,75/100/97,4; returnService 91,3; stockAlertService 92,3; notificationService 90,14; installmentService 94,73; orderService 84,86.
- Log đã lưu: scratchpad/ci-log.txt

## Kế hoạch sửa báo cáo (_sua_1612)
- Bảng mới: 3.7 đặc tả UC "Đặt hàng theo yêu cầu có đặt cọc" (sau Bảng 3.6); 3.13 cấu trúc specialorders (mục mới 3.3.4, "Chỉ mục và ràng buộc" thành 3.3.5). Dời số: Bảng 3.7→3.8, 3.8→3.9, 3.9→3.10, 3.10→3.11, 3.11→3.12, 3.12→3.14, 3.13→3.15, 3.14→3.16.
- Hình mới: 3.8 tuần tự đặt cọc (mục mới 3.4.9 sau 3.4.8; 3.4.10 tồn kho). Dời 3.8→3.9, 3.9→3.10.
- Chương 4: mới 4.7 form yêu cầu, 4.8 tab tài khoản QR cọc (sau 4.6), 4.11 thẻ tồn kho (sau dashboard), 4.14 admin báo giá (sau đoạn P632). Dời 4.7→4.9, 4.8→4.10, 4.9→4.12, 4.10→4.13, 4.11→4.15.
- Thay ảnh Hình 3.2, 3.3, 3.4 bằng PNG drawio mới.
- Bỏ nhận tại cửa hàng / hóa đơn: P281, P318, P419, P421, P467, P470, P546, P561, P565, P617, P632, P652, P702, P710, P730, P740; T6R15, T6R19, T11R8, T18R10, T27R21.
- Không sửa (ngoài phạm vi, báo người dùng): kho câu trả lời (ChatAnswer) chưa có trong báo cáo/ERD; T17R4 còn ghi model gemini-3.5-flash (code đã đổi sang flash-lite).
