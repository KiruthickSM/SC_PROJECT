const azureDevOpsService = require('../services/azureDevOpsService');

exports.saveConfig = async (req, res, next) => {
  try {
    const config = await azureDevOpsService.saveConfig(req.user._id, req.body);
    res.json({ success: true, data: config });
  } catch (error) {
    next(error);
  }
};

exports.getConfig = async (req, res, next) => {
  try {
    const config = await azureDevOpsService.getConfig(req.user._id);
    res.json({ success: true, data: config });
  } catch (error) {
    next(error);
  }
};

exports.testConnection = async (req, res, next) => {
  try {
    const result = await azureDevOpsService.testConnection(req.user._id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.getConnectivityStatus = async (req, res, next) => {
  try {
    const result = await azureDevOpsService.getConnectivityStatus(req.user._id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.getBuildStatuses = async (req, res, next) => {
  try {
    const builds = await azureDevOpsService.getBuildStatuses(req.user._id);
    res.json({ success: true, data: builds });
  } catch (error) {
    next(error);
  }
};

exports.getWorkItems = async (req, res, next) => {
  try {
    const { type, assignedTo } = req.query;
    const items = await azureDevOpsService.getWorkItems(req.user._id, type, assignedTo);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

exports.getPullRequests = async (req, res, next) => {
  try {
    const { status } = req.query;
    const prs = await azureDevOpsService.getPullRequests(req.user._id, status);
    res.json({ success: true, data: prs });
  } catch (error) {
    next(error);
  }
};

exports.syncNow = async (req, res, next) => {
  try {
    await azureDevOpsService.syncAll(req.user._id);
    res.json({ success: true, message: 'Sync completed' });
  } catch (error) {
    next(error);
  }
};
