import { useState, useEffect } from 'react';
import { emailService } from '../services/emailService';
import { timeAgo, statusColor } from '../utils/helpers';
import { Mail, RefreshCw, Send, AlertTriangle, Clock, RotateCcw, Filter } from 'lucide-react';

export default function EmailLogs() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    loadLogs();
  }, [pagination.page, statusFilter]);

  async function loadLogs() {
    setLoading(true);
    try {
      const params = { page: pagination.page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      const res = await emailService.getLogs(params);
      setLogs(res.data.data.logs);
      setPagination(res.data.data.pagination);
    } catch (err) {
      console.error('Load email logs error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function retryFailed() {
    setRetrying(true);
    try {
      await emailService.retryFailed();
      alert('Retry process initiated');
      loadLogs();
    } catch (err) {
      alert(err.response?.data?.message || 'Retry failed');
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Email Logs</h1>
          <p className="text-gray-500 mt-1">Track email delivery status and retry failed emails</p>
        </div>
        <button onClick={retryFailed} disabled={retrying} className="btn-primary text-sm flex items-center gap-1">
          <RotateCcw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
          {retrying ? 'Retrying...' : 'Retry Failed'}
        </button>
      </div>

      {/* Filter */}
      <div className="card">
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
            className="input-field w-auto text-sm"
          >
            <option value="">All Statuses</option>
            <option value="queued">Queued</option>
            <option value="sent">Sent</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
            <option value="retrying">Retrying</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div className="flex justify-center py-12"><RefreshCw className="w-6 h-6 animate-spin text-primary-600" /></div>
      ) : logs.length === 0 ? (
        <div className="card text-center py-12">
          <Mail className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No email logs found</p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Recipient</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Subject</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Attempts</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Sent At</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Error</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-gray-900">{log.recipient}</td>
                    <td className="py-3 px-4 text-gray-700 max-w-xs truncate">{log.subject}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{log.attempts}/{log.maxAttempts}</td>
                    <td className="py-3 px-4 text-gray-500 text-xs">{log.sentAt ? timeAgo(log.sentAt) : '-'}</td>
                    <td className="py-3 px-4 text-red-500 text-xs max-w-xs truncate">{log.lastError || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
