# Chatbot nhận đúng sản phẩm đang bán (dữ liệu thật)

## Goal
Trên bản sao dữ liệu thật (75 điện thoại, 74 phụ kiện), chatbot nhận ra mọi máy đang bán và không trả lời trái dữ liệu cho các câu đã lỗi ngày 25/12/2026.

## Next Step
Phase 5: chờ người dùng quyết định dữ liệu shop, chạy lại bộ đánh giá, commit.

### Phase 1: Khớp tên máy (tên trong kho có RAM/dung lượng/5G)
- [x] chatModels.js mới: đọc tên mẫu từ danh sách máy đang bán; cặp 4G/5G; dùng chung cho details, compare, search
**Status:** complete
### Phase 2: Tìm kiếm khác
- [x] máy gập, pin >= N mAh, phụ kiện theo tên/hãng/mAh, so sánh không có chữ "so sánh"
**Status:** complete
### Phase 3: Gemini không bịa chính sách; mã giảm giá lợi nhất
- [x] thu cũ, đến cửa hàng nhận máy trả lời tại chỗ; prompt + note cho Gemini; list_promotions tính tiền giảm
**Status:** complete
### Phase 4: Test, chạy lại trên bản sao dữ liệu thật, build Docker
**Status:** complete
### Phase 5: Dữ liệu shop (hỏi người dùng: phí ship, trả góp, giá 2.000đ, mã 5K, câu gợi ý iPhone 16 Pro Max)
**Status:** pending

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| 8 luồng test làm hết RAM, mongod tạm chết | 1 | Tối đa 2 luồng |
| 2 lượt Jest song song: "Fatal process out of memory" (còn 451 MB RAM) | 2 | Chạy lần lượt từng nhóm |
| "Honor 10 đến 15 triệu" bị đọc thành máy Honor 10 | 1 | NOT_MONEY loại số đứng trước khoảng giá, thêm test |
