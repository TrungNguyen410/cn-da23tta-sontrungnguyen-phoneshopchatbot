# Sửa lỗi chatbot đợt 2 (nhận xét 23/12/2026)

## Goal
Sửa 5 lỗi trong bản nhận xét thứ hai (so sánh theo phiên bản, loại hãng, ngân sách theo phiên bản, câu nhiều ý, cách nói tự nhiên), không phá test cũ, đo lại bằng cùng bộ câu.

## Next Step
Chờ người dùng: có làm mục P2 (tách chatService.js, kiểm chứng thông số dữ liệu mẫu) không; có commit + push không.

## Current Phase
Phase 7

### Phase 1: Đọc code, tái hiện lỗi
**Status:** complete
- reviewHarness.cjs (scratchpad), 25 nhóm câu; review-before.txt tái hiện đủ 5 lỗi.

### Phase 2: Lỗi 1 + 3 — phiên bản trong tìm kiếm và so sánh (P0)
**Status:** complete
- chatTools: wantedVersion, narrowToVersion, versionsInBudget, stripVersion; search_products lọc giá/tồn theo phiên bản, soldOutsideBudget, versionUnavailable; compare_products so theo phiên bản, cho phép hai bản cùng máy; get_product_details trả askedVersion; productSummary có version, stock từng bản; tham số storage, color.
- chatService: so sánh hiển thị tên + phiên bản, tồn kho, chênh giá; tên chỉ có phiên bản lấy máy từ câu hoặc máy vừa xem; "So với X thì chênh bao nhiêu".

### Phase 3: Lỗi 2 — loại hãng (P0)
**Status:** complete
- EXCLUSION mới (REFUSAL_VERB), EXCLUSION_AFTER ("Xiaomi thì thôi"), REFUSAL_WORDS bỏ khỏi từ khóa; stopwords nhung, bo, xai, khoi, tranh.

### Phase 4: Lỗi 4 — câu nhiều ý (P1)
**Status:** complete
- splitIntents: tách phần hỏi máy và phần hỏi cửa hàng; answerParts trả lời từng phần; directAnswer chỉ trả lời nội bộ khi mọi phần đều trả lời nội bộ được, còn lại cho Gemini (thêm nguyên tắc 1a).

### Phase 5: Lỗi 5 — cách nói tự nhiên (P1)
**Status:** complete
- chatPhone: màu sau dung lượng, câu hỏi tiếp chỉ có màu (FOLLOW_COLOR), "còn mấy máy" (COUNT) in số máy từng bản, bản hết hàng thì nêu bản còn hàng; "hông" → "không".

### Phase 6: Test
**Status:** complete
- chat.test.js thêm describe "offline mode: versions, refused brands and two-part questions" (7 test); product-variants.test.js thêm stock.

### Phase 7: Kiểm tra lại
**Status:** complete
- npm test 548/548 (notifications quá 5 giây lúc máy bận chạy harness song song, chạy lại riêng thì qua).
- Harness 169 câu: không câu nào xấu đi; nút đặt hàng rác 26 → 22.
- reviewHarness tắt Gemini và bật Gemini: 29/29 lượt đúng.

## Decisions Made
| Decision | Rationale |
|---|---|
| Không làm mục P2 (tách chatService.js, kiểm chứng thông số) khi chưa hỏi | Thay đổi lớn/dữ liệu thật, CLAUDE.md yêu cầu hỏi trước |
| Câu nhiều ý có phần cần Gemini thì gửi cả câu cho Gemini | Gemini gọi được nhiều công cụ; nội bộ chỉ trả lời khi chắc từng phần |
| "còn hong" (không dấu, đứng cuối) hiểu là "còn không" | Giọng Nam; "còn hồng không" vẫn là màu |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Màu sau tên máy bị mất ("S25 Ultra đen") vì chuỗi còn khoảng trắng đầu | 1 | trim trước khi bỏ từ phiên bản |
| Test câu nhiều ý với Gemini bật đi vào Gemini | 1 | "bảo hành mấy tháng" vốn do Gemini trả lời; đổi sang câu giờ đóng cửa |
| Stopword "bao" có thể nuốt "bao da" | 1 | bỏ cụm "bao nhiêu", "bao lâu", "so với" thay vì chữ đơn |
| notifications.test.js quá 5 giây trong npm test | 1 | do chạy song song hai harness; chạy lại riêng: qua |
