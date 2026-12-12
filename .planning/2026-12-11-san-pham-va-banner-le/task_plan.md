# Thêm 25 điện thoại + 25 phụ kiện, banner Noel và Tết Dương lịch

## Goal
Kho đang chạy (Docker, MongoDB container `phoneshopai-mongodb`) có thêm 25 điện thoại và 25 phụ kiện lấy từ CellphoneS; trang chủ thay 3 banner cũ bằng banner Noel 2026 và Tết Dương lịch 2027 kèm voucher thật.

## Current Phase
Phase 4 (chờ người dùng duyệt, commit)

### Phase 1: Lấy dữ liệu nguồn
**Status:** complete
- 25 điện thoại + 25 phụ kiện còn hàng trên CellphoneS, không trùng 100 sản phẩm có sẵn.

### Phase 2: Nhập qua API admin
**Status:** complete
- Tạo 15 thương hiệu mới; ảnh tải lên Cloudinary; kết quả 75 điện thoại, 75 phụ kiện.
- 4 sản phẩm cáp/hub bị từ chối vì danh mục "Phu kien" đang tắt; thay bằng Shokz OpenDots 2, Belkin 75W, 9fit 65W, Garmin Fenix 9.

### Phase 3: Banner lễ
**Status:** complete
- Voucher NOEL2026 (10%, tối đa 500K, đơn từ 2 triệu, 20–26/12/2026), TET2027 (giảm 2.027.000đ, đơn từ 20 triệu, 27/12/2026–03/01/2027).
- Vẽ 2 SVG trong frontend/public/banners; chỉnh CSS hero để ảnh hiện rõ.
- Xóa mềm banner-1..3, tạo 2 banner mới; cập nhật seed và mock.

### Phase 4: Kiểm tra
**Status:** complete
- Frontend 349/349, lint sạch; seed-startup test đạt; container frontend đã build lại; chụp trang chủ hai banner.
- Sửa thêm: trang chủ sắp banner theo `position` (trước đó API trả banner mới tạo trước).
- Test frontend, lint, chụp trang chủ, build lại container frontend.

## Next Step
Chờ người dùng xem web và quyết định commit/push.

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Đăng nhập admin 123456 thất bại | 1 | Người dùng cho mật khẩu hiện tại |
| Danh mục category-5 không hoạt động | 1 | Thay 4 sản phẩm bằng hàng thuộc danh mục đang bật |
