const express = require('express');
const { query } = require('express-validator');
const adminController = require('../controllers/adminController');
const chatController = require('../controllers/chatController');
const chatValidators = require('../validators/chatValidators');
const createCrudController = require('../controllers/crudController');
const orderController = require('../controllers/orderController');
const paymentController = require('../controllers/paymentController');
const reviewController = require('../controllers/reviewController');
const stockAlertController = require('../controllers/stockAlertController');
const installmentController = require('../controllers/installmentController');
const installmentValidators = require('../validators/installmentValidators');
const returnController = require('../controllers/returnController');
const returnValidators = require('../validators/returnValidators');
const specialOrderController = require('../controllers/specialOrderController');
const specialOrderValidators = require('../validators/specialOrderValidators');
const voucherController = require('../controllers/voucherController');
const { accessoryService, bannerService, brandService, categoryService, productService, settingService } = require('../services');
const bannerValidators = require('../validators/bannerValidators');
const catalogValidators = require('../validators/catalogValidators');
const customerValidators = require('../validators/customerValidators');
const orderValidators = require('../validators/orderValidators');
const reviewValidators = require('../validators/reviewValidators');
const settingValidators = require('../validators/settingValidators');
const taxonomyValidators = require('../validators/taxonomyValidators');
const voucherValidators = require('../validators/voucherValidators');
const { idParam } = require('../validators/commonValidators');
const validate = require('../middlewares/validate');
const { authorize, protect } = require('../middlewares/authMiddleware');

const router = express.Router();
const productController = createCrudController(productService, 'Product');
const accessoryController = createCrudController(accessoryService, 'Accessory');
const categoryController = createCrudController(categoryService, 'Category');
const brandController = createCrudController(brandService, 'Brand');
const bannerController = createCrudController(bannerService, 'Banner');
const settingController = createCrudController(settingService, 'Setting');

router.use(protect, authorize('admin'));

