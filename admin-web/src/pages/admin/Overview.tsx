import { Link } from 'react-router-dom';

import { formatDate, STATUS_LABEL } from '../../lib/pharmacies';
import StatsRow from './StatsRow';
import { usePharmacies } from './usePharmacies';

export default function Overview() {
  const { pharmacies, loading, error } = usePharmacies();
  const waiting = pharmacies.filter((p) => p.status === 'pending').slice(0, 5);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Overview</h1>
          <p className="muted">Pharmacy applications at a glance.</p>
        </div>
      </header>
      {error ? <p className="error">{error}</p> : null}
      <StatsRow pharmacies={pharmacies} />
      <section className="card">
        <div className="card-header">
          <h2>Waiting longest</h2>
          <Link className="text-link" to="/admin/approvals">
            Open approvals
          </Link>
        </div>
        {loading ? <p className="muted">Loading…</p> : null}
        {!loading && waiting.length === 0 ? (
          <p className="muted">No applications are waiting. Nice.</p>
        ) : null}
        <ul className="simple-list">
          {waiting.map((p) => (
            <li key={p.id}>
              <Link to={`/admin/approvals?id=${p.id}`}>
                <strong>{p.name}</strong>
                <span className="muted small">
                  {p.pharmacist_name} · submitted {formatDate(p.submitted_at)}
                </span>
              </Link>
              <span className={`chip ${p.status}`}>{STATUS_LABEL[p.status]}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
