const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');
const demoService = require('./demoService');

class AuthService {
  async register({ name, email, password, role }) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new AppError('Email already registered', 400);
    }

    const user = await User.create({ name, email, password, role });
    const token = this.generateToken(user._id);

    logger.info(`User registered: ${email}`);
    return { user, token };
  }

  async login({ email, password }) {
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account deactivated. Contact admin.', 401);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = this.generateToken(user._id);
    logger.info(`User logged in: ${email}`);

    if (email === 'admin@example.com') {
      try {
        await demoService.preparePresentationDemo(user._id);
      } catch (error) {
        logger.warn(`Demo bootstrap skipped for ${email}: ${error.message}`);
      }
    }

    return { user, token };
  }

  async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return user;
  }

  async updateSettings(userId, settings) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const prefs = settings.notificationPreferences || {};
    user.notificationPreferences = {
      ...user.notificationPreferences?.toObject?.(),
      ...user.notificationPreferences,
      ...prefs,
      priorityRules: prefs.priorityRules || user.notificationPreferences?.priorityRules,
    };

    if (settings.deviceId !== undefined) {
      user.deviceId = settings.deviceId || null;
    }
    if (settings.oneSignalExternalId !== undefined) {
      user.oneSignalExternalId = settings.oneSignalExternalId || null;
    }
    if (settings.oneSignalSubscriptionId !== undefined) {
      user.oneSignalSubscriptionId = settings.oneSignalSubscriptionId || null;
    }

    await user.save();
    return user;
  }

  async syncPushIdentity(userId, data) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    user.oneSignalExternalId = data.oneSignalExternalId || userId.toString();
    if (data.oneSignalSubscriptionId !== undefined) {
      user.oneSignalSubscriptionId = data.oneSignalSubscriptionId || null;
    }

    await user.save();
    return user;
  }

  generateToken(userId) {
    return jwt.sign({ id: userId }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });
  }
}

module.exports = new AuthService();