const adminPagination = [
  query('page').optional().isInt({ min: 1, max: 1000000 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];
const adminSearch = [query('search').optional().trim().isLength({ max: 100 })];
const dashboardPeriod = [
  query('year').optional().isInt({ min: 1970, max: 9999 }),
  query('month').optional().isInt({ min: 1, max: 12 }),
];

router.get('/dashboard', dashboardPeriod, validate, adminController.dashboard);
router.get('/stock-alerts', stockAlertController.waitingSummary);
router.get('/installments', installmentController.listAdmin);
router.put('/installments/:id', idParam, installmentValidators.update, validate, installmentController.update);
router.get('/returns', returnValidators.adminList, validate, returnController.listAdmin);
router.put('/returns/:id/status', idParam, returnValidators.updateStatus, validate, returnController.updateStatus);
router.get('/special-orders', specialOrderValidators.adminList, validate, specialOrderController.listAdmin);
router.put('/special-orders/:id/quote', idParam, specialOrderValidators.quote, validate, specialOrderController.quote);
router.put('/special-orders/:id/status', idParam, specialOrderValidators.advance, validate, specialOrderController.advance);
router.put('/special-orders/:id/cancel', idParam, specialOrderValidators.adminCancel, validate, specialOrderController.cancelByAdmin);
router.put('/special-orders/:id/deposit', idParam, specialOrderValidators.reference, validate, specialOrderController.confirmDeposit);
router.put('/special-orders/:id/refunded', idParam, specialOrderValidators.reference, validate, specialOrderController.markRefunded);
router.get('/dashboard/revenue', dashboardPeriod, validate, adminController.revenue);
// Slow stock (30 days without an order) and items added in the last 7 days, every item.
router.get('/inventory', adminController.inventory);

router.get('/customers', [...adminPagination, ...adminSearch], validate, adminController.customers);
router.put('/customers/:id', idParam, customerValidators.update, validate, adminController.updateCustomer);
router.post('/customers/:id/vouchers', idParam, voucherValidators.gift, validate, voucherController.giftToCustomer);

router.get('/products', catalogValidators.list, validate, productController.list);
router.post('/products', catalogValidators.create, validate, productController.create);
router.put('/products/:id', idParam, catalogValidators.update, validate, productController.update);
router.delete('/products/:id', idParam, validate, productController.remove);

router.get('/accessories', catalogValidators.list, validate, accessoryController.list);
router.post('/accessories', catalogValidators.create, validate, accessoryController.create);
router.put('/accessories/:id', idParam, catalogValidators.update, validate, accessoryController.update);
router.delete('/accessories/:id', idParam, validate, accessoryController.remove);

router.get('/categories', categoryController.list);
router.post('/categories', taxonomyValidators.create, validate, categoryController.create);
router.put('/categories/:id', idParam, taxonomyValidators.update, validate, categoryController.update);
router.delete('/categories/:id', idParam, validate, categoryController.remove);

router.get('/brands', brandController.list);
router.post('/brands', taxonomyValidators.create, validate, brandController.create);
router.put('/brands/:id', idParam, taxonomyValidators.update, validate, brandController.update);
router.delete('/brands/:id', idParam, validate, brandController.remove);

router.get(
  '/orders',
  [
    ...adminPagination,
    ...adminSearch,
    query('status').optional({ values: 'falsy' }).isIn(['pending', 'confirmed', 'shipping', 'delivered', 'completed', 'cancelled']),
  ],
  validate,
  orderController.list,
);
router.put('/orders/:id/payment', idParam, orderValidators.reconcilePayment, validate, paymentController.reconcileManualPayment);
router.put('/orders/:id/status', idParam, orderValidators.updateStatus, validate, orderController.updateStatus);
router.put('/orders/:id', idParam, orderValidators.update, validate, orderController.update);
router.delete('/orders/:id', idParam, validate, orderController.remove);

router.get('/reviews', reviewController.listAdmin);
router.put('/reviews/:id/approve', idParam, validate, reviewController.approve);
router.put('/reviews/:id/reject', idParam, validate, reviewController.reject);
router.put('/reviews/:id', idParam, reviewValidators.update, validate, reviewController.update);
router.delete('/reviews/:id', idParam, validate, reviewController.remove);

router.get('/vouchers', voucherController.list);
router.post('/vouchers', voucherValidators.create, validate, voucherController.create);
router.put('/vouchers/:id', idParam, voucherValidators.update, validate, voucherController.update);
router.delete('/vouchers/:id', idParam, validate, voucherController.remove);

router.get('/banners', bannerController.list);
router.post('/banners', bannerValidators.create, validate, bannerController.create);
router.put('/banners/:id', idParam, bannerValidators.update, validate, bannerController.update);
router.delete('/banners/:id', idParam, validate, bannerController.remove);

router.get('/chat/stats', chatController.statsAdmin);
router.get('/chat/config', chatController.getConfig);
router.put('/chat/config', chatValidators.updateConfig, validate, chatController.updateConfig);
router.get('/chat/sessions', chatValidators.adminList, validate, chatController.listSessionsAdmin);
router.get('/chat/sessions/:id', idParam, validate, chatController.getSessionAdmin);
router.get('/chat/answers', chatValidators.adminList, validate, chatController.listStoredAnswers);
router.delete('/chat/answers', chatController.clearStoredAnswers);
router.delete('/chat/answers/:id', idParam, validate, chatController.removeStoredAnswer);

router.get('/knowledge', chatController.listKnowledge);
router.post('/knowledge', chatValidators.createKnowledge, validate, chatController.createKnowledge);
router.put('/knowledge/:id', idParam, chatValidators.updateKnowledge, validate, chatController.updateKnowledge);
router.delete('/knowledge/:id', idParam, validate, chatController.removeKnowledge);

router.get('/settings', settingController.list);
router.post('/settings', settingValidators.create, validate, settingController.create);
router.put('/settings/:id', idParam, settingValidators.update, validate, settingController.update);
router.delete('/settings/:id', idParam, validate, settingController.remove);

module.exports = router;
