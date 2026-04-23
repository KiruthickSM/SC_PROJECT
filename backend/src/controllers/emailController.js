const emailService = require('../services/emailService');

exports.getEmailLogs = async (req, res, next) => {
  try {
    const result = await emailService.getEmailLogs(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.retryFailed = async (req, res, next) => {
  try {
    await emailService.retryFailedEmails();
    res.json({ success: true, message: 'Retry process initiated' });
  } catch (error) {
    next(error);
  }
};
