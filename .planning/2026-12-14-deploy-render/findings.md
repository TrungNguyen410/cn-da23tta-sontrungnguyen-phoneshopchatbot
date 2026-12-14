# Findings
- Atlas sao lưu: F:\CHUYENNGANH\backups\atlas-techphone_store-20261214-truoc-deploy.gz (10,9 KB, seed cũ). Docker dump: docker-techphone_store-20261214.gz. mongorestore --drop: 418 bản ghi, 24 collection, số lượng khớp Docker.
- render.yaml: backend runtime docker (WORKDIR /app → /app/uploads ghi được, qua kiểm tra env production), frontend static rewrite /* → /index.html. Build frontend với URL Render: không còn localhost trong robots/sitemap.
- Git Bash đổi /app/uploads thành đường dẫn Windows trong docker run -e → dùng MSYS_NO_PATHCONV=1 (chỉ ảnh hưởng lệnh thử, không ảnh hưởng Render).
- Kiểm tra sau khi người dùng báo xong: phoneshopai.onrender.com và phoneshopai-api.onrender.com đều 404 x-render-routing: no-server (chưa có dịch vụ đúng tên đó). GitHub không có deployment/status nào từ Render. Chrome chưa đăng nhập Render nên không xem được dashboard.
