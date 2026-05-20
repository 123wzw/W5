const {
  getShadow,
  updateDesiredState,
  getAllShadows,
  deleteShadow,
  getOrCreateShadow
} = require('../services/shadowService');
const { publishDelta, clearDeltaRetainedMessage } = require('../services/mqttService');

async function getDeviceShadow(req, res) {
  try {
    const { deviceId } = req.params;
    const shadow = await getShadow(deviceId);
    
    if (!shadow) {
      return res.status(404).json({
        error: 'Device shadow not found',
        message: `No shadow found for device: ${deviceId}`
      });
    }
    
    res.json({
      success: true,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error getting device shadow:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function createDeviceShadow(req, res) {
  try {
    const { deviceId } = req.params;
    const shadow = await getOrCreateShadow(deviceId);
    
    res.status(201).json({
      success: true,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error creating device shadow:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function updateDesired(req, res) {
  try {
    const { deviceId } = req.params;
    const { state } = req.body;
    
    if (!state || typeof state !== 'object') {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'state field is required and must be an object'
      });
    }
    
    const shadow = await updateDesiredState(deviceId, state);
    
    if (Object.keys(shadow.state.delta).length > 0) {
      publishDelta(deviceId, shadow.state.delta, shadow.version);
    } else {
      clearDeltaRetainedMessage(deviceId);
    }
    
    res.json({
      success: true,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error updating desired state:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function updateReported(req, res) {
  try {
    const { deviceId } = req.params;
    const { state } = req.body;
    
    if (!state || typeof state !== 'object') {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'state field is required and must be an object'
      });
    }
    
    const { updateReportedState } = require('../services/shadowService');
    const shadow = await updateReportedState(deviceId, state);
    
    res.json({
      success: true,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error updating reported state:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function deleteDeviceShadow(req, res) {
  try {
    const { deviceId } = req.params;
    const shadow = await deleteShadow(deviceId);
    
    if (!shadow) {
      return res.status(404).json({
        error: 'Device shadow not found',
        message: `No shadow found for device: ${deviceId}`
      });
    }
    
    res.json({
      success: true,
      message: `Device shadow for ${deviceId} deleted successfully`,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error deleting device shadow:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function listDeviceShadows(req, res) {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const skip = parseInt(req.query.skip) || 0;
    
    const shadows = await getAllShadows(limit, skip);
    
    res.json({
      success: true,
      count: shadows.length,
      data: shadows
    });
  } catch (error) {
    console.error('[Controller] Error listing device shadows:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function getDelta(req, res) {
  try {
    const { deviceId } = req.params;
    const shadow = await getShadow(deviceId);
    
    if (!shadow) {
      return res.status(404).json({
        error: 'Device shadow not found',
        message: `No shadow found for device: ${deviceId}`
      });
    }
    
    res.json({
      success: true,
      data: {
        version: shadow.version,
        delta: shadow.state.delta
      }
    });
  } catch (error) {
    console.error('[Controller] Error getting delta:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}

module.exports = {
  getDeviceShadow,
  createDeviceShadow,
  updateDesired,
  updateReported,
  deleteDeviceShadow,
  listDeviceShadows,
  getDelta
};
