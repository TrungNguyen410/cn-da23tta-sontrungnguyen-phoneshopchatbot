# Progress

## 11/12/2026
- So sánh với TGDĐ, CellphoneS, FPT Shop; báo 7 lỗi (A1–A7) và danh sách nghiệp vụ thiếu.
- Người dùng: sửa A1–A6; hạn chuyển khoản 15 phút; trả góp ghi rõ chưa hỗ trợ.
- Đã đọc code liên quan, lập kế hoạch.
- Backend xong A1–A4 + seed kho kiến thức (A5, A6). Test mới tests/order-business-rules.test.js (9). npm test: 33 suite, 435/435 pass.
- Phát hiện: A3 thật ra là gộp delivered vào completed, không phải bỏ sót.
- Frontend: mockDb tự huỷ đơn bank quá hạn khi đọc đơn, COD paid + deliveredAt; mockDashboard tách delivered, doanh thu theo deliveredAt; BankTransferPanel hiện hạn + đếm ngược, quá hạn ẩn QR, đơn huỷ báo rõ; bỏ 'Trả góp 0%' ở Header/Home; địa chỉ Phường Sài Gòn.
- Kiểm tra: backend 435/435 (abuse-limits lỗi 1 lần khi chạy song song, chạy lại riêng 8/8); frontend 62 file, 312/312; lint sạch; build OK (URL ví dụ).
- README: cập nhật số test 435 (backend) / 312 (frontend). Commit + push lên main theo yêu cầu.
