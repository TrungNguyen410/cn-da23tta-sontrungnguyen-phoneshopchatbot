# Sửa PhoneShopAI_ChinhSua.docx theo nhận xét (23/12/2026)

## Goal
Sửa tệp F:/CHUYENNGANH/BAO CAO/PhoneShopAI_ChinhSua.docx theo bản nhận xét người dùng dán vào, chỉ dùng số liệu có trong dự án; giữ bản gốc làm bản sao; báo rõ từng chỗ đã sửa.

## Next Step
Hoàn tất vòng 3. Chờ người dùng đọc lại bản mới và nhận xét tiếp (nếu có).

### Phase 1: Đọc tệp, đối chiếu số liệu
**Status:** complete

### Phase 2: Sửa lỗi mất dấu toàn bài
**Status:** complete

### Phase 3: Thêm mục 4.5 kết quả kiểm thử và đánh giá chatbot (11/12, 23/12, 122 lượt), phân tích Gemini và bộ luật
**Status:** complete

### Phase 4: Chương 5 (viết lại 5.1, Bảng 5.1 mục tiêu – kết quả – bằng chứng, hạn chế), Tóm tắt, 1.3, 1.5.3, 3.4.4, Phụ lục D
**Status:** complete

### Phase 5: Tài liệu tham khảo, thuật ngữ, máy quét
**Status:** complete

### Phase 6: Word cập nhật trường, xuất PDF, xem trang, ghi đè tệp gốc (giữ bản sao), báo cáo
**Status:** complete

## Vòng 2 (nhận xét thứ hai, 23/12 tối) — KHÔNG sửa chương 4 (người dùng yêu cầu)
### Phase 7: Lưu result-2026-12-23-gemini.json vào docs/chatbot-evaluation (tệp mới, không commit)
**Status:** complete
### Phase 8: Mục 2.3.9 Cơ sở lựa chọn Gemini (bảng đối chiếu theo tài liệu chính thức), nguồn mới chèn sau [24], dời [25]–[29]
**Status:** complete
### Phase 9: SePay thật: Bảng D.1 ở Phụ lục D + Bảng 5.1, 5.4 (nguồn: BAOCAOCHUYENNGANH.docx, đã đối chiếu Atlas 17/12)
**Status:** complete
### Phase 10: Viết lại 5.2 (4 đóng góp); sửa Tóm tắt, 5.1 cho chặt (12 lượt có câu lặp, 512GB cả hai sai); văn phong ngoài chương 4; Phụ lục D dẫn tệp minh chứng
**Status:** complete
### Phase 11: Căn trái ô bảng cũ (ch1–3, B.1, C.1), cột số ở C.1 căn giữa
**Status:** complete
### Phase 12: Word cập nhật trường, PDF, xem trang, ghi đè (giữ bản vòng 1), báo cáo
**Status:** complete

## Decisions
- Đợt 122 lượt (07:57–08:03) và lần chạy 42 câu của tôi (08:01–08:06) chạy trên mã 74acce5 (phiên khác sửa mã từ 08:11) → dùng được.
- Đợt 80 lượt "kiem-thu-ngoai-chu-de-va-ton-kho" (09:02) chạy trên mã đã sửa chưa commit → không đưa vào báo cáo.
- Giữ quy ước của tệp: số chương/mục/bảng gõ tay, chú thích bảng PSTab (nghiêng), hình PSFig, bảng viền 666666 cỡ 12.

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| para_replace "[Online]. http" kéo chữ "http" ra khỏi hyperlink | 1 | Chỉ thay "[Online]. " |
| Ô bảng mới căn đều, giãn chữ | 1 | Thêm jc left cho ô bảng mới |


## Vòng 3 (24/12/2026, nhận xét thứ ba). Người dùng cho phép sửa chương 4 (số liệu + từ ngữ); lý do chọn Gemini = kỹ thuật đủ + có mức miễn phí; commit 4 tệp lên main và push; thêm dữ liệu gửi Gemini vào 5.3, 5.4
### Phase 13: Commit result-2026-12-23-gemini/offline.json, bench-live.json, bench-offline.json lên main, push (chỉ 4 tệp)
**Status:** complete (không cần: phiên khác đã đưa cả 4 tệp vào commit 81fe5af, đã có trên origin/main)
### Phase 14: sua_vong3.py: Bảng 2.2 điều kiện 272.000 token; đoạn kết 2.3.9; Tóm tắt gọn; Jest/Vitest sang 3.6.6; 5.3 + 5.4 dữ liệu gửi Gemini; Phụ lục D liên kết commit
**Status:** complete
### Phase 15: Chương 4: 4.5.3, 4.5.4 theo cách chia 6/4/1/1; thay từ khẩu ngữ còn sót trong chương 4
**Status:** complete
### Phase 16: Máy quét, Word xuất PDF, xem trang, lưu bản _vong2, ghi đè, báo cáo
**Status:** complete


## Errors Encountered (vòng 3)
| Error | Attempt | Resolution |
|-------|---------|------------|
| find4 không thấy đoạn sau khi đoạn đã bị sửa (TXT chụp từ tệp gốc) | 1 | Tìm bằng chữ gốc |
| Word "Command failed" ở lượt cập nhật mục lục thứ hai | 1–2 | export_pdf_dbg.ps1 cập nhật từng mục lục bằng Item(k) kèm try/catch; chạy lại thì cả 3 mục lục đạt |

## Vòng 4 (24/12/2026, nhận xét thứ tư). Người dùng chọn: ghi đủ 4 câu đạt tiêu chí mà sai (14, 16, 18, 30) vào 4.5.2, ghi rõ 42/42 là theo tiêu chí tự động; viết thận trọng về phiên bản ở 4.5.2, 4.5.3, Phụ lục C, D; không chạy lại, thêm câu vào 5.4 về 81fe5af chưa đánh giá lại
### Phase 17: sua_vong4.py (v4_goc = bản vòng 3) — đoạn mới 4.5.2; 42/42 ở Tóm tắt, 4.5.4, 5.1, Bảng 4.2, Bảng 5.1; phiên bản ở 4.5.2, 4.5.3, PL C, PL D; đoạn 5.4
**Status:** complete
### Phase 18: Máy quét, Word xuất PDF, xem trang, lưu bản _vong3, ghi đè, báo cáo
**Status:** complete

## Next Step
Hoàn tất vòng 4; chờ nhận xét tiếp. Nếu đánh giá lại chatbot thì chạy trên commit đã ổn định (sau đợt 4, 5 của phiên khác), ghi mã commit.

## Errors Encountered (vòng 4)
| Error | Attempt | Resolution |
|-------|---------|------------|
| Tóm tắt tràn sang trang xix (thêm ~2 dòng) | 1 | Viết gọn: bỏ vế "hai trường hợp của Gemini thiếu cụm từ" khỏi Tóm tắt (vẫn có ở 4.5.2, 4.5.4) |

## Vòng 5 (24/12): 3 chỗ chỉnh nhẹ theo nhận xét thứ năm
**Status:** complete
