import type { PharmacyRecord } from '../../lib/pharmacies';
import { countByStatus } from './usePharmacies';

export default function StatsRow({ pharmacies }: { pharmacies: PharmacyRecord[] }) {
  const counts = countByStatus(pharmacies);
  const stats = [
    { label: 'Pending', value: counts.pending, tone: 'warning' },
    { label: 'Approved', value: counts.approved, tone: 'success' },
    { label: 'Rejected', value: counts.rejected, tone: 'danger' },
  ];

  return (
    <section className="stats" aria-label="Pharmacy counts">
      {stats.map((stat) => (
        <div key={stat.label} className={`stat ${stat.tone}`}>
          <span className="stat-value">{stat.value}</span>
          <span className="stat-label">{stat.label}</span>
        </div>
      ))}
    </section>
  );
}
