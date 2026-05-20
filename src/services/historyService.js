const { getWriteApi, getQueryApi, isInfluxDBEnabled, Point } = require('../config/influxdb');

function flattenObject(obj, prefix = '') {
  const result = {};
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const newKey = prefix ? `${prefix}_${key}` : key;
      
      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        Object.assign(result, flattenObject(obj[key], newKey));
      } else {
        result[newKey] = obj[key];
      }
    }
  }
  
  return result;
}

function writeShadowHistory(shadow, source = 'api') {
  if (!isInfluxDBEnabled()) {
    return;
  }
  
  const writeApi = getWriteApi();
  if (!writeApi) {
    return;
  }
  
  try {
    const point = new Point('device_shadow')
      .tag('deviceId', shadow.deviceId)
      .tag('source', source)
      .intField('version', shadow.version)
      .stringField('reported_json', JSON.stringify(shadow.state.reported))
      .stringField('desired_json', JSON.stringify(shadow.state.desired))
      .stringField('delta_json', JSON.stringify(shadow.state.delta))
      .timestamp(new Date(shadow.lastUpdated));
    
    const reportedFlat = flattenObject(shadow.state.reported, 'reported');
    for (const [key, value] of Object.entries(reportedFlat)) {
      if (typeof value === 'number') {
        point.floatField(key, value);
      } else if (typeof value === 'boolean') {
        point.booleanField(key, value);
      } else if (typeof value === 'string') {
        point.stringField(key, value);
      }
    }
    
    const desiredFlat = flattenObject(shadow.state.desired, 'desired');
    for (const [key, value] of Object.entries(desiredFlat)) {
      if (typeof value === 'number') {
        point.floatField(key, value);
      } else if (typeof value === 'boolean') {
        point.booleanField(key, value);
      } else if (typeof value === 'string') {
        point.stringField(key, value);
      }
    }
    
    writeApi.writePoint(point);
    
    console.log(`[History] Wrote shadow history for ${shadow.deviceId} (v${shadow.version})`);
  } catch (error) {
    console.error('[History] Error writing shadow history:', error.message);
  }
}

async function queryShadowHistory(deviceId, startTime, endTime, limit = 100) {
  if (!isInfluxDBEnabled()) {
    throw new Error('InfluxDB is not enabled');
  }
  
  const queryApi = getQueryApi();
  if (!queryApi) {
    throw new Error('InfluxDB query API not available');
  }
  
  const bucket = process.env.INFLUXDB_BUCKET;
  const org = process.env.INFLUXDB_ORG;
  
  let timeFilter = '';
  if (startTime) {
    timeFilter += `and r._time >= ${new Date(startTime).toISOString()}`;
  }
  if (endTime) {
    timeFilter += ` and r._time <= ${new Date(endTime).toISOString()}`;
  }
  
  const fluxQuery = `
    from(bucket: "${bucket}")
      |> range(start: ${startTime ? new Date(startTime).toISOString() : '-30d'}, stop: ${endTime ? new Date(endTime).toISOString() : 'now()'})
      |> filter(fn: (r) => r._measurement == "device_shadow")
      |> filter(fn: (r) => r.deviceId == "${deviceId}")
      |> filter(fn: (r) => r._field == "reported_json" or r._field == "desired_json" or r._field == "delta_json" or r._field == "version")
      |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
      |> limit(n: ${limit})
  `;
  
  try {
    const rows = await queryApi.collectRows(fluxQuery);
    
    const history = rows.map(row => ({
      timestamp: row._time,
      version: row.version ? parseInt(row.version) : null,
      state: {
        reported: row.reported_json ? JSON.parse(row.reported_json) : {},
        desired: row.desired_json ? JSON.parse(row.desired_json) : {},
        delta: row.delta_json ? JSON.parse(row.delta_json) : {}
      }
    }));
    
    return history;
  } catch (error) {
    console.error('[History] Error querying shadow history:', error.message);
    throw error;
  }
}

async function getShadowAtTime(deviceId, timestamp) {
  if (!isInfluxDBEnabled()) {
    throw new Error('InfluxDB is not enabled');
  }
  
  const queryApi = getQueryApi();
  if (!queryApi) {
    throw new Error('InfluxDB query API not available');
  }
  
  const bucket = process.env.INFLUXDB_BUCKET;
  
  const fluxQuery = `
    from(bucket: "${bucket}")
      |> range(start: 0, stop: ${new Date(timestamp).toISOString()})
      |> filter(fn: (r) => r._measurement == "device_shadow")
      |> filter(fn: (r) => r.deviceId == "${deviceId}")
      |> filter(fn: (r) => r._field == "reported_json" or r._field == "desired_json" or r._field == "delta_json" or r._field == "version")
      |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
      |> limit(n: 1)
  `;
  
  try {
    const rows = await queryApi.collectRows(fluxQuery);
    
    if (rows.length === 0) {
      return null;
    }
    
    const row = rows[0];
    return {
      timestamp: row._time,
      version: row.version ? parseInt(row.version) : null,
      state: {
        reported: row.reported_json ? JSON.parse(row.reported_json) : {},
        desired: row.desired_json ? JSON.parse(row.desired_json) : {},
        delta: row.delta_json ? JSON.parse(row.delta_json) : {}
      }
    };
  } catch (error) {
    console.error('[History] Error getting shadow at time:', error.message);
    throw error;
  }
}

async function getShadowTimeline(deviceId, startTime, endTime, limit = 100) {
  const history = await queryShadowHistory(deviceId, startTime, endTime, limit);
  
  const timeline = {
    deviceId,
    range: {
      start: startTime || null,
      end: endTime || null
    },
    count: history.length,
    points: history.map(h => ({
      timestamp: h.timestamp,
      version: h.version
    })),
    history
  };
  
  return timeline;
}

function flushHistory() {
  if (!isInfluxDBEnabled()) {
    return Promise.resolve();
  }
  
  const writeApi = getWriteApi();
  if (!writeApi) {
    return Promise.resolve();
  }
  
  return writeApi.flush().catch(err => {
    console.error('[History] Error flushing history:', err);
  });
}

module.exports = {
  writeShadowHistory,
  queryShadowHistory,
  getShadowAtTime,
  getShadowTimeline,
  flushHistory
};
