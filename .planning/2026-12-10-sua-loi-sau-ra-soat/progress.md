# Progress Log

## Session: 2026-12-10

### Current Status
- **Phase:** 1 - Requirements & Discovery
- **Started:** 2026-12-10

### Actions Taken
-

### Test Results
| Test | Expected | Actual | Status |
|------|----------|--------|--------|

### Errors
| Error | Resolution |
|-------|------------|

## 10/12/2026 tối
- Phase 1–3 xong: chatTools.js (từ đồng nghĩa phụ kiện, chọn danh mục cụ thể nhất, tìm theo phần đầu tên máy), knowledgeArticleRepository.js (bỏ từ hỏi khi chấm điểm), chatService.js (viết tắt ip/ss, bỏ SĐT khỏi phần đọc giá, cảm ơn/?, OTP/mật khẩu, dữ liệu khách khác, ngoài phạm vi, hủy đơn, thu cũ đổi mới, voucher không có chữ "mã", so sánh "A với B cái nào", máy không bán, phí ship theo phường cho khách vãng lai, tiêu đề bán chạy/không khớp, chỉ dẫn Gemini xưng mình–bạn và không thêm chi tiết, thẻ sản phẩm theo tên trong câu trả lời).
- tests/chat.test.js: +12 ca → 68/68 đạt.
- Probe 70 câu offline (lần 2) trước khi sửa vòng cuối: các câu sai ở lần 1 đã đúng; còn Ship Đà Nẵng ra nhầm bài bảo hành (đã sửa ở repository), "dt duoi 20tr chup anh dep" bị tiêu đề "chưa có mẫu" (đã sửa).
- Nominatim bị timeout khi tính phí Phường Bến Thành → lỗi mạng ngoài; chatbot nay báo "chưa tính được phí ..." rồi đưa chính sách chung.
- Website: Checkout ẩn "Giảm giá" khi 0đ; holo.css: padding trang Đăng ký/Đăng nhập trên điện thoại (logo không đè chữ), store-layout padding-bottom 150px.
- Word: BAOCAOCHUYENNGANH_sua_1012_v2.docx/.pdf (112 trang). Sửa câu "luôn nhận được", 3–4 ngày, coverage 92,27% (Bảng 4.2 + đoạn + Tóm tắt + Kết luận + Bảng 4.7), 426 ca, hạn chế, đoạn mới về 70 câu thử ngày 10/12, nhịp câu 2 đoạn.
- Kiểm tra lại: backend 426/426, frontend 306/306, lint sạch, vite build đạt (ra thư mục tạm), chat probe 70 câu (chỉ còn câu màu máy), eval 42/42 offline, crawl 103 lượt không lỗi mới, humanize/check_docx không có cảnh báo mới thật.
- README: 414 → 426 test backend.
- 11/12: poster-v4 cập nhật số liệu kiểm thử: 426 test backend + 306 test frontend đạt trên GitHub Actions ngày 10/12/2026 (commit fd1f5df), độ bao phủ câu lệnh backend 92,27%; xuất lại PhoneShopAI-poster-60x90-v4-bleed3mm.pdf (606x906 mm, 1 trang). Báo cáo v2 cũng đổi 426 ca sang 'đạt trên GitHub Actions'.
