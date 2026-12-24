# Findings — sửa lỗi chatbot đợt 4

## Nguyên nhân từng lỗi (đọc code 24/12)
- Lỗi 1 (so sánh 2 máy đầu mất 1TB): chatPhone.js phoneQuestion trả `compare: phones.map(p => p.name)`, bỏ phiên bản. Thẻ không mang phiên bản nên lịch sử không biết bản nào đã gợi ý.
- Lỗi 2 (tăng ngân sách quên 1TB / màu hồng): ChatSession.context chỉ có minPrice, maxPrice, brand, need, excludedBrands, minRam. Câu "Tăng lên 36 triệu thì có thêm máy nào?" còn sót từ "them" làm keyword → nút "Điện thoại thêm".
- Lỗi 3 (RAM 16GB, 12–13 triệu → realme 12GB): `matches` dùng maxRamGb(product) trên mọi phiên bản; narrowToVersion lọc theo ngân sách nhưng không lọc RAM.
- Lỗi 4 (bỏ chữ "màu" sai tồn kho): đường offline tách keyword (extractKeyword) làm rơi từ màu ("hong" có thể là stopword "hông", "mac" là PREMIUM_WORDS = mắc). Phiên bản chỉ được đọc lại từ keyword trong search_products.
- Lỗi 5 (S25 → S25 Ultra): search_products/findByName không dùng otherModel (chỉ details/compare dùng).
- Lỗi 6 (Gemini/cache, hỏi tiếp mất bản): cardsForVersion sửa giá thẻ nhưng không ghi phiên bản; recentPhones lấy args get_product_details (không có storage).
- Lỗi 7 (vàng/tiết kiệm): "tiết kiệm" là CHEAP_WORDS → sortBy, nên `unmatched` sai; orderRequest tạo từ mọi keyword không khớp.

## Hướng sửa chung
- chatPhone.js giữ bộ đọc phiên bản (versionOf) và bộ lọc (fitsVersion, thêm minRam) dùng chung cho chatTools và describePhone.
- Thẻ sản phẩm: `version {storage,color,ram}` + `versionLabel`; recentPhones đọc từ thẻ.
- Session context thêm keyword + storage/color/ram; chỉ dùng lại khi câu mới chỉ đổi ngân sách.
