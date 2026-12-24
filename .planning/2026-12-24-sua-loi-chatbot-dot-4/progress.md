# Progress — sửa lỗi chatbot đợt 4 (24/12/2026)

## Phiên 1
- Đọc code, ghi findings.md, viết scratchpad/review4Harness.cjs; review4-before.txt tái hiện đủ 7 lỗi.
- Sửa chatPhone.js (fitsVersion có minRam, ramGb, withoutVersion, withoutModel, shownName, recentPhones đọc version
  từ thẻ, versionOf whole), chatTools.js (narrowToVersion minRam + phiên bản chung, maxRamGb theo bản còn lại, ofModel
  trong search, modelUnavailable, ramOutsideBudget, identifiesPhone cho nút đặt hàng, criteria có keyword/phiên bản,
  thẻ có version/versionLabel/priceFrom), chatService.js (shoppingQuestion dùng chung offline + searchArgs Gemini,
  onlyBudget giữ máy và phiên bản, OFF_TOPIC tài chính, phiên nhớ máy sau get_product_details), ChatSession.js,
  ChatMessage.js, ChatWidget.jsx + redesign.css.
- review4-after2: cả 7 lỗi đúng. review3-dot5: 36/36. harness-dot5 (169 câu): 21 câu đổi, không câu nào tệ hơn.
- Lỗi có sẵn ngoài phạm vi: "Shop ở đâu vậy?" chọn bài chính sách theo điểm hòa, đổi theo lần chạy (Đặt hàng theo yêu cầu / Bảo hành).
- Test: 4 bộ chatbot 214/214; ChatWidget 11/11; Checkout.test.jsx hỏng 1 lần khi chạy cùng npm test backend, chạy lại qua.
- Sửa thêm: hai dung lượng trong một câu, "rẻ hơn" sau tên máy, máy chưa bán ("iPhone 17 dưới 30 triệu") vẫn nêu máy trong mức giá; nút đặt hàng ghi "iPhone 17 256GB".
- Bản cuối: 4 bộ chatbot 215/215; npm test backend 564/564; vitest frontend 365/365; eslint sạch. review4 40 lượt 0 lỗi, review3 36/36, harness 169 câu 1 lỗi (#126 câu rỗng, như trước).
