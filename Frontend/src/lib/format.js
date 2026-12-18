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

/**
 * The pinned meeting point of a job, or null when the customer never set one.
 */
export const jobPickup = (job) => {
  const lat = job?.pickup_latitude;
  const lng = job?.pickup_longitude;

  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;

  const point = { lat: Number(lat), lng: Number(lng) };

  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;

  return point;
};

/**
 * The pinned end point of a job, or null when the customer never set one.
 */
export const jobDestination = (job) => {
  const lat = job?.destination_latitude;
  const lng = job?.destination_longitude;

  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;

  const point = { lat: Number(lat), lng: Number(lng) };

  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;

  return point;
};

/**
 * Straight-line distance between two coordinates, in metres.
 */
export const distanceMeters = (from, to) => {
  if (!from || !to) return null;

  const lat1 = Number(from.lat);
  const lng1 = Number(from.lng);
  const lat2 = Number(to.lat);
  const lng2 = Number(to.lng);

  if (![lat1, lng1, lat2, lng2].every((value) => Number.isFinite(value))) return null;

  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadius * Math.asin(Math.sqrt(a));
};

/**
 * "120 m" for short walks, "1.4 km" for longer ones.
 */
export const formatDistance = (meters) => {
  const distance = Number(meters);

  if (!Number.isFinite(distance)) return '—';

  if (distance < 1000) return `${Math.round(distance / 10) * 10} m`;

  return `${(distance / 1000).toFixed(1)} km`;
};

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
