# Findings — sửa lỗi chatbot đợt 2 (nhận xét 23/12/2026)

Tái hiện bằng scratchpad reviewHarness.cjs (Gemini tắt), kết quả review-before.txt: cả 5 lỗi đều tái hiện.

## Lỗi 1 — so sánh theo phiên bản
- chatService answerOffline nhánh so sánh: `describe` dùng priceText(item) = giá thấp nhất của máy, item.storage = "256GB / 512GB / 1TB".
- compare_products bỏ trùng theo product id → "iPhone 16 Pro Max 256GB và iPhone 16 Pro Max 512GB" ra "Hai tên này cùng chỉ".
- "bản 256GB và 512GB của iPhone 16 Pro Max" tách thành ["bản 256GB", "512GB của iPhone 16 Pro Max"] → báo không bán + nút đặt hàng.
- Dữ liệu: iPhone 16 Pro Max 512GB có 2 giá (37.990.000 ba màu, 38.990.000 Sa Mạc); S25 Ultra 512GB 25.990.000.

## Lỗi 2 — loại hãng
- EXCLUSION (chatService) chỉ nhận "không thích|lấy|chọn|muốn|mua|dùng" đứng ngay trước tên hãng. "không muốn mua Xiaomi", "bỏ Xiaomi ra", "đừng lấy Samsung", "không xài iPhone", "Xiaomi thì thôi" đều thành chọn hãng đó.
- Từ thừa lọt vào keyword ("bo", "nhung lay", "xai") → nút đặt hàng rác.

## Lỗi 3 — ngân sách theo phiên bản
- search_products lọc giá theo product.price (giá bản rẻ nhất). "512gb" khớp trường storage dạng chuỗi "256GB / 512GB / 1TB".
- Base query priceFilter dùng product.price; với bản cụ thể minPrice phải lọc trong JS.

## Lỗi 4 — câu nhiều ý
- directAnswer: chính sách (trả góp, giờ mở cửa) → trả lời nội bộ; answerOffline gặp POLICY_WORDS/STORE_HELP thì trả bài chính sách, bỏ phần hỏi máy.

## Lỗi 5 — cách nói
- "iPhone 15 128GB hồng": colorOf sau tên máy chỉ nhận màu đứng ngay sau tên, có dung lượng chen giữa thì mất màu.
- "Còn hồng không?" (hỏi tiếp): COLOR cần tiền tố mau/ban/titan hoặc đầu câu → không nhận → decline.
- "Màu đen còn mấy máy?": describePhone không in số lượng; productSummary.variants không có stock.
- "hông" (= không, giọng Nam) và "hồng" (màu) cùng thành "hong" sau khi bỏ dấu.
