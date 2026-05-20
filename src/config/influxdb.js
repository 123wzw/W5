const { InfluxDB, Point } = require('@influxdata/influxdb-client');

let writeApi = null;
let queryApi = null;
let isEnabled = false;

function initInfluxDB() {
  const enabled = process.env.INFLUXDB_ENABLED === 'true';
  
  if (!enabled) {
    console.log('[InfluxDB] Disabled by configuration');
    isEnabled = false;
    return null;
  }
  
  const url = process.env.INFLUXDB_URL;
  const token = process.env.INFLUXDB_TOKEN;
  const org = process.env.INFLUXDB_ORG;
  const bucket = process.env.INFLUXDB_BUCKET;
  
  if (!url || !token || !org || !bucket) {
    console.warn('[InfluxDB] Missing configuration, disabling history feature');
    isEnabled = false;
    return null;
  }
  
  try {
    const influxDB = new InfluxDB({ url, token });
    writeApi = influxDB.getWriteApi(org, bucket);
    queryApi = influxDB.getQueryApi(org);
    
    writeApi.useDefaultTags({ service: 'device-shadow' });
    
    isEnabled = true;
    console.log(`[InfluxDB] Connected successfully to ${url}`);
    console.log(`[InfluxDB] Organization: ${org}, Bucket: ${bucket}`);
    
    return { writeApi, queryApi };
  } catch (error) {
    console.error('[InfluxDB] Failed to initialize:', error.message);
    isEnabled = false;
    return null;
  }
}

function getWriteApi() {
  return writeApi;
}

function getQueryApi() {
  return queryApi;
}

function isInfluxDBEnabled() {
  return isEnabled;
}

async function closeInfluxDB() {
  if (writeApi) {
    try {
      await writeApi.close();
      console.log('[InfluxDB] Write API closed');
    } catch (error) {
      console.error('[InfluxDB] Error closing write API:', error);
    }
  }
}

module.exports = {
  initInfluxDB,
  getWriteApi,
  getQueryApi,
  isInfluxDBEnabled,
  closeInfluxDB,
  Point
};
