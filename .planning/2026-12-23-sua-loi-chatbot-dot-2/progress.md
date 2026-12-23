# Progress Log

## Session: 2026-12-23

- Tái hiện (Gemini tắt) bằng scratchpad reviewHarness.cjs: review-before.txt, đủ 5 lỗi.
- Sửa chatPhone.js, chatTools.js, chatService.js (xem task_plan.md Phase 2–5).
- Sau sửa (review-after2.txt, Gemini tắt):
  - So sánh iPhone 16 Pro Max 512GB / Galaxy S25 Ultra 512GB: 37.990.000đ (từ) và 25.990.000đ, chênh 12.000.000đ.
  - 256GB với 512GB cùng máy: so sánh hai phiên bản, chênh 7.000.000đ (cả cách nói "bản 256GB và 512GB của ...").
  - "Không muốn mua Xiaomi", "Bỏ Xiaomi ra", "Xiaomi thì thôi", "đừng lấy Samsung", "Không xài iPhone": đều loại đúng hãng, không còn nút đặt hàng rác.
  - "iPhone 16 Pro Max 512GB dưới 32 triệu": báo giá bản 512GB ngoài mức, nêu bản 256GB 30.990.000đ nằm trong mức.
  - "Điện thoại 1TB dưới 30 triệu": Xiaomi 15 Ultra 1TB 26.990.000đ (trước: S25 Ultra từ 25.490.000đ).
  - Câu nhiều ý (giá + trả góp, tồn kho + giờ đóng cửa): trả lời cả hai phần.
  - "iPhone 15 128GB hồng", "Còn hồng không?", "Màu đen còn mấy máy?", "Galaxy S25 Ultra đen còn mấy máy?": đúng màu, có số máy.
- Harness 169 câu (harness-dot2.json so với harness-after2.json): 23 câu đổi, không câu nào xấu đi; nút đặt hàng 26 → 25. "Bỏ Xiaomi ra nhé" (chế độ dự phòng) giờ đã đúng.
- Luật "So với X thì chênh bao nhiêu" sau khi xem máy; từ khóa bỏ cụm "bao nhiêu", "bao lâu", "so với" (không bỏ chữ "bao" đơn vì "bao da"), stopwords thêm no, chenh.
- Test: describe mới 7/7; chat + gemini-provider + budget + product-variants 191/192 trước khi sửa kỳ vọng stock (đã sửa).
- reviewHarness bật Gemini (review-live.txt): 29 lượt, 0 lỗi; #12–#15 Gemini trả lời đúng giá theo phiên bản (512GB 37.990.000đ ngoài 32 triệu; S25 1TB 35.490.000đ, gợi ý 256GB/512GB; Xiaomi 15 Ultra 1TB 26.990.000đ); câu nhiều ý và cách nói tự nhiên trả lời nội bộ 23–62 ms.
- npm test: 547/548, lỗi duy nhất notifications.test.js quá 5 giây (máy bận); chạy lại notifications + chat + product-variants: 130/130 → toàn bộ 548/548.
- Harness 169 câu lần cuối (harness-dot3.json): 3 câu đổi, đều tốt hơn; nút đặt hàng rác 25 → 22; "So với iPhone 16 Pro Max 512GB thì chênh bao nhiêu?" so đúng với bản 1TB khách vừa xem.
- Chưa commit.
