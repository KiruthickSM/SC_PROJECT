const demoService = require('../services/demoService');

exports.bootstrap = async (req, res, next) => {
  try {
    const result = await demoService.bootstrapForUser(req.user._id);
    res.json({
      success: true,
      message: 'Demo data prepared successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
