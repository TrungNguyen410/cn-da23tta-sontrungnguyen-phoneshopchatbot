# Task Plan: Sửa lỗi chatbot đợt 4 (nhận xét 24/12, 8.8/10)

## Goal
Thông tin phiên bản (model, RAM, dung lượng, màu) đi cùng một đường: đọc một lần từ câu hỏi, lọc bằng một hàm,
lưu trên thẻ sản phẩm và trong phiên, để 7 lỗi mới không còn và các câu ghép (ngân sách + màu, hỏi tiếp, so sánh
theo thứ tự) dùng chung tiêu chí.

## Next Step
Xong; đợt 5 nối tiếp ở .planning/2026-12-24-sua-loi-chatbot-dot-5.

## Current Phase
Phase 5

## Phases

### Phase 1: Đọc code, chốt hướng sửa
- [x] Đọc chatPhone.js, chatTools.js (narrowToVersion, search_products), chatService.js (answerOffline, sendMessage, Gemini, cache)
- [x] Ghi hướng sửa vào findings.md
- **Status:** complete

### Phase 2: Harness tái hiện lỗi
- [x] scratchpad/review4Harness.cjs: 7 lỗi của nhận xét + các câu đối chứng (--mock-gemini cho Lỗi 6)
- [x] Chạy trước khi sửa, lưu review4-before.txt (tái hiện đủ)
- **Status:** complete

### Phase 3: Sửa (P0 + P1)
- [x] Bộ lọc phiên bản chung (fitsVersion có minRam, ngân sách) dùng cho search, details, describePhone (Lỗi 3)
- [x] Đọc phiên bản từ cả câu trước khi tách từ khóa, truyền storage/color/ram cho search (Lỗi 4)
- [x] Nhận diện model chung (otherModel) cho cả search_products (Lỗi 5)
- [x] Thẻ sản phẩm mang version + versionLabel; recentPhones đọc version từ thẻ (Lỗi 1, 6)
- [x] Phiên nhớ keyword/model + phiên bản; câu chỉ đổi ngân sách giữ điều kiện cũ (Lỗi 2)
- [x] Chặn nút đặt hàng khi chưa xác định sản phẩm; câu tài chính là ngoài chủ đề (Lỗi 7)
- [x] Frontend: thẻ hiện tên phiên bản, bỏ "Từ" khi phiên bản có một giá (P1)
- [x] Thêm: RAM có bán nhưng ngoài khoảng giá thì nêu bản đó, không mời đặt hàng
- **Status:** complete

### Phase 4: Test
- [x] Test mới trong chat.test.js cho từng lỗi (9 test) + ChatWidget.test.jsx (1 test)
- [x] 4 bộ chatbot 215/215, review4 40 lượt đúng, review3 36/36, harness 169 câu: 21 câu đổi, không câu nào tệ hơn, nút đặt hàng 22 → 12
- [x] Bản cuối: npm test backend 564/564, vitest frontend 365/365, eslint sạch
- **Status:** complete

### Phase 5: Báo cáo
- [x] Báo kết quả, hỏi P2 (kiểm chứng thông số 9 máy, tách chatService.js) và commit/push
- [x] Commit và push lên main cùng đợt 4 + 5 (người dùng yêu cầu 24/12)
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Không làm P2 khi chưa hỏi | CLAUDE.md: không tự mở rộng phạm vi |
| Không commit/push khi chưa được bảo | CLAUDE.md |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| Thẻ không giữ version (ChatMessage productCardSchema strict) | 1 | Thêm priceFrom, versionLabel, version vào schema |
| "RAM 32GB" đọc thành dung lượng 32GB | 1 | Bỏ cụm RAM trước khi versionOf |
| "Nâng ngân sách lên" còn sót "nang" | 1 | Bỏ cụm tăng/nâng/giảm … lên/xuống khỏi từ khóa |
| "Tìm điện thoại" đọc thành màu tím (harness #94) | 1 | versionOf whole: màu ở đầu câu phải có "màu/bản/titan"; từ màu trước số không phải màu |
| "256GB hay 512GB" chỉ giữ một dung lượng | 1 | Hai dung lượng là lựa chọn, không lọc theo dung lượng |
| "Rẻ hơn" sau tên máy vẫn tìm đúng máy đó | 1 | Rẻ hơn giữ phiên bản, bỏ tên máy |
| "iPhone 17 dưới 30 triệu" không nêu máy trong mức giá | 1 | Nhánh không khớp lọc theo giá/hãng, không theo model; nút đặt hàng mang tên model + dung lượng |
