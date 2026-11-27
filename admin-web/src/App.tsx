import { Navigate, Route, Routes } from 'react-router-dom';

import { missingEnv } from './lib/supabase';
import AdminLayout from './pages/admin/AdminLayout';
import Approvals from './pages/admin/Approvals';
import Overview from './pages/admin/Overview';
import RequireAdmin from './pages/admin/RequireAdmin';
import Home from './pages/Home';
import Login from './pages/Login';

export default function App() {
  if (missingEnv.length > 0) {
    return (
      <main className="centered">
        <div className="card narrow">
          <h1>Configuration missing</h1>
          <p className="muted">
            Set {missingEnv.join(' and ')} in admin-web/.env (see .env.example), then restart the
            dev server.
          </p>
        </div>
      </main>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin/login" element={<Login />} />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Overview />} />
        <Route path="approvals" element={<Approvals />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
