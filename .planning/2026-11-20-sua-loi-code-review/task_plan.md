# Task Plan: Sửa 10 lỗi code-review backend + phí ship theo bán kính

## Goal
Sửa đủ 10 lỗi code-review (20/11/2026), mỗi lỗi có test; đổi phí ship: miễn phí trong bán kính quanh địa chỉ cửa hàng (OpenStreetMap Nominatim), ngoài bán kính đồng giá 40.000đ, FREESHIP miễn toàn bộ phí ship tỉnh.

## Next Step
Hoàn tất: đã commit + push main (30/11/2026).

## Decisions (từ người dùng)
- Vùng miễn ship = bán kính km quanh địa chỉ cửa hàng (admin đổi địa chỉ thì vùng đổi theo). Toạ độ qua Nominatim (OSM). Tra không ra -> tính 40.000đ.
- Ngoài bán kính: đồng giá 40.000đ. Đơn >= ngưỡng freeShippingThreshold (setting, mặc định 10tr) miễn phí.
- FREESHIP: miễn toàn bộ phí ship; không cho dùng khi phí ship = 0 (không tốn lượt).
- Bán kính mặc định 5 km (mình chọn, admin chỉnh được) — báo người dùng.
- User-Agent Nominatim chung chung, không chứa thông tin cá nhân.

### Phase 1: Đọc code
- **Status:** complete
### Phase 2: Lỗi thanh toán 1-5 (+ test)
- **Status:** complete
### Phase 3: Lỗi 7-10 (email, voucher validate, timezone, envelope) (+ test)
- **Status:** complete
### Phase 4: Lỗi 6 phí ship bán kính (backend service + endpoint + settings + frontend Checkout/mock/admin settings) (+ test)
- **Status:** complete
### Phase 5: Chạy toàn bộ test backend + frontend + lint, báo cáo
- **Status:** complete

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|

## Session 2 (20/11/2026): 3 mục nhẹ + tự kiểm tra + push
### Phase 6: Giới hạn đăng nhập sai theo tài khoản
- **Status:** complete
### Phase 7: Rate limit + giới hạn độ dài POST /api/contacts
- **Status:** complete
### Phase 8: Webhook SePay kiểm tra số tài khoản nhận
- **Status:** complete
### Phase 9: Chạy test, code-review tự kiểm tra, sửa phát hiện, commit + push main
- **Status:** complete
