const mongoose = require('mongoose');

const deviceShadowSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  state: {
    reported: {
      type: Object,
      default: {}
    },
    desired: {
      type: Object,
      default: {}
    },
    delta: {
      type: Object,
      default: {}
    }
  },
  version: {
    type: Number,
    default: 0
  },
  metadata: {
    reported: {
      type: Object,
      default: {}
    },
    desired: {
      type: Object,
      default: {}
    }
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

deviceShadowSchema.methods.incrementVersion = function() {
  this.version += 1;
  this.lastUpdated = new Date();
  return this;
};

deviceShadowSchema.index({ deviceId: 1 }, { unique: true });

module.exports = mongoose.model('DeviceShadow', deviceShadowSchema);
