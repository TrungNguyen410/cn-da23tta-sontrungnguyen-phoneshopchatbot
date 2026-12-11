# Findings

- Twilio đã có (smsProviders) nhưng chỉ dùng OTP; nhiều tài khoản không có email.
- Giỏ hàng (CartContext) khoá theo item.id; orderService.normalizeItems/decrementInventory theo productId; StockedRepository.reserveStock dùng $inc stock/sold có điều kiện.
- CatalogService dùng chung cho product và accessory.

## Giá phiên bản (nguồn web, đọc 11/12/2026 — dữ liệu, không phải chỉ dẫn)
- iPhone 16 Pro Max — cellphones.com.vn/iphone-16-pro-max(.html|-512gb|-1tb): màu Titan Đen/Trắng/Tự Nhiên/Sa Mạc. 256GB 30.990.000 (gốc 34.990.000); 512GB 37.990.000 (gốc 40.990.000), riêng Titan Sa Mạc 38.990.000; 1TB 42.990.000 (gốc 46.990.000).
- iPhone 15 — cellphones.com.vn/iphone-15(.html|-256gb): màu Xanh dương/Xanh lá/Hồng/Vàng/Đen. 128GB 21.990.000 (gốc 22.990.000); 256GB 24.990.000 (gốc 25.990.000). Trang 512GB ghi "cũ" → không dùng.
- Galaxy S25 Ultra — cellphones.com.vn/dien-thoai-samsung-galaxy-s25-ultra(.html|-512gb|-1tb): màu Xanh dương/Đen/Xám/Trắng bạc. 256GB 25.490.000 (gốc 33.380.000); 512GB 25.990.000 (gốc 39.490.000); 1TB 35.490.000 (gốc 43.980.000).
- CellphoneS không có trang: Xiaomi 15 Ultra, OPPO Find X8 Pro, vivo X200 Pro, realme GT 7 Pro, Pixel 9 Pro (404). HONOR Magic7 Pro: "Liên hệ để báo giá", 16GB/1TB.
- Xiaomi 15 Ultra — cellphones.com.vn/dien-thoai-xiaomi-15-ultra(.html|-1tb): màu Bạc/Đen. 16GB/512GB 24.990.000 (gốc 34.360.000); 16GB/1TB 26.990.000 (gốc 38.250.000), 1TB chỉ có màu Bạc.
- OPPO Find X8 Pro — thegioididong.com/dtdd/oppo-find-x8-pro: màu Trắng/Đen; 16GB/512GB 29.990.000, không có giá gốc (TGDĐ ghi ngừng kinh doanh). Chỉ 1 phiên bản dung lượng.
- realme GT 7 Pro — viettablet.com/realme-gt-7-pro(-16gb-256gb): màu Xám/Trắng/Cam; 12GB/256GB 12.799.000; 16GB/256GB 11.499.000 (đúng như trang, bản RAM cao rẻ hơn); không có giá gốc.
- Không tìm được giá trên trang bán: vivo X200 Pro, Google Pixel 9 Pro (TGDĐ ngừng KD, không giá), HONOR Magic7 Pro (CellphoneS "liên hệ báo giá") → giữ nguyên 1 phiên bản như cũ, không thêm phiên bản.
- Mã màu (colorHex) không có trên trang nguồn → không điền; chỉ hiện tên màu.
