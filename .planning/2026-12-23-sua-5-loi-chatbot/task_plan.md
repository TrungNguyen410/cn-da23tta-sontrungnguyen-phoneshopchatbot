# Sửa 5 lỗi chatbot (test ngày 23/12/2026)

## Goal
Sửa 5 nhóm lỗi tìm thấy khi hỏi chatbot 61 câu mới, không phá các test hiện có, đo lại bằng cùng bộ câu.

## Current Phase
Phase 8

## Next Step
Xong. Chờ người dùng quyết định commit.

### Phase 1: Đọc code, chốt cách sửa
**Status:** complete

### Phase 2: Mốc trước khi sửa
**Status:** complete
- Harness offline gọi chatService.sendMessage với 3 bộ câu: fresh 61, benchChat sample+extra 68, edge 40.

### Phase 3: Lỗi 1 — "giá X" khi đã nêu tên máy; chỉ mời đặt hàng khi máy không có trong danh mục
**Status:** complete
- chatPhone: export namesModel(text). chatService: bỏ cụm "giá <số tiền>" trước parseBudget khi câu có tên máy (searchArgs, answerOffline).
- budget.js: "ngân sách X" và "X thôi" là mức tối đa.
- chatTools.search_products: từ khóa khớp tên máy nhưng ngoài khoảng giá → trả máy đó (outOfBudget, note), không orderRequest.

### Phase 4: Lỗi 2 — so sánh bỏ dung lượng/màu
**Status:** complete
- chatTools: baseModelName(name) dùng cho compare_products và get_product_details; compare trả askedAs.

### Phase 5: Lỗi 3 — bắt Gemini tra kho
**Status:** complete
- needsStoreData(text): có tên máy/hãng/phụ kiện/điện thoại + dấu hiệu hỏi dữ liệu → toolMode ANY ở bước đầu.
- Chốt chặn: trả lời không gọi công cụ mà có số tiền không có trong câu hỏi, hoặc khẳng định còn/hết/chưa có hàng khi câu hỏi nêu sản phẩm → onReset, thử lại với ANY.

### Phase 6: Lỗi 4 — RAM theo phiên bản, "do" không phải màu đỏ
**Status:** complete

### Phase 7: Lỗi 5 — khóa model khi 429; dự phòng không gắn nút/danh sách cho câu không rõ ý
**Status:** complete
- geminiProvider: đọc retryDelay/quotaId trong lỗi 429; theo ngày giữ 10 phút, theo phút dùng retryDelay (5–120 s, mặc định 60 s).
- answerOffline: từ khóa không khớp, không hãng/nhu cầu/RAM/tính năng → không hiện danh sách khi không có từ chỉ điện thoại (decline); có hãng → bỏ nút đặt hàng trừ khi tên giống mẫu máy (có số). Thêm 'apple watch' vào từ phụ kiện.

### Phase 8: Kiểm tra
**Status:** complete
- Thêm test vào chat.test.js / gemini-provider.test.js / budget.test.js; chạy npm test.
- Chạy lại harness offline, so sánh với mốc; chạy lại bộ 61 câu bật Gemini (giãn nhịp).

## Decisions Made
| Decision | Rationale |
|---|---|
| Ép công cụ chỉ khi câu nêu sản phẩm + dấu hiệu hỏi dữ liệu | Ép theo mọi chữ "giá" làm câu Bitcoin/tủ lạnh thành tìm điện thoại và hiện nút đặt hàng |
| Chốt chặn thử lại 1 lần với ANY thay vì chuyển offline | Dự phòng offline kém chính xác hơn; có sự kiện reset sẵn trong ChatWidget |
| Không sửa "Bỏ Xiaomi ra", "Shop ở đâu" ở chế độ dự phòng | Nằm ngoài 5 mục người dùng yêu cầu; báo lại |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Decline vẫn kèm nút đặt hàng (toolResults còn orderRequest) | 1 | Xóa orderRequest trước khi decline |
| Câu tiếng Anh có tên máy giữa câu sinh nút đặt rác | 1 | modelIn tìm mẫu máy ở mọi vị trí trong search_products |
