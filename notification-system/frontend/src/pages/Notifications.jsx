import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Mail,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { notificationService } from '../services/notificationService';
import { priorityColor, statusColor, timeAgo } from '../utils/helpers';

const initialFilters = {
  type: '',
  priority: '',
  status: '',
  date: '',
};

const initialForm = {
  userId: '',
  title: '',
  message: '',
  type: 'event',
  priority: 'MEDIUM',
  path: '/notifications',
};

export default function Notifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState(initialFilters);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
  }, [pagination.page, filters.type, filters.priority, filters.status, filters.date, user?.role]);

  async function loadNotifications() {
    setLoading(true);
    try {
      const params = { ...filters, page: pagination.page, limit: 10 };
      const request = user?.role === 'admin'
        ? notificationService.getAll(params)
        : notificationService.getMine(params);
      const res = await request;
      setNotifications(res.data.data.notifications);
      setPagination(res.data.data.pagination);
    } catch (err) {
      console.error('Load notifications error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function markAsRead(id) {
    const res = await notificationService.markAsRead(id);
    setNotifications((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
  }

  async function markAsUnread(id) {
    const res = await notificationService.markAsUnread(id);
    setNotifications((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
  }

  async function toggleEmailAlert(id, currentValue) {
    const res = await notificationService.toggleEmailAlert(id, !currentValue);
    setNotifications((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
  }

  async function deleteNotification(id) {
    await notificationService.delete(id);
    setNotifications((prev) => prev.filter((item) => item._id !== id));
  }

  async function markAllRead() {
    await notificationService.markAllRead();
    setNotifications((prev) => prev.map((item) => ({
      ...item,
      status: 'read',
      readStatus: true,
      readAt: new Date().toISOString(),
    })));
  }

  const unreadCount = notifications.filter((item) => !item.readStatus && item.status !== 'read').length;
  const pushSentCount = notifications.filter((item) => item.pushStatus === 'sent').length;
  const emailEnabledCount = notifications.filter((item) => item.emailAlertEnabled).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-1 text-gray-500">
            Manage stored notifications, delivery state, and OneSignal-triggered push events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={loadNotifications} className="btn-secondary text-sm flex items-center gap-1">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button onClick={markAllRead} className="btn-secondary text-sm flex items-center gap-1">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
          <button onClick={() => setShowCreate(true)} className="btn-primary text-sm flex items-center gap-1">
            <Plus className="w-4 h-4" /> Trigger Notification
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Visible Notifications" value={pagination.total} hint="Filtered results in the current view" />
        <MetricCard label="Unread in View" value={unreadCount} hint="Useful for live presentation demos" />
        <MetricCard label="Push / Email Ready" value={`${pushSentCount} / ${emailEnabledCount}`} hint="Sent push vs email-enabled items" />
      </div>

      <div className="card">
        <div className="grid gap-3 md:grid-cols-4">
          <FilterField label="Type">
            <select
              value={filters.type}
              onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value }))}
              className="input-field"
            >
              <option value="">All types</option>
              <option value="event">Event</option>
              <option value="system">System</option>
              <option value="manual">Manual</option>
              <option value="email">Email</option>
              <option value="in-app">In-app</option>
            </select>
          </FilterField>
          <FilterField label="Priority">
            <select
              value={filters.priority}
              onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}
              className="input-field"
            >
              <option value="">All priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </FilterField>
          <FilterField label="Status">
            <select
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="input-field"
            >
              <option value="">All statuses</option>
              <option value="queued">Queued</option>
              <option value="pending">Pending</option>
              <option value="delivered">Delivered</option>
              <option value="read">Read</option>
              <option value="failed">Failed</option>
            </select>
          </FilterField>
          <FilterField label="Date">
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters((prev) => ({ ...prev, date: e.target.value }))}
              className="input-field"
            />
          </FilterField>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin text-primary-600" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="card text-center py-12">
          <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No notifications matched the current filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <NotificationCard
              key={notification._id}
              notification={notification}
              onDelete={deleteNotification}
              onMarkAsRead={markAsRead}
              onMarkAsUnread={markAsUnread}
              onToggleEmailAlert={toggleEmailAlert}
            />
          ))}
        </div>
      )}

      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPagination((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
            disabled={pagination.page === 1}
            className="btn-secondary text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-500">Page {pagination.page} of {pagination.pages}</span>
          <button
            onClick={() => setPagination((prev) => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
            disabled={pagination.page === pagination.pages}
            className="btn-secondary text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {showCreate && (
        <TriggerNotificationModal
          currentUser={user}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            loadNotifications();
          }}
        />
      )}
    </div>
  );
}

