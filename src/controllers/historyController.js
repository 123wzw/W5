const { isInfluxDBEnabled } = require('../config/influxdb');
const {
  queryShadowHistory,
  getShadowAtTime,
  getShadowTimeline
} = require('../services/historyService');

async function getHistory(req, res) {
  try {
    if (!isInfluxDBEnabled()) {
      return res.status(503).json({
        success: false,
        error: 'History service unavailable',
        message: 'InfluxDB is not configured or enabled'
      });
    }
    
    const { deviceId } = req.params;
    const { startTime, endTime, limit } = req.query;
    
    const limitNum = limit ? parseInt(limit) : 100;
    
    const history = await queryShadowHistory(deviceId, startTime, endTime, limitNum);
    
    res.json({
      success: true,
      count: history.length,
      data: history
    });
  } catch (error) {
    console.error('[Controller] Error getting history:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function getTimeline(req, res) {
  try {
    if (!isInfluxDBEnabled()) {
      return res.status(503).json({
        success: false,
        error: 'History service unavailable',
        message: 'InfluxDB is not configured or enabled'
      });
    }
    
    const { deviceId } = req.params;
    const { startTime, endTime, limit } = req.query;
    
    const limitNum = limit ? parseInt(limit) : 100;
    
    const timeline = await getShadowTimeline(deviceId, startTime, endTime, limitNum);
    
    res.json({
      success: true,
      data: timeline
    });
  } catch (error) {
    console.error('[Controller] Error getting timeline:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function getAtTime(req, res) {
  try {
    if (!isInfluxDBEnabled()) {
      return res.status(503).json({
        success: false,
        error: 'History service unavailable',
        message: 'InfluxDB is not configured or enabled'
      });
    }
    
    const { deviceId } = req.params;
    const { timestamp } = req.query;
    
    if (!timestamp) {
      return res.status(400).json({
        success: false,
        error: 'Missing parameter',
        message: 'timestamp query parameter is required'
      });
    }
    
    const shadow = await getShadowAtTime(deviceId, timestamp);
    
    if (!shadow) {
      return res.status(404).json({
        success: false,
        error: 'Not found',
        message: `No shadow found for device ${deviceId} at ${timestamp}`
      });
    }
    
    res.json({
      success: true,
      data: shadow
    });
  } catch (error) {
    console.error('[Controller] Error getting shadow at time:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
}

async function compareVersions(req, res) {
  try {
    if (!isInfluxDBEnabled()) {
      return res.status(503).json({
        success: false,
        error: 'History service unavailable',
        message: 'InfluxDB is not configured or enabled'
      });
    }
    
    const { deviceId } = req.params;
    const { fromTimestamp, toTimestamp } = req.query;
    
    if (!fromTimestamp || !toTimestamp) {
      return res.status(400).json({
        success: false,
        error: 'Missing parameters',
        message: 'fromTimestamp and toTimestamp query parameters are required'
      });
    }
    
    const [fromShadow, toShadow] = await Promise.all([
      getShadowAtTime(deviceId, fromTimestamp),
      getShadowAtTime(deviceId, toTimestamp)
    ]);
    
    if (!fromShadow) {
      return res.status(404).json({
        success: false,
        error: 'Not found',
        message: `No shadow found for device ${deviceId} at ${fromTimestamp}`
      });
    }
    
    if (!toShadow) {
      return res.status(404).json({
        success: false,
        error: 'Not found',
        message: `No shadow found for device ${deviceId} at ${toTimestamp}`
      });
    }
    
    const diff = {
      from: fromShadow,
      to: toShadow,
      changes: {
        reported: calculateChanges(fromShadow.state.reported, toShadow.state.reported),
        desired: calculateChanges(fromShadow.state.desired, toShadow.state.desired)
      }
    };
    
    res.json({
      success: true,
      data: diff
    });
  } catch (error) {
    console.error('[Controller] Error comparing versions:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
}

function calculateChanges(obj1, obj2) {
  const changes = {
    added: {},
    removed: {},
    updated: {}
  };
  
  for (const key in obj2) {
    if (obj2.hasOwnProperty(key)) {
      if (!obj1.hasOwnProperty(key)) {
        changes.added[key] = obj2[key];
      } else if (JSON.stringify(obj1[key]) !== JSON.stringify(obj2[key])) {
        changes.updated[key] = {
          from: obj1[key],
          to: obj2[key]
        };
      }
    }
  }
  
  for (const key in obj1) {
    if (obj1.hasOwnProperty(key) && !obj2.hasOwnProperty(key)) {
      changes.removed[key] = obj1[key];
    }
  }
  
  return changes;
}

module.exports = {
  getHistory,
  getTimeline,
  getAtTime,
  compareVersions
};
