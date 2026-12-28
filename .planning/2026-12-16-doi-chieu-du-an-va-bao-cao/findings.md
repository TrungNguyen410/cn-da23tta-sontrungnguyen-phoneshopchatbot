# Findings: đối chiếu code (main 46c4be8) với BAOCAOCHUYENNGANH_sua_1612.docx

Chữ báo cáo trích ra: scratchpad/report_1612.txt (P = đoạn, T = bảng theo thứ tự trong thân; T12 = Bảng 3.8, T18 = Bảng 3.14, T19 = Bảng 3.15, T20 = Bảng 3.16, T29 = Bảng B.1).

## Khớp
- 9 công cụ chatbot (Bảng 3.14) đúng tên với services/chatTools.js; get_my_orders tối đa 5 đơn (MY_ORDERS_LIMIT = 5).
- 25 collection trong Bảng 3.8 đều có model.
- Phụ lục B có đủ route khách và quản trị của các nghiệp vụ chính, kể cả đặt hàng theo yêu cầu và /api/admin/inventory.
- Gemini: tạm nghỉ 10 phút khi 429, chờ 1,2 giây giữa hai lần gọi (geminiProvider.js) khớp P554–P555.

## Lệch
1. Model Gemini: P415 và Bảng 3.15 (T19R4) ghi chính gemini-3.5-flash, dự phòng gemini-3.5-flash-lite, gemini-flash-lite-latest. Code (config/env.js): chính gemini-3.5-flash-lite, dự phòng gemini-3-flash-preview, gemini-flash-lite-latest. Hình 3.1 (ảnh kiến trúc) cũng ghi gemini-3.5-flash.
2. Thời gian chờ Gemini: P555 ghi "quá thời gian 40 giây". Code: 8 s để mô hình bắt đầu trả lời (quá thì đổi mô hình và bỏ qua mô hình chậm 5 phút), 15 s mỗi yêu cầu, 25 s cả lượt chat rồi chuyển offline.
3. search_products có thêm tham số minRam (từ b2b7886); Bảng 3.14 chưa có.
4. Kho câu trả lời (ChatAnswer, collection chatanswers, 2ab3076 ngày 15/12): không có trong báo cáo (Bảng 3.8, ERD, mục chatbot, Phụ lục B thiếu GET/DELETE /api/admin/chat/answers).
5. Phụ lục B thiếu route có từ 15/11 (7789afc): GET /api/admin/dashboard/revenue, POST /api/admin/customers/:id/vouchers (tặng mã), GET /api/vouchers/mine; thiếu nhóm quản trị liên hệ GET/PUT/DELETE /api/contacts (adminOnly).
6. Triển khai: P766 ghi "Hệ thống chưa được triển khai công khai trên Internet", P772 đưa "triển khai lên máy chủ đám mây với MongoDB Atlas, tên miền và HTTPS" vào hướng phát triển; mục 3.6.5 và Bảng 3.15 chỉ có Docker Compose, ngrok. Thực tế từ 14/12 đã chạy trên Render (render.yaml, gói free) với Atlas: https://phoneshopai.onrender.com và https://phoneshopai-api.onrender.com, kiểm tra 16/12 đều trả 200.
7. Câu hỏi gợi ý của chatbot: P645 và ảnh Hình 4.7 là "So sánh iPhone 16 Pro Max và Galaxy S25 Ultra"; code (chatService.js, chatApi.js) đã đổi thành "So sánh iPhone 17 Pro Max và Galaxy S26 Ultra" (2ab3076). Bảng C.1 là bộ câu đánh giá cũ nên giữ được.
8. Tặng voucher cho khách (admin Khách hàng, POST /api/admin/customers/:id/vouchers) và mục "Voucher của tôi" trong tài khoản (GET /api/vouchers/mine): có từ 15/11 nhưng báo cáo không nhắc.
9. Bảng 3.15 ghi Postman nhưng repo không có bộ collection Postman (chỉ có Swagger /api/docs).

## Khớp thêm
- Phiên bản: React 19, Vite 8, React Router 7, Bootstrap 5, Express 5, Mongoose 9, Node 22 (Dockerfile, CI), MongoDB 7, Nginx: khớp.
- Giới hạn tần suất (chat 20/phút, tra đơn 10/15 phút, phí giao 30/phút, liên hệ 5/15 phút, báo có hàng và trả góp 10/15 phút): khớp routes.
- Đổi trả 30 ngày, trả hàng 7 ngày phí 10 %; 7 bài kho kiến thức; câu hỏi gợi ý tối đa 6 câu, 120 ký tự: khớp.
- Số tệp test: backend 40, frontend 80 (79 trong src + scripts/generate-site-metadata.test.js): khớp Bảng 4.1.
- Menu quản trị: 18 mục trong AdminSidebar khớp đoạn P655 và P663.

## CI
- Run 49685526757 (commit 1c99e95, chỉ sửa tệp kế hoạch) thất bại: tests/order-dashboard.test.js quá 5000 ms ở hook afterEach và 3 ca dashboard trên máy CI; cùng mã với b2b7886 đã xanh, nên là test chập chờn do máy CI chậm.
- 46c4be8: CI run 49700137566 xanh (3m22s).

