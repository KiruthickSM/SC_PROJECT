const DEFAULT_RULES = [
  { name: 'Banking', matchType: 'text', pattern: 'bank', priority: 'high' },
  { name: 'Critical', matchType: 'text', pattern: 'critical', priority: 'high' },
  { name: 'Payments', matchType: 'text', pattern: 'payment', priority: 'high' },
  { name: 'Work', matchType: 'text', pattern: 'work', priority: 'medium' },
  { name: 'Teams', matchType: 'text', pattern: 'teams', priority: 'medium' },
  { name: 'Slack', matchType: 'text', pattern: 'slack', priority: 'medium' },
  { name: 'Social', matchType: 'text', pattern: 'social', priority: 'low' },
  { name: 'Instagram', matchType: 'text', pattern: 'instagram', priority: 'low' },
  { name: 'WhatsApp', matchType: 'text', pattern: 'whatsapp', priority: 'low' },
];

class PriorityRuleService {
  resolvePriority({ appName = '', packageName = '', title = '', message = '', type = '', userRules = [] }) {
    const rules = Array.isArray(userRules) && userRules.length ? userRules : DEFAULT_RULES;
    const lowerApp = appName.toLowerCase();
    const lowerPackage = packageName.toLowerCase();
    const lowerTitle = title.toLowerCase();
    const lowerMessage = message.toLowerCase();
    const lowerType = type.toLowerCase();
    const haystack = `${lowerApp} ${lowerPackage} ${lowerTitle} ${lowerMessage} ${lowerType}`;

    const match = rules.find((rule) => {
      const pattern = String(rule.pattern || '').toLowerCase();
      if (!pattern) return false;
      if (rule.matchType === 'app') return lowerApp.includes(pattern);
      if (rule.matchType === 'package') return lowerPackage.includes(pattern);
      if (rule.matchType === 'type') return lowerType.includes(pattern);
      return haystack.includes(pattern);
    });

    return {
      priority: match?.priority || 'low',
      matchedRule: match?.name || null,
    };
  }
}

module.exports = new PriorityRuleService();
