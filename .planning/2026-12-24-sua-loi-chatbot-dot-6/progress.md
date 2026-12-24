# Progress — đợt 6 (24/12/2026)

## Phiên 24/12/2026 (sau khi push 0341364)
- Nhận xét lần 6 (9.2/10). Lập kế hoạch đợt 6.
- review6Harness (21 lượt) tái hiện cả 6 lỗi (review6-before.txt).
- Sửa: versionChoice (màu theo từng dung lượng, máy vừa xem, hỏi lại khi nhiều máy), OPENING_HOURS kèm địa chỉ, namesAmount + sortBy trong searchArgs + quy tắc 3b, storageRange trong chatPhone, FOOD trong OFF_TOPIC, COUNT không bắt "còn máy nào", sort mã giảm giá có _id.
- review6-after1: 21/21 đúng. review3/4/5: nội dung không đổi. Bộ 169 câu: chỉ #140 đổi (trà sữa) + thứ tự mã giảm giá (đã cố định).
- 5 test chat mới + 1 test needs. npm test (trước khi sửa seed) 579/579.
- Kiểm chứng thông số: phoneSpecs.js (9 máy, nguồn chính hãng; RAM iPhone và pin iPhone 15 từ TGDĐ; HONOR từ CellphoneS vì honor.com không đọc được; pin iPhone 16 Pro Max "Hãng không công bố mAh"). seed.js dùng specsFor. needs.js xếp pin theo mAh.
- Docker Desktop đang tắt → chưa rà kho Docker; không tự bật (restart unless-stopped sẽ chạy backend thật + ngrok). Hỏi người dùng.
- npm test 580/580 (chạy riêng), vitest 365/365, lint 0.
- benchChat --all-live (Gemini thật) xong, README docs/chatbot-evaluation thêm mục 24/12 với bảng so sánh 23/12.
- Nhận xét lần 7: pin iPhone 16 Pro Max 4685 mAh (EPREL, đã đọc phiếu PDF), câu hỏi thông số trả lời tại chỗ, tiêu chí phí ship mới, README theo nhận xét.
- Harness specAnswer (28 lượt) đúng; review3–6 không đổi ngoài giá trị thông số; bộ 169 câu chỉ đổi thứ hạng theo thông số thật và thứ tự mã giảm giá.
- npm test 585/585, vitest 365/365 (1 test Checkout chập chờn khi chạy riêng, không liên quan), lint 0.
- Commit A c6c1982 (chưa push). benchChat --all-live trên c6c1982, 22:59–23:05: 122 trả lời + 2 từ chối, offline 89 / gemini 30 / dự phòng 3, 42/42; trung vị 43 ms, P95 4.553 ms (nội suy tuyến tính).
- Đọc lại 122 câu: không sai dữ liệu; chưa đủ ý #14, #72, #102; nhận xét ngoài dữ liệu #13, #18, #28, #80. README thêm mục bản cuối và tiêu chí thứ ba cho lần giữa đợt (109/122).
