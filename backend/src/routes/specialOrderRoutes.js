const express = require('express');
const specialOrderController = require('../controllers/specialOrderController');
const validators = require('../validators/specialOrderValidators');
const { idParam } = require('../validators/commonValidators');
const validate = require('../middlewares/validate');
const { protect } = require('../middlewares/authMiddleware');
const rateLimit = require('../middlewares/rateLimit');

const router = express.Router();

const createLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, namespace: 'special-order-create' });

// "Đặt hàng theo yêu cầu": like placing an order, it needs a logged-in account.
router.get('/mine', protect, specialOrderController.mine);
router.post('/', protect, createLimit, validators.create, validate, specialOrderController.create);
router.get('/:id', protect, idParam, validate, specialOrderController.getMine);
router.put('/:id/cancel', protect, idParam, validators.cancel, validate, specialOrderController.cancelMine);
router.put('/:id/refund-account', protect, idParam, validators.refundAccount, validate, specialOrderController.setRefundAccount);

module.exports = router;
