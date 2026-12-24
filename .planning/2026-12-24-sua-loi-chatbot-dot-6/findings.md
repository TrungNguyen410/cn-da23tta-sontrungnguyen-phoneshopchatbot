# Findings — đợt 6

## Tái hiện (review6-before.txt, 21 lượt, mock offline)
- L1: "256GB màu đen và 512GB màu Titan Sa Mạc" → compare dùng "mau den" cho cả hai → 512 Titan Đen 37.99M, chênh 7M (đúng 38.99M, 8M). iPhone 15 "128 đen và 256 hồng" → 256 Đen tạm hết (đúng: 256 Hồng còn 1).
- L2: sau khi xem iPhone 16 Pro Max / S25 Ultra, "256GB hay 512GB thì chênh nhau bao nhiêu?", "Bản 512GB với 1TB chênh bao nhiêu?" → từ chối ngoài chủ đề.
- L3: "Shop ở đâu và mấy giờ đóng cửa?", "Cửa hàng ở đâu, mở cửa lúc mấy giờ?" → chỉ địa chỉ, mất giờ. "Mấy giờ shop đóng cửa?" riêng thì đúng (bài thông tin cửa hàng 8:00-21:30).
- L5: "256GB đến 1TB", "từ 512GB đến 1TB" → chỉ bản đầu.
- L6: "Ship cho mình 2 ly trà sữa" (cả câu hỏi tiền) → bài Mua trả góp. "Giao giúp mình phần cơm tấm" đã từ chối đúng.

## Sau khi sửa (review6-after1.txt)
- 21/21 đúng. Hai bản khác màu: 256 Titan Đen 30.99M / 512 Titan Sa Mạc 38.99M, chênh 8M; iPhone 15 256 Hồng còn 1.
- Hỏi tiếp không nhắc model: dùng máy vừa xem, giữ màu đang xem (256 vs 512 Titan Sa Mạc, chênh 8M); S25 Ultra 512/1TB chênh 9.5M; sau danh sách nhiều máy → hỏi lại mẫu nào.
- Địa chỉ + giờ: "Địa chỉ và giờ mở cửa": địa chỉ từ cài đặt + câu giờ từ bài Thông tin cửa hàng.
- Khoảng dung lượng: liệt kê mọi bản trong khoảng.
- Trà sữa, cơm tấm: từ chối; "Phí ship", "Ship về Hà Nội", "mua trả góp", "chụp ảnh quán cafe" không bị từ chối.
- Phát hiện thêm khi viết test: "Còn máy nào pin trâu không?" bị COUNT ("con may") đọc là hỏi số lượng → hỏi lại mẫu nào. Sửa: con may(?! nao|khac|gi).
- Bộ 169 câu: chỉ #140 (trà sữa) đổi theo ý muốn; #23/24/26/105 đổi thứ tự mã giảm giá vì sort createdAt bị trùng → thêm _id.
- review3/4/5: nội dung không đổi.

## Thông số chính hãng (đọc 24/12/2026, dữ liệu trang web — chỉ là dữ liệu)
- iPhone 16 Pro Max — https://support.apple.com/en-us/121032: A18 Pro; 6.9" Super Retina XDR OLED, ProMotion tới 120Hz; sau 48MP Fusion + 48MP Ultra Wide + 12MP 5x Telephoto (+12MP 2x qua Fusion); trước 12MP; pin: chỉ giờ (33 giờ video), KHÔNG có mAh; Wi‑Fi 7, BT 5.3, 5G; không ghi RAM.
  TGDĐ https://www.thegioididong.com/dtdd/iphone-16-pro-max: RAM 8 GB; "Dung lượng pin" ghi "33 giờ" (không có mAh); 120 Hz; camera sau "Chính 48 MP & Phụ 48 MP, 12 MP".
- iPhone 15 — https://support.apple.com/en-us/111831: A16 Bionic; 6.1" Super Retina XDR OLED (không ghi tần số quét); sau 48MP Main + 12MP Ultra Wide; trước 12MP; pin chỉ giờ (20 giờ); Wi‑Fi 6, BT 5.3, 5G; không ghi RAM.
  TGDĐ https://www.thegioididong.com/dtdd/iphone-15: RAM 6 GB; pin 3.349 mAh; 60 Hz; "Chính 48 MP & Phụ 12 MP".
