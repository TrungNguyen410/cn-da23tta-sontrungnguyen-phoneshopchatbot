# Findings

## Kết quả test 23/12 (61 câu mới, dữ liệu gốc trong scratchpad của phiên)
- Bật Gemini: 53 đúng / 2 một phần / 6 sai. Không liên quan 14/14 từ chối đúng.
- Sai: #6 RAM 16GB rẻ nhất (realme 11.499.000đ bị loại), #8 "do" → đỏ, #30 Apple Watch không tra kho,
  #38 so sánh tên có 512GB, #57 "giá 1 triệu" thành ngân sách → "chưa có iPhone 16 Pro Max" + nút đặt, #59 giá 33.990.000đ không tra kho.
- 429 theo phút (thử lại sau vài phút: cả 3 model 200) nhưng code khóa 10 phút.
- Dự phòng: 20/61 lượt có nút đặt hàng sai, 11/20 câu không liên quan ra danh sách điện thoại.

## Nguyên nhân trong code
- parseBudget: số tiền trần → 100–110%; "giá 1 triệu" → 1–1,1tr; "ngân sách 22 triệu" → 22–24,2tr. searchArgs (chatService.js ~262) ép khoảng giá này lên lệnh tìm của Gemini.
- search_products: từ khóa khớp tên nhưng ngoài giá → keywordMatched=false → orderRequest.
- compare_products: findProductsByName yêu cầu mọi từ có trong tên → "512GB" làm hỏng.
- ramGb(product.ram) lấy số đầu tiên của "12GB / 16GB".
- chatPhone colorOf: `(?:mau |ban |titan |^)(...|do)` → "do you have".
- geminiProvider QUOTA_COOLDOWN_MS = 10 phút cho mọi 429; chi tiết lỗi chỉ giữ 300 ký tự.
- answerOffline: looksLikeShopping quá rộng (SHOPPING_WORDS có 'may' = máy/mấy, 'gia', 'goi y', chữ số); từ khóa rác → requestedPhone("Điện thoại <rác>").
- ChatWidget xử lý sự kiện 'reset' (xóa nội dung đang stream) — dùng được cho thử lại.
- MAX_TOOL_STEPS = 4.
