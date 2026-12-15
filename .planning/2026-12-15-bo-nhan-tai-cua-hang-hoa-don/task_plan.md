# Task Plan: Bỏ "Nhận tại cửa hàng" và "Hóa đơn công ty" (15/12/2026)

## Goal
Gỡ hẳn 2 nghiệp vụ nhận tại cửa hàng (fulfillmentMethod pickup, trạng thái ready_for_pickup, giữ hàng 3 ngày) và hóa đơn công ty (order.invoice, admin ghi số hóa đơn) khỏi backend, frontend, mock, test, README, sơ đồ ERD/use case, poster v4; dọn dữ liệu cũ trên Mongo Docker và Atlas. Người dùng thấy dư thừa, khó trả lời giảng viên.

## Current Phase
Phase 6

## Next Step
Chạy toàn bộ test BE, chatbot offline; commit + push; chờ deploy rồi chạy Atlas.

## Phases

### Phase 1: Đọc code, ghi findings
**Status:** complete
### Phase 2: Backend: model, validator, service, controller, route, job, notification, chatbot/KB, seed, swagger; xoá test riêng, sửa test liên quan
**Status:** complete
### Phase 3: Frontend: Checkout, Account, OrderSuccess, OrderLookup, admin Đơn hàng, ProductDetail, PolicyPage, mock, utils, CSS; xoá component + test riêng
**Status:** complete
### Phase 4: Script dọn dữ liệu (sao lưu trước), chạy trên Docker và Atlas
**Status:** in_progress (Docker xong; Atlas chạy sau deploy)
### Phase 5: Tài liệu: README, ERD + use case (.drawio + PNG), poster v4 (HTML + PDF)
**Status:** complete
### Phase 6: Kiểm tra (BE test, FE test + lint + build, chatbot offline), commit
**Status:** in_progress

## Decisions Made
| Decision | Rationale |
|---|---|
| Commit kho câu trả lời chatbot trước (2ab3076), việc xoá là commit riêng | Người dùng chọn 15/12 |
| Sửa cả README, sơ đồ ERD + use case, poster v4 | Người dùng chọn 15/12 |
| Script dọn dữ liệu, sao lưu rồi chạy cả Docker và Atlas | Người dùng chọn 15/12 |
| TP2612150001 trên Atlas là đơn thử, cứ dọn | Người dùng chọn 15/12 |
| Xong thì commit + push (Render deploy), deploy xong mới chạy Atlas | Người dùng chọn 15/12 |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| open(f,'w') chạy trước remove(f) làm rỗng usecase-khach-hang.drawio | 1 | git checkout file, đọc xong mới mở ghi |
| vite build thiếu VITE_SITE_URL/VITE_API_URL | 1 | Truyền biến môi trường tay, outDir scratchpad |
