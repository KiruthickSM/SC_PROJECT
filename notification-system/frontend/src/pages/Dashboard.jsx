import { useState, useEffect } from 'react';
import { notificationService } from '../services/notificationService';
import { emailService } from '../services/emailService';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { timeAgo, priorityColor, statusColor } from '../utils/helpers';
import {
  Bell, AlertTriangle, RefreshCw, BellRing, Inbox, Send, X, Sparkles, Clock,
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const { realtimeNotifications, clearRealtimeNotification } = useSocket();
  const [stats, setStats] = useState({ unread: 0, total: 0, emailSent: 0, emailFailed: 0 });
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setRefreshing(true);
    try {
      const [notifRes, unreadRes, emailRes] = await Promise.all([
        notificationService.getMine({ limit: 5 }),
        notificationService.getUnreadCount(),
        emailService.getLogs({ limit: 100 }),
      ]);

      const notifications = notifRes.data.data.notifications;
      const emailLogs = emailRes.data.data.logs;

      setRecentNotifications(notifications);
      setStats({
        unread: unreadRes.data.data.count,
        total: notifRes.data.data.pagination.total,
        emailSent: emailLogs.filter((log) => log.status === 'sent' || log.status === 'delivered').length,
        emailFailed: emailLogs.filter((log) => log.status === 'failed' || log.status === 'retrying').length,
      });
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-primary-600" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="page-hero">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-100">
              <Sparkles className="h-3.5 w-3.5" />
              Presenter View
            </div>
            <h1 className="mt-4 text-3xl font-bold">Notification Operations Dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm text-blue-100/90">
              Welcome back, {user?.name}. This dashboard stays focused on notification flow, delivery health, and recent activity.
            </p>
          </div>
          <button onClick={loadDashboard} disabled={refreshing} className="btn-secondary border-white/30 bg-white/10 text-white hover:bg-white/20">
            <RefreshCw className={`mr-2 inline h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Overview
          </button>
        </div>
      </div>

      {realtimeNotifications.length > 0 && (
        <div className="space-y-2">
          {realtimeNotifications.map((notification) => (
            <div key={notification._id} className="bg-primary-50 border border-primary-200 rounded-lg p-3 flex items-start gap-3">
              <BellRing className="w-5 h-5 text-primary-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-primary-900 text-sm">{notification.title}</p>
                <p className="text-primary-700 text-xs truncate">{notification.message}</p>
              </div>
              <button onClick={() => clearRealtimeNotification(notification._id)} className="text-primary-400 hover:text-primary-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Inbox} label="Unread Notifications" value={stats.unread} color="bg-blue-500" />
        <StatCard icon={Bell} label="Total Notifications" value={stats.total} color="bg-indigo-500" />
        <StatCard icon={Send} label="Emails Delivered" value={stats.emailSent} color="bg-green-500" />
        <StatCard icon={AlertTriangle} label="Needs Attention" value={stats.emailFailed} color="bg-red-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.7fr,1fr] gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary-600" /> Recent Notifications
          </h2>
          {recentNotifications.length === 0 ? (
            <p className="text-gray-400 text-sm">No notifications yet</p>
          ) : (
            <div className="space-y-3">
              {recentNotifications.map((notification) => (
                <div key={notification._id} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 transition-colors hover:bg-slate-50">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900 text-sm">{notification.title}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColor(notification.priority)}`}>
                      {notification.priority}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(notification.status)}`}>
                      {notification.status}
                    </span>
                  </div>
                  <p className="text-gray-600 text-sm">{notification.message}</p>
                  <p className="mt-2 text-xs text-gray-400">{timeAgo(notification.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary-600" /> Presentation Notes
          </h2>
          <div className="space-y-3 text-sm text-gray-600">
            <div className="rounded-2xl bg-slate-50 p-4">
              Start with the unread and delivery summary cards to explain the system at a glance.
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              Open Notifications next to show different priorities, statuses, and Azure-sourced alerts.
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              Use Email Logs and Audit Logs as the admin proof points for delivery tracking and governance.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="stat-tile flex items-center gap-4">
      <div className={`${color} rounded-2xl p-3`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
}
