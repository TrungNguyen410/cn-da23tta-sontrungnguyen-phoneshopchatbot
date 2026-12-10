# Progress

- 09/12: push c1d53c3..e2e7f90 lên main; bắt đầu rà soát.
- 09/12: rà soát xong 4 phần, findings trong .planning/2026-12-09-ra-soat-toan-bo/findings.md
- 10/12: Word xong → BAO CAO/BAOCAOCHUYENNGANH_sua_1012.docx + .pdf (113 trang): 9 công cụ, CB-14/15, F06, CI 09/12 720 test, coverage 10/12, lần 5 42/42, phụ lục C 42 câu, hình 3.5/3.9 mới, chỉnh độ rộng bảng; [F7] còn ~50 ô (đa số bảng API, phụ lục) không sửa hết.
- 10/12: poster-v4.html + PhoneShopAI-poster-60x90-v4-bleed3mm.pdf (606×906 mm): logo trường từ 2_MAU BAO CAO_2026.docx, QR repo (đã giải mã lại đúng URL), 9 công cụ, khối 'đơn và phí giao' lấp chỗ trống, hàng biểu đồ bộ 42 câu, 414/306 test. v3 giữ nguyên.
- 10/12: Jira SCRUM-19, SCRUM-62 → Done. SCRUM-58 (poster) để mở tới khi in/nộp.
- 10/12: Word: chỉnh lại độ rộng bảng theo đúng thước đo của check_docx (bắt đầu từ độ rộng gốc), ghép hai chữ cuối ô bằng dấu cách không ngắt; còn lại các ô đường dẫn API dài. Poster: chụp lại ảnh chọn chuyển khoản ~305 dpi (img/payment-hi.png) từ bản mock cổng 5180.
- 10/12: commit 3626ac6 push main, CI 48464266499 xanh (backend, frontend, Docker). SCRUM-58 (poster) chưa chuyển Done: thao tác bị chặn, chờ người dùng.
- 10/12: chạy lại 42 câu với Gemini (backend tạm cổng 5055, MongoDB trong RAM): Gemini trả lời 9 câu đầu (đạt 8; câu 8 "Điện thoại 25 triệu" Gemini hiểu là quanh 25 triệu, tiêu chí đòi 25–27,5 triệu), từ câu 10 lỗi 429 GenerateRequestsPerDayPerProjectPerModel-FreeTier (20/ngày) → 33 câu dự phòng, đạt 33. Khóa API trong backend/.env đang ở gói miễn phí theo Google. File docs/chatbot-evaluation/result-2026-12-10-gemini.json chưa commit.
