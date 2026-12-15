const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');

router.get('/theme', settingsController.getPublicTheme);

module.exports = router;
