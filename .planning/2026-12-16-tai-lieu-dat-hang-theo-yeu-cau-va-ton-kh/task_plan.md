# Task Plan: Tài liệu cho "Đặt hàng theo yêu cầu" và "Tồn kho bán chậm / vừa thêm"

## Goal
Tài liệu thiết kế, sơ đồ ERD + use case (+ sơ đồ tuần tự đặt cọc) và báo cáo docx mô tả đúng hai tính năng mới (commit b2b7886), bỏ nhận tại cửa hàng và hóa đơn công ty, số test/CI mới nhất; báo cáo lưu file mới.

## Current Phase
Hoàn tất

## Next Step
Không còn việc. Người dùng đồng ý commit + push ngày 16/12/2026 (không gồm CLAUDE.md).

## Người dùng đã chốt (16/12/2026)
- Phạm vi báo cáo: thêm 2 tính năng mới + bỏ nhận tại cửa hàng & hóa đơn công ty + cập nhật số test/CI + thêm sơ đồ tuần tự đặt cọc.
- Ảnh giao diện mới cho Chương 4: chụp từ dữ liệu mẫu (mock), không dùng dữ liệu thật.
- Báo cáo lưu file mới `F:\CHUYENNGANH\BAO CAO\BAOCAOCHUYENNGANH_sua_1612.docx` (kèm .pdf), giữ nguyên `_sua_1112`.

## Phases

### Phase 1: Thu thập
**Status:** complete
- [x] Tài liệu thiết kế docs/phoneshopai-analysis-design.md, docs/diagrams/use-cases.md, drawio README
- [x] ERD, use case khách/quản trị (drawio): cách vẽ, màu phần mới
- [x] Báo cáo: các đoạn nói về nhận tại cửa hàng, hóa đơn công ty, F13–F19, số test, CI, bảng API, bảng collection
- [x] Công cụ: draw.io desktop CLI, xuất PDF từ Word

### Phase 2: Tài liệu thiết kế (markdown trong repo)
**Status:** complete

### Phase 3: Sơ đồ drawio (skill drawio-skill)
**Status:** complete
- [x] ERD thêm SpecialOrder (quan hệ User 1-n; PaymentTransaction thêm targetType, ghi chú giải thích orderId trỏ Order hoặc SpecialOrder)
- [x] Use case khách: Mời đặt hàng khi cửa hàng chưa có máy (extend Chat), Gửi yêu cầu, Chuyển khoản cọc (+ Tự động ghi nhận tiền cọc, SePay), Hủy/nhập TK hoàn cọc
- [x] Use case quản trị: Xử lý đặt hàng theo yêu cầu (include báo giá, xác nhận cọc/cập nhật; extend hủy/hoàn cọc), Xem tồn kho bán chậm/hàng vừa thêm (extend dashboard)
- [x] sequence-dat-coc.drawio (5 lifeline, chữ 13px, 704x984 đơn vị; bản seqlayout chỉnh trong scratchpad)
- [x] Xuất PNG -e -s 2 -b 10 + repair_png, README sơ đồ

### Phase 4: Ảnh giao diện (mock)
**Status:** complete
- Chụp 16/12/2026 bằng Chrome headless qua CDP (scratchpad/shots/cdp.mjs), cổng 5176, VITE_USE_MOCK=true, khung 1440x900.
- Ảnh: scratchpad/shots/final/hinh-yeu-cau-dat-hang.png, hinh-tai-khoan-coc.png, hinh-admin-bao-gia.png, hinh-ton-kho.png.
- Minh họa thẻ "vừa thêm": đặt createdAt gần đây cho iPhone 16 Pro, iPhone 16 Pro Max, Galaxy S25 Ultra, AirPods Pro 2 USB-C, Galaxy Buds3 Pro trong localStorage của hồ sơ Chrome tạm.

### Phase 5: Báo cáo docx (skill docx-layout + humanize-writing)
**Status:** complete
- Script dựng: scratchpad/build_1612.py (đọc _sua_1112, ghi _sua_1612, dựng lại từ đầu mỗi lần chạy).
- Kết quả: BAOCAOCHUYENNGANH_sua_1612.docx + .pdf, 133 trang; Word cập nhật trường, mục lục, danh mục hình/bảng.
- Hình mới: 3.8 tuần tự đặt cọc, 4.8, 4.9, 4.11, 4.14; thay Hình 3.2, 3.3, 3.4. Bảng mới: 3.7 (đặc tả UC đặt hàng theo yêu cầu), 3.13 (specialorders).
- Số liệu: test 520 backend / 364 frontend, CI 16/12 commit b2b7886 209,7 s; độ bao phủ theo CI (92,73 % câu lệnh, 78,51 % nhánh).
- Đã xem PDF các trang thay đổi; check_docx còn 1 phát hiện cũ (ô "Phí giao hàng" bảng phụ lục B).

### Phase 6: Kiểm tra, commit (hỏi người dùng trước khi commit/push)
**Status:** complete
- [x] Kiểm tra số hình/bảng, tham chiếu, mục lục, ảnh thừa, thuộc tính tệp
- [x] Commit + push (người dùng đồng ý)

## Decisions Made
| Decision | Rationale |
|---|---|
| Sơ đồ tuần tự đặt cọc bỏ lifeline MongoDB, gộp vào thông điệp tự gọi của Backend | Giữ chiều rộng ~700 đơn vị để chèn khổ dọc chữ in ra ~8pt |
| Không thêm ChatAnswer vào ERD | Ngoài phạm vi 2 tính năng; báo người dùng là ERD còn thiếu collection này |
| Báo cáo dùng số độ bao phủ của CI (78,51 % nhánh), không dùng lần chạy máy (78,05 %) | Bảng 4.1 cũng lấy theo lần chạy CI 16/12 |
| Bỏ keepNext ở các bảng dài đã thêm hàng (3.2, 3.8, 3.13, 3.16, B.1) | Để bảng ngắt trang có lặp tiêu đề, không đẩy cả tên bảng sang trang sau để lại nửa trang trống |
| Hình 3.8 đặt sau toàn bộ chữ của mục 3.4.9; hai đoạn giải thích Hình 3.2 và 3.3 đặt trước hai hình | Tránh khoảng trắng lớn khi hình cao không vừa phần trang còn lại |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| expect/replace_text không khớp do ô bảng có dấu cách không ngắt (\xa0) | 1 | Chuẩn hóa \xa0 khi so khớp, giữ \xa0 khi thay |
| Máy quét văn phong báo câu dài đều (B6), "(nếu có)", "hàng đầu" | 1–2 | Viết lại đoạn, chạy check.py tới khi 0 phát hiện |
| Tên Bảng 3.13 và Bảng 3.2 bị tách/đẩy để lại trang trống | 1 | Bỏ keepNext ở các hàng thân bảng |
