import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkerData } from '../hooks/useWorkerData';
import PageHeader from '../components/ui/PageHeader';
import { budgetRange, difficultyLabel, jobMeta } from '../lib/format';

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'budget', label: 'Budget' },
];

export default function FindJobs() {
  const navigate = useNavigate();
  const { snapshot } = useWorkerData();
  const [filters, setFilters] = useState({ category: '', location: '', difficulty: '', sort: 'newest' });

  const visibleJobs = useMemo(() => {
    const jobs = snapshot?.jobs ?? [];

    const filtered = jobs.filter((job) => {
      if (job.status !== 'open') return false;
      if (filters.category && job.category?.name !== filters.category) return false;
      if (filters.location && job.location?.code !== filters.location) return false;
      if (filters.difficulty && job.difficulty !== filters.difficulty) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (filters.sort === 'budget') return b.budget_max - a.budget_max;
      return new Date(b.created_at ?? 0) - new Date(a.created_at ?? 0);
    });
  }, [snapshot, filters]);

  if (!snapshot) return null;

  const { categories, locations } = snapshot;

  return (
    <>
      <PageHeader
        eyebrow="Job marketplace"
        heading="Open campus jobs"
        description="Filter by category, location, schedule, and budget."
      />

      <div className="filter-bar">
        <div className="filter-bar__options">
          <span className="filter-field">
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
          </span>

          <span className="filter-field">
            <select
              className="filter-bar__option"
              value={filters.location}
              onChange={(event) => setFilters({ ...filters, location: event.target.value })}
            >
              <option value="">Location: All campus</option>
              {locations.map((location) => (
                <option key={location.id} value={location.code}>
                  Location: {location.short ?? location.code}
                </option>
              ))}
            </select>
          </span>

          <span className="filter-field">
            <select
              className="filter-bar__option"
              value={filters.difficulty}
              onChange={(event) => setFilters({ ...filters, difficulty: event.target.value })}
            >
              <option value="">Difficulty: Any</option>
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  Difficulty: {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
                </option>
              ))}
            </select>
          </span>

          <span className="filter-field">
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
          </span>
        </div>

        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setFilters({ category: '', location: '', difficulty: '', sort: 'newest' })}
        >
          Apply filters
        </button>
      </div>

      <div className="job-grid">
        {visibleJobs.map((job) => (
          <article key={job.id} className="job-card">
            <p className="job-card__category">{job.category?.name ?? '—'}</p>
            <h3 className="job-card__title">{job.title}</h3>
            <p className="job-card__meta">{jobMeta(job)}</p>

            <div className="job-card__figures">
              <span className="job-card__difficulty">{difficultyLabel(job.difficulty)}</span>
              <span className="job-card__budget">{budgetRange(job.budget_min, job.budget_max, 'short')}</span>
            </div>

            <div className="job-card__action">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => navigate(`/worker/jobs/${job.id}`)}
              >
                View details
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
