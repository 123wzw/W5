const DeviceShadow = require('../models/DeviceShadow');
const { writeShadowHistory } = require('./historyService');

function deepDiff(obj1, obj2) {
  const diff = {};
  
  for (const key in obj2) {
    if (obj2.hasOwnProperty(key)) {
      if (!obj1.hasOwnProperty(key)) {
        diff[key] = obj2[key];
      } else if (typeof obj2[key] === 'object' && obj2[key] !== null && !Array.isArray(obj2[key])) {
        if (typeof obj1[key] !== 'object' || obj1[key] === null || Array.isArray(obj1[key])) {
          diff[key] = obj2[key];
        } else {
          const nestedDiff = deepDiff(obj1[key], obj2[key]);
          if (Object.keys(nestedDiff).length > 0) {
            diff[key] = nestedDiff;
          }
        }
      } else if (obj1[key] !== obj2[key]) {
        diff[key] = obj2[key];
      }
    }
  }
  
  return diff;
}

function calculateDelta(shadow) {
  return deepDiff(shadow.state.reported, shadow.state.desired);
}

function createTimestampedMetadata(state) {
  const metadata = {};
  const timestamp = new Date().toISOString();
  
  for (const key in state) {
    if (state.hasOwnProperty(key)) {
      if (typeof state[key] === 'object' && state[key] !== null && !Array.isArray(state[key])) {
        metadata[key] = createTimestampedMetadata(state[key]);
      } else {
        metadata[key] = { timestamp };
      }
    }
  }
  
  return metadata;
}

async function getOrCreateShadow(deviceId) {
  let shadow = await DeviceShadow.findOne({ deviceId });
  
  if (!shadow) {
    shadow = new DeviceShadow({
      deviceId,
      state: {
        reported: {},
        desired: {},
        delta: {}
      },
      version: 0
    });
    await shadow.save();
  }
  
  return shadow;
}

async function updateReportedState(deviceId, reportedState) {
  const shadow = await getOrCreateShadow(deviceId);
  
  shadow.state.reported = {
    ...shadow.state.reported,
    ...reportedState
  };
  
  shadow.metadata.reported = createTimestampedMetadata(shadow.state.reported);
  
  shadow.state.delta = calculateDelta(shadow);
  shadow.incrementVersion();
  
  await shadow.save();
  
  setImmediate(() => {
    writeShadowHistory(shadow, 'mqtt');
  });
  
  return shadow;
}

async function updateDesiredState(deviceId, desiredState) {
  const shadow = await getOrCreateShadow(deviceId);
  
  shadow.state.desired = {
    ...shadow.state.desired,
    ...desiredState
  };
  
  shadow.metadata.desired = createTimestampedMetadata(shadow.state.desired);
  
  shadow.state.delta = calculateDelta(shadow);
  shadow.incrementVersion();
  
  await shadow.save();
  
  setImmediate(() => {
    writeShadowHistory(shadow, 'api');
  });
  
  return shadow;
}

async function getShadow(deviceId) {
  return await DeviceShadow.findOne({ deviceId });
}

async function deleteShadow(deviceId) {
  return await DeviceShadow.findOneAndDelete({ deviceId });
}

async function getAllShadows(limit = 100, skip = 0) {
  return await DeviceShadow.find()
    .sort({ lastUpdated: -1 })
    .limit(limit)
    .skip(skip);
}

module.exports = {
  getOrCreateShadow,
  updateReportedState,
  updateDesiredState,
  getShadow,
  deleteShadow,
  getAllShadows,
  calculateDelta
};
