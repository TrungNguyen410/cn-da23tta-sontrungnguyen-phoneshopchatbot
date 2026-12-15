# Progress

## 14/12/2026
- Kiểm tra web deploy: 2 địa chỉ dự kiến chưa có dịch vụ; chờ người dùng gửi địa chỉ thật.
- (Ngoài kế hoạch deploy) Chatbot: câu gợi ý trả lời ngay bằng chế độ kho kiến thức (dưới 1 s trên dữ liệu Atlas), chỉ chuyển Gemini khi kho kiến thức không trả lời được; test BE 486/486. Câu gợi ý mặc định "So sánh iPhone 16 Pro Max và Galaxy S25 Ultra" nói tới máy cửa hàng không bán.
- 14/12 tối: web https://phoneshopai.onrender.com và API https://phoneshopai-api.onrender.com chạy (health 200, 75 điện thoại + 75 phụ kiện, danh mục có dấu, CORS đúng origin, robots/sitemap dùng URL Render, Swagger 200). Chrome: trang chủ, danh sách, chi tiết sản phẩm, admin tổng quan (150 SP, 20 đơn, 10 khách) không lỗi console; chatbot Gemini trả lời được. Backend chưa tự deploy commit 623f30f sau 8 phút (câu gợi ý còn qua Gemini 10–22 s) → nhờ người dùng bấm Manual Deploy.
- Sau Manual Deploy: 4 câu gợi ý trên API Render trả lời offline 36–144 ms (tổng 0,5–0,7 s kể cả mạng), trước 10–26 s. Lần đo bằng curl Git Bash hỏng dấu tiếng Việt nên ra fallback 25 s; đo lại bằng Node fetch UTF-8. SCRUM-51 → Done.
