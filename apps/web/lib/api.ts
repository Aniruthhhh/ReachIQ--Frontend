const API_URL = typeof window !== 'undefined'
  ? ''
  : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000');

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export function formatCurrency(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatNumber(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString('en-IN');
}

export function channelLabel(channel: string): string {
  const map: Record<string, string> = {
    whatsapp: 'WhatsApp',
    email: 'Email',
    sms: 'SMS',
    rcs: 'RCS',
  };
  return map[channel?.toLowerCase()] || channel;
}

export function channelColor(channel: string): string {
  const map: Record<string, string> = {
    whatsapp: 'channel-whatsapp',
    email: 'channel-email',
    sms: 'channel-sms',
    rcs: 'channel-rcs',
  };
  return map[channel?.toLowerCase()] || 'badge-gray';
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    active: 'badge-green',
    completed: 'badge-purple',
    draft: 'badge-gray',
    failed: 'badge-red',
    sent: 'badge-blue',
    delivered: 'badge-green',
    opened: 'badge-purple',
    clicked: 'badge-yellow',
    converted: 'badge-green',
  };
  return map[status?.toLowerCase()] || 'badge-gray';
}
