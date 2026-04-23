const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notification',
    },
    recipient: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'failed', 'retrying'],
      default: 'queued',
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    lastError: {
      type: String,
    },
    sentAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    templateName: {
      type: String,
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ status: 1 });
emailLogSchema.index({ notificationId: 1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
