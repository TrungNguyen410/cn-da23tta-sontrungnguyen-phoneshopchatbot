# Findings: sửa lỗi chatbot đợt 3

Tái hiện bằng scratchpad review3Harness.cjs (Gemini tắt), review3-before.txt.

| Lỗi | Nguyên nhân | Sửa |
|---|---|---|
| 1 Giá máy hết hàng + tồn máy còn hàng | narrowToVersion lấy giá thấp nhất mọi bản khớp, cộng tồn mọi bản; ngân sách không lọc phiên bản | narrowToVersion(product, wanted, budget): chỉ bản trong ngân sách; giá = bản rẻ nhất còn hàng; tồn = các bản đó; soldOutVersions nêu bản còn hàng ngoài mức |
| 2 Loại nhiều hãng | EXCLUSION chỉ xét hãng ngay sau từ phủ định; "Trừ X với Y" bị COMPARE_ASK bắt | brandPreferences đọc danh sách hãng (và, với, hay, dấu phẩy) sau phủ định và trước "thì thôi"; "Y thì được" vẫn là hãng muốn; không so sánh khi câu loại hãng mà không có "so sánh" |
| 3 "1 TB" | extractKeyword bỏ chữ số đứng riêng | joinUnits ("1 TB" → "1tb", "12/256" → "12gb 256gb") trong chatPhone.clean và normalized của chatService |
| 4 Quên màu / phiên bản | versus chỉ lấy storage; recentPhones chỉ đọc get_product_details | versus thêm RAM + màu; recentPhones lấy phiên bản từ tham số search_products khi chỉ có một máy |
| 5 iPhone 16 → 16 Pro Max; RAM | findProductsByName khớp tiền tố; wantedVersion không có RAM | otherModel (hạng máy pro/max/ultra/plus/mini/fe/lite/neo/edge); similar; RAM trong wantedVersion/fitsVersion/nhãn "12GB/256GB" |
| 6 Câu hỏi tiếp + câu cửa hàng | splitIntents không coi "Còn màu đen không" là phần hỏi máy | splitIntents(text, history) dùng phoneQuestion |
| 7 Thẻ sai giá | thẻ get_product_details không theo phiên bản; Gemini gọi không kèm phiên bản; bộ nhớ đệm lấy thẻ mới | thẻ get_product_details theo askedVersion; cardsForVersion trong answerWithGemini và answerFromStore |
