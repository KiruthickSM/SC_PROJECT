const { emailQueue } = require('../services/queueService');
const emailService = require('../services/emailService');
const Notification = require('../models/Notification');
const User = require('../models/User');
const logger = require('../config/logger');

// Process email jobs from the Bull queue
emailQueue.process('send-email', async (job) => {
  const { notificationId, recipient, title, message, priority, templateName } = job.data;

  logger.info(`Processing email job for notification: ${notificationId}`);

  try {
    await emailService.sendNotificationEmail(
      notificationId,
      recipient,
      title,
      message,
      priority
    );

    // Update notification status
    await Notification.findByIdAndUpdate(notificationId, {
      status: 'sent',
      sentAt: new Date(),
    });

    return { success: true, notificationId };
  } catch (error) {
    // Update notification as failed
    await Notification.findByIdAndUpdate(notificationId, {
      status: 'failed',
    });

    logger.error(`Email worker failed for ${notificationId}: ${error.message}`);
    throw error;
  }
});

emailQueue.process('send-notification-alert', async (job) => {
  const { notificationId, userId } = job.data;
  const [notification, user] = await Promise.all([
    Notification.findById(notificationId),
    User.findById(userId),
  ]);

  if (!notification || !user) {
    logger.warn(`Skipping alert job ${job.id}; notification or user missing`);
    return { skipped: true };
  }

  await emailService.sendNotificationAlert(notification, user);

  await Notification.findByIdAndUpdate(notificationId, {
    status: notification.status === 'pending' ? 'sent' : notification.status,
    sentAt: notification.sentAt || new Date(),
  });

  return { success: true, notificationId };
});

logger.info('Email worker started and listening for jobs...');
