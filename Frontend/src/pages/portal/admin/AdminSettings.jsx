import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';

export default function AdminSettings() {
  const { notice, busy, run } = useAction();
  const { data, reload } = useApiData(() => api.adminSettings(), [], { interval: REFRESH_INTERVALS.slow });
  const [values, setValues] = useState({});

  const settings = data ?? [];

  const handleSave = async (setting) => {
    const payload = await run(
      () => api.updateAdminSetting(setting.key, String(values[setting.key] ?? setting.value)),
      'Pengaturan berhasil disimpan.',
    );
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Settings"
        description="Platform-wide behaviour that applies to every student."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad">
        {settings.length === 0 ? (
          <p className="page-desc">No settings available.</p>
        ) : (
          settings.map((setting) => (
            <div key={setting.key} className="setting-row">
              <div>
                <p className="job-row__title">{setting.label}</p>
                <p className="job-row__meta">
                  {setting.key} • {setting.group}
                </p>
              </div>

              <div className="setting-row__control">
                <input
                  className="input"
                  style={{ width: 180 }}
                  value={values[setting.key] ?? setting.value}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [setting.key]: event.target.value }))
                  }
                />
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={busy}
                  onClick={() => handleSave(setting)}
                >
                  Save
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="panel panel--table">
        <h3 className="panel__title">How these are applied</h3>
        <p className="panel__subtitle">Reference for the platform settings</p>
        <ul className="setting-help">
          <li>
            <strong>Chat lock hours</strong> — how long a negotiation thread stays open after the last message.
          </li>
          <li>
            <strong>Platform fee percent</strong> — the share kept by HelpYuu on each completed payment.
          </li>
          <li>
            <strong>Auto approve worker</strong> — when enabled, a worker account is approved without manual KTM review.
          </li>
        </ul>
      </section>
    </>
  );
}
