const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const { Server } = require('socket.io');

const config = require('./config');
const logger = require('./config/logger');
const { errorHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');

// Routes
const authRoutes = require('./routes/authRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const notifyRoutes = require('./routes/notifyRoutes');
const emailRoutes = require('./routes/emailRoutes');
const azureDevOpsRoutes = require('./routes/azureDevOpsRoutes');
const auditLogRoutes = require('./routes/auditLogRoutes');
const demoRoutes = require('./routes/demoRoutes');

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: config.frontendUrl,
    methods: ['GET', 'POST'],
  },
});

// Make io accessible globally
app.set('io', io);

io.on('connection', (socket) => {
  logger.info(`Socket connected: ${socket.id}`);

  socket.on('join', (userId) => {
    socket.join(`user:${userId}`);
    logger.info(`User ${userId} joined their room`);
  });

  socket.on('disconnect', () => {
    logger.info(`Socket disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(apiLimiter);

// Swagger
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Notification Management System API',
      version: '1.0.0',
      description: 'Full-stack Notification Management System with Email Alerts and Azure DevOps Integration',
    },
    servers: [{ url: `http://localhost:${config.port}`, description: 'Development server' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Test endpoint for connectivity verification
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/notify', notifyRoutes);
app.use('/api/emails', emailRoutes);
app.use('/api/azure-devops', azureDevOpsRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/demo', demoRoutes);

// Error handler
app.use(errorHandler);

// Start server and connect to DB
const PORT = config.port;

async function startServer() {
  try {
    // Try connecting to configured MongoDB; fall back to in-memory server
    let mongoUri = config.mongodb.uri;
    try {
      await mongoose.connect(mongoUri);
      logger.info(`Connected to MongoDB at ${mongoUri}`);
    } catch (err) {
      logger.warn('MongoDB connection failed, starting in-memory MongoDB server...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongoServer = await MongoMemoryServer.create();
      mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
      logger.info(`Connected to in-memory MongoDB at ${mongoUri}`);
    }

    // Initialize email service
    const emailService = require('./services/emailService');
    emailService.initialize();

    try {
      const demoService = require('./services/demoService');
      await demoService.ensureDemoUsers();
      logger.info('Demo users ensured');
    } catch (err) {
      logger.warn(`Demo user initialization skipped: ${err.message}`);
    }

    // Start workers (in same process for dev; use worker.js in production)
    if (config.isDev) {
      try {
        require('./workers/emailWorker');
        logger.info('Email worker started');
      } catch (err) {
        logger.warn('Email worker skipped (Redis unavailable):', err.message);
      }
      try {
        require('./workers/azurePoller').start();
      } catch (err) {
        logger.warn('Azure poller skipped:', err.message);
      }
      try {
        require('./workers/scheduler').start();
      } catch (err) {
        logger.warn('Scheduler skipped:', err.message);
      }
    }

    server.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Swagger docs at http://localhost:${PORT}/api-docs`);
    });
  } catch (error) {
    logger.error('Server startup failed:', error);
    process.exit(1);
  }
}

startServer();

module.exports = { app, server, io };
