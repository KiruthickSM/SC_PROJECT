const config = require('../config');
const logger = require('../config/logger');

const redisConfig = {
  host: config.redis.host,
  port: config.redis.port,
  ...(config.redis.password && { password: config.redis.password }),
};

// Internal state
let _emailQueue = null;
let _initialized = false;

// Lazy getter that waits for initialization
function getEmailQueue() {
  if (_emailQueue) return _emailQueue;
  // If not initialized yet, return a stub that queues the add for later
  const pending = [];
  const stub = {
    add: async (name, data) => {
      if (_emailQueue) return _emailQueue.add(name, data);
      pending.push({ name, data });
      logger.info(`Queue not ready, job pending (${name})`);
    },
    process: (name, handler) => {
      if (_emailQueue) return _emailQueue.process(name, handler);
      // Wait and retry
      const check = setInterval(() => {
        if (_emailQueue) {
          clearInterval(check);
          _emailQueue.process(name, handler);
          // Drain pending jobs
          while (pending.length > 0) {
            const job = pending.shift();
            _emailQueue.add(job.name, job.data);
          }
        }
      }, 1000);
    },
    on: () => {},
  };
  _emailQueue = stub;
  return stub;
}

// Test Redis connection before creating Bull queue
const net = require('net');
const testSocket = new net.Socket();

testSocket.setTimeout(2000);
testSocket.on('connect', () => {
  testSocket.destroy();
  createBullQueue();
});
testSocket.on('error', () => {
  testSocket.destroy();
  createFallbackQueue();
});
testSocket.on('timeout', () => {
  testSocket.destroy();
  createFallbackQueue();
});

testSocket.connect(redisConfig.port, redisConfig.host);

function createBullQueue() {
  const Bull = require('bull');
  const queue = new Bull('email-queue', {
    redis: redisConfig,
    defaultJobOptions: {
      removeOnComplete: 100,
      removeOnFail: 50,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    },
  });

  queue.on('completed', (job) => logger.info(`Email job ${job.id} completed`));
  queue.on('failed', (job, err) => logger.error(`Email job ${job.id} failed: ${err.message}`));
  queue.on('error', (err) => logger.error('Queue error:', err.message));

  _emailQueue = queue;
  _initialized = true;
  logger.info('Bull queue connected to Redis');
}

function createFallbackQueue() {
  logger.warn('Redis unavailable, using in-memory fallback queue');
  const jobs = [];
  _emailQueue = {
    add: async (name, data) => {
      jobs.push({ name, data });
      logger.info(`In-memory queue: job added (${name})`);
    },
    process: (name, handler) => {
      const processJobs = async () => {
        while (jobs.length > 0) {
          const job = jobs.shift();
          if (job.name === name) {
            try {
              await handler({ data: job.data, id: `mem-${Date.now()}` });
            } catch (e) {
              logger.error(`In-memory job failed: ${e.message}`);
            }
          }
        }
      };
      setInterval(processJobs, 2000);
    },
    on: () => {},
  };
  _initialized = true;
}

// Export a getter so the queue is always resolved after initialization
const emailQueue = new Proxy({}, {
  get(target, prop) {
    const q = getEmailQueue();
    return q[prop];
  },
});

module.exports = { emailQueue };
