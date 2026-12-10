# Findings

## Phase 1: code, test, CI
- CI run 48352174879 (e2e7f90) success 2m24s. Lần đỏ 08/12 (HeaderSearch placeholder) đã xanh ở commit sau.
- Backend 32 suite / 414 test pass (142 s). Frontend 61 file / 306 test pass, ESLint sạch, vite build OK (cần VITE_SITE_URL + VITE_API_URL).
- npm audit --omit=dev:
  - BE: mongoose (direct, critical: sanitizeFilter cấp kết nối) + mongodb driver (critical: SRV validation) → `npm audit fix` không breaking.
  - FE: react-router-dom moderate/high (DoS SSR; app là SPA không SSR) → fix 7.18.7 cùng major; follow-redirects high, websocket-driver critical (qua firebase) → fix:true; firebase/grpc high, gợi ý hạ xuống firebase 9.14.0 (major) → không nên.
- Git: không có .env/khoá thật bị track; docs/report/software-engineering-report.md:648 chỉ là mẫu USER:PASS.

## Phase 2: tài liệu trong repo
- README.md:185-186 và setup/README.md:211-212 ghi "364 test" / "273 test" → thực tế 414 / 306.
- setup/README.md:187 "Bộ đánh giá đầy đủ 38 câu" → 42 câu.
- README.md:31 "chỉ tra đơn khi khớp mã đơn + số điện thoại" → giờ khách đăng nhập xem được đơn của chính mình (get_my_orders).
- README.md cấu trúc thư mục: progress-report/ rỗng (báo cáo tuần nằm ngoài repo ở BAO CAO/TIENDOTHUCHIEN), thesis/doc, pdf, html, abs, refs chỉ có .gitkeep (chưa có báo cáo, slide, video). SCRUM-59 cần nộp link GitHub → nên đưa bản cuối vào thesis/.
- Chưa deploy: deployment.md vẫn domain mẫu techphone.example, chưa có URL thật (SCRUM-51 To Do).
- docs/techphone-store-README.md link deployment.md hỏng (đường dẫn tương đối sai, file ở gốc repo) – file kế thừa.
- Các claim kỹ thuật README đúng: 20 tin/phút, 1000 ký tự, React 19/Vite 8/Express 5/Mongoose 9/Mongo 7/Node 22, model gemini-3.5-flash + fallback.

## Phase 3: báo cáo Word (BAO CAO/BAOCAOCHUYENNGANH_sua.docx, sửa 08/12)
Cấu trúc khớp mẫu khoa (bìa x2, cam đoan, cảm ơn, 2 trang nhận xét, mục lục, DM viết tắt/bảng/hình, tóm tắt, chương 1–5, TLTK IEEE 29 mục, phụ lục A–C). 774 đoạn, 29 bảng, 23 hình.
Nội dung lệch so với code hiện tại:
- "7 công cụ" (đ.504 mục 3.4.1, đ.585 mục 3.5.2) + Bảng 3.12 chỉ 7 dòng → nay 9 (get_my_orders, quote_shipping).
- Bảng 3.3 CB-01..13: thiếu CB-14 (đơn của tôi), CB-15 (báo phí ship); CB-05 chỉ "khớp mã đơn + SĐT"; CB-10/11 chưa nói gắn phiên khi đăng nhập, loại admin khỏi thống kê.
- Bảng F01–F12: chưa ghi admin không được đặt hàng (403).
- Tóm tắt (đ.282), 4.2.2 (đ.667: CI 07/12 commit 62bd1b1, 705 ca), 5.1 (đ.767): 402 BE + 303 FE → nay 414 + 306 = 720 (CI 09/12 e2e7f90). Coverage 91,61% cần đo lại.
- Mục 4.3: chỉ bộ 26 câu, 4 lần đánh giá; chưa có bộ 38 (04/11) và 42 câu (09/12, offline 42/42). Phụ lục C 26 câu. Hướng phát triển (đ.788) còn ghi "mở rộng 12 câu đã chuẩn bị" → đã làm.
- Hạn chế "sạc dự phòng" vẫn đúng: matchingCategoryIds khớp chuỗi con, "sac du phong" chứa "sac" → vẫn kéo danh mục Sạc.
- Sơ đồ hình 3.5 / 3.9 trong Word là ảnh cũ "7 công cụ" (PNG mới đã xuất trong docs/diagrams/drawio).
Định dạng (check_docx thesis): 49 [F7] ô bảng lẻ một chữ (nhiều nhất Bảng 19, 28 phụ lục API, Bảng 29 phụ lục C); 13 [F3] là đoạn văn mở đầu "Bảng x.y ..."/"Hình x.y ..." bị máy tưởng là chú thích → báo nhầm; 4 [F2] đoạn hội thoại căn trái (cố ý); A8/D4 phần lớn báo nhầm (trích nguyên văn chatbot, "sản phẩm nổi bật" là tên mục, "mô hình ngôn ngữ" là thuật ngữ). 1 [C2] ngoặc thẳng trong đoạn hội thoại.

## Phase 4: poster (thesis/poster, bản v3 bleed 3 mm, 09/12 09:51)
- KHỔ SAI: PDF 600×847 mm = A1 594×841 + bleed 3 mm. Quy định khoa (0_MOT_SO_QUY_DINH_CHUNG 2026.doc): "poster (size 90cm × 60cm, hướng đứng)", cộng tối đa 1 điểm; SCRUM-58 cũng ghi 90×60. Tỉ lệ 1,5 khác A1 1,414 → phải dàn lại chứ không chỉ phóng.
- Còn chỗ trống mẫu: ô "Logo trường" và ô "Mã QR" (Quét để xem mã nguồn) chưa có logo/QR thật.
- Số liệu cũ: "7 công cụ" + 7 nhãn (thiếu đơn của tôi, phí giao hàng); "26/26 câu" (bộ 25/10); "405 test backend và 305 frontend ngày 09/12" → 414 / 306 sau commit d713ede.
- Bố cục: cột phải có khoảng trống lớn giữa bước 3 và bước 4 (khoảng 1/7 chiều cao vùng giữa).
- Ảnh: chat.png 279 dpi, ảnh VietQR 343 dpi, ảnh payment ~161 dpi (thấp hơn mức 200–300 dpi nên dùng khi in; ở khoảng cách xem 1 m vẫn chấp nhận).
- Font nhúng đủ (IBM Plex Sans, Space Grotesk, JetBrains Mono).

## Phase 5: Jira
- Còn mở: SCRUM-50 (sửa lỗi & tối ưu), 51 (deploy), 52/53/55/56 (báo cáo chương), 57 (slide/video), 58 (poster 90×60), 59 (nộp), tiến độ tuần 4–10 (36,42,48,54,60,69,70), epic 5/6/10/11/61, SCRUM-19, 62, và rác mẫu SCRUM-1..4.
- Không issue nào khớp riêng việc chatbot hôm nay → không tự chuyển Done.
