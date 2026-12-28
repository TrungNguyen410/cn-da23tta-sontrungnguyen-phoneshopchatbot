# Task Plan: Sửa lỗi chatbot đợt 6, kiểm chứng thông số seed, rà kho Docker, đánh giá lại (nhận xét 24/12, 9.2/10)

## Goal
Sửa 6 lỗi còn lại (so sánh hai bản khác màu, hỏi tiếp so sánh dung lượng không nhắc model, địa chỉ + giờ đóng cửa,
Gemini tự đặt ngân sách, khoảng dung lượng, câu giao đồ không phải điện thoại). Kiểm chứng thông số 9 máy trong
seed.js (nguồn chính hãng; CellphoneS/TGDĐ cho thông số hãng không công bố), giữ giá và tồn kho mẫu. Rà kho Docker chỉ
đọc, lập danh sách bất thường, không sửa Docker/Atlas. Không tách chatService.js. Chạy lại test, đánh giá Gemini thật,
lưu kết quả kèm mã commit cho báo cáo.

## Next Step
Xong. Chatbot đóng băng; việc tiếp theo là đồng bộ báo cáo với kết quả thực nghiệm, kịch bản demo, câu hỏi phản biện.

## Current Phase
Phase 8

## Phases

### Phase 1: Tái hiện
- [x] scratchpad/review6Harness.cjs, review6-before.txt (cả 6 lỗi tái hiện)
- **Status:** complete

### Phase 2: Sửa 6 lỗi + test
- [x] L1 versionChoice màu theo từng bản
- [x] L2 versionChoice dùng máy vừa xem khi câu không nêu model (nhiều máy → hỏi lại)
- [x] L3 địa chỉ kèm giờ mở/đóng cửa
- [x] L4 Gemini không tự đặt ngân sách (namesAmount; ngân sách cũ được giữ; "giá rẻ" → price_asc) + quy tắc 3b
- [x] L5 khoảng dung lượng "256GB đến 1TB" liệt kê các bản trong khoảng
- [x] L6 giao đồ ăn/uống là ngoài chủ đề
- [x] Thêm: "Còn máy nào pin trâu không?" bị đọc là đếm tồn kho (COUNT); thứ tự mã giảm giá không cố định
- [x] 5 test mới
- **Status:** complete

### Phase 3: Kiểm chứng thông số 9 máy trong seed.js
- **Status:** complete
- [x] Lấy thông số từ trang chính hãng; RAM/thông số hãng không công bố từ CellphoneS/TGDĐ, ghi nguồn
- [x] src/seed/phoneSpecs.js + seed.js dùng specsFor; giữ giá, phiên bản, tồn kho
- [x] needs.js: pin xếp theo mAh, "33 giờ" không bị đọc là 33 mAh (test needs)

### Phase 4: Rà kho Docker (chỉ đọc)
- **Status:** blocked
- [ ] Đọc sản phẩm điện thoại trong container phoneshopai-mongodb, lập danh sách bất thường
- Docker Desktop tắt; bật lên sẽ tự chạy backend thật + ngrok (restart unless-stopped). Chờ người dùng quyết định.

### Phase 5: Kiểm tra và đánh giá
- **Status:** complete
- [x] npm test 580/580 (lần chạy trùng tải có 1 timeout bcrypt ở special-orders, chạy lại đạt), vitest 365/365, lint 0
- [x] benchChat --all-live (Gemini thật): docs/chatbot-evaluation/bench-all-live-1798099974843.json; README mục "Đánh giá lại sau sáu đợt sửa" (so với 23/12, 74acce5). Sau khi commit: thay "0341364 cộng thay đổi đợt 6" bằng mã commit mới.

### Phase 6: Báo cáo
- [x] Báo kết quả; hỏi 3 quyết định. Nhận xét lần 7 (9.3/10) trả lời: pin 4685 mAh (EPREL), chưa bật Docker, commit + push sau khi sửa thêm.
- **Status:** complete

### Phase 7: Sửa thêm theo nhận xét lần 7
- [x] Pin iPhone 16 Pro Max 4685 mAh, nguồn EPREL fiche 2251149 + Apple 108044 (A3296); batteryNote vào specifications.Battery
- [x] Offline trả lời trực tiếp câu hỏi thông số (describeSpecs; theo máy vừa xem; nhận xét/tìm máy khác giữ như cũ) + "So sánh pin A và B" bỏ chữ "pin" khỏi tên máy; 2 test
- [x] Tiêu chí phí ship: scripts/evaluationChecks.cjs quotedShippingFee + tests/evaluationChecks.test.js; chấm lại lượt 44 đã lưu: đạt ở cả hai lần
- [x] README: mục "Cách tính thời gian" (nội suy tuyến tính), 74acce5 là commit nền, đúng dữ liệu / đủ ý, lượt 94 và 102 là dự phòng, 27 câu Gemini chung 4.406 → 3.374 ms
- **Status:** complete

### Phase 8: Kiểm tra, commit, đánh giá lại, push
- [x] npm test 585/585 (41 bộ), vitest 365/365 (Checkout "sends cart items" chập chờn khi chạy riêng: 2/3 đạt), lint 0
- [x] Commit A c6c1982: code + test + phoneSpecs + kế hoạch đợt 6 (không CLAUDE.md, không 3 thư mục kế hoạch báo cáo)
- [x] benchChat --all-live trên c6c1982 (backend sạch): bench-all-live-1798127955521.json, 42/42; các tệp cũ giữ nguyên
- [x] Đọc lại 122 câu trả lời: sai dữ liệu 0, đúng và đủ ý 119/122, đạt cả ba tiêu chí 115/122
- [x] README: mục "Đánh giá bản cuối, commit c6c1982"
- [x] Commit B e5b7f85: kết quả + README + kế hoạch; push main (0341364..e5b7f85); CI đạt
- [x] Jira: không có issue SCRUM khớp, không kéo
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Không sửa dữ liệu Docker/Atlas | Nhận xét và quy tắc dữ liệu thật |
| Không tách chatService.js | Nhận xét đề nghị hoãn |
| Không commit/push khi chưa được bảo | CLAUDE.md |
| Hai commit: code trước, kết quả đánh giá sau | Để ghi đúng mã commit đã đánh giá (nhận xét lần 7, mục 5) |
| Không bật Docker Desktop | Nhận xét lần 7: ngrok tự khởi động |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| Test mới gọi Gemini ở câu danh sách "Điện thoại 512GB dưới 40 triệu" | 1 | Câu đó chạy offline trong test |
| "Còn máy nào pin trâu không?" hỏi lại mẫu nào | 1 | COUNT bỏ "con may nao/khac/gi" |
| special-orders beforeEach timeout khi chạy cùng harness | 1 | Chạy lại riêng: 580/580 |
| honor.com spec nạp bằng JS, TGDĐ 404 | 2 | Dùng bảng CellphoneS |
