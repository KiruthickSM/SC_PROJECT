const axios = require('axios');
const config = require('../config');
const { AppError } = require('../middleware/errorHandler');

class OneSignalService {
  isConfigured() {
    return !!(config.oneSignal.appId && config.oneSignal.apiKey);
  }

  async sendPushNotification({ externalUserId, title, message, path = '/notifications', priority = 'medium' }) {
    if (!this.isConfigured()) {
      throw new AppError('OneSignal is not configured. Add ONESIGNAL_APP_ID and ONESIGNAL_API_KEY.', 500);
    }

    const payload = {
      app_id: config.oneSignal.appId,
      target_channel: 'push',
      include_aliases: {
        external_id: [externalUserId],
      },
      headings: { en: title },
      contents: { en: message },
      data: {
        path,
        priority,
      },
      android_group: `notif-${priority}`,
      small_icon: 'ic_stat_onesignal_default',
    };

    const response = await axios.post(`${config.oneSignal.apiUrl}/notifications`, payload, {
      headers: {
        Authorization: `Key ${config.oneSignal.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  }
}

module.exports = new OneSignalService();
