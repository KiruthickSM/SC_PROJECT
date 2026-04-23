/**
 * Standalone worker process.
 * Run with: node src/workers/worker.js
 * This starts the email worker, Azure poller, and cron scheduler
 * without starting the Express server.
 */
require('../config');
require('dotenv').config();
const mongoose = require('mongoose');
const config = require('../config');
const logger = require('../config/logger');

async function startWorker() {
  try {
    await mongoose.connect(config.mongodb.uri);
    logger.info('Worker connected to MongoDB');

    // Start email worker
    require('./emailWorker');

    // Start Azure DevOps poller
    const azurePoller = require('./azurePoller');
    azurePoller.start();

    // Start cron scheduler
    const scheduler = require('./scheduler');
    scheduler.start();

    logger.info('All workers started successfully');
  } catch (error) {
    logger.error('Worker startup failed:', error);
    process.exit(1);
  }
}

startWorker();
