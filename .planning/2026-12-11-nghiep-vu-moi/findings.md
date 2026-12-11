# Findings

- Twilio đã có (smsProviders) nhưng chỉ dùng OTP; nhiều tài khoản không có email.
- Giỏ hàng (CartContext) khoá theo item.id; orderService.normalizeItems/decrementInventory theo productId; StockedRepository.reserveStock dùng $inc stock/sold có điều kiện.
- CatalogService dùng chung cho product và accessory.
