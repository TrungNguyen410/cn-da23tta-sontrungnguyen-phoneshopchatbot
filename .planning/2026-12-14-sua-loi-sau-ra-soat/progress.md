# Progress

## 14/12/2026
- Tạo kế hoạch.
- P1 xong (store review, test). P2 backend xong: reviewCount, refreshTargetRating, crud bỏ rating; 3 script migrate (ratings, payment-deadlines, labels) + test 12/12; seed dùng vietnameseLabels + recalculateRatings.
- P2 frontend: reviewStats.js, card/detail/compare hiện "Chưa có đánh giá", featured theo sold, admin form bỏ rating, mock tính từ mockReviews, chatTools gửi reviewCount.
- P4: env timeoutMs 15000 + turnBudgetMs 25000, deadline trong geminiProvider/chatService, lookup_order không SĐT khi đăng nhập -> get_my_orders; 4 test mới qua; docs + .env.example cập nhật. backend/.env của người dùng vẫn GEMINI_TIMEOUT_MS=40000.
- Xong P5–P7; dữ liệu Docker đã sửa; kiểm tra trình duyệt OK.
