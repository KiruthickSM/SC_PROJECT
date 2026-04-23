const cron = require('node-cron');
const AzureDevOpsConfig = require('../models/AzureDevOpsConfig');
const azureDevOpsService = require('../services/azureDevOpsService');
const logger = require('../config/logger');

class AzurePoller {
  start() {
    // Run every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      logger.info('Azure DevOps poller running...');
      await this.pollAllUsers();
    });

    logger.info('Azure DevOps poller scheduled (every 5 minutes)');
  }

  async pollAllUsers() {
    try {
      const configs = await AzureDevOpsConfig.find({ isActive: true });
      logger.info(`Polling Azure DevOps for ${configs.length} users`);

      for (const config of configs) {
        try {
          await azureDevOpsService.syncAll(config.userId);
        } catch (error) {
          logger.error(`Poll failed for user ${config.userId}: ${error.message}`);
        }
      }
    } catch (error) {
      logger.error('Azure poller error:', error.message);
    }
  }
}

module.exports = new AzurePoller();
