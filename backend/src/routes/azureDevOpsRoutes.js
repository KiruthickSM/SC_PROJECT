const express = require('express');
const router = express.Router();
const azureCtrl = require('../controllers/azureDevOpsController');
const { auth } = require('../middleware/auth');
const auditLogger = require('../middleware/auditLogger');

router.use(auth);

router.post('/config', azureCtrl.saveConfig);
router.get('/config', azureCtrl.getConfig);
router.get('/connectivity', azureCtrl.getConnectivityStatus);
router.post('/test-connection', azureCtrl.testConnection);
router.get('/builds', azureCtrl.getBuildStatuses);
router.get('/work-items', azureCtrl.getWorkItems);
router.get('/pull-requests', azureCtrl.getPullRequests);
router.post('/sync', auditLogger('AZURE_SYNC'), azureCtrl.syncNow);

module.exports = router;