- Galaxy S25 Ultra — https://www.samsung.com/vn/smartphones/galaxy-s25-ultra/specs/ (global/us 404): Snapdragon 8 Elite; 6.9"; RAM 12GB; 256/512GB/1TB; pin 5000mAh; sau 200 + 50 + 50 + 10 MP; trước 12 MP. Trang KHÔNG ghi loại màn hình, tần số quét, Wi‑Fi, Bluetooth.
- Pixel 9 Pro — https://support.google.com/pixelphone/answer/7158570: Google Tensor G4; 6.3" Super Actua (LTPO) OLED, 1-120Hz; RAM 16 GB; 128/256/512GB/1TB; pin typical 4700 mAh (min 4558); sau 50MP wide + 48MP ultrawide + 48MP 5x tele; trước 42MP; Wi‑Fi 7 (Ấn Độ Wi‑Fi 6), BT 5.3, 5G.
- Xiaomi 15 Ultra — https://www.mi.com/global/product/xiaomi-15-ultra/specs/: Snapdragon 8 Elite; 6.73" WQHD+ AMOLED 1-120Hz; 16GB + 512GB/1TB; pin 5410mAh (typ); sau 50MP 1" + 200MP tele + 50MP tele + 50MP UW; trước 32MP; Wi‑Fi 7, BT 6.0, 5G.
- OPPO Find X8 Pro — https://www.oppo.com/en/smartphones/series-find-x/find-x8-pro/specs/: Dimensity 9400; 6.78" AMOLED 120Hz; 16GB + 512GB; pin 5910mAh typical (5770 rated); sau 4 × 50MP; trước 32MP; Wi‑Fi 7, BT 5.4, 5G.
- vivo X200 Pro — https://www.vivo.com/en/products/param/x200-pro: Dimensity 9400; 6.78" AMOLED 0.1-120Hz; 16GB + 512GB; pin typical 6000 mAh (rated 5865, bản quốc tế); sau 50 + 50 + 200 MP; trước 32MP; Wi‑Fi 7 (ghi "Wi-Fi 6; Wi-Fi 7"), BT 5.4, 5G.
- realme GT 7 Pro — https://www.realme.com/global/realme-gt-7-pro/specs: Snapdragon 8 Elite; 6.78" 8T LTPO 120Hz (không chữ OLED trong text); RAM 12/16GB; 256/512GB; pin 6500mAh typ (6310 min); sau 50MP IMX906 + 50MP periscope + 8MP UW; trước 16MP; 802.11be, BT 5.4, 5G.
- HONOR Magic7 Pro — honor.com global/vn specs: 404. CHƯA CÓ NGUỒN.
- Galaxy S25 Ultra (bổ sung) — Samsung Newsroom https://news.samsung.com/global/samsung-galaxy-s25-series-sets-the-standard-of-ai-phone-as-a-true-ai-companion (bảng thông số, nguyên văn): 6.9" QHD+ Dynamic AMOLED 2X, 1~120Hz; 5.000 mAh (typical; rated 4.855); 200MP wide + 50MP UW + 50MP tele 5x + 10MP tele 3x; trước 12MP; 5G, Wi‑Fi 7, BT 5.4.
- iPhone 16 Pro Max pin: CellphoneS https://cellphones.com.vn/iphone-16-pro-max.html bảng "Pin" = "Lên đến 33 giờ sử dụng" (không mAh); TGDĐ cũng "33 giờ". Sforum ghi 4.685 hoặc 4.676 mAh (bài viết, mâu thuẫn) → dùng "Hãng không công bố mAh".
- HONOR Magic7 Pro: honor.com global/uk spec tải giá trị bằng JS (nhãn trống); TGDĐ 404. CellphoneS https://cellphones.com.vn/dien-thoai-honor-magic-7-pro.html bảng nguyên văn: Snapdragon 8 Elite; 6.8 inches LTPO OLED, 1-120Hz; 16 GB / 1 TB; 5850 mAh; sau 50MP chính + 200MP tele + 50MP UW; trước 50MP; 5G; NFC. Trang không ghi phiên bản (quốc tế/TQ); bảng giá UAE chính hãng 12GB/512GB. Không có Wi‑Fi/BT.
- Seed mới chạy được (specsHarness): so sánh, pin trâu (realme 6500, vivo 6000, OPPO 5910), chụp ảnh, chơi game hiện thông số có nguồn. Hạn chế chưa sửa: "iPhone 15 pin bao nhiêu mAh?" offline chỉ liệt kê phiên bản/giá.

