const mqtt = require('mqtt');
const { updateReportedState, getShadow } = require('./shadowService');

let client = null;

function extractDeviceIdFromTopic(topic) {
  const parts = topic.split('/');
  if (parts.length >= 2) {
    return parts[1];
  }
  return null;
}

async function pushDeltaIfExists(deviceId) {
  try {
    const shadow = await getShadow(deviceId);
    if (shadow && Object.keys(shadow.state.delta).length > 0) {
      console.log(`[MQTT] Device ${deviceId} came online, pushing pending delta`);
      publishDelta(deviceId, shadow.state.delta, shadow.version);
    }
  } catch (error) {
    console.error(`[MQTT] Error pushing pending delta for ${deviceId}:`, error.message);
  }
}

function initMqttClient(options) {
  const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;
  
  const mqttOptions = {
    clientId: `shadow-service-${Math.random().toString(16).substr(2, 8)}`,
    clean: true,
    connectTimeout: 4000,
    reconnectPeriod: 1000
  };
  
  if (username) {
    mqttOptions.username = username;
  }
  if (password) {
    mqttOptions.password = password;
  }
  
  client = mqtt.connect(brokerUrl, mqttOptions);
  
  client.on('connect', () => {
    console.log(`[MQTT] Connected to broker: ${brokerUrl}`);
    
    const reportedTopic = process.env.MQTT_TOPIC_REPORTED || 'devices/+/reported';
    const onlineTopic = process.env.MQTT_TOPIC_ONLINE || 'devices/+/online';
    
    client.subscribe([reportedTopic, onlineTopic], (err) => {
      if (err) {
        console.error('[MQTT] Failed to subscribe to topics:', err);
      } else {
        console.log(`[MQTT] Subscribed to topics: ${reportedTopic}, ${onlineTopic}`);
      }
    });
  });
  
  client.on('message', async (topic, message) => {
    try {
      const deviceId = extractDeviceIdFromTopic(topic);
      if (!deviceId) {
        console.warn(`[MQTT] Could not extract deviceId from topic: ${topic}`);
        return;
      }
      
      if (topic.endsWith('/online')) {
        console.log(`[MQTT] Device ${deviceId} came online`);
        await pushDeltaIfExists(deviceId);
        return;
      }
      
      if (topic.endsWith('/reported')) {
        const payload = JSON.parse(message.toString());
        console.log(`[MQTT] Received reported state from device ${deviceId}:`, payload);
        
        const shadow = await updateReportedState(deviceId, payload.state || payload);
        
        if (Object.keys(shadow.state.delta).length > 0) {
          publishDelta(deviceId, shadow.state.delta, shadow.version);
        } else {
          clearDeltaRetainedMessage(deviceId);
        }
      }
    } catch (error) {
      console.error('[MQTT] Error processing message:', error.message);
    }
  });
  
  client.on('error', (error) => {
    console.error('[MQTT] Connection error:', error);
  });
  
  client.on('close', () => {
    console.log('[MQTT] Connection closed');
  });
  
  client.on('reconnect', () => {
    console.log('[MQTT] Reconnecting...');
  });
  
  return client;
}

function publishDelta(deviceId, delta, version) {
  if (!client || !client.connected) {
    console.warn('[MQTT] Client not connected, cannot publish delta');
    return;
  }
  
  const deltaTopic = `${process.env.MQTT_TOPIC_DELTA_PREFIX || 'devices/'}${deviceId}/delta`;
  const message = JSON.stringify({
    version,
    state: delta,
    timestamp: new Date().toISOString()
  });
  
  client.publish(deltaTopic, message, { qos: 1, retain: true }, (err) => {
    if (err) {
      console.error(`[MQTT] Failed to publish delta to ${deltaTopic}:`, err);
    } else {
      console.log(`[MQTT] Published delta to ${deltaTopic}:`, message);
    }
  });
}

function clearDeltaRetainedMessage(deviceId) {
  if (!client || !client.connected) {
    return;
  }
  
  const deltaTopic = `${process.env.MQTT_TOPIC_DELTA_PREFIX || 'devices/'}${deviceId}/delta`;
  client.publish(deltaTopic, '', { qos: 1, retain: true }, (err) => {
    if (err) {
      console.error(`[MQTT] Failed to clear retained delta for ${deviceId}:`, err);
    }
  });
}

function publishMessage(topic, message, options = {}) {
  if (!client || !client.connected) {
    return Promise.reject(new Error('MQTT client not connected'));
  }
  
  return new Promise((resolve, reject) => {
    client.publish(topic, message, options, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

function getMqttClient() {
  return client;
}

function disconnectMqttClient() {
  if (client) {
    client.end();
    console.log('[MQTT] Client disconnected');
  }
}

module.exports = {
  initMqttClient,
  publishDelta,
  clearDeltaRetainedMessage,
  publishMessage,
  getMqttClient,
  disconnectMqttClient
};
