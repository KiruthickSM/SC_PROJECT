const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'user'],
      default: 'user',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    deviceId: {
      type: String,
      trim: true,
      default: null,
    },
    oneSignalExternalId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    oneSignalSubscriptionId: {
      type: String,
      trim: true,
      default: null,
    },
    notificationPreferences: {
      pushNotificationsEnabled: {
        type: Boolean,
        default: true,
      },
      emailAlertsEnabled: {
        type: Boolean,
        default: true,
      },
      onlyHighPriorityAlerts: {
        type: Boolean,
        default: true,
      },
      dailySummaryEnabled: {
        type: Boolean,
        default: false,
      },
      priorityRules: {
        type: [
          {
            name: String,
            matchType: {
              type: String,
              enum: ['package', 'app'],
              default: 'package',
            },
            pattern: String,
            priority: {
              type: String,
              enum: ['low', 'medium', 'high'],
              default: 'low',
            },
          },
        ],
        default: [
          { name: 'Banking Apps', matchType: 'package', pattern: 'bank', priority: 'high' },
          { name: 'UPI and Wallets', matchType: 'package', pattern: 'pay', priority: 'high' },
          { name: 'UPI Apps', matchType: 'package', pattern: 'paisa', priority: 'high' },
          { name: 'Wallet App Names', matchType: 'app', pattern: 'pay', priority: 'high' },
          { name: 'Work Apps', matchType: 'package', pattern: 'teams', priority: 'medium' },
          { name: 'Work Mail', matchType: 'package', pattern: 'outlook', priority: 'medium' },
          { name: 'Social Apps', matchType: 'package', pattern: 'instagram', priority: 'low' },
          { name: 'Social Chat', matchType: 'package', pattern: 'whatsapp', priority: 'low' },
        ],
      },
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
