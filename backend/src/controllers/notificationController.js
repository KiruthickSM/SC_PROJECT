const notificationService = require('../services/notificationService');

exports.create = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.user.role !== 'admin') {
      payload.userId = req.user._id.toString();
      payload.recipient = req.user._id.toString();
    }
    const notification = await notificationService.create(payload, req.user._id);
    res.status(201).json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.notify = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.user.role !== 'admin') {
      payload.userId = req.user._id.toString();
      payload.recipient = req.user._id.toString();
    }
    const notification = await notificationService.trigger({
      ...payload,
      senderId: req.user._id,
      source: 'website-event',
    });
    res.status(201).json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.findAll = async (req, res, next) => {
  try {
    const result = await notificationService.findAll(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.findByRecipient = async (req, res, next) => {
  try {
    const result = await notificationService.findByRecipient(req.user._id, req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.findById = async (req, res, next) => {
  try {
    const notification = await notificationService.findById(req.params.id, req.user._id, req.user.role === 'admin');
    res.json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const notification = await notificationService.update(req.params.id, req.body, req.user._id, req.user.role === 'admin');
    res.json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await notificationService.delete(req.params.id, req.user._id, req.user.role === 'admin');
    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(req.params.id, req.user._id);
    res.json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.markAllAsRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user._id);
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

exports.markAsUnread = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsUnread(req.params.id, req.user._id);
    res.json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.toggleEmailAlert = async (req, res, next) => {
  try {
    const notification = await notificationService.toggleEmailAlert(req.params.id, req.user._id, req.body.enabled);
    res.json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

exports.getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user._id);
    res.json({ success: true, data: { count } });
  } catch (error) {
    next(error);
  }
};
