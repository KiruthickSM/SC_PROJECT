const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const notifCtrl = require('../controllers/notificationController');
const { auth } = require('../middleware/auth');
const auditLogger = require('../middleware/auditLogger');

router.use(auth);

router.post(
  '/',
  auditLogger('CREATE_NOTIFICATION'),
  [
    body('userId').optional().isMongoId().withMessage('Valid userId is required'),
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('message').trim().notEmpty().withMessage('Message is required'),
    body('type').optional().isIn(['event', 'system', 'manual']).withMessage('Invalid type'),
    body('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'low', 'medium', 'high']).withMessage('Invalid priority'),
  ],
  notifCtrl.notify
);

module.exports = router;
