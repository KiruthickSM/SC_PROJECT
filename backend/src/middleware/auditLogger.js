const AuditLog = require('../models/AuditLog');
const logger = require('../config/logger');

const auditLogger = (action) => {
  return async (req, res, next) => {
    // Store original end method
    const originalEnd = res.end;

    res.end = function (...args) {
      // Only log successful operations
      if (res.statusCode >= 200 && res.statusCode < 400) {
        AuditLog.create({
          userId: req.user ? req.user._id : null,
          action,
          resource: req.baseUrl + req.path,
          resourceId: req.params.id || null,
          details: {
            method: req.method,
            body: req.method !== 'GET' ? sanitizeBody(req.body) : undefined,
          },
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
        }).catch((err) => logger.error('Audit log creation failed:', err));
      }

      originalEnd.apply(res, args);
    };

    next();
  };
};

function sanitizeBody(body) {
  const sanitized = { ...body };
  if (sanitized.password) sanitized.password = '[REDACTED]';
  if (sanitized.pat) sanitized.pat = '[REDACTED]';
  return sanitized;
}

module.exports = auditLogger;
