import { useState, useEffect } from 'react';
import { azureDevOpsService } from '../services/azureDevOpsService';
import { formatDate, buildResultBadge } from '../utils/helpers';
import {
  Settings, Plug, RefreshCw, Activity, GitBranch, GitPullRequest,
  ListTodo, CheckCircle, XCircle, AlertTriangle, Save
} from 'lucide-react';

export default function AzureDevOps() {
  const [config, setConfig] = useState({ organization: '', project: '', pat: '', syncIntervalMinutes: 5 });
  const [monitoredEvents, setMonitoredEvents] = useState({
    buildStatus: true, workItemAssigned: true, prStatusChange: true,
  });
  const [builds, setBuilds] = useState([]);
  const [workItems, setWorkItems] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [connectivity, setConnectivity] = useState(null);
  const [activeTab, setActiveTab] = useState('builds');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [configExists, setConfigExists] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const configRes = await azureDevOpsService.getConfig();
      const c = configRes.data.data;
      setConfig({
        organization: c.organization,
        project: c.project,
        pat: c.pat,
        syncIntervalMinutes: c.syncIntervalMinutes || 5,
      });
      setMonitoredEvents(c.monitoredEvents || { buildStatus: true, workItemAssigned: true, prStatusChange: true });
      setConfigExists(true);
      await loadAzureData();
      await loadConnectivity();
    } catch {
      setConfigExists(false);
    } finally {
      setLoading(false);
    }
  }

  async function loadConnectivity() {
    try {
      const connectivityRes = await azureDevOpsService.getConnectivity();
      setConnectivity(connectivityRes.data.data);
    } catch (err) {
      console.error('Load Azure connectivity error:', err);
      setConnectivity(null);
    }
  }

  async function loadAzureData() {
    try {
      const [buildsRes, wiRes, prRes] = await Promise.all([
        azureDevOpsService.getBuilds(),
        azureDevOpsService.getWorkItems(),
        azureDevOpsService.getPullRequests(),
      ]);
      setBuilds(buildsRes.data.data);
      setWorkItems(wiRes.data.data);
      setPullRequests(prRes.data.data);
    } catch (err) {
      console.error('Load Azure data error:', err);
    }
  }

  async function saveConfig(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await azureDevOpsService.saveConfig({ ...config, monitoredEvents });
      setConfigExists(true);
      await loadConnectivity();
      alert('Configuration saved successfully');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save config');
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    try {
      const res = await azureDevOpsService.testConnection();
      setConnectionStatus(res.data.data);
      await loadConnectivity();
    } catch (err) {
      setConnectionStatus({ success: false, message: err.response?.data?.message || 'Connection failed' });
    }
  }

  async function syncNow() {
    setSyncing(true);
    try {
      await azureDevOpsService.syncNow();
      await loadAzureData();
      await loadConnectivity();
      alert('Sync completed successfully');
    } catch (err) {
      alert(err.response?.data?.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return <div className="flex justify-center py-12"><RefreshCw className="w-6 h-6 animate-spin text-primary-600" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Azure DevOps</h1>
          <p className="text-gray-500 mt-1">Manage your Azure DevOps integration</p>
        </div>
        {configExists && (
          <button onClick={syncNow} disabled={syncing} className="btn-primary text-sm flex items-center gap-1">
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
        )}
      </div>

      {connectivity && (
        <div className={`status-banner ${connectivity.connected ? 'border-green-200 bg-green-50 text-green-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <span>
              <strong>{connectivity.mode === 'demo' ? 'Demo connectivity' : 'Backend connectivity'}</strong>
              {' '}
              {connectivity.message}
            </span>
            <span className="text-xs">
              {connectivity.organization}/{connectivity.project}
              {connectivity.lastSyncAt ? ` • Last sync ${formatDate(connectivity.lastSyncAt)}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Configuration */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Settings className="w-5 h-5 text-gray-600" /> Configuration
        </h2>

        <form onSubmit={saveConfig} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Organization</label>
              <input
                type="text"
                value={config.organization}
                onChange={(e) => setConfig((c) => ({ ...c, organization: e.target.value }))}
                className="input-field"
                placeholder="your-org"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Project</label>
              <input
                type="text"
                value={config.project}
                onChange={(e) => setConfig((c) => ({ ...c, project: e.target.value }))}
                className="input-field"
                placeholder="your-project"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Personal Access Token (PAT)</label>
              <input
                type="password"
                value={config.pat}
                onChange={(e) => setConfig((c) => ({ ...c, pat: e.target.value }))}
                className="input-field"
                placeholder="Enter your PAT"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sync Interval (minutes)</label>
              <input
                type="number"
                value={config.syncIntervalMinutes}
                onChange={(e) => setConfig((c) => ({ ...c, syncIntervalMinutes: parseInt(e.target.value) || 5 }))}
                className="input-field"
                min={1}
                max={60}
              />
            </div>
          </div>

          {/* Monitored Events */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Monitored Events</label>
            <div className="flex flex-wrap gap-4">
              {[
                { key: 'buildStatus', label: 'Build Status' },
                { key: 'workItemAssigned', label: 'Work Item Assigned' },
                { key: 'prStatusChange', label: 'PR Status Changes' },
              ].map((evt) => (
                <label key={evt.key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={monitoredEvents[evt.key]}
                    onChange={(e) => setMonitoredEvents((m) => ({ ...m, [evt.key]: e.target.checked }))}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  {evt.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Configuration'}
            </button>
            <button type="button" onClick={testConnection} className="btn-secondary text-sm flex items-center gap-1">
              <Plug className="w-4 h-4" /> Test Connection
            </button>
            {connectionStatus && (
              <span className={`text-sm flex items-center gap-1 ${connectionStatus.success ? 'text-green-600' : 'text-red-600'}`}>
                {connectionStatus.success ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {connectionStatus.message}
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Azure Data Tabs */}
      {configExists && (
        <div>
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-4">
            {[
              { key: 'builds', label: 'Builds', icon: GitBranch },
              { key: 'workItems', label: 'Work Items', icon: ListTodo },
              { key: 'pullRequests', label: 'Pull Requests', icon: GitPullRequest },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? 'bg-white text-primary-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'builds' && (
            <div className="card">
              {builds.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">No builds found</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 px-3 font-medium text-gray-500">Build</th>
                        <th className="text-left py-2 px-3 font-medium text-gray-500">Branch</th>
                        <th className="text-left py-2 px-3 font-medium text-gray-500">Result</th>
                        <th className="text-left py-2 px-3 font-medium text-gray-500">Requested By</th>
                      </tr>
                    </thead>
                    <tbody>
                      {builds.map((b) => (
                        <tr key={b.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-2 px-3 font-medium">{b.definition} #{b.buildNumber}</td>
                          <td className="py-2 px-3 text-gray-600">{b.sourceBranch?.replace('refs/heads/', '')}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${buildResultBadge(b.result)}`}>
                              {b.result || b.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-gray-600">{b.requestedBy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'workItems' && (
            <div className="card">
              {workItems.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">No work items found</p>
              ) : (
                <div className="space-y-3">
                  {workItems.map((wi) => (
                    <div key={wi.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        wi.type === 'Bug' ? 'bg-red-100 text-red-800' :
                        wi.type === 'Task' ? 'bg-blue-100 text-blue-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {wi.type}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-sm">#{wi.id} {wi.title}</p>
                        <p className="text-gray-500 text-xs">{wi.assignedTo} · {wi.state}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'pullRequests' && (
            <div className="card">
              {pullRequests.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">No pull requests found</p>
              ) : (
                <div className="space-y-3">
                  {pullRequests.map((pr) => (
                    <div key={pr.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50">
                      <GitPullRequest className="w-5 h-5 text-purple-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-sm">PR #{pr.id}: {pr.title}</p>
                        <p className="text-gray-500 text-xs">
                          {pr.sourceBranch?.replace('refs/heads/', '')} → {pr.targetBranch?.replace('refs/heads/', '')} · by {pr.createdBy}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        pr.status === 'completed' ? 'bg-green-100 text-green-800' :
                        pr.status === 'active' ? 'bg-blue-100 text-blue-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {pr.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
