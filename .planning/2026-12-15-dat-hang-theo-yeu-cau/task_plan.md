# Task Plan: Chatbot chậm/trả lời sai + "Đặt hàng theo yêu cầu" có đặt cọc (15/12/2026)

## Goal
1. Chatbot trả lời nhanh và đúng: không còn rơi về câu dự phòng sau 25 giây, không gán tính năng mà dữ liệu không có.
2. Khách muốn máy cửa hàng chưa bán thì gửi "yêu cầu đặt hàng"; admin báo giá, khách chuyển khoản cọc (SePay tự xác nhận), shop nhập hàng về rồi giao, khách trả phần còn lại khi nhận.

## Current Phase
Hoàn tất (16/12/2026)

## Next Step
Không còn việc trong kế hoạch. Còn ngoài phạm vi: tài liệu thiết kế, ERD, use case, báo cáo docx chưa sửa theo tính năng đặt hàng theo yêu cầu và tồn kho (chờ người dùng).

## Phases

### Phase 1: Chatbot chậm và trả lời sai
**Status:** complete
- [x] Đọc log Atlas: 3 câu của người dùng đều source=fallback, ~25,5 s (hết GEMINI_TURN_BUDGET_MS)
- [x] Đo Gemini: gemini-3.5-flash 16-25 s mới trả chữ đầu; 3.5-flash-lite ~1 s; 3-flash-preview ~2 s
- [x] geminiProvider: model chưa trả lời sau GEMINI_ATTEMPT_TIMEOUT_MS (8 s) thì chuyển model kế, bỏ qua model chậm 5 phút
- [x] Đổi model chính sang gemini-3.5-flash-lite (dự phòng 3-flash-preview, flash-lite-latest): env.js, .env, .env.example, docker-compose, render.yaml, README, tài liệu thiết kế
- [x] search_products: minRam, keywordMatched=false + note rõ ràng, ramUnavailable + maxRamAvailable; prompt luật 2b
- [x] Offline: youtuber/quay video/vlog → camera; RAM; tính năng không có dữ liệu (chống nước, âm thanh...) nói "chưa có thông tin"
- [x] Test: BE 493/493; chạy thật 3 câu: 3-9 s, trả lời đúng

### Phase 2: Thiết kế + chốt với người dùng
**Status:** complete
- [x] Đọc ReturnRequest/InstallmentRequest/paymentService/BankTransferPanel/ChatWidget
- [x] Hỏi 4 điểm còn mơ hồ, ghi Decisions

### Phase 3: Backend
**Status:** complete
- [x] utils/specialOrder.js (trạng thái, nhãn, cancelOutcome, depositFor, mã YC + yymmdd + 4 số)
- [x] Model SpecialOrder + repository + service + controller + validators + routes khách (/special-orders) và admin (/admin/special-orders); tài khoản admin không gửi được yêu cầu (403, như đặt hàng)
- [x] Cài đặt tỉ lệ cọc: key specialOrderDepositPercent (mặc định 30%), có trong seed
- [x] SePay webhook: mã YC → specialOrderService.applyTransfer (cộng dồn, EARLY/UNDERPAID/MATCHED/PREPAID/OVERPAID/CANCELLED_ORDER)
- [x] Admin xác nhận cọc thủ công, ghi đã hoàn cọc
- [x] Thông báo type special_order (quoted, deposited, ordered, shipping, completed, cancelled, refund_due, refunded)
- [x] Chatbot: orderRequest trong kết quả công cụ → thẻ special_order + dòng mời (offline); luật 6b; POLICY_WORDS; bài kiến thức kb-special-order (seed)
- [x] Swagger, seed
- [x] Test backend 517/517 (special-orders 21, chat +3)

### Phase 4: Frontend
**Status:** complete
- [x] utils/specialOrder.js, specialOrderApi (mock + real), mockDb (+ thông báo mock)
- [x] Trang /dat-hang-theo-yeu-cau (ProtectedRoute, ?product=, địa chỉ đã lưu), tab Tài khoản 'special-orders' (QR cọc, tự kiểm tra 5 giây, hủy có cảnh báo mất cọc, nhập tài khoản hoàn)
- [x] Admin SpecialOrderManagement (báo giá + xem trước tiền cọc, xác nhận cọc thủ công, bước tiếp theo, hoàn cọc, hủy + chọn hoàn/không hoàn), menu, route
- [x] Cài đặt: ô tỉ lệ cọc (1-100)
- [x] ChatWidget: thẻ special_order → nút "Gửi yêu cầu đặt hàng"
- [x] Test frontend 360/360, lint sạch, build được
- [x] Xem giao diện bằng trình duyệt (mock mode): gửi yêu cầu → admin báo giá → khách thấy QR; sửa hộp thoại admin hẹp, tiêu đề trang admin, khoảng trắng dòng hạn cọc, thẻ chat chật

### Phase 5: Dữ liệu thật + tài liệu
**Status:** complete
- [x] 16/12 người dùng chọn "Cả hai": sao lưu `F:\CHUYENNGANH\backups\{docker,atlas}-techphone_store-20261216-truoc-them-dat-hang-theo-yeu-cau.gz`, thêm kb-special-order (qua knowledgeService.create) + setting-11 specialOrderDepositPercent=30 vào Docker và Atlas (bài 6→7, cài đặt 15→16; chạy lại thì bỏ qua)
- [x] README (người dùng chỉ yêu cầu README; tài liệu thiết kế, ERD, use case chưa sửa theo tính năng mới)

