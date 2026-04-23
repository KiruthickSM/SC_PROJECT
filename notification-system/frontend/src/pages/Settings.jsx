import { useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Save, Settings as SettingsIcon, Smartphone, BellRing } from 'lucide-react';

export default function Settings() {
  const { user, updateSettings } = useAuth();
  const prefs = user?.notificationPreferences || {};
  const [form, setForm] = useState({
    deviceId: user?.deviceId || '',
    pushNotificationsEnabled: prefs.pushNotificationsEnabled ?? true,
    emailAlertsEnabled: prefs.emailAlertsEnabled ?? true,
    onlyHighPriorityAlerts: prefs.onlyHighPriorityAlerts ?? true,
    dailySummaryEnabled: prefs.dailySummaryEnabled ?? false,
    priorityRules: prefs.priorityRules || [],
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const rulesPreview = useMemo(() => form.priorityRules.slice(0, 6), [form.priorityRules]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await updateSettings({
        deviceId: form.deviceId,
        notificationPreferences: {
          pushNotificationsEnabled: form.pushNotificationsEnabled,
          emailAlertsEnabled: form.emailAlertsEnabled,
          onlyHighPriorityAlerts: form.onlyHighPriorityAlerts,
          dailySummaryEnabled: form.dailySummaryEnabled,
          priorityRules: form.priorityRules,
        },
      });
      setMessage('Settings saved successfully.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Settings</h1>
        <p className="text-gray-500 mt-1">Configure OneSignal push delivery, email alerts, and priority handling.</p>
        <p className="text-xs text-gray-400 mt-1">OneSignal external ID: {user?.oneSignalExternalId || 'not linked yet'}</p>
      </div>

      {message && (
        <div className="status-banner border-blue-200 bg-blue-50 text-blue-700">
          {message}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Smartphone className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Mobile Device</h2>
          </div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Device Identifier</label>
          <input
            type="text"
            value={form.deviceId}
            onChange={(e) => setForm((current) => ({ ...current, deviceId: e.target.value }))}
            className="input-field"
            placeholder="pixel-8-pro"
          />
          <p className="mt-2 text-xs text-gray-500">Keep this aligned with the Android app if you want a human-readable device label.</p>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <BellRing className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Delivery Preferences</h2>
          </div>
          <div className="space-y-4">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={form.pushNotificationsEnabled}
                onChange={(e) => setForm((current) => ({ ...current, pushNotificationsEnabled: e.target.checked }))}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">Enable push notifications</span>
                <span className="block text-xs text-gray-500">Allow OneSignal push delivery to the Android app.</span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={form.emailAlertsEnabled}
                onChange={(e) => setForm((current) => ({ ...current, emailAlertsEnabled: e.target.checked }))}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">Enable email alerts</span>
                <span className="block text-xs text-gray-500">Send email alerts when rules or preferences allow it.</span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={form.onlyHighPriorityAlerts}
                onChange={(e) => setForm((current) => ({ ...current, onlyHighPriorityAlerts: e.target.checked }))}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">Only high-priority alerts</span>
                <span className="block text-xs text-gray-500">Restrict email alerts to banking and critical notifications.</span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={form.dailySummaryEnabled}
                onChange={(e) => setForm((current) => ({ ...current, dailySummaryEnabled: e.target.checked }))}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">Daily summary</span>
                <span className="block text-xs text-gray-500">Stored for future summary jobs.</span>
              </span>
            </label>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <SettingsIcon className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">Priority Rules Preview</h2>
          </div>
          <div className="space-y-2">
            {rulesPreview.map((rule, index) => (
              <div key={`${rule.name}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
                <span className="font-medium text-gray-900">{rule.name}</span>
                <span className="text-gray-500"> - {rule.matchType}: "{rule.pattern}" - {rule.priority}</span>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="inline w-4 h-4 mr-2" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
