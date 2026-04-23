const Notification = require('../models/Notification');
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');
const { emailQueue } = require('./queueService');
const priorityRuleService = require('./priorityRuleService');
const oneSignalService = require('./oneSignalService');
const logger = require('../config/logger');

function sanitizeText(value) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePriority(value) {
  const normalized = String(value || '').toLowerCase();
  if (['high', 'medium', 'low'].includes(normalized)) return normalized;
  return null;
}

class NotificationService {
  async create(data, senderId) {
    return this.trigger({
      ...data,
      senderId,
      source: data.source || 'manual',
    });
  }

  async trigger(data) {
    const recipientId = data.recipient || data.userId;
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      throw new AppError('Recipient user not found', 404);
    }

    const title = sanitizeText(data.title || 'Notification');
    const message = sanitizeText(data.message);
    if (!message) {
      throw new AppError('Message is required', 400);
    }

    const type = sanitizeText(data.type || 'event').toLowerCase();
    const appName = sanitizeText(data.appName || '');
    const packageName = sanitizeText(data.packageName || '');

    const resolvedPriority = normalizePriority(data.priority) || priorityRuleService.resolvePriority({
      appName,
      packageName,
      title,
      message,
      type,
      userRules: recipient.notificationPreferences?.priorityRules,
    }).priority;

    const pushEnabled = data.pushAlertEnabled !== undefined
      ? !!data.pushAlertEnabled
      : recipient.notificationPreferences?.pushNotificationsEnabled !== false;

    const notification = await Notification.create({
      title,
      message,
      type,
      priority: resolvedPriority,
      status: 'delivered',
      recipient: recipient._id,
      userId: recipient._id.toString(),
      sender: data.senderId || null,
      appName: appName || null,
      packageName: packageName || null,
      capturedAt: data.timestamp ? new Date(data.timestamp) : null,
      emailAlertEnabled: data.emailAlertEnabled !== undefined ? !!data.emailAlertEnabled : true,
      pushAlertEnabled: pushEnabled,
      pushStatus: pushEnabled ? 'pending' : 'skipped',
      source: data.source || 'website-event',
      metadata: {
        ...(data.metadata || {}),
        path: data.path || '/notifications',
      },
    });

    if (pushEnabled && recipient.oneSignalExternalId) {
      try {
        const pushResponse = await oneSignalService.sendPushNotification({
          externalUserId: recipient.oneSignalExternalId,
          title,
          message,
          path: data.path || '/notifications',
          priority: resolvedPriority,
        });

        notification.pushStatus = 'sent';
        notification.source = notification.source || 'onesignal';
        notification.metadata = {
          ...notification.metadata,
          oneSignalNotificationId: pushResponse.id || null,
        };
        await notification.save();
      } catch (error) {
        notification.pushStatus = 'failed';
        notification.metadata = {
          ...notification.metadata,
          pushError: error.message,
        };
        await notification.save();
      }
    }

    if (this.shouldSendEmail(notification, recipient)) {
      await emailQueue.add('send-notification-alert', {
        notificationId: notification._id.toString(),
        userId: recipient._id.toString(),
      });
    }

    logger.info(`Notification stored and processed: ${notification._id}`);
    return notification;
  }

  shouldSendEmail(notification, user) {
    const prefs = user.notificationPreferences || {};
    if (!notification.emailAlertEnabled) return false;
    if (notification.priority === 'high') return true;
    if (!prefs.emailAlertsEnabled) return false;
    if (prefs.onlyHighPriorityAlerts) return notification.priority === 'high';
    return true;
  }

  async findAll(query = {}) {
    const { page = 1, limit = 20, type, priority, status, date } = query;
    const filter = {};

    if (type) filter.type = type;
    if (priority) filter.priority = normalizePriority(priority) || priority;
    if (status) filter.status = status;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      filter.createdAt = { $gte: start, $lt: end };
    }

    return this.queryNotifications(filter, page, limit, true);
  }

  async findByRecipient(userId, query = {}) {
    const { page = 1, limit = 20, type, priority, status, date } = query;
    const filter = { recipient: userId };

    if (type) filter.type = type;
    if (priority) filter.priority = normalizePriority(priority) || priority;
    if (status) filter.status = status;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      filter.createdAt = { $gte: start, $lt: end };
    }

    return this.queryNotifications(filter, page, limit, false);
  }

  async queryNotifications(filter, page, limit, includeRecipient) {
    const skip = (page - 1) * limit;
    const query = Notification.find(filter)
      .populate('sender', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    if (includeRecipient) {
      query.populate('recipient', 'name email notificationPreferences');
    }

    const [notifications, total] = await Promise.all([
      query,
      Notification.countDocuments(filter),
    ]);

    return {
      notifications,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id, userId, isAdmin = false) {
    const notification = await Notification.findById(id)
      .populate('recipient', 'name email')
      .populate('sender', 'name email');

    if (!notification) {
      throw new AppError('Notification not found', 404);
    }
    if (!isAdmin && notification.recipient?._id?.toString() !== userId.toString()) {
      throw new AppError('Notification not found', 404);
    }
    return notification;
  }

  async update(id, data, userId, isAdmin = false) {
    const notification = await Notification.findById(id);
    if (!notification) throw new AppError('Notification not found', 404);
    if (!isAdmin && notification.recipient.toString() !== userId.toString()) {
      throw new AppError('Notification not found', 404);
    }

    if (data.title !== undefined) notification.title = sanitizeText(data.title);
    if (data.message !== undefined) notification.message = sanitizeText(data.message);
    if (data.priority !== undefined) notification.priority = normalizePriority(data.priority) || notification.priority;
    if (data.status !== undefined) notification.status = data.status;
    if (data.emailAlertEnabled !== undefined) notification.emailAlertEnabled = !!data.emailAlertEnabled;
    if (data.pushAlertEnabled !== undefined) notification.pushAlertEnabled = !!data.pushAlertEnabled;

    await notification.save();
    return notification;
  }

  async delete(id, userId, isAdmin = false) {
    const notification = await Notification.findById(id);
    if (!notification) throw new AppError('Notification not found', 404);
    if (!isAdmin && notification.recipient.toString() !== userId.toString()) {
      throw new AppError('Notification not found', 404);
    }
    await notification.deleteOne();
    return notification;
  }

  async markAsRead(id, userId) {
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { status: 'read', readStatus: true, readAt: new Date() },
      { new: true }
    );
    if (!notification) throw new AppError('Notification not found', 404);
    return notification;
  }

  async markAsUnread(id, userId) {
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { status: 'delivered', readStatus: false, readAt: null },
      { new: true }
    );
    if (!notification) throw new AppError('Notification not found', 404);
    return notification;
  }

  async toggleEmailAlert(id, userId, enabled) {
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { emailAlertEnabled: !!enabled },
      { new: true }
    );
    if (!notification) throw new AppError('Notification not found', 404);
    return notification;
  }

  async markAllAsRead(userId) {
    await Notification.updateMany(
      { recipient: userId, status: { $ne: 'read' } },
      { status: 'read', readStatus: true, readAt: new Date() }
    );
  }

  async getUnreadCount(userId) {
    return Notification.countDocuments({ recipient: userId, status: { $ne: 'read' } });
  }

  async getScheduledNotifications() {
    return Notification.find({
      status: 'pending',
      scheduledAt: { $ne: null, $lte: new Date() },
    })
      .populate('recipient', 'email name')
      .sort({ scheduledAt: 1 });
  }
}

module.exports = new NotificationService();
