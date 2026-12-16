import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { formatDate } from '../../../lib/format';

export default function CustomerReviews() {
  const { notice, busy, run } = useAction();
  const { data: reviews, reload } = useApiData(() => api.customerReviews(), [], { interval: REFRESH_INTERVALS.normal });
  const { data: jobData, reload: reloadJobs } = useApiData(() => api.customerJobs(), [], { interval: REFRESH_INTERVALS.normal });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [target, setTarget] = useState('');

  const completed = jobData?.tabs?.completed ?? [];
  const list = reviews ?? [];

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!target) return;

    const payload = await run(
      () => api.createReview(target, { rating, comment: comment || null }),
      'Ulasan berhasil disimpan.',
    );

    if (payload) {
      setComment('');
      setTarget('');
      reload();
      reloadJobs();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading="My reviews"
        description="Rate the helpers you worked with, and read what others said."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad">
        <h3 className="panel__title">Write a review</h3>
        <p className="panel__subtitle">Only completed tasks can be reviewed</p>

        {completed.length === 0 ? (
          <p className="page-desc">No completed task to review yet.</p>
        ) : (
          <form className="review-form" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field__label">Task</span>
              <select className="input" required value={target} onChange={(event) => setTarget(event.target.value)}>
                <option value="">Select a task</option>
                {completed.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">Rating</span>
              <select className="input" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} / 5
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">Comment</span>
              <textarea
                className="input input--area"
                rows={3}
                maxLength={1000}
                placeholder="How was the service?"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
            </label>

            <button className="btn btn--primary" type="submit" disabled={busy || !target}>
              {busy ? 'Saving…' : 'Submit review'}
            </button>
          </form>
        )}
      </section>

      <section className="panel panel--table">
        <h3 className="panel__title">Reviews you wrote</h3>
        <p className="panel__subtitle">{list.length} reviews</p>

        {list.length === 0 ? (
          <p className="page-desc">You have not written any review yet.</p>
        ) : (
          list.map((review) => (
            <article key={review.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{review.job?.title ?? 'Campus task'}</p>
                <p className="job-row__meta">
                  {review.worker?.name ?? 'Helper'} • {formatDate(review.created_at)}
                </p>
                {review.comment ? <p className="job-row__meta">“{review.comment}”</p> : null}
              </div>
              <div className="job-row__side">
                <span className="badge badge--brand">{review.rating} / 5</span>
              </div>
            </article>
          ))
        )}
      </section>

    </>
  );
}
