# Progress

## 23/12/2026

- Mốc offline (harness gọi chatService, 169 lượt: fresh 61 + benchChat 68 + edge 40): 44 lượt có nút đặt hàng.
- Đã sửa:
  - budget.js: "ngân sách X", "X thôi" → tối đa.
  - chatPhone.js: colorOf không đọc "do"/"cam" đầu câu là màu; MODEL, modelIn, namesModel.
  - chatService.js: budgetText (bỏ "giá X" khi có tên máy) ở directAnswer, searchArgs, answerOffline; needsStoreData → toolMode ANY bước đầu; ungroundedReply → onReset + thử lại với ANY; offline: câu không khớp + không từ chỉ điện thoại → decline, có hãng mà từ khóa không giống mẫu máy → bỏ nút đặt; ACCESSORY_WORDS thêm apple watch, watch; POLICY_WORDS thêm 'theo yeu cau'.
  - chatTools.js: maxRamGb theo phiên bản; baseModelName cho get_product_details và compare_products (askedAs); search_products: tên máy giữa câu (modelIn), máy có bán nhưng ngoài giá → outOfBudget + note, không orderRequest; mô tả search_accessories thêm đồng hồ.
  - geminiProvider.js: quotaCooldownMs (PerDay 10 phút, theo phút retryDelay 5–120 s, mặc định 60 s).
- Test: chat + gemini-provider + budget 182/182. Toàn bộ npm test 540/541; test hỏng: product-variants "quotes a phone with versions..." do thay đổi có từ trước (productSummary thêm storage/ram/color), không do lần sửa này.
- Offline sau sửa: 26 lượt có nút đặt hàng (từ 44). Bộ benchChat 68 câu không đổi câu nào. Đổi tốt: RAM 16GB, Apple Watch, ngân sách 22 triệu, iPhone giá 1 triệu, cọc theo yêu cầu, 9 câu không liên quan được từ chối.
- Còn lại ngoài phạm vi: bài kiến thức trả về khác nhau giữa các lần chạy khi không khớp rõ ("Shop ở đâu vậy?", "ship 2 ly trà sữa"); "Bỏ Xiaomi ra" ở chế độ dự phòng.
- 61 câu bật Gemini sau sửa (scratchpad fresh-live-after.json, live-after.txt): không lỗi 429, không lượt nào bị chốt chặn hỏi lại.
  - Đã đúng: #6 RAM 16GB (realme GT 7 Pro), #8 "Do you have... in black", #30 Apple Watch, #38 so sánh bản 512GB (chênh 12 triệu), #59 giá iPhone 16 Pro Max lấy từ kho (30.990.000đ), #40 ngân sách 22 triệu → tối đa 22 triệu, #32 "Bỏ Xiaomi ra" đúng.
  - #57 "iPhone 16 Pro Max giá 1 triệu": không còn nói "chưa có" và không còn nút đặt hàng; Gemini gọi search_products không có keyword nên chưa nêu giá thật.
  - Còn như cũ: #33 vivo không liệt kê màu, #19 Visa chỉ đưa bài phương thức thanh toán.
  - Thời gian: trung vị 1,27 s (trước 1,72 s), chậm nhất 3,24 s (trước 4,6 s), 59/61 dưới 3 s. Nhanh hơn chủ yếu do Google trả lời nhanh hơn lúc đo, không phải do lần sửa.
- Sửa test cũ product-variants.test.js (thêm storage, ram, color vào kỳ vọng variants). Lần chạy lại npm test bị người dùng dừng giữa chừng, chưa có kết quả.
- Người dùng yêu cầu dừng và lưu tại đây (23/12/2026). Chưa commit.
- Tiếp tục sau khi lưu: npm test backend 541/541 (40 bộ test), 378 s. Hoàn tất Phase 8.
