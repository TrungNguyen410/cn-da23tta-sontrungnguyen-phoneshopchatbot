# Progress

## 15/12/2026
- Chatbot: tìm ra nguyên nhân chậm (gemini-3.5-flash 16-25 s), thêm chuyển model sau 8 s + bỏ qua model chậm 5 phút, đổi model chính sang 3.5-flash-lite (người dùng chọn), search_products thêm minRam/keywordMatched/ramUnavailable, offline hiểu youtuber/RAM/tính năng không có dữ liệu.
- Test backend: 493/493 (thêm 6). Chạy thật 3 câu với cấu hình mới: 3,1 s / 6,3 s / 8,6 s, trả lời đúng (nói rõ chưa có thông tin chống nước, RAM cao nhất 16GB).
- Đã sửa backend/.env và .env gốc (GEMINI_MODEL, GEMINI_FALLBACK_MODEL). Trên Render cần đồng bộ Blueprint hoặc sửa biến trong dashboard.
- Chưa commit.
- Bắt đầu thiết kế "Đặt hàng theo yêu cầu"; người dùng đã chọn: báo giá rồi mới cọc, cọc 30% giá báo, hoàn cọc theo lỗi.
- Backend "Đặt hàng theo yêu cầu": utils/specialOrder.js, model SpecialOrder (paidAmount = tổng tiền khách đã chuyển, cọc + trả trước), repository, service (create/quote/advance/cancel/refund account/confirmDeposit/markRefunded/expireQuotes/applyTransfer), validators, controller, routes khách + admin, SePay webhook nhận mã YC..., job hết hạn báo giá (10 phút), thông báo type special_order. Test tests/special-orders.test.js 21/21.
- Lỗi đã sửa: validator số tài khoản chặn "0123 456 789" trước khi service bỏ khoảng trắng → thêm customSanitizer.

## 15/12 (tiếp) — Chatbot + Frontend
- Chatbot: chatTools trả `orderRequest` (hãng không bán, từ khóa có số như tên máy, RAM không có, get_product_details không thấy, so sánh thiếu máy); chatService.withOrderRequest thêm thẻ `special_order` (cuối danh sách, tối đa 6 thẻ) + dòng mời cho câu trả lời offline/fallback; Gemini giữ nguyên lời (luật 6b). Kho câu trả lời (cache) cũng trả toolResults.
- Seed: bài kb-special-order (faq), setting-11 specialOrderDepositPercent=30. Swagger: tag Special orders.
- Backend chặn tài khoản admin gửi yêu cầu (403). Test backend 517/517 (chạy trước khi thêm test admin; special-orders 21/21 sau đó).
- Frontend: utils/specialOrder.js, api/specialOrderApi.js, mockDb + mockNotifications, pages/SpecialOrderRequest.jsx, components/order/MySpecialOrders.jsx, pages/admin/SpecialOrderManagement.jsx, Account tab, AdminSidebar, AppRoutes, RouteMeta, SettingManagement, ChatWidget, CSS cuối features.css.
- Test frontend 360/360 (mock 5, MySpecialOrders 3, ChatWidget +1); lint sạch; vite build được (env production tạm, ra scratchpad).
- Xem giao diện (mock, cổng 5174): trang gửi yêu cầu OK; tab Tài khoản OK; admin báo giá OK (phí giao 0đ vì cùng vùng, cọc 2.400.000đ, hạn 18/12); QR cọc nội dung YC2612150001 OK; thông báo báo giá OK.
- Sửa sau khi xem: hộp thoại admin quá hẹp (đặt width), AdminHeader thêm tiêu đề 'special-orders', dòng "hạn cọc" bị cách chữ do flex gap (đổi sang inline), thẻ chat chật (nút xuống hàng riêng).
- Kiểm tra lại: lint sạch, frontend 360/360, backend 517/517.

## 15/12 (tối) — Nút đặt hàng trong chatbot + tồn kho admin
- Lỗi thật: "tôi cần mua điện thoại chống nước" Gemini chỉ gọi search_store_policies → không có nút. Sửa: luật 3c, mọi từ khóa không khớp → orderRequest, lưới an toàn featureOrderRequest theo câu hỏi, dòng mời cho cả Gemini. Test chat 88/88.
- Cọc không tự xác nhận: không có webhook nào tới Docker/ngrok; người dùng nói bỏ qua (test local).
- Admin tồn kho: thẻ Tồn kho bán chậm / Điện thoại vừa thêm / Phụ kiện vừa thêm trên Tổng quan; bộ lọc trong trang Sản phẩm, Phụ kiện. Frontend 364/364, lint sạch, build được.
- Xem giao diện mock cổng 5175 (cổng 5174 bị tiến trình khác giữ): sửa chữ chân thẻ quá to. Đã tắt dev server, đóng tab.
- Chưa commit/push. Docker cần build lại để người dùng test.

## 16/12 — Dữ liệu thật, README, commit
- Docker đang tắt (người dùng tắt): chỉ bật phoneshopai-mongodb để thêm dữ liệu rồi tắt lại.
- Sao lưu Docker + Atlas trước; thêm kb-special-order + setting-11 vào cả hai (chạy thử trước, chỉ thêm khi thiếu).
- README: quản trị theo dõi kho, chatbot nút đặt hàng + chuyển model sau 8 s, mục Đặt hàng theo yêu cầu, SePay mã YC, ghi chú dữ liệu seed cũ, số test 520/364.- Commit b2b7886, push main. CI xanh. Render deploy xong (kiểm tra bằng route mới trả 401; lần đầu thử nhầm GET /api/special-orders vốn không có route nên 404).
