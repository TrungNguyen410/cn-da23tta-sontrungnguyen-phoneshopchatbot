const express = require('express');
const createCrudController = require('../controllers/crudController');
const { contactService } = require('../services');
const validators = require('../validators/contactValidators');
const { idParam } = require('../validators/commonValidators');
const validate = require('../middlewares/validate');
const { authorize, protect } = require('../middlewares/authMiddleware');
const rateLimit = require('../middlewares/rateLimit');

const router = express.Router();
const controller = createCrudController(contactService, 'Contact');
const adminOnly = [protect, authorize('admin')];
// Public form: a few messages per visitor is plenty and stops it being used to flood the inbox.
const contactLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, namespace: 'contact' });

// Counted after validation, so a visitor fixing typos does not use up their attempts.
router.post('/', validators.create, validate, contactLimit, controller.create);
router.get('/', adminOnly, controller.list);
router.get('/:id', adminOnly, idParam, validate, controller.getById);
router.put('/:id', adminOnly, idParam, validators.update, validate, controller.update);
router.delete('/:id', adminOnly, idParam, validate, controller.remove);

module.exports = router;