### Phase 6: Kiểm tra cuối, commit + push (người dùng yêu cầu 16/12)
**Status:** complete
- [x] Backend 520/520, frontend 364/364, lint sạch, build được
- [x] Commit b2b7886 + push main; CI xanh (Frontend quality, Backend tests, Docker build); Render đã deploy (API /api/special-orders/mine và /api/admin/inventory trả 401, frontend có route /dat-hang-theo-yeu-cau)
- [x] Jira: không có issue SCRUM khớp (chỉ có epic, task báo cáo) nên không chuyển

## Decisions Made
| Decision | Rationale |
|---|---|
| Model chính gemini-3.5-flash-lite, dự phòng gemini-3-flash-preview, gemini-flash-lite-latest | Người dùng chọn 15/12 (đề xuất) |
| Quy trình: khách gửi yêu cầu → admin báo giá + tiền cọc → khách chuyển khoản cọc qua SePay → admin nhập hàng → hàng về, khách trả phần còn lại khi nhận → giao | Người dùng chọn 15/12 |
| Cọc = % giá báo, tỉ lệ chung mặc định 30%, admin đổi trong Cài đặt | Người dùng chọn 15/12 |
| Hoàn cọc: shop không nhập được → hoàn 100%; khách hủy trước khi shop đặt hàng NCC → hoàn 100%; hủy sau khi shop đã đặt hoặc không nhận máy → mất cọc; admin bấm "Đã hoàn cọc" | Người dùng chọn 15/12 |
| Phải đăng nhập mới gửi yêu cầu (giống đặt đơn) | Quy tắc dự án 30/10 |
| Thực thể riêng SpecialOrder (không tạo Order thường) | Không đụng tồn kho/voucher/luồng đơn đã có; dễ giải thích |
| Lối vào form: CHỈ nút trong chatbot (không thêm link Footer, không thêm ở trang tìm kiếm rỗng) | Người dùng chọn 15/12 |
| Phí giao tính như đơn thường lúc admin báo giá (địa chỉ nhận chọn khi gửi yêu cầu); cọc 30% trên giá máy; phí giao cộng vào phần trả khi nhận | Người dùng chọn 15/12 |
| Báo giá hiệu lực 3 ngày, quá hạn chưa cọc tự hủy; tiền tới sau khi hủy → cần hoàn cọc | Người dùng chọn 15/12 |
| Khi cần hoàn cọc, khách nhập ngân hàng/số TK/tên chủ TK trong tab Tài khoản; admin hoàn rồi bấm "Đã hoàn cọc" kèm mã giao dịch | Người dùng chọn 15/12 |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Test "chống nước": toolCalls[0].args undefined | 1 | Mongoose bỏ object rỗng; test dùng `args || {}` |

### Phase 7: Chatbot luôn hiện nút đặt hàng khi cửa hàng chưa có (yêu cầu 15/12 tối)
**Status:** complete
- Lỗi thật (Docker, 14:55 UTC): "tôi cần mua điện thoại chống nước" → Gemini chỉ gọi search_store_policies("chống nước") → không có orderRequest → không có nút.
- [x] Luật prompt 3c: tìm/mua máy theo tính năng → search_products, không dùng search_store_policies; 6b mở rộng
- [x] chatTools: mọi từ khóa không khớp → orderRequest (requestedPhone: tên máy giữ nguyên, còn lại "Điện thoại <từ khóa>"), kèm keyword để khôi phục dấu
- [x] chatService: featureOrderRequest (câu hỏi tìm máy + tính năng không ghi, không phải chính sách) cho mọi nguồn; accentedPhrase; dòng mời thêm cho cả Gemini (stream thêm phần đuôi) nếu chưa nhắc nút
- [x] Test chat 88/88

### Phase 8: Admin — tồn kho bán chậm, sản phẩm/phụ kiện vừa thêm
**Status:** complete
- Người dùng chốt: cả thẻ trên Tổng quan và bộ lọc trong trang Sản phẩm/Phụ kiện; tồn kho bán chậm = đang bán, còn hàng, 30 ngày không có đơn (trừ đơn hủy), sắp theo tồn nhiều nhất; vừa thêm = tạo trong 7 ngày, mới nhất trước.
- [x] Backend: orderRepository.lastSaleDates (bỏ đơn hủy), dashboardService.inventory (slowStock 30 ngày — mặt hàng thêm chưa đủ 30 ngày chưa xét; newProducts/newAccessories 7 ngày), /admin/dashboard thêm `inventory` (8 mục mỗi thẻ), GET /admin/inventory (đủ danh sách), Swagger
- [x] Frontend: utils/inventory.js (giống backend), mock dashboard + mockDb.inventory, adminApi.getInventory, InventoryCard + 3 thẻ trên Tổng quan (link ?view=slow / ?view=new), CatalogManagement bộ lọc "Lọc tồn kho" đọc ?view=, cột "Bán lần cuối"/"Ngày thêm"
- [x] Test: backend +1 (customer-features), frontend inventory.test 2 + CatalogManagement +2; lint sạch; build được; xem giao diện mock cổng 5175 OK

### Ghi chú
- Phần cọc tự xác nhận: người dùng nói do test trên Docker local nên không cần làm (15/12). Không commit/push.

