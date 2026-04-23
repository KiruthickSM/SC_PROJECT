const mongoose = require('mongoose');

const azureDevOpsConfigSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    organization: {
      type: String,
      required: true,
      trim: true,
    },
    project: {
      type: String,
      required: true,
      trim: true,
    },
    pat: {
      type: String,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastSyncAt: {
      type: Date,
      default: null,
    },
    syncIntervalMinutes: {
      type: Number,
      default: 5,
    },
    // Track which events to monitor
    monitoredEvents: {
      buildStatus: { type: Boolean, default: true },
      workItemAssigned: { type: Boolean, default: true },
      prStatusChange: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AzureDevOpsConfig', azureDevOpsConfigSchema);