function MetricCard({ label, value, hint }) {
  return (
    <div className="card">
      <p className="text-xs uppercase tracking-[0.24em] text-gray-400">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-gray-900">{value}</p>
      <p className="mt-2 text-sm text-gray-500">{hint}</p>
    </div>
  );
}

function FilterField({ label, children }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-500">{label}</label>
      {children}
    </div>
  );
}

function NotificationCard({
  notification,
  onDelete,
  onMarkAsRead,
  onMarkAsUnread,
  onToggleEmailAlert,
}) {
  const unread = !notification.readStatus && notification.status !== 'read';

  return (
    <div className={`card flex items-start gap-4 ${unread ? 'border-l-4 border-l-primary-500' : ''}`}>
      <div className="mt-1">
        {notification.type === 'event' ? (
          <BellRing className="w-5 h-5 text-violet-500" />
        ) : notification.type === 'system' ? (
          <Radio className="w-5 h-5 text-sky-500" />
        ) : notification.pushStatus === 'sent' ? (
          <Bell className="w-5 h-5 text-emerald-500" />
        ) : notification.emailAlertEnabled ? (
          <Mail className="w-5 h-5 text-amber-500" />
        ) : (
          <MessageSquare className="w-5 h-5 text-gray-500" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-gray-900">{notification.title}</h3>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${priorityColor(notification.priority)}`}>
            {notification.priority}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor(notification.status)}`}>
            {notification.status}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            Push {notification.pushStatus || 'pending'}
          </span>
        </div>

        <p className="text-sm text-gray-600">{notification.message}</p>

        <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-400">
          <span>{timeAgo(notification.createdAt)}</span>
          <span>Type: {notification.type}</span>
          <span>Source: {notification.source || 'manual'}</span>
          <span>Path: {notification.metadata?.path || '/notifications'}</span>
          <span>Email: {notification.emailAlertEnabled ? 'enabled' : 'disabled'}</span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {notification.status === 'read' || notification.readStatus ? (
          <button onClick={() => onMarkAsUnread(notification._id)} className="btn-secondary text-xs">
            <RotateCcw className="mr-1 inline w-3 h-3" /> Unread
          </button>
        ) : (
          <button onClick={() => onMarkAsRead(notification._id)} className="btn-secondary text-xs">
            <Check className="mr-1 inline w-3 h-3" /> Read
          </button>
        )}
        <button
          onClick={() => onToggleEmailAlert(notification._id, notification.emailAlertEnabled)}
          className="btn-secondary text-xs"
        >
          {notification.emailAlertEnabled ? 'Disable Email' : 'Enable Email'}
        </button>
        <button onClick={() => onDelete(notification._id)} className="btn-danger text-xs">
          <Trash2 className="mr-1 inline w-3 h-3" /> Delete
        </button>
      </div>
    </div>
  );
}

function TriggerNotificationModal({ currentUser, onClose, onCreated }) {
  const [form, setForm] = useState({
    ...initialForm,
    userId: currentUser?._id || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await notificationService.notify(form);
      onCreated();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to trigger notification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Trigger OneSignal Notification</h2>
            <p className="text-sm text-gray-500">Create a stored notification, push it to mobile, and queue email if rules require it.</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <Trash2 className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            value={form.userId}
            onChange={(e) => setForm((prev) => ({ ...prev, userId: e.target.value }))}
            className="input-field"
            placeholder="Target user ID"
            required
          />
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            className="input-field"
            placeholder="Title"
            required
          />
          <textarea
            value={form.message}
            onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
            className="input-field"
            rows={3}
            placeholder="Message"
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <select
              value={form.type}
              onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
              className="input-field"
            >
              <option value="event">Event</option>
              <option value="system">System</option>
              <option value="manual">Manual</option>
            </select>
            <select
              value={form.priority}
              onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
              className="input-field"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
            </select>
          </div>
          <input
            type="text"
            value={form.path}
            onChange={(e) => setForm((prev) => ({ ...prev, path: e.target.value }))}
            className="input-field"
            placeholder="/notifications"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">
              <Send className="mr-2 inline w-4 h-4" />
              {loading ? 'Sending...' : 'Send Push'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
