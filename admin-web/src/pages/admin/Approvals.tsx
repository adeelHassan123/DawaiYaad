import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { formatDate, STATUS_LABEL, type PharmacyStatus } from '../../lib/pharmacies';
import PharmacyDetail from './PharmacyDetail';
import StatsRow from './StatsRow';
import { usePharmacies } from './usePharmacies';

type Filter = PharmacyStatus | 'all';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'info_requested', label: 'Info requested' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

export default function Approvals() {
  const { pharmacies, loading, error, reload } = usePharmacies();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('pending');

  const visible = filter === 'all' ? pharmacies : pharmacies.filter((p) => p.status === filter);
  const selectedId = params.get('id');
  const selected = pharmacies.find((p) => p.id === selectedId) ?? null;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Pharmacy approvals</h1>
          <p className="muted">Oldest applications first. Only approved pharmacies get requests.</p>
        </div>
        <button className="btn secondary" type="button" onClick={() => void reload()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>
      {error ? <p className="error">{error}</p> : null}
      <StatsRow pharmacies={pharmacies} />

      <div className="approvals">
        <section className="card queue" aria-label="Application queue">
          <div className="filters" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                className={filter === f.value ? 'filter active' : 'filter'}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          {!loading && visible.length === 0 ? (
            <p className="muted empty">Nothing here right now.</p>
          ) : null}
          <ul className="queue-list">
            {visible.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={p.id === selectedId ? 'queue-item selected' : 'queue-item'}
                  onClick={() => setParams({ id: p.id })}
                >
                  <span className="queue-main">
                    <strong>{p.name}</strong>
                    <span className="muted small">{p.pharmacist_name}</span>
                    <span className="muted small">Submitted {formatDate(p.submitted_at)}</span>
                  </span>
                  <span className={`chip ${p.status}`}>{STATUS_LABEL[p.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="card detail" aria-label="Application detail">
          {selected ? (
            <PharmacyDetail key={selected.id} pharmacy={selected} onReviewed={reload} />
          ) : (
            <div className="empty">
              <h2>Select an application</h2>
              <p className="muted">Pick a pharmacy from the queue to review its documents.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
