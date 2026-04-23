const express = require('express');
const router = express.Router();
const auditCtrl = require('../controllers/auditLogController');
const { auth, authorize } = require('../middleware/auth');

router.use(auth, authorize('admin'));

router.get('/', auditCtrl.getAuditLogs);

module.exports = router;
