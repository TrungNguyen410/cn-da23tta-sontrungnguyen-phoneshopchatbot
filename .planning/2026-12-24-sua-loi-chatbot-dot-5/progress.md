# Progress — sửa lỗi chatbot đợt 5 (24/12/2026)

## Phiên 1
- review5-before: tái hiện L1–L5 + Shop ở đâu; thêm: "Thế 36 triệu" thành 36–39,6 triệu, "đến 20 triệu" thành 20–22 triệu, thẻ realme 16GB ghi tồn kho 42.
- Sửa chatPhone.js, chatTools.js, chatService.js, budget.js, knowledgeArticleRepository.js.
- review5-after2: 49 lượt đúng. 4 bộ chatbot 223/223.
- Đối chiếu: review4 đổi 2 (nhãn RAM), review3 đổi 1 (nhãn RAM), 169 câu đổi 9 (nhãn RAM, địa chỉ, giữ màu đen khi "Thế bản 1TB?", "chưa có bản 2TB", trà sữa đổi bài do hòa điểm).
- Gemini thật (review5 49 lượt: 33 offline, 10 gemini, 4 cache, 2 fallback do hạn mức; review4 40 lượt: 20 gemini, 17 offline, 3 cache). Gemini trung vị 1,9–3,2 giây, chậm nhất 7,2 giây.
  - Đúng: hỏi tiếp sau Gemini/cache giữ màu, 1TB; Titan Sa Mạc vượt 38 triệu; S25 vs S25 Ultra; RAM 16GB 12–13 triệu; dữ liệu Xiaomi 1TB (Bạc, giá cũ 38.250.000đ) khớp seed.
  - Lỗi mới: "iPhone 16 Pro Max dưới 40 triệu" Gemini gửi {name} thay vì {keyword} → trả lời sai "chưa có". Sửa: splitRam đọc args.name, searchArgs chuyển name → keyword.
  - Lỗi nhỏ: thẻ Gemini "Hồng" thay vì "128GB Hồng". Sửa: cardsForVersion giữ version của thẻ.
  - Ghi nhận, chưa sửa: "Điện thoại giá rẻ tiết kiệm pin" Gemini tự đặt maxPrice 5 triệu; so sánh màn hình/pin dựa trên thông số seed giả lập.
- 4 bộ chatbot 225/225 (thêm 2 test Gemini).
- Bản cuối: npm test 574/574, vitest 365/365, eslint sạch.
