# Kho câu trả lời chatbot (15/12/2026)

## Goal
Câu hỏi về sản phẩm/voucher/chính sách đã được Gemini trả lời thì lưu lại; người sau hỏi đúng câu đó (bỏ qua dấu, hoa thường, dấu câu) được trả lời ngay mà vẫn đúng dữ liệu mới nhất. Admin xem và xoá được kho.

## Current Phase
Xong (đã commit 15/12)

### Phase 1: Đọc code chatService/chatTools/admin chat, thiết kế
**Status:** complete
### Phase 2: Backend: model + repository + service (lưu, tra, kiểm tra dữ liệu, làm mới ngầm) + API admin + test
**Status:** complete
### Phase 3: Frontend: mục admin "Kho câu trả lời" (thật + mock) + test
**Status:** complete
### Phase 4: Kiểm tra (test, lint, thử với Atlas), báo cáo, hỏi commit
**Status:** complete

## Next Step
Báo cáo, hỏi commit/push.

## Decisions Made
| Decision | Rationale |
|---|---|
| Lưu câu trả lời Gemini + dấu vân tay dữ liệu công cụ đã dùng; lần sau chạy lại công cụ: trùng → trả câu cũ, khác → trả lời theo mẫu (offline) ngay + nhờ Gemini viết lại ngầm | Người dùng chọn 15/12 |
| So khớp giống hệt chữ sau khi bỏ dấu/hoa thường/dấu câu | Người dùng chọn 15/12 |
| Có trang admin xem/xoá | Người dùng chọn 15/12 |
| Đổi câu gợi ý so sánh → iPhone 17 Pro Max vs Galaxy S26 Ultra; tìm máy không nêu hãng thì trộn hãng (chỉ khi xếp theo bán chạy) | Người dùng đồng ý 14/12 |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Trộn hãng làm lệch thứ tự "rẻ nhất" và "giá gần nhất" (2 test) | 1 | Chỉ trộn khi xếp theo số bán, không ngoài ngân sách |
