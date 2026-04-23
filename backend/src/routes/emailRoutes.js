const express = require('express');
const router = express.Router();
const emailCtrl = require('../controllers/emailController');
const { auth, authorize } = require('../middleware/auth');
const auditLogger = require('../middleware/auditLogger');

router.use(auth);

router.get('/logs', emailCtrl.getEmailLogs);
router.post('/retry-failed', authorize('admin'), auditLogger('EMAIL_RETRY'), emailCtrl.retryFailed);

module.exports = router;
