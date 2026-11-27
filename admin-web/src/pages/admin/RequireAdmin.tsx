import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { useAuth } from '../../auth/context';
import { supabase } from '../../lib/supabase';

export default function RequireAdmin({ children }: { children: ReactNode }) {
  const auth = useAuth();

  if (auth.status === 'loading') {
    return (
      <main className="centered">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  if (auth.status === 'signed-out') return <Navigate to="/admin/login" replace />;

  if (auth.role !== 'admin') {
    return (
      <main className="centered">
        <div className="card narrow">
          <h1>Not an admin</h1>
          <p className="muted">
            You are signed in as {auth.session.user.email}, but this account does not have admin
            access. Ask the team to grant it, or sign in with an admin account.
          </p>
          <button className="btn secondary" type="button" onClick={() => void supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
