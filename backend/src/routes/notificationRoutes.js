const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const notifCtrl = require('../controllers/notificationController');
const { auth, authorize } = require('../middleware/auth');
const auditLogger = require('../middleware/auditLogger');

router.use(auth);

router.get('/', notifCtrl.findAll);
router.get('/mine', notifCtrl.findByRecipient);
router.get('/unread-count', notifCtrl.getUnreadCount);
router.get('/:id', notifCtrl.findById);

router.post(
  '/',
  auditLogger('CREATE_NOTIFICATION'),
  [
    body('title').optional().trim(),
    body('message').trim().notEmpty().withMessage('Message is required'),
    body('recipient').optional().isMongoId().withMessage('Valid recipient ID is required'),
    body('userId').optional().isMongoId().withMessage('Valid userId is required'),
    body('type').optional().isIn(['email', 'in-app', 'both']).withMessage('Invalid type'),
    body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority'),
  ],
  notifCtrl.create
);

router.put(
  '/:id',
  auditLogger('UPDATE_NOTIFICATION'),
  notifCtrl.update
);

router.delete('/:id', auditLogger('DELETE_NOTIFICATION'), notifCtrl.delete);

router.patch('/:id/read', notifCtrl.markAsRead);
router.patch('/:id/unread', notifCtrl.markAsUnread);
router.patch('/:id/email-alert', notifCtrl.toggleEmailAlert);
router.patch('/mark-all-read', notifCtrl.markAllAsRead);

module.exports = router;
