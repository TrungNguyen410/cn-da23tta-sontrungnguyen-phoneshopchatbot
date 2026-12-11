const express = require('express');
const stockAlertController = require('../controllers/stockAlertController');
const validators = require('../validators/stockAlertValidators');
const validate = require('../middlewares/validate');
const rateLimit = require('../middlewares/rateLimit');
const { optionalProtect } = require('../middlewares/authMiddleware');

const router = express.Router();
// Guests may subscribe by email, so the endpoint is open; the limit keeps it from being abused.
const subscribeLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, namespace: 'stock-alert' });

router.post('/', subscribeLimit, optionalProtect, validators.subscribe, validate, stockAlertController.subscribe);

module.exports = router;
