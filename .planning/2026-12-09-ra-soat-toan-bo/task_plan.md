# Rà soát toàn bộ dự án PhoneShopAI (09/12/2026)

## Goal
Kiểm tra repo (code, test, CI, tài liệu), báo cáo Word (F:\CHUYENNGANH\BAO CAO\BAOCAOCHUYENNGANH_sua.docx), poster (thesis/poster) và Jira; liệt kê chỗ sai/lệch/thiếu. Chỉ kiểm tra và báo cáo, chưa sửa (sửa phải hỏi người dùng).

## Current Phase
Phase 8

### Phase 1: Code, test, CI
- [x] CI run sau push e2e7f90
- [x] backend test, frontend test + lint + build
- [x] git hygiene + npm audit
**Status:** complete

### Phase 2: Tài liệu trong repo
- [x] README, CLAUDE.md, docs/*: số liệu (số công cụ, số test, eval), đường dẫn, lệnh
**Status:** complete

### Phase 3: Báo cáo Word
- [x] Trích chữ, đối chiếu số liệu với code (9 công cụ, test, eval, tính năng mới)
- [x] Kiểm định dạng bằng skill docx-layout (checker)
**Status:** complete

### Phase 4: Poster
- [x] poster-v3.html / PDF: số liệu, QR, link, chính tả
**Status:** complete

### Phase 5: Jira + tổng hợp báo cáo cho người dùng
**Status:** complete

### Phase 6: npm audit fix (backend) + react-router-dom 7.18.7, chạy lại test
- mongoose ^9.13.3 (driver 7.9.1): driver >=7.7 import('os') động → Jest CJS lỗi; sửa tests/setup.js truyền runtimeAdapters.os. BE 414/414, audit 0. FE react-router-dom 7.18.7 + audit fix; còn 4 high qua firebase (chưa có bản vá, không vào bundle). Coverage 91,87/75,94/92,65/94,4.
**Status:** complete

### Phase 7: README.md, setup/README.md (số test, 42 câu, tra đơn của tôi)
**Status:** complete

### Phase 8: Báo cáo Word → lưu bản mới BAOCAOCHUYENNGANH_sua_1012.docx (không ghi đè bản 08/12)
**Status:** complete
- [ ] 9 công cụ (3.4.1, 3.5.2, Bảng 3.12), CB-14/15, CB-05/10/11, F06 admin
- [ ] Số test 414+306, CI 09/12, coverage đo lại
- [ ] Mục 4.3 + phụ lục C: bộ 42 câu, offline 42/42; hướng phát triển
- [ ] Thay ảnh hình 3.5, 3.9
- [ ] Ô bảng lẻ một chữ

### Phase 9: Poster 90×60 cm đứng (skill design-poster): số liệu mới, logo, QR, lấp khoảng trống, xuất PDF
**Status:** complete

### Phase 10: Jira SCRUM-19, SCRUM-62 → Done; báo cáo
**Status:** complete

## Next Step
Xong. Chờ người dùng quyết định commit/push.

## Decisions Made
| Decision | Rationale |
|---|---|
| Bản Word để rà: BAOCAOCHUYENNGANH_sua.docx | Sửa mới nhất (08/12) |
| Không đọc BAO CAO/PWMONGO.txt | Có vẻ là mật khẩu |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| npm audit fix --omit=dev gỡ devDependencies khỏi node_modules | 1 | npm install lại |
| Jest: Missing required sub-document 'driver' (mongodb >=7.7) | 4 | nguyên nhân import('os') động trong vm Jest; truyền runtimeAdapters.os trong tests/setup.js |
