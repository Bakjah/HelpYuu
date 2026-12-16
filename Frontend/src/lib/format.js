export const rupiah = (value) => `Rp${Number(value ?? 0).toLocaleString('id-ID')}`;

/**
 * The design writes budgets three different ways depending on where they sit:
 * "Rp40.000–50.000" in prose, "Rp40–50K" on the job cards, "Rp40–50.000" in tables.
 */
const BUDGET_STYLES = {
  full: (low, high) => `${rupiah(low)}–${high.toLocaleString('id-ID')}`,
  short: (low, high) => `Rp${low / 1000}–${high / 1000}K`,
  dense: (low, high) => `Rp${low / 1000}–${high.toLocaleString('id-ID')}`,
};

export const budgetRange = (min, max, style = 'full') => {
  const low = Number(min ?? 0);
  const high = Number(max ?? 0);
  if (low === high) return rupiah(low);
  return (BUDGET_STYLES[style] ?? BUDGET_STYLES.full)(low, high);
};

export const DIFFICULTY_LABEL = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const difficultyLabel = (value) => DIFFICULTY_LABEL[value] ?? '—';

export const OFFER_STATUS_LABEL = {
  pending: 'Waiting response',
  countered: 'Counter offer',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

export const offerStatusLabel = (value) => OFFER_STATUS_LABEL[value] ?? 'Waiting response';

export const CUSTOMER_OFFER_STATUS_LABEL = {
  pending: 'Awaiting your decision',
  countered: 'Waiting for helper',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

export const customerOfferStatusLabel = (value) =>
  CUSTOMER_OFFER_STATUS_LABEL[value] ?? 'Awaiting your decision';

export const JOB_STATUS_LABEL = {
  open: 'Open',
  negotiating: 'Choosing helper',
  accepted: 'Accepted',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const jobStatusLabel = (value) => JOB_STATUS_LABEL[value] ?? '—';

export const JOB_STATUS_TONE = {
  open: 'badge--success',
  negotiating: 'badge--brand',
  accepted: 'badge--brand',
  in_progress: 'badge--brand',
  completed: 'badge--muted',
  cancelled: 'badge--muted',
};

export const PAYMENT_STATUS_LABEL = {
  pending: 'Waiting for payment',
  paid: 'Paid',
  failed: 'Failed',
  expired: 'Expired',
};

export const paymentStatusLabel = (value) => PAYMENT_STATUS_LABEL[value] ?? '—';

export const PAYMENT_STATUS_TONE = {
  pending: 'badge--brand',
  paid: 'badge--success',
  failed: 'badge--muted',
  expired: 'badge--muted',
};

export const WITHDRAWAL_STATUS_LABEL = {
  pending: 'Waiting for approval',
  approved: 'Paid out',
  rejected: 'Rejected',
};

export const withdrawalStatusLabel = (value) => WITHDRAWAL_STATUS_LABEL[value] ?? '—';

export const WITHDRAWAL_STATUS_TONE = {
  pending: 'badge--brand',
  approved: 'badge--success',
  rejected: 'badge--muted',
};

export const WITHDRAWAL_METHOD_LABEL = {
  ewallet: 'E-Wallet',
  bank_transfer: 'Bank Transfer',
};

export const withdrawalMethodLabel = (value) => WITHDRAWAL_METHOD_LABEL[value] ?? '—';

export const MY_JOB_TABS = [
  { key: 'finding_helper', label: 'Finding helper' },
  { key: 'choosing_helper', label: 'Choosing helper' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

/**
 * How long a chat stays open, counted down to the minute.
 */
export const formatCountdown = (seconds) => {
  const total = Math.max(0, Math.floor(Number(seconds ?? 0)));

  if (total === 0) return 'Locked';

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const rest = hours % 24;

    return rest === 0 ? `${days}d left` : `${days}d ${rest}h left`;
  }

  if (hours > 0) return `${hours}h ${minutes}m left`;

  return `${minutes}m left`;
};

export const formatRating = (value) => {
  const rating = Number(value ?? 0);
  return `${rating.toFixed(1)} / 5`;
};

export const formatRatingScale = (value) => {
  const rating = Number(value ?? 0);
  return `${rating.toFixed(1)} / 5.0`;
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export const jobMeta = (job) => {
  const parts = [];
  const place = job.location?.short ?? job.location?.code;

  if (place) parts.push(job.route ? `${place} → ${job.route}` : place);
  if (job.schedule) parts.push(job.schedule);

  return parts.join(' • ');
};

export const compactRupiah = (value) => {
  const amount = Number(value ?? 0);

  if (amount >= 1_000_000) {
    return `Rp${(amount / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  }
  if (amount >= 1_000) {
    return `Rp${Math.round(amount / 1_000).toLocaleString('id-ID')} rb`;
  }

  return rupiah(amount);
};
