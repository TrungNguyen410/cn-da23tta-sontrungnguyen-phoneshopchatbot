const express = require('express');
const returnController = require('../controllers/returnController');
const validators = require('../validators/returnValidators');
const { idParam } = require('../validators/commonValidators');
const validate = require('../middlewares/validate');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// Customers handle return/exchange requests for their own orders only.
router.get('/mine', protect, returnController.mine);
router.get('/eligibility/:orderId', protect, validators.orderIdParam, validate, returnController.eligibility);
router.post('/', protect, validators.create, validate, returnController.create);
router.put('/:id/cancel', protect, idParam, validate, returnController.cancelMine);

module.exports = router;
