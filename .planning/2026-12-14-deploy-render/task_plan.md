# Deploy PhoneShopAI lên Render (14/12/2026)

## Goal
Frontend (Static Site) + backend (Web Service Docker, gói free) trên Render, tên miền *.onrender.com, database MongoDB Atlas chứa dữ liệu chép từ Mongo Docker. Người dùng tự tạo tài khoản Render, dán khoá bí mật, chỉnh Atlas Network Access / SePay / Firebase.

## Current Phase
Phase 3

### Phase 1: Dữ liệu — sao lưu Atlas, chép Docker → Atlas
- [x] mongodump Atlas → F:\CHUYENNGANH\backups\
- [x] mongodump Docker techphone_store → restore --drop lên Atlas; so số bản ghi
**Status:** complete

### Phase 2: render.yaml (Blueprint) + chỉnh tài liệu deployment.md
**Status:** complete

### Phase 3: Người dùng tạo Blueprint trên Render, dán khoá; theo dõi build
**Status:** in_progress

### Phase 4: Kiểm tra web deploy (health, đăng nhập, sản phẩm, chat, ảnh), cập nhật README/báo cáo URL
**Status:** pending

## Next Step
Chờ người dùng tạo Blueprint trên Render và dán khoá; sau đó kiểm tra web.

## Decisions Made
| Decision | Rationale |
|---|---|
| Render, gói free, *.onrender.com | Người dùng chọn 14/12 |
| Chép dữ liệu Docker lên Atlas (sao lưu Atlas trước) | Người dùng chọn 14/12 |
| Backend chạy Docker trên Render | UPLOAD_DIR bắt buộc /app/uploads; gói free không có disk, Dockerfile WORKDIR /app ghi được |

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
