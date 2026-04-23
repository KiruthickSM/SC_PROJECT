import { formatDistanceToNow, format } from 'date-fns';

export function timeAgo(date) {
  if (!date) return '';
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatDate(date) {
  if (!date) return '';
  return format(new Date(date), 'MMM d, yyyy h:mm a');
}

export function priorityColor(priority) {
  const map = {
    low: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-red-100 text-red-800',
  };
  return map[priority] || 'bg-gray-100 text-gray-800';
}

export function statusColor(status) {
  const map = {
    pending: 'bg-gray-100 text-gray-800',
    sent: 'bg-blue-100 text-blue-800',
    delivered: 'bg-green-100 text-green-800',
    read: 'bg-indigo-100 text-indigo-800',
    failed: 'bg-red-100 text-red-800',
    retrying: 'bg-orange-100 text-orange-800',
    queued: 'bg-gray-100 text-gray-600',
  };
  return map[status] || 'bg-gray-100 text-gray-800';
}

export function typeIcon(type) {
  const map = {
    email: 'Mail',
    'in-app': 'Bell',
    both: 'BellRing',
  };
  return map[type] || 'Bell';
}

export function buildResultBadge(result) {
  const map = {
    succeeded: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    canceled: 'bg-gray-100 text-gray-800',
    partiallySucceeded: 'bg-yellow-100 text-yellow-800',
  };
  return map[result] || 'bg-gray-100 text-gray-800';
}
