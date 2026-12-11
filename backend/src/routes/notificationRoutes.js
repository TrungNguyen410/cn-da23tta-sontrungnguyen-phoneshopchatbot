const express = require('express');
const notificationController = require('../controllers/notificationController');
const { idParam } = require('../validators/commonValidators');
const validate = require('../middlewares/validate');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// Every route acts on the signed-in user's own notifications only.
router.get('/', protect, notificationController.list);
router.put('/read-all', protect, notificationController.markAllRead);
router.put('/:id/read', protect, idParam, validate, notificationController.markRead);

module.exports = router;
