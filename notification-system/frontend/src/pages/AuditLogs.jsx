import { useState, useEffect } from 'react';
import { auditLogService } from '../services/auditLogService';
import { timeAgo } from '../utils/helpers';
import { Shield, RefreshCw, Filter, User } from 'lucide-react';

const ACTION_COLORS = {
  LOGIN: 'bg-blue-100 text-blue-800',
  LOGOUT: 'bg-gray-100 text-gray-800',
  CREATE_NOTIFICATION: 'bg-green-100 text-green-800',
  UPDATE_NOTIFICATION: 'bg-yellow-100 text-yellow-800',
  DELETE_NOTIFICATION: 'bg-red-100 text-red-800',
  SEND_EMAIL: 'bg-indigo-100 text-indigo-800',
  EMAIL_RETRY: 'bg-orange-100 text-orange-800',
  AZURE_SYNC: 'bg-purple-100 text-purple-800',
  USER_REGISTER: 'bg-teal-100 text-teal-800',
  ROLE_CHANGE: 'bg-pink-100 text-pink-800',
};

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, [pagination.page, actionFilter]);

  async function loadLogs() {
    setLoading(true);
    try {
      const params = { page: pagination.page, limit: 20 };
      if (actionFilter) params.action = actionFilter;
      const res = await auditLogService.getLogs(params);
      setLogs(res.data.data.logs);
      setPagination(res.data.data.pagination);
    } catch (err) {
      console.error('Load audit logs error:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-gray-500 mt-1">Track all system activities and changes</p>
      </div>

      {/* Filter */}
      <div className="card">
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={actionFilter}
            onChange={(e) => { setActionFilter(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
            className="input-field w-auto text-sm"
          >
            <option value="">All Actions</option>
            {Object.keys(ACTION_COLORS).map((action) => (
              <option key={action} value={action}>{action.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Logs */}
      {loading ? (
        <div className="flex justify-center py-12"><RefreshCw className="w-6 h-6 animate-spin text-primary-600" /></div>
      ) : logs.length === 0 ? (
        <div className="card text-center py-12">
          <Shield className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No audit logs found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div key={log._id} className="card flex items-start gap-4 py-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-800'}`}>
                    {log.action.replace(/_/g, ' ')}
                  </span>
                  <span className="text-gray-500 text-xs">{log.resource}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  {log.userId && (
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {log.userId.name || log.userId.email}
                    </span>
                  )}
                  <span>{timeAgo(log.createdAt)}</span>
                  {log.ipAddress && <span>IP: {log.ipAddress}</span>}
                </div>
                {log.details && Object.keys(log.details).length > 0 && (
                  <pre className="mt-2 text-xs bg-gray-50 p-2 rounded overflow-x-auto text-gray-600">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
            disabled={pagination.page === 1}
            className="btn-secondary text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-500">Page {pagination.page} of {pagination.pages}</span>
          <button
            onClick={() => setPagination((p) => ({ ...p, page: Math.min(p.pages, p.page + 1) }))}
            disabled={pagination.page === pagination.pages}
            className="btn-secondary text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
