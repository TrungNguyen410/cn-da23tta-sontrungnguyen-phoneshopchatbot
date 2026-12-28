# Progress

## 23/12/2026
- Script: scratchpad/cs/sua_bao_cao.py (goc.docx -> sua.docx), Word cập nhật trường và xuất PDF bằng scripts/export_pdf.ps1 (PID 1656, 7936, đã đóng).
- Kết quả: F:/CHUYENNGANH/BAO CAO/PhoneShopAI_ChinhSua.docx (135 trang, 29 bảng, 62 ảnh), PhoneShopAI_ChinhSua.pdf (mới), bản gốc lưu PhoneShopAI_ChinhSua_ban-truoc-sua.docx.
- Máy quét: C9 18->0, D1 1->0; còn F13/F10 (trích dẫn và tham chiếu gõ tay, quy ước sẵn của tệp), F4/F7 bảng cũ, R7 ở Tóm tắt (câu ghi ngày hai lần đánh giá, giữ có chủ ý).
- Xem trang PDF 97–106 (mục 4.5, chương 5, tài liệu tham khảo), mục lục, danh mục bảng, tóm tắt: đạt.

## Vòng 2 (23–24/12/2026, không sửa chương 4)
- Lưu result-2026-12-23-gemini.json, result-2026-12-23-offline.json vào docs/chatbot-evaluation (chưa commit).
- Tra tài liệu chính thức Gemini, OpenAI, Claude (ghi ở findings.md).
- scratchpad/cs/sua_vong2.py: v2_goc.docx -> v2_sua.docx. Chương 4 giống từng byte (233 phần tử). Danh mục 43 nguồn, thứ tự trích lần đầu đúng trừ [42],[43] (có từ trước).
- check_docx: không thêm cảnh báo văn phong; Bảng 2.2 hết F7 sau khi rút gọn ô; F4 tiêu đề bảng mới căn trái như bảng chương 4, 5.1.
- Lỗi: find() khớp dòng mục lục trước -> bỏ qua style toc; align_table đổi hàng tiêu đề bảng cũ -> giữ nguyên hàng tiêu đề.
- Word xuất PDF 140 trang (vòng 1: 135). Chương 1–5 hết ở trang 107. check_docx --pdf: không có liên kết hỏng.
- Đã xem trang 15–16 (2.3.9, Bảng 2.2), xiii–xiv (danh mục bảng), xviii–xix (Tóm tắt), 105–110 (chương 5, danh mục), 116 (C.1), 118–119 (Phụ lục D).
- Lưu bản vòng 1: BAO CAO/PhoneShopAI_ChinhSua_vong1.docx/.pdf; ghi bản vòng 2 vào PhoneShopAI_ChinhSua.docx/.pdf (sha 4CC445408E657F99).

## Vòng 3 (24/12/2026, nhận xét thứ ba; được sửa chương 4)
- Quyết định của người dùng: sửa chương 4 (số liệu + từ ngữ); thêm đoạn kết lý do chọn Gemini (kỹ thuật đủ + có mức miễn phí); commit 4 tệp (đã có sẵn ở 81fe5af nên không commit); thêm dữ liệu gửi Gemini vào 5.3, 5.4.
- scratchpad/cs/sua_vong3.py: v3_goc.docx (= bản vòng 2 đã lưu bằng Word) -> v3_sua.docx. Thứ tự trích dẫn nay 1..43.
- Word xuất PDF 140 trang; Tóm tắt còn 1 trang (xviii); chương 1–5 hết trang 108 (danh mục tài liệu trang 109).
- Lưu bản vòng 2: BAO CAO/PhoneShopAI_ChinhSua_vong2.docx/.pdf; bản vòng 3 ghi vào PhoneShopAI_ChinhSua.docx/.pdf (sha 2928960BA3C5E71C).

## Vòng 4 (24/12/2026 chiều, nhận xét thứ tư)
- Kiểm lại: câu 18, 30 đúng như nhận xét; thêm câu 14, 16 (nút đặt máy tên sai). result-2026-12-23-offline.json = bench-standard.json (08:00). Bằng chứng phiên bản chỉ gián tiếp (mtime >= 08:11).
- Người dùng chọn: ghi đủ 4 câu; viết thận trọng phiên bản ở 4.5.2, 4.5.3, PL C, PL D; không chạy lại, thêm đoạn 5.4.
- scratchpad/cs/sua_vong4.py: v4_goc.docx -> v4_sua.docx. check_docx: chỉ thêm B10 "3-4 ngày" (trích nguyên văn chatbot). --pdf: không lỗi liên kết.
- Word xuất PDF 141 trang; Tóm tắt 1 trang (xviii); chương 1–5 hết trang 109 (danh mục tài liệu 110). Đã xem trang xviii, 98–101, 103–106, 108–109, 120–121.
- Lưu bản vòng 3: BAO CAO/PhoneShopAI_ChinhSua_vong3.docx/.pdf; bản vòng 4 ghi vào PhoneShopAI_ChinhSua.docx/.pdf (sha 9008ABC23738C9C1).

## Vòng 5 (24/12/2026, nhận xét thứ năm, 3 chỗ chỉnh nhẹ)
- sua_vong5.py: 4.5.1 câu đầu (chạy cục bộ, CI trên 74acce5 cùng kết quả); câu 30 "kết quả mong đợi là miễn phí khi xác định được tọa độ"; 5.4 câu đầu. Giữ "công cụ tìm máy" (thống nhất với 5.3, 5.4).
- 141 trang, Tóm tắt 1 trang, danh mục tài liệu trang 110. Bản vòng 4 lưu _vong4.
