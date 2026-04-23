const axios = require('axios');
const AzureDevOpsConfig = require('../models/AzureDevOpsConfig');
const Notification = require('../models/Notification');
const emailQueue = require('./queueService').emailQueue;
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');
const demoService = require('./demoService');

class AzureDevOpsService {
  getBaseUrl(org, project) {
    return `https://dev.azure.com/${org}/${project}/_apis`;
  }

  getAuthHeaders(pat) {
    const encoded = Buffer.from(`:${pat}`).toString('base64');
    return {
      Authorization: `Basic ${encoded}`,
      'Content-Type': 'application/json',
    };
  }

  async saveConfig(userId, configData) {
    const existing = await AzureDevOpsConfig.findOne({ userId });

    if (existing) {
      Object.assign(existing, configData);
      await existing.save();
      return existing;
    }

    return AzureDevOpsConfig.create({ userId, ...configData });
  }

  async getConfig(userId) {
    const config = await AzureDevOpsConfig.findOne({ userId });
    if (!config) {
      throw new AppError('Azure DevOps not configured', 404);
    }
    return config;
  }

  async testConnection(userId) {
    const config = await this.getConfig(userId);
    if (demoService.isDemoConfig(config)) {
      return { success: true, message: 'Demo connection successful' };
    }
    try {
      const url = `${this.getBaseUrl(config.organization, config.project)}/projects?api-version=${config.apiVersion || '7.0'}`;
      await axios.get(url, { headers: this.getAuthHeaders(config.pat) });
      return { success: true, message: 'Connection successful' };
    } catch (error) {
      logger.error('Azure DevOps connection test failed:', error.message);
      throw new AppError('Connection failed. Check your PAT and organization settings.', 400);
    }
  }

  async getConnectivityStatus(userId) {
    let config;
    try {
      config = await this.getConfig(userId);
    } catch (error) {
      if (error.statusCode === 404) {
        return {
          configured: false,
          connected: false,
          mode: 'unconfigured',
          organization: null,
          project: null,
          lastSyncAt: null,
          message: 'Azure DevOps is not configured yet.',
        };
      }
      throw error;
    }
    const isDemo = demoService.isDemoConfig(config);

    if (isDemo) {
      return {
        configured: true,
        connected: true,
        mode: 'demo',
        organization: config.organization,
        project: config.project,
        lastSyncAt: config.lastSyncAt,
        message: 'Demo connectivity is active.',
      };
    }

    try {
      await this.testConnection(userId);
      return {
        configured: true,
        connected: true,
        mode: 'live',
        organization: config.organization,
        project: config.project,
        lastSyncAt: config.lastSyncAt,
        message: 'Azure DevOps connectivity verified successfully.',
      };
    } catch (error) {
      return {
        configured: true,
        connected: false,
        mode: 'live',
        organization: config.organization,
        project: config.project,
        lastSyncAt: config.lastSyncAt,
        message: error.message || 'Azure DevOps connectivity check failed.',
      };
    }
  }

  async getBuildStatuses(userId) {
    const config = await this.getConfig(userId);
    if (demoService.isDemoConfig(config)) {
      return demoService.getDemoBuilds();
    }
    const url = `${this.getBaseUrl(config.organization, config.project)}/build/builds?api-version=${config.apiVersion || '7.0'}&$top=10`;
    const response = await axios.get(url, { headers: this.getAuthHeaders(config.pat) });
    return response.data.value.map((build) => ({
      id: build.id,
      buildNumber: build.buildNumber,
      status: build.status,
      result: build.result,
      sourceBranch: build.sourceBranch,
      definition: build.definition?.name,
      startTime: build.startTime,
      finishTime: build.finishTime,
      requestedBy: build.requestedFor?.displayName,
    }));
  }

  async getWorkItems(userId, type = null, assignedTo = null) {
    const config = await this.getConfig(userId);
    if (demoService.isDemoConfig(config)) {
      return demoService.getDemoWorkItems();
    }
    let wiql = `SELECT [System.Id], [System.Title], [System.State], [System.WorkItemType], [System.AssignedTo] FROM WorkItems WHERE [System.TeamProject] = '${config.project}'`;

    if (type) wiql += ` AND [System.WorkItemType] = '${type}'`;
    if (assignedTo) wiql += ` AND [System.AssignedTo] = '${assignedTo}'`;

    const url = `${this.getBaseUrl(config.organization, config.project)}/wit/wiql?api-version=${config.apiVersion || '7.0'}`;
    const wiqlResponse = await axios.post(
      url,
      { query: wiql },
      { headers: this.getAuthHeaders(config.pat) }
    );

    if (!wiqlResponse.data.workItems?.length) return [];

    const ids = wiqlResponse.data.workItems.map((wi) => wi.id).join(',');
    const detailsUrl = `${this.getBaseUrl(config.organization, config.project)}/wit/workitems?ids=${ids}&api-version=${config.apiVersion || '7.0'}`;

    const detailsResponse = await axios.get(detailsUrl, {
      headers: this.getAuthHeaders(config.pat),
    });

    return detailsResponse.data.value.map((wi) => ({
      id: wi.id,
      title: wi.fields['System.Title'],
      state: wi.fields['System.State'],
      type: wi.fields['System.WorkItemType'],
      assignedTo: wi.fields['System.AssignedTo']?.displayName || 'Unassigned',
      url: wi.url,
    }));
  }

