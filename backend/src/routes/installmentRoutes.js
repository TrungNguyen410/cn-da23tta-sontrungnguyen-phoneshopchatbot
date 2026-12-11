const express = require('express');
const installmentController = require('../controllers/installmentController');
const validators = require('../validators/installmentValidators');
const validate = require('../middlewares/validate');
const rateLimit = require('../middlewares/rateLimit');
const { optionalProtect } = require('../middlewares/authMiddleware');

const router = express.Router();
// Guests may ask for a call back too, so the endpoint is open; the limit keeps it from being abused.
const requestLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, namespace: 'installment' });

router.post('/', requestLimit, optionalProtect, validators.create, validate, installmentController.create);

module.exports = router;
