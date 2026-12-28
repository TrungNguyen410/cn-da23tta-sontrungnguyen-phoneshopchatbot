# Progress Log

## Session: 2026-12-16

### Current Status
- **Phase:** 1 - Requirements & Discovery
- **Started:** 2026-12-16

### Actions Taken
-

### Test Results
| Test | Expected | Actual | Status |
|------|----------|--------|--------|

### Errors
| Error | Resolution |
|-------|------------|

## 17/12/2026
- Sửa BAOCAOCHUYENNGANH_sua_1612.docx/.pdf (ngoài repo, 133 trang) theo 9 điểm lệch: Render + Atlas, kho câu trả lời (chatanswers), mô hình gemini-3.5-flash-lite, giới hạn 8/15/25 giây, minRam, câu gợi ý mới, tặng voucher, Phụ lục B, Swagger UI. Sửa thêm Bảng 3.4 (dòng Hiệu năng còn ghi 40 giây).
- Hình 3.1 vẽ lại (kien-truc.drawio), Hình 4.7 và 4.13 chụp lại ở chế độ dữ liệu mẫu.
- Kiểm tra web thật qua API công khai: 75 điện thoại, 75 phụ kiện; hai phụ kiện đang để giá 2.000đ.
- Giữ nguyên số liệu đánh giá chatbot cũ, ghi rõ là đo trước khi đổi mô hình; bộ 42 câu chưa chạy lại với flash-lite.

## 17/12/2026 (tối): quy định của trường và SePay
- Đọc bốn tệp quy định, sửa BAOCAOCHUYENNGANH_sua_1612.docx/.pdf tại chỗ bằng scratchpad/edit_1712.py (bản trước: scratchpad/backup/..._v2_1712).
- Nội dung Chương 1–5: 102 → 98 trang; cả tệp 133 → 128 trang.

## 17/12/2026 (khuya): bìa, trích dẫn tự động, bỏ phần nhắc dự án trước
- Báo cáo sửa tại chỗ bằng scratchpad/edit_1712b.py (nguồn trích dẫn: sources.py); bản trước: scratchpad/backup/..._v3_1712. Vẫn 128 trang, Chương 1–5 98 trang.
- Đối chiếu 50/50 trích dẫn đúng nguồn cũ.
- Repo: đã push 74acce5 (18/12). Gỡ style "Caption TechPhone" không dùng khỏi tệp Word.

## 18/12/2026: viết lại phần Tóm tắt đồ án
- Theo HD BAO CAO_2026 CN.docx và 0_MOT_SO_QUY_DINH_CHUNG 2026.doc (vấn đề nghiên cứu, hướng tiếp cận, cách giải quyết, kết quả; ít nhất 1 trang), xếp theo cấu trúc tóm tắt của môn Phương pháp nghiên cứu khoa học: vấn đề → mục tiêu → phương pháp → hướng tiếp cận và giải pháp → kết quả → kết luận, hạn chế, hướng phát triển → 6 từ khóa.
- Chỉ thay 5 đoạn cũ của phần Tóm tắt bằng 7 đoạn mới; các đoạn, bảng khác giữ nguyên. Vẫn 2 trang (17–18), cả tệp 128 trang. PDF trong BAO CAO chưa xuất lại.
- Cùng ngày, người dùng chọn bản khác: viết lại theo bối cảnh hiện nay → thiết kế nghiệp vụ (khách vãng lai, khách hàng, chatbot, quản trị) → kết quả, 4 đoạn + từ khóa; đã ghi vào báo cáo (trang 17–18, cả tệp 128 trang). Bản theo cấu trúc PPNCKH lưu ở scratchpad tomtat_ppnckh.txt.

## 18/12/2026: lời cam đoan, chuyển bảng khảo sát
- Lời cam đoan: giữ đoạn đầu, thêm 3 đoạn (số liệu có thời điểm và cách đo, trích dẫn nguồn, thư viện/dịch vụ và nguồn dữ liệu sản phẩm) và đoạn chịu trách nhiệm; vẫn 1 trang.
- Bảng 2.2 (khảo sát ba website), câu dẫn và đoạn nhận xét chuyển từ 2.6.1 sang 1.5.2 Phương pháp khảo sát, thành Bảng 1.1; bỏ tiêu đề 2.6.1 (2.6 còn 2.6.1 nghiên cứu về LLM dùng công cụ, 2.6.2 nhận xét); mục 4.5.2 sửa "mục 2.6.1" → "mục 1.5.2", "Bảng 2.2" → "Bảng 1.1". Word cập nhật trường, mục lục, danh mục bảng; vẫn 128 trang, Chương 1–5 98 trang; 79 trích dẫn giữ số. PDF trong BAO CAO chưa xuất lại (bản xem thử ở scratchpad render/bao_cao_v3.pdf).

## 18/12/2026: đưa phần đầu vào mục lục
- DANH MỤC CHỮ VIẾT TẮT, DANH MỤC BẢNG BIỂU, DANH MỤC HÌNH ẢNH, TÓM TẮT ĐỒ ÁN chuyển sang kiểu "Heading 1 Không số"; LỜI CAM ĐOAN, LỜI CẢM ƠN (vốn là Heading 1) giữ trong mục lục (người dùng chọn).
- Phần đầu (section từ Lời cam đoan đến Tóm tắt) đánh số La Mã i–xvi, in ở góc phải dưới (người dùng chọn); trang bìa không số; Chương 1 vẫn từ trang 1. Mục lục: Lời cam đoan i, Lời cảm ơn ii, Danh mục chữ viết tắt x, bảng biểu xi, hình ảnh xiii, Tóm tắt xv.
- Lưu ý: trường mục lục kết thúc trong đoạn "DANH MỤC CHỮ VIẾT TẮT", nên mỗi lần cập nhật mục lục Word xóa định dạng riêng của đoạn này; nay đoạn dùng kiểu Heading 1 Không số nên trình bày không đổi.
- Vẫn 128 trang; chữ và 79 trích dẫn không đổi. PDF trong BAO CAO chưa xuất lại (bản xem thử: scratchpad render/bao_cao_v4.pdf).

## 18/12/2026: danh sách gạch đầu dòng
- Quy tắc của người dùng: không để danh sách ngay sau tiêu đề mục; chỉ được để sau đoạn kết thúc bằng dấu ":".
- 17 danh sách: 10 đã đạt; thêm câu dẫn có ":" cho 7 chỗ (1.2.2, 1.4.1, 2.1.3, sau Hình 2.1, sau Hình 3.1, chỉ mục và ràng buộc, 3.4.7 bảo mật). Gạch đầu dòng "Tài khoản" ở 3.4.7 cho tách trang (keepLines=0) để trang 50 không hở.
- Vẫn 128 trang, các chương cùng trang cũ, 79 trích dẫn giữ số. PDF trong BAO CAO chưa xuất lại (bản xem thử: scratchpad render/bao_cao_v6.pdf).