  async getPullRequests(userId, status = 'active') {
    const config = await this.getConfig(userId);
    if (demoService.isDemoConfig(config)) {
      return demoService.getDemoPullRequests(status);
    }
    const url = `${this.getBaseUrl(config.organization, config.project)}/git/pullrequests?searchCriteria.status=${status}&api-version=${config.apiVersion || '7.0'}`;

    const response = await axios.get(url, { headers: this.getAuthHeaders(config.pat) });
    return response.data.value.map((pr) => ({
      id: pr.pullRequestId,
      title: pr.title,
      status: pr.status,
      sourceBranch: pr.sourceRefName,
      targetBranch: pr.targetRefName,
      createdBy: pr.createdBy?.displayName,
      creationDate: pr.creationDate,
      repository: pr.repository?.name,
    }));
  }

  async checkBuildStatusAndNotify(userId) {
    const config = await this.getConfig(userId);

    if (!config.monitoredEvents.buildStatus) return;

    try {
      const builds = await this.getBuildStatuses(userId);

      for (const build of builds) {
        if (build.status === 'completed') {
          const isFailed = build.result === 'failed';
          const isSucceeded = build.result === 'succeeded';

          if (isFailed || isSucceeded) {
            const existingNotif = await Notification.findOne({
              'metadata.buildId': build.id,
              'metadata.eventType': 'build',
              source: 'azure-devops',
            });

            if (!existingNotif) {
              const notification = await Notification.create({
                title: isFailed
                  ? `Build Failed: ${build.definition}`
                  : `Build Succeeded: ${build.definition}`,
                message: isFailed
                  ? `Build #${build.buildNumber} for branch ${build.sourceBranch} has failed. Requested by ${build.requestedBy}.`
                  : `Build #${build.buildNumber} for branch ${build.sourceBranch} succeeded. Requested by ${build.requestedBy}.`,
                type: 'both',
                priority: isFailed ? 'high' : 'low',
                recipient: userId,
                source: 'azure-devops',
                metadata: {
                  buildId: build.id,
                  eventType: 'build',
                  buildResult: build.result,
                },
              });

              await emailQueue.add('send-email', {
                notificationId: notification._id.toString(),
                recipient: userId.toString(),
                title: notification.title,
                message: notification.message,
                priority: notification.priority,
                templateName: 'azureDevOps',
              });
            }
          }
        }
      }
    } catch (error) {
      logger.error('Check build status failed:', error.message);
    }
  }

  async checkWorkItemsAndNotify(userId) {
    const config = await this.getConfig(userId);

    if (!config.monitoredEvents.workItemAssigned) return;

    try {
      const workItems = await this.getWorkItems(userId, null, null);

      for (const wi of workItems) {
        const existingNotif = await Notification.findOne({
          'metadata.workItemId': wi.id,
          'metadata.eventType': 'workItem',
          source: 'azure-devops',
        });

        if (!existingNotif) {
          const notification = await Notification.create({
            title: `Work Item Assigned: ${wi.title}`,
            message: `${wi.type} "${wi.title}" is assigned to ${wi.assignedTo}. State: ${wi.state}.`,
            type: 'both',
            priority: 'medium',
            recipient: userId,
            source: 'azure-devops',
            metadata: {
              workItemId: wi.id,
              eventType: 'workItem',
              workItemType: wi.type,
              workItemState: wi.state,
            },
          });

          await emailQueue.add('send-email', {
            notificationId: notification._id.toString(),
            recipient: userId.toString(),
            title: notification.title,
            message: notification.message,
            priority: notification.priority,
            templateName: 'azureDevOps',
          });
        }
      }
    } catch (error) {
      logger.error('Check work items failed:', error.message);
    }
  }

  async checkPullRequestsAndNotify(userId) {
    const config = await this.getConfig(userId);

    if (!config.monitoredEvents.prStatusChange) return;

    try {
      const prs = await this.getPullRequests(userId, 'completed');

      for (const pr of prs) {
        const existingNotif = await Notification.findOne({
          'metadata.prId': pr.id,
          'metadata.eventType': 'pullRequest',
          source: 'azure-devops',
        });

        if (!existingNotif) {
          const notification = await Notification.create({
            title: `PR Updated: ${pr.title}`,
            message: `Pull request "${pr.title}" in ${pr.repository} has been ${pr.status}. ${pr.sourceBranch} → ${pr.targetBranch}. Created by ${pr.createdBy}.`,
            type: 'in-app',
            priority: 'medium',
            recipient: userId,
            source: 'azure-devops',
            metadata: {
              prId: pr.id,
              eventType: 'pullRequest',
              prStatus: pr.status,
            },
          });

          await emailQueue.add('send-email', {
            notificationId: notification._id.toString(),
            recipient: userId.toString(),
            title: notification.title,
            message: notification.message,
            priority: notification.priority,
            templateName: 'azureDevOps',
          });
        }
      }
    } catch (error) {
      logger.error('Check pull requests failed:', error.message);
    }
  }

  async syncAll(userId) {
    await Promise.allSettled([
      this.checkBuildStatusAndNotify(userId),
      this.checkWorkItemsAndNotify(userId),
      this.checkPullRequestsAndNotify(userId),
    ]);

    await AzureDevOpsConfig.updateOne(
      { userId },
      { lastSyncAt: new Date() }
    );
  }
}

module.exports = new AzureDevOpsService();
