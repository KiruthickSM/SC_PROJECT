const nodemailer = require('nodemailer');
const Handlebars = require('handlebars');
const config = require('../config');
const logger = require('../config/logger');
const EmailLog = require('../models/EmailLog');
const User = require('../models/User');

// Email templates
const templates = {
  default: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1e40af; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px;">🔔 Notification System</h1>
      </div>
      <div style="padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
        <h2 style="color: #1e40af;">{{title}}</h2>
        <p style="color: #374151; line-height: 1.6;">{{message}}</p>
        {{#if priorityBadge}}
          <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600; color: white; background: {{priorityColor}};">
            {{priorityLabel}} Priority
          </span>
        {{/if}}
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 12px;">This is an automated notification. Please do not reply to this email.</p>
      </div>
    </div>
  `,
  critical: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #dc2626; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px;">🚨 Critical Alert</h1>
      </div>
      <div style="padding: 20px; border: 2px solid #dc2626; border-top: none; border-radius: 0 0 8px 8px;">
        <h2 style="color: #dc2626;">{{title}}</h2>
        <p style="color: #374151; line-height: 1.6; font-size: 16px;">{{message}}</p>
        <div style="background: #fef2f2; padding: 12px; border-radius: 8px; margin: 16px 0;">
          <p style="color: #dc2626; margin: 0; font-weight: 600;">⚠️ This requires your immediate attention</p>
        </div>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 12px;">This is a critical automated alert from the Notification System.</p>
      </div>
    </div>
  `,
  azureDevOps: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #0078d4; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px;">🔷 Azure DevOps Alert</h1>
      </div>
      <div style="padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
        <h2 style="color: #0078d4;">{{title}}</h2>
        <p style="color: #374151; line-height: 1.6;">{{message}}</p>
        {{#if metadata}}
          <div style="background: #f3f4f6; padding: 12px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 0; color: #374151;"><strong>Event Type:</strong> {{metadata.eventType}}</p>
            {{#if metadata.resourceId}}<p style="margin: 4px 0 0; color: #374151;"><strong>Resource:</strong> {{metadata.resourceId}}</p>{{/if}}
          </div>
        {{/if}}
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 12px;">Azure DevOps Integration — Notification System</p>
      </div>
    </div>
  `,
};

const compiledTemplates = {};
for (const [name, source] of Object.entries(templates)) {
  compiledTemplates[name] = Handlebars.compile(source);
}

class EmailService {
  constructor() {
    this.transporter = null;
  }

  initialize() {
    this.transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
    });

    // Verify connection
    this.transporter.verify((error) => {
      if (error) {
        logger.error('Email transporter verification failed:', error);
      } else {
        logger.info('Email transporter ready');
      }
    });
  }

  async sendEmail({ to, subject, title, message, priority, templateName = 'default', metadata = {} }) {
    const priorityMap = {
      low: { label: 'Low', color: '#10b981', badge: false },
      medium: { label: 'Medium', color: '#f59e0b', badge: true },
      high: { label: 'High', color: '#ef4444', badge: true },
    };

    const priorityInfo = priorityMap[priority] || priorityMap.medium;
    const compiledTemplate = compiledTemplates[templateName] || compiledTemplates.default;

    const html = compiledTemplate({
      title,
      message,
      priorityBadge: priorityInfo.badge,
      priorityColor: priorityInfo.color,
      priorityLabel: priorityInfo.label,
      metadata,
    });

    const mailOptions = {
      from: config.email.from,
      to,
      subject,
      html,
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent to ${to}: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      logger.error(`Email send failed to ${to}:`, error.message);
      throw error;
    }
  }

  async sendNotificationEmail(notificationId, recipientId, title, message, priority) {
    const user = await User.findById(recipientId);
    if (!user || !user.email) {
      logger.error(`Cannot find email for user: ${recipientId}`);
      return;
    }

    const templateName = priority === 'high' ? 'critical' : 'default';
    const emailLog = await EmailLog.create({
      notificationId,
      recipient: user.email,
      subject: title,
      templateName,
    });

    try {
      const result = await this.sendEmail({
        to: user.email,
        subject: `[Notification] ${title}`,
        title,
        message,
        priority,
        templateName,
      });

      emailLog.status = 'sent';
      emailLog.sentAt = new Date();
      emailLog.attempts += 1;
      await emailLog.save();

      return result;
    } catch (error) {
      emailLog.status = 'failed';
      emailLog.lastError = error.message;
      emailLog.attempts += 1;
      await emailLog.save();
      throw error;
    }
  }

  async sendNotificationAlert(notification, user) {
    if (!user?.email) return null;

    const templateName = notification.priority === 'high' ? 'critical' : 'default';
    const subject = 'Important Alert';
    const emailLog = await EmailLog.create({
      notificationId: notification._id,
      recipient: user.email,
      subject,
      templateName,
    });

    try {
      await this.sendEmail({
        to: user.email,
        subject,
        title: notification.title,
        message: `${notification.title} - ${notification.message}`,
        priority: notification.priority,
        templateName,
        metadata: {
          appName: notification.appName,
          packageName: notification.packageName,
        },
      });

      emailLog.status = 'sent';
      emailLog.sentAt = new Date();
      emailLog.attempts += 1;
      await emailLog.save();
      return emailLog;
    } catch (error) {
      emailLog.status = 'failed';
      emailLog.lastError = error.message;
      emailLog.attempts += 1;
      await emailLog.save();
      throw error;
    }
  }

  async retryFailedEmails() {
    const failedLogs = await EmailLog.find({
      status: 'failed',
      attempts: { $lt: 3 },
    }).limit(50);

    logger.info(`Retrying ${failedLogs.length} failed emails`);

    for (const log of failedLogs) {
      try {
        const result = await this.sendEmail({
          to: log.recipient,
          subject: log.subject,
          title: log.subject,
          message: 'Retry of previously failed notification',
          templateName: log.templateName || 'default',
        });

        log.status = 'sent';
        log.sentAt = new Date();
        log.attempts += 1;
        await log.save();
      } catch (error) {
        log.lastError = error.message;
        log.attempts += 1;
        if (log.attempts >= log.maxAttempts) {
          log.status = 'failed';
        } else {
          log.status = 'retrying';
        }
        await log.save();
      }
    }
  }

  async getEmailLogs(query = {}) {
    const { page = 1, limit = 20, status } = query;
    const filter = {};
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      EmailLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      EmailLog.countDocuments(filter),
    ]);

    return {
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }
}

module.exports = new EmailService();
