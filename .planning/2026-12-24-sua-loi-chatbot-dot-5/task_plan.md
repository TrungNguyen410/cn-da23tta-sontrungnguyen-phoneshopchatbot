# Task Plan: Sửa lỗi chatbot đợt 5 (nhận xét 24/12, 9/10)

## Goal
Sửa 5 lỗi của nhận xét lần 5 và lỗi "Shop ở đâu vậy?", đổi nhãn RAM thành "RAM 16GB", test kiểm tra cả nội dung
trả lời, giá, phiên bản, tồn kho, thẻ; chạy lại toàn bộ test và thử Gemini thật. Kiểm chứng thông số 9 máy: hỏi
người dùng phạm vi trước (seed giả lập hay kho thật). Hoãn tách chatService.js, không sửa dữ liệu Atlas.

## Next Step
Chờ người dùng chọn phạm vi kiểm chứng thông số (seed 9 máy hay kho Docker) và nguồn.

## Current Phase
Phase 5

## Phases

### Phase 1: Tái hiện
- [x] scratchpad/review5Harness.cjs (49 lượt), review5-before.txt: tái hiện đủ 5 lỗi + Shop ở đâu
- **Status:** complete

### Phase 2: Sửa
- [x] L1 màu trước dung lượng: colorOf chỉ bỏ màu không có chữ "màu" khi đứng trước số tiền (AMOUNT_NEXT); "256GB đến 1TB" là khoảng
- [x] L2 từ đệm vậy/thế/ừ/ok/nhé... vào STOPWORDS; số tiền trơn sau mức "dưới" là trần mới (ceilingFor, parseBudget bare)
- [x] L3 versionChoice: một máy + nhiều dung lượng → compare_products theo phiên bản; directAnswer không gửi Gemini
- [x] L4 đổi dung lượng giữ màu (phoneQuestion), trừ câu hỏi về màu; describePhone nói "chưa có bản 256GB màu Titan Sa Mạc"
- [x] L5 máy không có phiên bản không khớp màu nào; không có máy màu đó thì nói rõ
- [x] Shop ở đâu: STORE_ADDRESS → địa chỉ trong cài đặt chung; bài kiến thức sắp thêm theo _id cho ổn định
- [x] Nhãn "RAM 16GB"; thẻ bản RAM đúng giá và tồn kho; "đến 20 triệu" là tối đa
- **Status:** complete

### Phase 3: Test
- [x] chat.test.js: 6 test mới + sửa 3 kỳ vọng; budget.test.js: 2 test
- [x] 4 bộ chatbot 223/223; review5 49 lượt đúng; review4/review3/169 câu: chỉ đổi đúng ý
- **Status:** complete

### Phase 4: Kiểm tra cuối
- [x] Gemini thật: review5 + review4 (--live); sửa name→keyword, nhãn thẻ Gemini
- [x] npm test backend 574/574, vitest frontend 365/365, eslint sạch; harness review5/review4/review3 không đổi, 169 câu chỉ đổi #139 (thứ tự bài kiến thức cố định)
- **Status:** complete

### Phase 5: Báo cáo
- [x] Báo kết quả; hỏi phạm vi kiểm chứng thông số (seed giả lập 9 máy hay kho thật 75 máy, nguồn nào), commit/push
- [x] Commit và push lên main cùng đợt 4 + 5 (người dùng yêu cầu 24/12)
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Chưa sửa dữ liệu thông số | 9 máy là seed giả lập; kho thật ở Docker/Atlas; quy tắc chỉ lấy từ nguồn — phải hỏi |
| Không commit/push khi chưa được bảo | CLAUDE.md |
| Không tách chatService.js | Nhận xét đề nghị hoãn |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| (?! ?\d) bỏ màu đứng trước dung lượng | 1 | Chỉ bỏ khi sau là số tiền, và khi không có chữ "màu" |
| "ship trà sữa" đổi bài theo lần chạy | 1 | Sắp bài kiến thức thêm theo _id |
