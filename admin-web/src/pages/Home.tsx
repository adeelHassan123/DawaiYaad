import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <main className="centered">
      <div className="card narrow home">
        <div className="brand-mark" aria-hidden="true">
          D
        </div>
        <h1>DawaiYaad</h1>
        <p className="muted">
          Photograph a prescription, get it checked by a licensed pharmacist, and never miss a dose
          with Urdu reminders.
        </p>
        <p className="muted small">The Android download will be available here soon.</p>
        <Link className="text-link small" to="/admin/login">
          Admin sign in
        </Link>
      </div>
    </main>
  );
}
