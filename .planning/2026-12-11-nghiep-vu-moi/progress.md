# Progress

## 11/12/2026
- Người dùng yêu cầu làm hết các nghiệp vụ mục B (trừ thu cũ đổi mới), test sau mỗi task, test lại toàn bộ cuối.
- Chọn: email bằng nodemailer; giá phiên bản từ trang web nguồn; commit mỗi task, push cuối.
- Phase 1 xong: Notification model/API, emailService (nodemailer 10, bỏ qua khi chưa có SMTP), gắn vào đổi trạng thái đơn/webhook/đối soát tay/hết hạn; chuông header + tab Thông báo + mock. Test: backend 443/443, frontend 318/318, lint sạch.
- Phase 2 xong: Product.variants (giá/tồn kho riêng, giá sản phẩm = thấp nhất, tồn = tổng), đặt hàng theo phiên bản (trừ/hoàn kho đúng phiên bản), admin sửa bảng phiên bản, trang sản phẩm chọn dung lượng/màu, giỏ hàng tách dòng theo phiên bản, chatbot báo 'từ X' và liệt kê phiên bản, script migrate:variants cho Atlas. Giá lấy từ CellphoneS/TGDĐ/Viettablet (ghi ở findings.md); vivo X200 Pro, Pixel 9 Pro, HONOR Magic7 Pro không tìm được giá nên giữ 1 phiên bản. Test: backend 453/453, frontend 327/327, lint sạch, build OK.
- Phase 3 xong: StockAlert (sản phẩm/phụ kiện/phiên bản, khách đăng nhập hoặc email khách vãng lai, giới hạn 10 lần/15 phút), báo khi admin nhập hàng hoặc đơn huỷ trả hàng về kho, thẻ 'Khách đang chờ hàng' trên dashboard admin, mock tương ứng. Test: backend 458/458, frontend 331/331, lint sạch.
