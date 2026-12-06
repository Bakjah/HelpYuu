import { api } from './api';
import {
  mockCategories,
  mockHistory,
  mockJobs,
  mockLocations,
  mockOffers,
  mockProfile,
  mockStats,
} from '../data/mock';

/**
 * Schedule, duration, and customer note are not modelled by the API yet.
 * They are merged from the demo catalog so the screens stay complete while
 * every field the API does expose comes from the backend.
 */
const demoMeta = new Map(mockJobs.map((job) => [job.title, job]));

export const withDemoMeta = (job) => {
  const demo = demoMeta.get(job.title);
  if (!demo) return job;

  return {
    ...job,
    route: job.route ?? demo.route,
    schedule: job.schedule ?? demo.schedule,
    preferred_schedule: job.preferred_schedule ?? demo.preferred_schedule,
    estimated_duration: job.estimated_duration ?? demo.estimated_duration,
    customer_note: job.customer_note ?? demo.customer_note,
  };
};

const mockSnapshot = (user, source) => ({
  source,
  categories: mockCategories,
  locations: mockLocations,
  jobs: mockJobs,
  offers: mockOffers,
  history: mockHistory,
  stats: mockStats,
  profile: {
    ...mockProfile,
    name: user?.name ?? mockProfile.name,
    nim: user?.nim ?? mockProfile.nim,
    email: user?.email ?? mockProfile.email,
    rating: Number(user?.rating_avg ?? mockProfile.rating),
  },
});

export async function loadWorkerSnapshot(user) {
  try {
    const [categoryPayload, jobPayload] = await Promise.all([api.categories(), api.jobs()]);

    const categories = categoryPayload?.data?.categories ?? [];
    const locations = categoryPayload?.data?.locations ?? [];
    const jobs = (jobPayload?.data ?? []).map(withDemoMeta);

    if (!jobs.length) {
      return mockSnapshot(user, 'mock');
    }

    const details = await Promise.all(
      jobs
        .filter((job) => (job.offers_count ?? 0) > 0)
        .map((job) => api.job(job.id).then((payload) => payload?.data).catch(() => null)),
    );

    const offers = details.filter(Boolean).flatMap((job) =>
      (job.offers ?? [])
        .filter((offer) => offer.worker_id === user.id)
        .map((offer) => ({
          id: offer.id,
          jobId: job.id,
          task: job.title,
          customer: job.customer?.name ?? '—',
          price: offer.proposed_price,
          status: offer.status,
          createdAt: offer.created_at ?? job.updated_at,
        })),
    );

    const openJobs = jobs.filter((job) => job.status === 'open');
    const accepted = offers.filter((offer) => offer.status === 'accepted');

    const stats = {
      availableJobs: openJobs.length,
      activeTasks: accepted.length,
      completedJobs: accepted.length,
      cancelledJobs: offers.filter((offer) => offer.status === 'rejected').length,
      totalEarnings: accepted.reduce((total, offer) => total + Number(offer.price ?? 0), 0),
    };

    const history = accepted.map((offer) => ({
      id: offer.id,
      task: offer.task,
      customer: offer.customer,
      completedAt: offer.createdAt,
      earned: offer.price,
      rating: Number(user?.rating_avg ?? 0),
    }));

    return {
      source: 'api',
      categories,
      locations,
      jobs,
      offers,
      history,
      stats,
      profile: {
        ...mockProfile,
        name: user?.name ?? mockProfile.name,
        nim: user?.nim ?? mockProfile.nim,
        email: user?.email ?? mockProfile.email,
        rating: Number(user?.rating_avg ?? mockProfile.rating),
        completedTasks: stats.completedJobs,
      },
    };
  } catch {
    return mockSnapshot(user, 'offline');
  }
}
