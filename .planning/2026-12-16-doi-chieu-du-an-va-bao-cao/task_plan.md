# Task Plan: Đối chiếu dự án với báo cáo Word

## Goal
So sánh mã nguồn và dữ liệu hiện tại (main 46c4be8) với báo cáo `F:\CHUYENNGANH\BAO CAO\BAOCAOCHUYENNGANH_sua_1612.docx`, liệt kê chỗ khớp và chỗ lệch, rồi tổng kết dự án cho người dùng. Chỉ đọc, không sửa báo cáo hay code khi chưa được hỏi.

## Current Phase
Phase 5

## Next Step
Đã push 74acce5. Chờ người dùng: thư mục progress-report và thesis trên GitHub còn trống.

## Phases

### Phase 1: Trích chữ báo cáo
**Status:** complete

### Phase 2: Đối chiếu theo nhóm
**Status:** complete
- [x] Collection (Bảng 3.8 và các bảng cấu trúc) với backend/src/models
- [x] Công cụ chatbot (Bảng 3.14) với chatTools.js; model Gemini
- [x] API (Bảng 3.16, Phụ lục B) với backend/src/routes
- [x] Công nghệ, phiên bản (Bảng 3.15) với package.json, Dockerfile, CI
- [x] Quy tắc nghiệp vụ (giới hạn, hạn đổi trả, trả góp, cọc, cấu hình chatbot) với code
- [x] Giao diện (menu quản trị, trang khách) với frontend
- [x] Số kiểm thử, đánh giá chatbot, triển khai (Render) với repo
- [x] Tính năng có trong code mà báo cáo chưa nói

### Phase 3: Tổng kết cho người dùng
**Status:** complete

### Phase 4: Dọn file cũ, sửa báo cáo (người dùng yêu cầu 16/12)
**Status:** complete
- [x] Sao lưu _sua_1612.docx/.pdf vào scratchpad/backup
- [x] Chuyển vào Thùng rác: BAOCAOCHUYENNGANH.docx, _sua.docx, _sua_1012.docx, _sua_1012_v2.docx, _sua_1112.docx, sontrungnguyen-da23tta-bao-cao-do-an-chuyen-nganh.docx
- [x] Vẽ lại Hình 3.1 thành docs/diagrams/drawio/kien-truc.drawio (model flash-lite, 9 công cụ, thêm Render + Atlas)
- [x] Chụp lại Hình 4.7 (mock) với câu gợi ý mới
- [x] Chụp lại thêm Hình 4.13 (mock, 17/12): ảnh cũ còn câu gợi ý cũ, chưa có khung Kho câu trả lời
- [x] Sửa chữ/bảng theo 9 điểm lệch, ghi đè _sua_1612.docx, Word cập nhật trường, xuất PDF, xem trang

### Phase 5: Kiểm tra, hỏi commit sơ đồ mới
**Status:** complete
- [x] check.py, check_docx, xem trang PDF (133 trang)
- [x] Người dùng cho commit và push sơ đồ (18a70fa, CI xanh)

### Phase 6: Sửa báo cáo theo quy định của trường và giao dịch SePay thật (người dùng yêu cầu 17/12)
**Status:** complete
- [x] Đọc đủ bốn tệp quy định, ghi vào findings.md
- [x] Bìa theo mẫu, đoạn cách 6/6 pt, lề phải 1,5 cm, nội dung còn 98 trang, bỏ 5 chữ viết tắt ít dùng, rút gọn mục 5.1
- [x] Ghi ba giao dịch ngân hàng thật; tiền cọc vẫn ghi là mới kiểm thử mô phỏng
- [x] Word cập nhật mục lục, xuất PDF (128 trang), xem từng trang

### Phase 7: Bìa, trích dẫn IEEE tự động, bỏ phần nhắc dự án trước (người dùng yêu cầu 17/12 tối)
**Status:** complete
- [x] Khối Sinh viên/Lớp/MSSV/GVHD ở bìa lùi về trái 1 cm như tệp mẫu; lề phải 1,5 cm giữ nguyên
- [x] 50 trích dẫn và 29 nguồn chuyển sang công cụ References của Word, kiểu IEEE, số theo thứ tự xuất hiện (người dùng chọn)
- [x] Báo cáo không nhắc dự án trước (người dùng chọn); chú giải Hình 3.1, 3.2 đổi
- [x] README, docs, design.md, deployment.md, 3 poster sửa chữ; xóa 18 tệp tài liệu cũ trong docs/ (người dùng chọn, còn trong lịch sử git)

## Decisions Made
| Người dùng chốt 16/12: xóa cả 6 bản cũ (Thùng rác); kho câu trả lời thêm vào bảng, chữ, API, không vẽ ERD; Postman đổi thành Swagger UI; vẽ lại Hình 3.1 (thêm Render, Atlas) và chụp lại Hình 4.7 | Trả lời AskUserQuestion |
| Decision | Rationale |
|---|---|

| Lề phải 1,5 cm (tệp 0_ ghi rõ) thay vì 2,0 cm (tệp mẫu) | Đúng câu chữ quy định, khớp tab chân trang và mục lục 16,5 cm, và giữ nội dung dưới 100 trang |
| Không tách phần MỞ ĐẦU riêng | Mẫu 2_ và HD cho chuyên ngành không có; nội dung nằm ở mục 1.1–1.4 |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Chrome headless thoát mã 21 với hồ sơ cũ/đường dẫn tương đối | 3 | Dùng hồ sơ mới với đường dẫn tuyệt đối (chrome-prof4) |
| Bảng 4.7 để lại hai trang gần trống (có từ bản cũ) vì mọi hàng giữ liền nhau | 1 | Bỏ keepNext ở các hàng thân của Bảng 3.14, 4.4, 4.7, 4.8 |
| Word COM treo khi mở tệp của trường (có dấu tải từ internet) | 1 | Đọc .doc bằng antiword, .docx bằng python-docx; dựng PDF từ bản sao đã Unblock-File |
