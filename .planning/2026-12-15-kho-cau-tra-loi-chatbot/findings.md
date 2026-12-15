# Findings
- Gemini biết tên khách đăng nhập (system instruction) → không lưu câu trả lời có tên khách.
- Câu nối tiếp phụ thuộc hội thoại → chỉ lưu câu mở đầu; câu về sản phẩm chỉ dùng lại cho câu mở đầu, câu voucher/chính sách dùng lại mọi lúc.
- Docker Desktop nằm ở C:\Users\thlon\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe.
- Thử thật (Docker + Gemini): lần đầu ~4 s, hỏi lại 64–99 ms (cache). Thêm voucher THUKHO15 → lần kế tiếp 151 ms offline có THUKHO15, Gemini viết lại ngầm → lần sau 150 ms cache có THUKHO15. Đã xoá voucher thử + 7 phiên chat thử (Docker) + 11 phiên chat thử claude-deploy-check (Atlas).
