const cron = require('node-cron');
const notificationService = require('../services/notificationService');
const emailQueue = require('../services/queueService').emailQueue;
const emailService = require('../services/emailService');
const logger = require('../config/logger');

class Scheduler {
  start() {
    // Process scheduled notifications every minute
    cron.schedule('* * * * *', async () => {
      try {
        await this.processScheduled();
      } catch (error) {
        logger.error(`Scheduled notification cron error: ${error.message}`);
      }
    });

    // Retry failed emails every 10 minutes
    cron.schedule('*/10 * * * *', async () => {
      try {
        await this.retryEmails();
      } catch (error) {
        logger.error(`Email retry cron error: ${error.message}`);
      }
    });

    logger.info('Scheduler started (scheduled notifications + email retries)');
  }

  async processScheduled() {
    try {
      const notifications = await notificationService.getScheduledNotifications();

      for (const notification of notifications) {
        // Queue email if needed
        if (notification.type === 'email' || notification.type === 'both') {
          await emailQueue.add('send-email', {
            notificationId: notification._id.toString(),
            recipient: notification.recipient.toString(),
            title: notification.title,
            message: notification.message,
            priority: notification.priority,
          });
        }

        // Update status for in-app notifications
        if (notification.type === 'in-app') {
          notification.status = 'delivered';
          notification.sentAt = new Date();
          await notification.save();
        }

        if (notification.type === 'event' || notification.type === 'system' || notification.type === 'manual') {
          notification.status = 'delivered';
          notification.sentAt = new Date();
          await notification.save();
        }
      }

      if (notifications.length > 0) {
        logger.info(`Processed ${notifications.length} scheduled notifications`);
      }
    } catch (error) {
      logger.error('Scheduled notification processing error:', error.message);
    }
  }

  async retryEmails() {
    try {
      await emailService.retryFailedEmails();
    } catch (error) {
      logger.error('Email retry error:', error.message);
    }
  }
}

module.exports = new Scheduler();
