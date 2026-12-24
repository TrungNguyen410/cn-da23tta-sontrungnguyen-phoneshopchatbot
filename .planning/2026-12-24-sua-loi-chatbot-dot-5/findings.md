# Findings — đợt 5

- Nguyên nhân L1: COLOR có (?! ?\d) (thêm đợt 4 để "đến 20 triệu" không thành màu đen) nên "màu hồng 128GB" mất màu.
- L2: "vay" thành từ khóa → onlyBudget sai; không có PHONE_CONTEXT → bị từ chối.
- L3: phoneQuestion bỏ qua câu có "hay"; search chỉ trả giá thấp nhất. "So sánh A 256GB và 512GB" đã đúng qua compare_products.
- L4: phoneQuestion bỏ màu cũ khi có dung lượng mới.
- L5: narrowToVersion bỏ qua kiểm tra màu với máy không có phiên bản.
- Shop ở đâu: "shop o dau vay" → chỉ còn "dau" → trùng "30 ngày đầu" (bảo hành) và "bắt đầu bằng YC" (đặt theo yêu cầu); thứ tự tùy lần chạy vì updatedAt trùng.
- Thông số 9 máy: seed.js sinh tự động (chip 'Flagship 8-core chipset', màn hình 6.3+0.1*i, pin 4500+120*i, camera 48+4*i MP). Kho thật (Docker, Atlas) có ~75 điện thoại người dùng nhập từ nguồn (CellphoneS, TGDĐ).
