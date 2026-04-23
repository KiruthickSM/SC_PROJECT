const express = require('express');
const router = express.Router();
const demoCtrl = require('../controllers/demoController');
const { auth } = require('../middleware/auth');

router.use(auth);

router.post('/bootstrap', demoCtrl.bootstrap);

module.exports = router;
