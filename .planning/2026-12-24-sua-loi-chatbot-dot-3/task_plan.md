# Sửa lỗi chatbot đợt 3 (nhận xét 24/12/2026)

## Goal
Sửa 7 lỗi của bản nhận xét thứ ba (P0 + P1): giá/tồn/ngân sách/thẻ theo đúng phiên bản, loại nhiều hãng, "1 TB"/"512 GB", nhớ phiên bản qua lượt, so sánh nhầm model và RAM, câu nhiều ý có câu hỏi tiếp. P2 (kiểm chứng thông số, tách chatService.js) và commit/push: hỏi người dùng sau.

## Next Step
Chờ người dùng: có làm P2 (kiểm chứng thông số 9 máy, tách chatService.js) không; có commit (gồm chatPhone.js chưa được Git theo dõi) và push không.

## Current Phase
Phase 5

### Phase 1: Tái hiện
**Status:** complete
- scratchpad review3Harness.cjs (28 nhóm, 36 lượt), review3-before.txt: đủ 7 lỗi + "Trừ Xiaomi với Samsung ra" thành so sánh rác, "Galaxy S25" → S25 Ultra, "Bản 1TB còn không, shop mở cửa mấy giờ?" mất phần máy.

### Phase 2: chatTools.js
**Status:** complete
- narrowToVersion(product, wanted, budget): lọc phiên bản theo ngân sách; giá = bản rẻ nhất còn hàng (nếu có), tồn = tổng các bản khớp; versionPriceFrom.
- search_products: find (có ngân sách) / findAny (không); limit 0 khi có minPrice/phiên bản; soldOutVersions (bản còn hàng ngoài mức).
- RAM trong phiên bản (12GB/256GB) khi có tên máy; fitsVersion kiểm RAM.
- Hạng máy (pro/max/ultra/plus/mini/fe/lite): "iPhone 16" ≠ "iPhone 16 Pro Max" trong compare_products và get_product_details (similar).
- get_product_details: thẻ theo phiên bản hỏi; cardsForVersion cho Gemini và bộ nhớ đệm.

### Phase 3: chatPhone.js
**Status:** complete
- joinUnits ("1 TB" → "1tb", "12/256" → "12gb 256gb"); versionOf trả ram; recentPhones lấy phiên bản từ search_products khi chỉ có một máy.

### Phase 4: chatService.js
**Status:** complete
- brandPreferences: danh sách hãng sau từ phủ định ("Xiaomi và Samsung", "Xiaomi, Samsung hay OPPO", "Xiaomi với Samsung thì thôi").
- Không so sánh khi câu loại hãng mà không có "so sánh".
- normalized nối "1 TB"; versus mang theo RAM + màu; splitIntents nhận câu hỏi tiếp về máy (phoneQuestion với history); thẻ Gemini/bộ nhớ đệm theo phiên bản; câu trả lời "không bán iPhone 16, có iPhone 16 Pro Max".

### Phase 5: Test + kiểm tra lại
**Status:** complete
- review3-after1: 36/36 lượt đúng sau khi sửa lỗi chuỗi else-if tiêu đề.
- 4 bộ chatbot 199/199 trước khi thêm test; describe mới 7/7.
- npm test 555/555; chat.test.js 119/119 sau khi sửa displayName.
- Harness 169 câu: 14 câu đổi, không câu nào tệ hơn.
- review3 bật Gemini: 36/36 lượt, 0 lỗi; Gemini trả đúng giá/tồn theo phiên bản (iPhone 15 hồng, 1TB, 512GB, Titan Sa Mạc chênh 13.000.000đ).

## Decisions Made
| Decision | Rationale |
|---|---|
| Không thêm trường vào schema thẻ; nhớ phiên bản từ tham số search_products | Tránh đổi model dữ liệu |
| Thiếu hậu tố hạng máy = model khác (iPhone 16 ≠ 16 Pro Max) | Hai máy khác giá, khác cấu hình |
| RAM chỉ thành phiên bản khi câu có tên máy | "điện thoại 8GB" vẫn là RAM tối thiểu |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Dòng "Bản còn hàng" chèn giữa chuỗi else-if tiêu đề, mất tiêu đề | 1 | chuyển xuống sau chuỗi |
