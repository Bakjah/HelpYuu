import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import Field from '../../../components/ui/Field';
import { rupiah } from '../../../lib/format';

export default function AdminCategories() {
  const { notice, busy, run } = useAction();
  const { data, reload } = useApiData(() => api.adminCategories(), [], { interval: REFRESH_INTERVALS.slow });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', base_price: '', min_price: '', max_price: '' });

  const categories = data ?? [];

  const startEdit = (category) => {
    setEditing(category.id);
    setForm({
      name: category.name,
      description: category.description ?? '',
      base_price: String(category.base_price ?? ''),
      min_price: String(category.min_price ?? ''),
      max_price: String(category.max_price ?? ''),
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = await run(
      () =>
        api.updateAdminCategory(editing, {
          name: form.name,
          description: form.description || null,
          base_price: Number(form.base_price),
          min_price: Number(form.min_price),
          max_price: Number(form.max_price),
        }),
      'Kategori berhasil diperbarui.',
    );

    if (payload) {
      setEditing(null);
      reload();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Categories"
        description="The services students can post, and the price range each one allows."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad">
        {categories.map((category) => (
          <article key={category.id} className="job-row">
            <div className="job-row__main">
              <p className="job-row__title">{category.name}</p>
              <p className="job-row__meta">{category.description ?? '—'}</p>
              <p className="job-row__meta">
                {rupiah(category.min_price)} – {rupiah(category.max_price)} • base {rupiah(category.base_price)} •{' '}
                {category.jobs_count ?? 0} jobs
              </p>
            </div>

            <div className="job-row__side">
              <button type="button" className="btn btn--outline" onClick={() => startEdit(category)}>
                Edit
              </button>
            </div>

            {editing === category.id ? (
              <form className="category-form" onSubmit={handleSubmit}>
                <div className="form-grid">
                  <Field label="Name">
                    <input
                      className="input"
                      required
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                    />
                  </Field>

                  <Field label="Description">
                    <input
                      className="input"
                      value={form.description}
                      onChange={(event) => setForm({ ...form, description: event.target.value })}
                    />
                  </Field>

                  <Field label="Base price">
                    <input
                      className="input"
                      type="number"
                      min={5000}
                      step={1000}
                      required
                      value={form.base_price}
                      onChange={(event) => setForm({ ...form, base_price: event.target.value })}
                    />
                  </Field>

                  <Field label="Minimum price">
                    <input
                      className="input"
                      type="number"
                      min={5000}
                      step={1000}
                      required
                      value={form.min_price}
                      onChange={(event) => setForm({ ...form, min_price: event.target.value })}
                    />
                  </Field>

                  <Field label="Maximum price">
                    <input
                      className="input"
                      type="number"
                      min={5000}
                      step={1000}
                      required
                      value={form.max_price}
                      onChange={(event) => setForm({ ...form, max_price: event.target.value })}
                    />
                  </Field>
                </div>

                <div className="offer-card__actions">
                  <button className="btn btn--primary" type="submit" disabled={busy}>
                    Save category
                  </button>
                  <button type="button" className="btn btn--outline" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
          </article>
        ))}
      </section>
    </>
  );
}
