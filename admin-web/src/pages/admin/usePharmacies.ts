import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';

import { listPharmacies, type PharmacyRecord } from '../../lib/pharmacies';

export interface PharmaciesState {
  pharmacies: PharmacyRecord[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Could not load pharmacies.';
}

export function usePharmacyList(): PharmaciesState {
  const [pharmacies, setPharmacies] = useState<PharmacyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPharmacies(await listPharmacies());
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listPharmacies()
      .then((rows) => {
        if (active) setPharmacies(rows);
      })
      .catch((e: unknown) => {
        if (active) setError(messageOf(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    await load();
  }, [load]);

  return { pharmacies, loading, error, reload };
}

export function usePharmacies(): PharmaciesState {
  return useOutletContext<PharmaciesState>();
}

export function countByStatus(pharmacies: PharmacyRecord[]) {
  return {
    pending: pharmacies.filter((p) => p.status === 'pending').length,
    infoRequested: pharmacies.filter((p) => p.status === 'info_requested').length,
    approved: pharmacies.filter((p) => p.status === 'approved').length,
    rejected: pharmacies.filter((p) => p.status === 'rejected').length,
  };
}