## Dữ kiện dùng để sửa báo cáo (đọc từ code 16/12)
- Kho câu trả lời: model ChatAnswer (questionKey bỏ dấu/hoa thường/dấu câu, question, reply, products, toolCalls, fingerprint SHA-1 của kết quả công cụ, hits, lastUsedAt). Chỉ lưu câu Gemini trả lời bằng công cụ dữ liệu chung (search_products, get_product_details, compare_products, search_accessories, list_promotions, search_store_policies), không lưu câu có tên khách. Dùng lại: chạy lại công cụ, cùng dấu vân tay thì trả câu cũ (source = cache), khác thì trả lời theo mẫu offline ngay và nhờ Gemini viết lại ngầm. Câu hỏi nối tiếp chỉ dùng lại câu về khuyến mãi, chính sách. Quản trị: tìm, xem, xóa, xóa hết; thống kê % câu trả lời từ kho. chatmessages.source thêm 'cache'.
- Tặng voucher: POST /api/admin/customers/:id/vouchers tạo mã TRIAN + 6 ký tự, dùng 1 lần, chỉ khách được tặng dùng được (assignedUserId), loại percent/fixed/shipping, hạn do quản trị viên chọn; khách xem ở "Voucher của tôi" (GET /api/vouchers/mine).
- Render (render.yaml): phoneshopai-api Web Service chạy Docker (backend/Dockerfile), gói free, vùng Singapore, healthCheckPath /api/health, tự deploy khi push; phoneshopai Static Site build npm ci && npm run build, rewrite /* về index.html; MONGO_URI trỏ Atlas.
- Gemini: chính gemini-3.5-flash-lite; dự phòng gemini-3-flash-preview, gemini-flash-lite-latest; 8 s bắt đầu trả lời (chậm thì bỏ qua 5 phút), 15 s mỗi yêu cầu, 25 s cả lượt.
- Hình 3.1 mới: docs/diagrams/drawio/kien-truc.drawio(.png), 1000 đơn vị rộng, chữ 18 đơn vị (≈8 pt khi in rộng 15,9 cm). Hình 4.7 mới: scratchpad/shots/final/hinh-chat-widget.png (880x780, mock 16/12).

## Quy định của trường (đọc 17/12/2026 từ bốn tệp trong F:\CHUYENNGANH\BAO CAO, không sửa tệp gốc)

| Quy định | Nguồn | Báo cáo hiện tại |
|---|---|---|
| Thứ tự: bìa chính, bìa phụ, cam đoan, cảm ơn, nhận xét GVHD, nhận xét GV chấm, mục lục, viết tắt, bảng, hình, tóm tắt, nội dung | 0_, 2_, HD | Đúng |
| Bìa theo mẫu: dòng trường/khoa/ISO/BÁO CÁO 16 pt, tên đề tài 20 pt, thông tin SV 16 pt | 2_, HD | SAI: tất cả 13 pt |
| Đề mục phần đầu (LỜI CAM ĐOAN…) 14 pt đậm giữa | 2_, HD | 13 pt |
| Nội dung 30 đến 100 trang, không kể bìa, cảm ơn, mục lục, tài liệu tham khảo | 0_ | 102 trang (Chương 1–5) |
| Times New Roman 13, giãn dòng 1,5, trước 6 pt và sau 6 pt | 0_, HD | SAI: trước 0 pt |
| Lề trên 2, dưới 2, trái 3, phải 1,5 | 0_ | phải 2,0 (mẫu 2_ và HD cũng để phải 2,0: hai tệp mâu thuẫn) |
| Số trang góc phải dưới; chân trang GVHD/SVTH | 0_, 2_ | Đúng |
| Đánh số Ả-rập 3.1, 3.1.1 | 0_ | Đúng |
| Tài liệu tham khảo IEEE, xếp theo từ điển, chỉ gồm tài liệu có trích dẫn | 0_ | Đúng (29/29 có trích dẫn) |
| Viết tắt xếp theo bảng chữ cái, không viết tắt cụm ít xuất hiện | 0_ | B2C, CORS, CRUD, ERD chỉ xuất hiện 2 lần |
| Tóm tắt ít nhất 1 trang | HD | Đúng (1,6 trang) |
| Chương 1: đặt vấn đề, mục tiêu, nội dung, đối tượng và phạm vi, phương pháp | HD | Đúng. 0_ ghi thêm MỞ ĐẦU riêng, 2_ và HD không có |
| Chương 2 có nghiệp vụ liên quan, công trình liên quan | HD | Đúng (2.5, 2.6) |
| Chương 3: mô tả, yêu cầu, dữ liệu, xử lý, mô hình hoạt động | HD | Đúng (3.1–3.5, thêm 3.6 cài đặt) |
| Chương 4: giao diện + mô tả, bàn luận, so sánh hệ thống đã có | HD | Đúng |
| Chương 5: kết luận ngắn gọn, không bình luận; hướng phát triển | 0_, HD | Dài (4 trang, 11 mục hạn chế) |

Giao dịch SePay thật (Atlas, chỉ đọc): TP2611140002 50.000đ 14/11/2026; TP2612070004 2.000đ 07/12/2026, nhận sau khi đặt 25 giây; TP2612150007 2.000đ 15/12/2026, sau 39 giây; đều MBBank, MATCHED. Chưa có giao dịch tiền cọc nào.
