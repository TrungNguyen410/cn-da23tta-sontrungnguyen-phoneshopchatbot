# Progress Log

## Session: 2026-12-09

### Current Status
- **Phase:** 1 - Requirements & Discovery
- **Started:** 2026-12-09

### Actions Taken
-

### Test Results
| Test | Expected | Actual | Status |
|------|----------|--------|--------|

### Errors
| Error | Resolution |
|-------|------------|

## 09/12/2026
- Phase 1 xong: `get_my_orders` trong chatTools (đơn của tài khoản đang chat, tối đa 5 đơn, link /account?tab=orders); prompt rule 5 theo trạng thái đăng nhập; offline: khách đăng nhập hỏi đơn / đưa mã đơn không kèm SĐT → đọc đơn của chính tài khoản. Test: chat.test.js 50/50 (thêm 2 test).
- Phase 2 xong: `quote_shipping` (phường/xã + tỉnh, địa chỉ mặc định nếu đã đăng nhập; lỗi geocoding trả quoted:false). Test 53/53.
- Phase 3 xong: gắn phiên khách vãng lai vào tài khoản (claimForUser); ChatWidget reset khi đăng xuất/đổi tài khoản. Backend 55/55, frontend chat 11/11.
- Phase 4 xong: loại phiên của tài khoản admin khỏi thống kê và danh sách hội thoại. Toàn bộ test: backend 414/414, frontend 306/306.
- Phase 5: eval offline 42/42; đang chạy Gemini (câu 1 mất 63 s). Docs thiết kế + README + 2 sơ đồ đã cập nhật '9 công cụ'. Poster trong thesis/poster vẫn ghi 7 công cụ / 26 câu: không sửa (bản người dùng đang làm), báo lại.
- Eval Gemini bị dừng do thiếu RAM (12/42 câu, 11 đạt). Script giờ ghi JSON sau mỗi câu. README đánh giá đã cập nhật phần offline.
