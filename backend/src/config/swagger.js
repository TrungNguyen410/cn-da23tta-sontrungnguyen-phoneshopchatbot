const env = require('./env');

const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'PhoneShopAI REST API',
    version: '1.0.0',
    description: 'REST API for PhoneShopAI: phone store with an AI shopping assistant chatbot.',
  },
  servers: [
    {
      url: `${env.apiPublicUrl}/api`,
      description: env.nodeEnv === 'production' ? 'Production' : 'Current environment',
    },
  ],
  tags: [
    { name: 'Auth' },
    { name: 'Products' },
    { name: 'Accessories' },
    { name: 'Categories' },
    { name: 'Brands' },
    { name: 'Orders' },
    { name: 'Reviews' },
    { name: 'Vouchers' },
    { name: 'Banners' },
    { name: 'Contacts' },
    { name: 'Settings' },
    { name: 'Admin' },
    { name: 'Uploads' },
    { name: 'Payments' },
    { name: 'SEO' },
    { name: 'Special orders' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          data: { type: 'object' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['fullName', 'phone', 'password'],
        properties: {
          fullName: { type: 'string' },
          phone: { type: 'string', example: '0912345678' },
          password: { type: 'string', minLength: 6 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['identifier', 'password'],
        properties: {
          identifier: { type: 'string', description: 'Vietnamese phone number' },
          password: { type: 'string' },
        },
      },
      RefreshTokenRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
          refreshToken: { type: 'string' },
        },
      },
      PasswordResetOtpRequest: {
        type: 'object',
        required: ['identifier'],
        properties: {
          identifier: { type: 'string', description: 'Vietnamese phone number', example: '0912345678' },
        },
      },
      PasswordResetRequest: {
        type: 'object',
        required: ['identifier', 'otp', 'newPassword'],
        properties: {
          identifier: { type: 'string' },
          otp: { type: 'string', pattern: '^\\d{6}$' },
          newPassword: { type: 'string', minLength: 6 },
        },
      },
      CatalogItem: {
        type: 'object',
        required: ['name', 'brandId', 'categoryId', 'price'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          brandId: { type: 'string', description: 'ID of an active Brand record' },
          categoryId: { type: 'string', description: 'ID of an active Category record' },
          brand: { type: 'string', readOnly: true, description: 'Denormalized brand display name' },
          category: { type: 'string', readOnly: true, description: 'Denormalized category display name' },
          price: { type: 'number' },
          oldPrice: { type: 'number' },
          image: { type: 'string' },
          images: { type: 'array', items: { type: 'string' } },
          stock: { type: 'integer' },
          sold: { type: 'integer' },
          rating: { type: 'number' },
          status: { type: 'string', enum: ['active', 'inactive'] },
        },
      },
      Taxonomy: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          slug: { type: 'string' },
          description: { type: 'string' },
          active: { type: 'boolean' },
        },
      },
      OrderRequest: {
        type: 'object',
        required: ['items', 'customer'],
        properties: {
          items: { type: 'array', items: { type: 'object' } },
          customer: { type: 'object' },
          paymentMethod: { type: 'string', enum: ['cod', 'bank'] },
          subtotal: { type: 'number' },
          shippingFee: { type: 'number' },
          discount: { type: 'number' },
          total: { type: 'number' },
          voucherCode: { type: 'string' },
        },
      },
      ReviewRequest: {
        type: 'object',
        required: ['rating', 'comment'],
        properties: {
          productId: { type: 'string' },
          accessoryId: { type: 'string' },
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string' },
          images: { type: 'array', items: { type: 'string', format: 'uri' } },
        },
      },
      VoucherRequest: {
        type: 'object',
        required: ['code', 'type', 'value', 'startDate', 'endDate'],
        properties: {
          code: { type: 'string' },
          type: { type: 'string', enum: ['percent', 'fixed', 'shipping'] },
          value: { type: 'number' },
          minOrder: { type: 'number' },
          maxDiscount: { type: 'number' },
          quantity: { type: 'integer' },
          startDate: { type: 'string', format: 'date' },
          endDate: { type: 'string', format: 'date' },
          active: { type: 'boolean' },
        },
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create a customer account with phone number and password (no SMS code)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: {
          201: { description: 'Account created: { user }. The client then signs in with POST /auth/login.' },
          409: { description: 'Number already registered' },
          422: { description: 'Invalid name, phone or password' },
        },
      },
    },
    '/auth/social': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in or sign up with Google/Facebook through Firebase Authentication',
        description: 'The browser signs in with a Firebase popup and sends the Firebase ID token. The backend checks its signature (Google securetoken keys), audience/issuer = FIREBASE_PROJECT_ID, sign-in provider google.com or facebook.com and a sign-in at most 15 minutes old. Accounts are matched by Firebase uid; the first sign-in creates a customer account from the token name, email and picture. An email already used by another account is not merged (409).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idToken'],
                properties: { idToken: { type: 'string', description: 'Firebase ID token from user.getIdToken()' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Session returned: { token, accessToken, refreshToken, user }' },
          401: { description: 'Invalid or expired Firebase token, or another sign-in provider' },
          403: { description: 'Account locked or inactive' },
          409: { description: 'Email already belongs to another account' },
          503: { description: 'FIREBASE_PROJECT_ID not configured or Google keys unreachable' },
        },
      },
    },
    '/auth/forgot-password/request-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Request password reset OTP through SMS',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PasswordResetOtpRequest' } } } },
      },
    },
    '/auth/forgot-password/reset': {
      post: {
        tags: ['Auth'],
        summary: 'Verify OTP and reset password',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PasswordResetRequest' } } } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with phone number',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'Authenticated' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshTokenRequest' } } } },
        responses: { 200: { description: 'Session refreshed' }, 401: { description: 'Invalid refresh token' } },
      },
    },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Logout refresh token' } },
    '/auth/me': { get: { tags: ['Auth'], security: [{ bearerAuth: [] }], summary: 'Get current user' } },
    '/auth/profile': { put: { tags: ['Auth'], security: [{ bearerAuth: [] }], summary: 'Update profile' } },
    '/auth/change-password': { put: { tags: ['Auth'], security: [{ bearerAuth: [] }], summary: 'Change password' } },
    '/products': {
      get: { tags: ['Products'], summary: 'List products with search, filter, sort, and pagination' },
      post: { tags: ['Products'], security: [{ bearerAuth: [] }], summary: 'Create product', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/CatalogItem' } } } } },
    },
    '/products/{id}': {
      get: { tags: ['Products'], summary: 'Get product by id', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
      put: { tags: ['Products'], security: [{ bearerAuth: [] }], summary: 'Update product' },
      delete: { tags: ['Products'], security: [{ bearerAuth: [] }], summary: 'Soft delete product' },
    },
    '/accessories': {
      get: { tags: ['Accessories'], summary: 'List accessories' },
      post: { tags: ['Accessories'], security: [{ bearerAuth: [] }], summary: 'Create accessory' },
    },
    '/accessories/{id}': {
      get: { tags: ['Accessories'], summary: 'Get accessory by id' },
      put: { tags: ['Accessories'], security: [{ bearerAuth: [] }], summary: 'Update accessory' },
      delete: { tags: ['Accessories'], security: [{ bearerAuth: [] }], summary: 'Soft delete accessory' },
    },
    '/categories': {
      get: { tags: ['Categories'], summary: 'List categories' },
      post: { tags: ['Categories'], security: [{ bearerAuth: [] }], summary: 'Create category', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Taxonomy' } } } } },
    },
    '/categories/{id}': {
      get: { tags: ['Categories'], summary: 'Get category by id' },
      put: { tags: ['Categories'], security: [{ bearerAuth: [] }], summary: 'Update category' },
      delete: { tags: ['Categories'], security: [{ bearerAuth: [] }], summary: 'Soft delete category' },
    },
    '/brands': {
      get: { tags: ['Brands'], summary: 'List brands' },
      post: { tags: ['Brands'], security: [{ bearerAuth: [] }], summary: 'Create brand', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Taxonomy' } } } } },
    },
    '/brands/{id}': {
      get: { tags: ['Brands'], summary: 'Get brand by id' },
      put: { tags: ['Brands'], security: [{ bearerAuth: [] }], summary: 'Update brand' },
      delete: { tags: ['Brands'], security: [{ bearerAuth: [] }], summary: 'Soft delete brand' },
    },
    '/orders': {
      post: { tags: ['Orders'], summary: 'Create an authenticated or guest order', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderRequest' } } } } },
      get: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'List orders for current user or all orders for admin' },
    },
    '/orders/my-orders': { get: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'List current customer orders' } },
    '/orders/lookup': { get: { tags: ['Orders'], summary: 'Lookup order by order number and phone' } },
    '/orders/{id}': {
      get: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Get order by id' },
      put: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Update order' },
      delete: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Soft delete order' },
    },
    '/orders/{id}/cancel': {
      put: {
        tags: ['Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancel an order (customers: only while pending; admins: pending or confirmed)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Order cancelled' }, 400: { description: 'Order cannot be cancelled' } },
      },
    },
    '/reviews': {
      get: { tags: ['Reviews'], summary: 'List approved reviews' },
      post: { tags: ['Reviews'], security: [{ bearerAuth: [] }], summary: 'Create review', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ReviewRequest' } } } } },
    },
    '/reviews/product/{productId}': {
      get: {
        tags: ['Reviews'],
        summary: 'List approved reviews for product',
        parameters: [{ name: 'productId', in: 'path', required: true, schema: { type: 'string' } }],
      },
    },
    '/reviews/accessory/{accessoryId}': {
      get: {
        tags: ['Reviews'],
        summary: 'List approved reviews for accessory',
        parameters: [{ name: 'accessoryId', in: 'path', required: true, schema: { type: 'string' } }],
      },
    },
    '/vouchers/check': { post: { tags: ['Vouchers'], summary: 'Validate voucher for cart subtotal (a bearer token also unlocks gift vouchers assigned to that customer)' } },
    '/vouchers/mine': { get: { tags: ['Vouchers'], security: [{ bearerAuth: [] }], summary: 'Gift vouchers assigned to the signed-in customer' } },
    '/vouchers': {
      get: { tags: ['Vouchers'], security: [{ bearerAuth: [] }], summary: 'List vouchers' },
      post: { tags: ['Vouchers'], security: [{ bearerAuth: [] }], summary: 'Create voucher', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/VoucherRequest' } } } } },
    },
    '/banners': {
      get: { tags: ['Banners'], summary: 'List banners' },
      post: { tags: ['Banners'], security: [{ bearerAuth: [] }], summary: 'Create banner' },
    },
    '/contacts': {
      post: { tags: ['Contacts'], summary: 'Create contact message' },
      get: { tags: ['Contacts'], security: [{ bearerAuth: [] }], summary: 'Admin list contacts' },
    },
    '/settings': {
      get: { tags: ['Settings'], summary: 'List settings' },
      post: { tags: ['Settings'], security: [{ bearerAuth: [] }], summary: 'Create setting' },
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Dashboard statistics: revenue by year/month/day (Vietnam time), top products, top customers, low stock (<= 10)',
        parameters: [
          { name: 'year', in: 'query', schema: { type: 'integer', minimum: 1970, maximum: 9999 } },
          { name: 'month', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 12 } },
        ],
      },
    },
    '/admin/dashboard/revenue': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Revenue for the 5 years up to `year`, the 12 months of `year` and the days of `month`',
        parameters: [
          { name: 'year', in: 'query', schema: { type: 'integer', minimum: 1970, maximum: 9999 } },
          { name: 'month', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 12 } },
        ],
      },
    },
    '/admin/customers': { get: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'List customer analytics' } },
    '/admin/customers/{id}/vouchers': {
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Gift a one-use voucher that only this customer can redeem',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 201: { description: 'Gift voucher created' }, 404: { description: 'Customer not found' } },
      },
    },
    '/admin/orders/{id}/status': { put: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Update order status' } },
    '/admin/reviews/{id}/approve': { put: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Approve review' } },
    '/admin/reviews/{id}/reject': { put: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Reject review' } },
    '/uploads/admin': {
      post: {
        tags: ['Uploads'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload an image selected in the admin area',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['adminImage'],
                properties: {
                  adminImage: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
      },
    },
    '/payments/config': {
      get: { tags: ['Payments'], summary: 'List enabled payment providers' },
    },
    '/payments/sepay/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Receive a SePay bank-transfer webhook (Authorization: Apikey <key>) and auto-confirm the matching bank order',
      },
    },
    '/seo/sitemap.xml': {
      get: { tags: ['SEO'], summary: 'Generate a sitemap for active product detail routes' },
    },
    '/chat/messages': {
      post: {
        tags: ['Chatbot'],
        summary: 'Send a message to the AI sales assistant (Gemini function calling, offline fallback)',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: { type: 'string', maxLength: 1000 },
                  sessionId: { type: 'string' },
                  visitorId: { type: 'string', description: 'Required for guests' },
                },
              },
            },
          },
        },
      },
    },
    '/chat/messages/stream': {
      post: {
        tags: ['Chatbot'],
        summary: 'Same as /chat/messages but streams the answer as Server-Sent Events (session, delta, reset, done, error)',
      },
    },
    '/chat/config': {
      get: { tags: ['Chatbot'], summary: 'Public chatbot settings: enabled, greeting, quick questions' },
    },
    '/admin/chat/config': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Get chatbot settings' },
      put: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Update chatbot settings' },
    },
    '/chat/sessions/{id}': {
      get: { tags: ['Chatbot'], summary: 'Get a chat session and its messages (owner or matching visitorId)' },
    },
    '/chat/messages/{id}/feedback': {
      post: { tags: ['Chatbot'], summary: 'Rate an assistant reply (up/down)' },
    },
    '/admin/chat/stats': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Chatbot usage statistics' },
    },
    '/admin/chat/sessions': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'List chat sessions' },
    },
    '/admin/chat/sessions/{id}': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Get a chat session transcript' },
    },
    '/admin/chat/answers': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'List stored chatbot answers (page, limit, search)' },
      delete: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Delete every stored chatbot answer' },
    },
    '/admin/chat/answers/{id}': {
      delete: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Delete one stored chatbot answer' },
    },
    '/admin/knowledge': {
      get: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'List chatbot knowledge articles' },
      post: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Create a knowledge article' },
    },
    '/admin/knowledge/{id}': {
      put: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Update a knowledge article' },
      delete: { tags: ['Chatbot'], security: [{ bearerAuth: [] }], summary: 'Delete a knowledge article' },
    },
    '/special-orders': {
      post: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Request a phone the shop does not sell (productName, variantNote, budget, note, customer address)' },
    },
    '/special-orders/mine': { get: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: "List the current customer's special orders" } },
    '/special-orders/{id}': { get: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Get one of my special orders' } },
    '/special-orders/{id}/cancel': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Cancel my special order (acceptForfeit once the phone is ordered)' },
    },
    '/special-orders/{id}/refund-account': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Give the bank account for a deposit refund' },
    },
    '/admin/inventory': {
      get: { tags: ['Admin'], security: [{ bearerAuth: [] }], summary: 'Slow stock (in stock, no order for 30 days) and phones/accessories added in the last 7 days' },
    },
    '/admin/special-orders': { get: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'List special orders (status filter)' } },
    '/admin/special-orders/{id}/quote': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Quote price (shipping by order rules, deposit by setting, valid 3 days)' },
    },
    '/admin/special-orders/{id}/status': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Move to ordered, shipping or completed' },
    },
    '/admin/special-orders/{id}/cancel': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Cancel with a reason (depositOutcome refund|forfeit once ordered)' },
    },
    '/admin/special-orders/{id}/deposit': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Confirm a deposit checked in the bank account' },
    },
    '/admin/special-orders/{id}/refunded': {
      put: { tags: ['Special orders'], security: [{ bearerAuth: [] }], summary: 'Record the refund sent to the customer' },
    },
    '/uploads/products': { post: { tags: ['Uploads'], security: [{ bearerAuth: [] }], summary: 'Upload product image' } },
    '/uploads/banners': { post: { tags: ['Uploads'], security: [{ bearerAuth: [] }], summary: 'Upload banner image' } },
    '/uploads/avatar': { post: { tags: ['Uploads'], security: [{ bearerAuth: [] }], summary: 'Upload user avatar' } },
    '/uploads/reviews': {
      post: {
        tags: ['Uploads'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload review image',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  reviewImage: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
      },
    },
  },
};

const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);

for (const [path, pathItem] of Object.entries(swaggerDocument.paths)) {
  const pathParameters = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);

  for (const [method, operation] of Object.entries(pathItem)) {
    if (!httpMethods.has(method)) continue;

    operation.responses ??= { default: { description: 'Successful response' } };
    operation.parameters ??= [];

    for (const name of pathParameters) {
      if (!operation.parameters.some((parameter) => parameter.in === 'path' && parameter.name === name)) {
        operation.parameters.push({ name, in: 'path', required: true, schema: { type: 'string' } });
      }
    }
  }
}

module.exports = swaggerDocument;
