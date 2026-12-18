import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { budgetRange, difficultyLabel, jobDestination, jobPickup } from '../../../lib/format';
import { googleMapsUrl } from '../../../lib/maps';

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'budget', label: 'Budget' },
];

export default function WorkerFindJobs() {
  const { data: jobs } = useApiData(() => api.jobs(), [], { interval: REFRESH_INTERVALS.live });
  const { data: catalog } = useApiData(() => api.categories(), [], { interval: REFRESH_INTERVALS.slow });
  const [filters, setFilters] = useState({ category: '', location: '', difficulty: '', sort: 'newest' });

  const categories = catalog?.categories ?? [];
  const locations = catalog?.locations ?? [];

  const visibleJobs = useMemo(() => {
    const filtered = (jobs ?? []).filter((job) => {
      if (!['open', 'negotiating'].includes(job.status)) return false;
      if (filters.category && job.category?.name !== filters.category) return false;
      if (filters.location && job.location?.code !== filters.location) return false;
      if (filters.difficulty && job.difficulty !== filters.difficulty) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (filters.sort === 'budget') return b.budget_max - a.budget_max;
      return new Date(b.created_at ?? 0) - new Date(a.created_at ?? 0);
    });
  }, [jobs, filters]);

  return (
    <>
      <PageHeader
        eyebrow="Job marketplace"
        heading="Open campus jobs"
        description="Filter by category, location, difficulty, and budget."
      />

      <div className="filter-bar">
        <div className="filter-bar__options">
          <select
            className="filter-bar__option"
            value={filters.category}
            onChange={(event) => setFilters({ ...filters, category: event.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>

          <select
            className="filter-bar__option"
            value={filters.location}
            onChange={(event) => setFilters({ ...filters, location: event.target.value })}
          >
            <option value="">Location: All campus</option>
            {locations.map((location) => (
              <option key={location.id} value={location.code}>
                Location: {location.code}
              </option>
            ))}
          </select>

          <select
            className="filter-bar__option"
            value={filters.difficulty}
            onChange={(event) => setFilters({ ...filters, difficulty: event.target.value })}
          >
            <option value="">Difficulty: Any</option>
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                Difficulty: {difficultyLabel(difficulty)}
              </option>
            ))}
          </select>

          <select
            className="filter-bar__option"
            value={filters.sort}
            onChange={(event) => setFilters({ ...filters, sort: event.target.value })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Sort: {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setFilters({ category: '', location: '', difficulty: '', sort: 'newest' })}
        >
          Reset filters
        </button>
      </div>

      <div className="job-grid">
        {visibleJobs.map((job) => {
          const pickup = jobPickup(job);

          return (
            <article key={job.id} className="job-card">
              <p className="job-card__category">{job.category?.name ?? '—'}</p>
              <h3 className="job-card__title">{job.title}</h3>
              <p className="job-card__meta">
                {job.location?.code} • {job.schedule ?? 'Flexible schedule'}
              </p>

              {pickup ? (
                <p className="job-card__meta">
                  Exact pickup point pinned{' '}
                  <a
                    className="job-card__link"
                    href={googleMapsUrl(pickup)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in Google Maps
                  </a>
                </p>
              ) : null}

              {jobDestination(job) ? (
                <p className="job-card__meta">
                  Delivery destination pinned{' '}
                  <a
                    className="job-card__link"
                    href={googleMapsUrl(jobDestination(job))}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in Google Maps
                  </a>
                </p>
              ) : null}

              <div className="job-card__figures">
                <span className="job-card__difficulty">{difficultyLabel(job.difficulty)}</span>
                <span className="job-card__budget">{budgetRange(job.budget_min, job.budget_max, 'short')}</span>
              </div>

              <div className="job-card__action">
                <Link className="btn btn--primary" to={`/portal/worker/jobs/${job.id}`}>
                  View details
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
