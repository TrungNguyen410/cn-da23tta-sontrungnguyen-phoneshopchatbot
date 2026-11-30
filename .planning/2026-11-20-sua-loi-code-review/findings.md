# Findings

## Code
- orderService.shippingQuote (sync) dùng ở placeOrder; frontend tự tính ở utils/shipping.js getShippingQuote (Checkout.jsx:72, mockDb.js:339) -> cần API quote.
- Settings: key/value generic (Setting model), admin saveAll ở frontend/src/api/settingsApi.js upsert theo key. Key có sẵn: address, freeShippingThreshold (chưa dùng).
- withTransaction dùng session.withTransaction -> tự retry khi WriteConflict => khoá đơn bằng ghi vào order doc (paymentLockVersion $inc) để webhook đồng thời tuần tự hoá.
- paymentTransactionRepository.sumPartialTransfers(orderId) đếm UNDERPAID.
- Webhook test đọc response.body.underpaid/duplicate -> đổi sang body.data.* khi dùng successResponse.
- tests/shipping.test.js kiểm tra phí cũ -> viết lại.
- Phường dữ liệu frontend: chỉ tên tỉnh + phường (sau sáp nhập 2025), không có toạ độ.

## Thiết kế phí ship
- Settings: address (geocode), freeShippingRadiusKm (5), provinceShippingFee (40000), freeShippingThreshold (10000000).
- shippingService: zoneFor(customer) (geocode ngoài transaction) + feeFor(zone, subtotal, settings).
- Geocoder Nominatim: throttle 1 req/s, cache Map TTL, timeout 5s, tắt trong NODE_ENV=test (inject để test).
- GET /api/orders/shipping-quote (public, rate limit).
- Mock frontend: không geocode được -> coi cùng tỉnh với cửa hàng là trong vùng (xấp xỉ, ghi rõ).