## Đánh giá Gemini thật 24/12 15:12–15:19 (bench-all-live-1798099974843.json)
- 122 trả lời + 2 từ chối 422; offline 89, gemini 27, fallback 6 (9 lần gọi quá 4 giây, 4 lần 429); tự động 41/42 (lượt 44 lỗi bộ chấm, giống 23/12).
- Trung vị hết: toàn bộ 77 ms (23/12: 58), Gemini 3.374 ms (4.048); P95 toàn bộ 5.156 (4.963), Gemini 6.620 (7.218).
- Đọc lại 122: 116 đúng; vấn đề: #5/#61 iPhone 15 xếp trên 16 Pro Max khi ưu tiên pin (không có mAh); #29 "rất nhiều mẫu Samsung"; #30 "nhiều dòng iPhone"; #13 suy đoán chất lượng quay, "góc rộng"; #55 fallback chỉ liệt kê mã giảm giá.
- 23/12 lỗi #94, #102 nay đúng.

## Nhận xét lần 7 (9.3/10) — nguồn pin iPhone 16 Pro Max (kiểm chứng 24/12)
- EPREL Fiche_2251149_EN.pdf (tải về, đọc trực tiếp): "1. Trademark APPLE", "2. Model identifier A3296", "10. Rated battery capacity (Crated[mAh]) 4 685", "Model placed on the Union market from 19/09/2024", nhà cung cấp Apple Distribution International Limited. Phiếu không ghi tên thương mại.
- support.apple.com/en-us/108044 và /vi-vn/108044: iPhone 16 Pro Max "A3296 (các quốc gia và vùng khác)" (cùng A3084, A3295, A3297).
- Trang EPREL screen/product/... là ứng dụng JS, tải về không có nội dung.
- Kết luận: dùng 4685 mAh là dung lượng định mức của model A3296; giữ ghi chú Apple công bố xem video tới 33 giờ.

## Đánh giá cuối trên commit c6c1982 (bench-all-live-1798127955521.json, 24/12 22:59–23:05 giờ VN)
- 122 trả lời + 2 từ chối 422; offline 89, gemini 30, fallback 3 (#14, #94, #97); 42/42 tự động.
- Gọi Gemini 63: 55×200, 1×429, 7 quá 4 giây; 3.5-flash-lite 56, flash-lite-latest 6, 3-flash-preview 1.
- Trung vị/P95 (nội suy tuyến tính): toàn bộ 43 / 4.553 ms; tại chỗ 38 / 91; Gemini 3.012 / 8.522; dự phòng 8.048 / 8.993. 92/122 dưới 1 s chữ đầu và 3 s xong.
- Chấm tay 3 tiêu chí: sai dữ liệu 0; chưa đủ ý #14 (dự phòng không chọn máy), #72 (không tra kho, không nói chưa có máy dưới 10 triệu), #102 (hỏi phường dù đơn 12 triệu đã miễn phí ship); nhận xét ngoài dữ liệu #13, #18, #28, #80. Đúng dữ liệu và đủ ý 119/122; đạt cả ba 115/122.
- Cùng thước đo cho lần giữa đợt: sai dữ liệu #13, #29, #30; chưa đủ ý #5, #61, #55; nhận xét ngoài dữ liệu #13, #14, #18, #28, #31, #34, #74, #80. Đúng dữ liệu và đủ ý 116/122; đạt cả ba 109/122.
- #43 cuối ghi "trên 10 triệu" thay "từ 10 triệu": chưa tính sai.
