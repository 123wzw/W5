const express = require('express');
const router = express.Router();
const historyController = require('../controllers/historyController');

router.get('/shadows/:deviceId/history', historyController.getHistory);

router.get('/shadows/:deviceId/timeline', historyController.getTimeline);

router.get('/shadows/:deviceId/at-time', historyController.getAtTime);

router.get('/shadows/:deviceId/compare', historyController.compareVersions);

module.exports = router;
