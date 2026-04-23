const User = require('../models/User');
const Notification = require('../models/Notification');
const EmailLog = require('../models/EmailLog');
const AuditLog = require('../models/AuditLog');
const AzureDevOpsConfig = require('../models/AzureDevOpsConfig');

class DemoService {
  isDemoConfig(config) {
    return !!config && config.pat === 'demo-mode';
  }

  async ensureDemoUsers() {
    const presenter = await this.ensurePresenterUser();
    const admin = await this.ensureDemoAdminUser();

    return { presenter, admin };
  }

  async preparePresentationDemo(userId) {
    await this.ensureDemoUsers();
    return this.bootstrapForUser(userId);
  }

  async bootstrapForUser(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const presenter = await this.ensurePresenterUser();
    await this.clearExistingDemoData(userId);

    const now = Date.now();
    const notifications = await Notification.insertMany([
      {
        title: 'Critical Build Failure: Payments API',
        message: 'Production build #4821 failed after the smoke tests caught a checkout regression. Engineering leadership has been notified.',
        type: 'both',
        priority: 'high',
        status: 'sent',
        recipient: userId,
        sender: presenter._id,
        source: 'azure-devops',
        sentAt: new Date(now - 1000 * 60 * 18),
        createdAt: new Date(now - 1000 * 60 * 20),
        updatedAt: new Date(now - 1000 * 60 * 18),
        metadata: { demo: true, eventType: 'build', buildId: 4821 },
      },
      {
        title: 'New Work Item Assigned: Fix flaky regression suite',
        message: 'A Sev-2 test stability task has been assigned to the QA automation lane for this sprint.',
        type: 'in-app',
        priority: 'medium',
        status: 'delivered',
        recipient: userId,
        sender: presenter._id,
        source: 'azure-devops',
        sentAt: new Date(now - 1000 * 60 * 55),
        createdAt: new Date(now - 1000 * 60 * 58),
        updatedAt: new Date(now - 1000 * 60 * 54),
        metadata: { demo: true, eventType: 'workItem', workItemId: 3178 },
      },
      {
        title: 'Pull Request Approved: Notification center refresh',
        message: 'The UI refresh PR has moved to completed status and is ready for staging deployment.',
        type: 'in-app',
        priority: 'low',
        status: 'read',
        recipient: userId,
        sender: presenter._id,
        source: 'azure-devops',
        sentAt: new Date(now - 1000 * 60 * 95),
        readAt: new Date(now - 1000 * 60 * 82),
        createdAt: new Date(now - 1000 * 60 * 97),
        updatedAt: new Date(now - 1000 * 60 * 82),
        metadata: { demo: true, eventType: 'pullRequest', prId: 144 },
      },
      {
        title: 'Weekly Leadership Digest Scheduled',
        message: 'A summary email for leaders is scheduled to send at 5:30 PM with pipeline, PR, and SLA highlights.',
        type: 'email',
        priority: 'medium',
        status: 'pending',
        recipient: userId,
        sender: presenter._id,
        source: 'system',
        scheduledAt: new Date(now + 1000 * 60 * 90),
        createdAt: new Date(now - 1000 * 60 * 12),
        updatedAt: new Date(now - 1000 * 60 * 12),
        metadata: { demo: true, category: 'digest' },
      },
      {
        title: 'Customer Escalation Response Sent',
        message: 'A high-priority delivery confirmation was emailed to the customer success team and archived for compliance.',
        type: 'email',
        priority: 'high',
        status: 'failed',
        recipient: userId,
        sender: presenter._id,
        source: 'manual',
        sentAt: new Date(now - 1000 * 60 * 42),
        createdAt: new Date(now - 1000 * 60 * 45),
        updatedAt: new Date(now - 1000 * 60 * 41),
        metadata: { demo: true, category: 'escalation' },
      },
      {
        title: 'Sprint Release Window Opened',
        message: 'The release train is now open. All application teams can begin final readiness checks and status reporting.',
        type: 'both',
        priority: 'medium',
        status: 'delivered',
        recipient: userId,
        sender: presenter._id,
        source: 'system',
        sentAt: new Date(now - 1000 * 60 * 150),
        createdAt: new Date(now - 1000 * 60 * 155),
        updatedAt: new Date(now - 1000 * 60 * 148),
        metadata: { demo: true, category: 'release' },
      },
    ]);

    const notificationByTitle = Object.fromEntries(
      notifications.map((notification) => [notification.title, notification])
    );

    await EmailLog.insertMany([
      {
        notificationId: notificationByTitle['Critical Build Failure: Payments API']._id,
        recipient: user.email,
        subject: '[Notification] Critical Build Failure: Payments API',
        status: 'delivered',
        attempts: 1,
        sentAt: new Date(now - 1000 * 60 * 18),
        deliveredAt: new Date(now - 1000 * 60 * 17),
        templateName: 'critical',
        createdAt: new Date(now - 1000 * 60 * 20),
        updatedAt: new Date(now - 1000 * 60 * 17),
      },
      {
        notificationId: notificationByTitle['Weekly Leadership Digest Scheduled']._id,
        recipient: user.email,
        subject: '[Notification] Weekly Leadership Digest Scheduled',
        status: 'queued',
        attempts: 0,
        templateName: 'default',
        createdAt: new Date(now - 1000 * 60 * 10),
        updatedAt: new Date(now - 1000 * 60 * 10),
      },
      {
        notificationId: notificationByTitle['Customer Escalation Response Sent']._id,
        recipient: user.email,
        subject: '[Notification] Customer Escalation Response Sent',
        status: 'retrying',
        attempts: 2,
        lastError: 'SMTP handshake timeout while contacting relay',
        sentAt: new Date(now - 1000 * 60 * 42),
        templateName: 'critical',
        createdAt: new Date(now - 1000 * 60 * 45),
        updatedAt: new Date(now - 1000 * 60 * 8),
      },
      {
        notificationId: notificationByTitle['Sprint Release Window Opened']._id,
        recipient: user.email,
        subject: '[Notification] Sprint Release Window Opened',
        status: 'sent',
        attempts: 1,
        sentAt: new Date(now - 1000 * 60 * 149),
        templateName: 'default',
        createdAt: new Date(now - 1000 * 60 * 155),
        updatedAt: new Date(now - 1000 * 60 * 149),
      },
    ]);

    await AuditLog.insertMany([
      {
        userId,
        action: 'LOGIN',
        resource: 'auth',
        resourceId: userId.toString(),
        details: { demo: true, note: 'Presenter login for stakeholder walkthrough' },
        ipAddress: '127.0.0.1',
        userAgent: 'Demo Presenter',
        createdAt: new Date(now - 1000 * 60 * 60),
        updatedAt: new Date(now - 1000 * 60 * 60),
      },
      {
        userId,
        action: 'CREATE_NOTIFICATION',
        resource: 'notification',
        resourceId: notificationByTitle['Sprint Release Window Opened']._id.toString(),
        details: { demo: true, channel: 'both', audience: 'release-team' },
        ipAddress: '127.0.0.1',
        userAgent: 'Demo Presenter',
        createdAt: new Date(now - 1000 * 60 * 155),
        updatedAt: new Date(now - 1000 * 60 * 155),
      },
      {
        userId,
        action: 'SEND_EMAIL',
        resource: 'email-log',
        resourceId: notificationByTitle['Critical Build Failure: Payments API']._id.toString(),
        details: { demo: true, template: 'critical', outcome: 'delivered' },
        ipAddress: '127.0.0.1',
        userAgent: 'Demo Presenter',
        createdAt: new Date(now - 1000 * 60 * 18),
        updatedAt: new Date(now - 1000 * 60 * 18),
      },
      {
        userId,
        action: 'EMAIL_RETRY',
        resource: 'email-log',
        resourceId: notificationByTitle['Customer Escalation Response Sent']._id.toString(),
        details: { demo: true, attempts: 2, status: 'retrying' },
        ipAddress: '127.0.0.1',
        userAgent: 'Demo Presenter',
        createdAt: new Date(now - 1000 * 60 * 8),
        updatedAt: new Date(now - 1000 * 60 * 8),
      },
      {
        userId,
        action: 'AZURE_SYNC',
        resource: 'azure-devops',
        resourceId: userId.toString(),
        details: { demo: true, builds: 3, workItems: 3, pullRequests: 2 },
        ipAddress: '127.0.0.1',
        userAgent: 'Demo Presenter',
        createdAt: new Date(now - 1000 * 60 * 6),
        updatedAt: new Date(now - 1000 * 60 * 6),
      },
    ]);

    await AzureDevOpsConfig.findOneAndUpdate(
      { userId },
      {
        userId,
        organization: 'contoso-digital',
        project: 'notification-modernization',
        pat: 'demo-mode',
        isActive: true,
        lastSyncAt: new Date(now - 1000 * 60 * 5),
        syncIntervalMinutes: 5,
        monitoredEvents: {
          buildStatus: true,
          workItemAssigned: true,
          prStatusChange: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return {
      notificationsCreated: notifications.length,
      emailLogsCreated: 4,
      auditLogsCreated: 5,
    };
  }

  getDemoBuilds() {
    const now = Date.now();
    return [
      {
        id: 4821,
        buildNumber: '2026.04.21.4',
        status: 'completed',
        result: 'failed',
        sourceBranch: 'refs/heads/main',
        definition: 'Payments API - Production',
        startTime: new Date(now - 1000 * 60 * 24).toISOString(),
        finishTime: new Date(now - 1000 * 60 * 18).toISOString(),
        requestedBy: 'Priya Raman',
      },
      {
        id: 4819,
        buildNumber: '2026.04.21.2',
        status: 'completed',
        result: 'succeeded',
        sourceBranch: 'refs/heads/release/2.8',
        definition: 'Notification Worker',
        startTime: new Date(now - 1000 * 60 * 80).toISOString(),
        finishTime: new Date(now - 1000 * 60 * 74).toISOString(),
        requestedBy: 'Dinesh K',
      },
      {
        id: 4817,
        buildNumber: '2026.04.21.1',
        status: 'inProgress',
        result: null,
        sourceBranch: 'refs/heads/feature/email-retry-observability',
        definition: 'Frontend Web Portal',
        startTime: new Date(now - 1000 * 60 * 6).toISOString(),
        finishTime: null,
        requestedBy: 'Maya Chen',
      },
    ];
  }

  getDemoWorkItems() {
    return [
      {
        id: 3178,
        title: 'Fix flaky regression suite in nightly validation',
        state: 'Active',
        type: 'Task',
        assignedTo: 'Akhil Menon',
        url: 'https://dev.azure.com/demo/workitems/3178',
      },
      {
        id: 3172,
        title: 'Investigate duplicate alert fan-out for failed builds',
        state: 'New',
        type: 'Bug',
        assignedTo: 'Nisha Patel',
        url: 'https://dev.azure.com/demo/workitems/3172',
      },
      {
        id: 3164,
        title: 'Prepare release readiness summary for executive review',
        state: 'Resolved',
        type: 'Task',
        assignedTo: 'Rohan Iyer',
        url: 'https://dev.azure.com/demo/workitems/3164',
      },
    ];
  }

  getDemoPullRequests(status = 'active') {
    const all = [
      {
        id: 144,
        title: 'Refresh notification center with real-time alert cards',
        status: 'completed',
        sourceBranch: 'refs/heads/feature/dashboard-refresh',
        targetBranch: 'refs/heads/main',
        createdBy: 'Maya Chen',
        creationDate: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        repository: 'notification-system-web',
      },
      {
        id: 147,
        title: 'Add retry telemetry for SMTP delivery pipeline',
        status: 'active',
        sourceBranch: 'refs/heads/feature/email-retry-observability',
        targetBranch: 'refs/heads/main',
        createdBy: 'Dinesh K',
        creationDate: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
        repository: 'notification-system-api',
      },
    ];

    return status ? all.filter((pr) => pr.status === status) : all;
  }

  async clearExistingDemoData(userId) {
    const demoNotifications = await Notification.find({
      recipient: userId,
      'metadata.demo': true,
    }).select('_id');

    const demoNotificationIds = demoNotifications.map((notification) => notification._id);

    if (demoNotificationIds.length) {
      await EmailLog.deleteMany({ notificationId: { $in: demoNotificationIds } });
    }

    await Notification.deleteMany({
      recipient: userId,
      'metadata.demo': true,
    });

    await AuditLog.deleteMany({
      userId,
      'details.demo': true,
    });
  }

  async ensurePresenterUser() {
    const existing = await User.findOne({ email: 'ops.presenter@example.com' });
    if (existing) {
      return existing;
    }

    return User.create({
      name: 'Ops Presenter',
      email: 'ops.presenter@example.com',
      password: 'password123',
      role: 'admin',
    });
  }

  async ensureDemoAdminUser() {
    const existing = await User.findOne({ email: 'admin@example.com' });
    if (existing) {
      return existing;
    }

    return User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
      oneSignalExternalId: 'presentation-admin',
      notificationPreferences: {
        pushNotificationsEnabled: true,
        emailAlertsEnabled: true,
        onlyHighPriorityAlerts: false,
        dailySummaryEnabled: true,
        priorityRules: [
          { name: 'Critical Alerts', matchType: 'app', pattern: 'critical', priority: 'high' },
          { name: 'Work Events', matchType: 'app', pattern: 'work', priority: 'medium' },
          { name: 'Social Updates', matchType: 'package', pattern: 'social', priority: 'low' },
        ],
      },
    });
  }
}

module.exports = new DemoService();
