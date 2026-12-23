# Progress Log

## Session: 2026-12-24

- Tái hiện: review3-before.txt (36 lượt, Gemini tắt), đủ 7 lỗi.
- Sửa chatPhone.js (joinUnits, versionOf có RAM, recentPhones lấy phiên bản từ search_products), chatTools.js (narrowToVersion theo ngân sách, inStockVersions, otherModel, cardsForVersion, RAM), chatService.js (brandPreferences danh sách hãng, bỏ so sánh rác khi loại hãng, joinUnits, versus có RAM + màu, splitIntents có history, thẻ Gemini/bộ nhớ đệm, câu "mẫu cùng dòng").
- review3-after1 (Gemini tắt): 36/36 đúng.
  - "iPhone 15 màu hồng dưới 23 triệu": 21.990.000đ (tạm hết hàng); bản còn hàng 256GB Hồng 24.990.000đ (còn 1 máy, ngoài mức giá).
  - "Không muốn mua Xiaomi và Samsung" / "iPhone và Samsung" / "Xiaomi, Samsung hay OPPO" / "Trừ Xiaomi với Samsung ra": loại đủ hãng, không còn so sánh rác.
  - "Điện thoại 1 TB dưới 30 triệu": Xiaomi 15 Ultra 1TB 26.990.000đ.
  - Titan Sa Mạc → so với S25 Ultra 512GB: chênh 13.000.000đ. "Còn màu gì?" sau tìm 1TB: chỉ bản 1TB.
  - "So sánh iPhone 16 và iPhone 15": không bán iPhone 16, mẫu cùng dòng iPhone 16 Pro Max. realme 12GB/256GB vs 16GB/256GB: chênh 1.300.000đ.
  - "Còn màu đen không và shop đóng cửa mấy giờ?": trả lời cả hai.
- Test: chat.test.js thêm describe "offline mode: versions in budgets, lists of refused brands, other models" (7 test). npm test 555/555 (325 s).
- Harness 169 câu (harness-dot4 so với dot3): 14 câu đổi, không câu nào tệ hơn; nút đặt hàng 22 → 22. Thêm: displayName viết "iPhone".
- review3Harness bật Gemini (review3-live.txt): 36/36, 0 lỗi; 1 lượt Gemini quá 8 giây chuyển dự phòng, câu trả lời vẫn đúng. Chưa commit.
