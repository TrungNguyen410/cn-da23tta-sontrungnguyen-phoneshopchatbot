# Findings

## Phase 1: code, test, CI
- CI run 49182755622 (9abf963, 14/12) success 2m22s; 4 lần gần nhất đều xanh.
- Chưa commit: redesign.css, ProductReview.jsx, ProductReview.test.jsx (sửa 2 lỗi 14/12) + thư mục plan này.
- Frontend: 77 file / 351 test pass (14/12, sau khi sửa), ESLint sạch, vite build OK. vite.config chặn VITE_SITE_URL loopback ("for Render production") → có cấu hình deploy Render.
- npm audit --omit=dev: BE 0; FE 4 high qua firebase → @firebase/firestore → @grpc/grpc-js <=1.13.5; nay "fix available via npm audit fix" (09/12 chưa có bản vá).

## Phase 2: chức năng so với thiết kế (docs/phoneshopai-analysis-design.md)
- CB-01..CB-15, PAY-01..03 đều đánh ✅; code có đủ 9 công cụ chatTools, route /sepay/webhook, SSE text/event-stream.
- NFR "Hiệu năng: có chữ đầu tiên sau vài giây nhờ streaming" KHÔNG đạt khi test 13/12: chatbot trả lời 42–85 s (Gemini chậm, có lượt chạm timeout 40 s rồi fallback).

## Phase 3: kế hoạch tiến độ + Jira (14/12)
- Jira còn mở 24 issue: SCRUM-1..4 (rác mẫu), epic 5/6/10/11/61, SCRUM-50 sửa lỗi & tối ưu (hạn 18/12), 51 deploy (hạn 19/12), 52/53/55 viết báo cáo (hạn 18–23/12), 56 định dạng báo cáo (25/12), 57 slide + video (26/12), 59 nộp (31/12), báo cáo tuần 36/42/48/54/60/69/70. SCRUM-58 poster đã Done.
- Báo cáo tuần: có file tuần 2–9 trong BAO CAO/TIENDOTHUCHIEN (tuần 10 chưa, hạn 27/12); Jira tuần 4–9 vẫn To Do. Minh chứng chỉ có Tuần 1–3 (người dùng tự làm).
- Không có Postman collection nào trong repo (kế hoạch tuần 4–5 có hứa). Swagger có ở /api/docs.
- Chưa deploy: deployment.md vẫn domain mẫu *.techphone.example; không có URL thật. Repo chỉ có CI (.github/workflows/ci.yml).

## Phase 4: tài liệu trong repo
- Backend 40 bộ / 475 test pass (14/12, 291 s). README.md:199-200 ghi 474 / 348 → nay 475 / 351.
- setup/README.md:211-212 vẫn 414 / 306 (cũ từ 09/12).
- thesis/doc, pdf, html, abs chỉ có .gitkeep (chưa có báo cáo, slide, video trong repo); progress-report/ rỗng. thesis/poster có v4 60x90.

## Phase 5: báo cáo Word, poster, slide/video
- BAOCAOCHUYENNGANH_sua_1112.docx (11/12, 794 đoạn, 29 bảng, 23 hình): số liệu 474 BE + 348 FE, CI 27ccfb6, coverage 92,64% → nay BE 475 (thêm test dashboard, chờ xác nhận), FE 349 trên main + 2 chưa commit = 351.
- Chương 4 chỉ có 11 ảnh giao diện cũ (Hình 4.1–4.11); chưa có ảnh 7 nghiệp vụ mới (thông báo, phiên bản, báo có hàng, đổi trả, nhận tại cửa hàng, hoá đơn công ty, trả góp), chưa có ảnh banner lễ mới.
- Báo cáo nói "dữ liệu sản phẩm là dữ liệu mẫu", "chưa triển khai công khai" → đúng với hiện trạng; nếu deploy xong phải sửa.
- Bảng T17 liệt kê Postman là công cụ nhưng repo không có collection.
- Dòng ký "Vĩnh Long, ngày ..... tháng ....." để trống (điền tay khi in, bình thường).
- Poster v4 60x90 (thesis/poster) có rồi; số liệu 474/348 (lệch nhẹ).
- KHÔNG tìm thấy file slide (.pptx) hay video demo (.mp4/.mkv) trong F:\CHUYENNGANH (SCRUM-57 hạn 26/12).

## Phase 6: lỗi đang mở (test khách hàng 13/12 + 14/12)
- Đã sửa 14/12, CHƯA commit: đánh giá phụ kiện 422; gợi ý tìm kiếm nền tím.
- Form "đánh giá dịch vụ" ở /reviews gửi productId 'general' nhưng reviewService tìm sản phẩm mã 'general' (không có) → nhiều khả năng 404. Cần người dùng chọn hướng.
- Chatbot chậm 42–85 s/câu (đạt yêu cầu "vài giây" chỉ ở eval 11/12: trung vị 3,4 s); bot gọi lookup_order với phone rỗng thay vì get_my_orders; trả lời sót tai nghe Sony WH-CH520.
- Điểm sao: model mặc định rating 0, nhưng seed gán sẵn 4.4–4.7 (seed.js:99,125,280,318) và 50 sản phẩm thêm 11/12 hiện 5 sao dù 0 đánh giá → "Phụ kiện nổi bật" dựa vào điểm không có thật.
- Đơn chuyển khoản cũ TP2612070001, TP2612070002 không có paymentDueAt → không bao giờ hết hạn (chưa kiểm lại được 14/12 vì Docker đã tắt).
- Nhỏ: danh mục không dấu ("Dong ho", "Sac"); địa chỉ cửa hàng tiếng Anh; đánh giá mẫu tiếng Anh ở /reviews; iPhone 16e trống RAM; trang đặt hàng thành công mở ở cuối trang; chi tiết đơn chuyển khoản không có QR; nút "Hủy" trong hộp thoại huỷ đơn dễ nhầm; form liên hệ không tự điền khi đã đăng nhập.
- Docker (backend, frontend, mongo, ngrok) đều đã dừng bình thường lúc ~07:06–07:16 14/12 (không phải crash); không tự bật lại.

## Phase 7: code-review (mức max, 15 phát hiện)
- Do thay đổi 14/12 gây ra: (1) dòng gợi ý tìm kiếm thành nền xám mặc định của trình duyệt, hover gần như không đổi → đã sửa main.css (nền trong suốt, hover + aria-selected dùng --color-accent-soft). (2) bản nháp đánh giá giữ lại khi chuyển sang phụ kiện khác, giờ gửi được nên gán nhầm phụ kiện → đã thêm key={accessory.id} ở AccessoryDetail.jsx:137. FE 351/351, lint sạch. Chưa xem lại trên trình duyệt vì Docker đã tắt.
- Có từ trước: /reviews luôn 404 (xác nhận bằng supertest); tìm kiếm ở header: Tab vào gợi ý thì mất focus, Enter mở sản phẩm chuột lướt qua, danh sách không hiện lại sau khi chọn; ProductReview không bắt lỗi khi tải đánh giá; bình luận có emoji qua được kiểm tra 10 ký tự ở client nhưng 422 ở server; nút kính lúp thành hình oval 34×44; mock review không giống API thật (không chặn trùng, không có 'Đã mua hàng'); ảnh trùng trong mock; lọc sao rỗng báo "chưa có đánh giá"; nút sao/xoá ảnh/tìm kiếm mobile thiếu aria-label; không có Cloudinary thì chọn ảnh báo lỗi kiểu admin.
