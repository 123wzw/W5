const express = require('express');
const router = express.Router();
const shadowController = require('../controllers/shadowController');

router.get('/shadows', shadowController.listDeviceShadows);

router.post('/shadows/:deviceId', shadowController.createDeviceShadow);

router.get('/shadows/:deviceId', shadowController.getDeviceShadow);

router.delete('/shadows/:deviceId', shadowController.deleteDeviceShadow);

router.patch('/shadows/:deviceId/desired', shadowController.updateDesired);

router.patch('/shadows/:deviceId/reported', shadowController.updateReported);

router.get('/shadows/:deviceId/delta', shadowController.getDelta);

module.exports = router;
