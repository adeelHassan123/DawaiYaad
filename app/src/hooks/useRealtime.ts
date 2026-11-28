import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';

export type RealtimePayload = RealtimePostgresChangesPayload<Record<string, unknown>>;

export interface RealtimeListener {
  table: string;
  event?: '*' | 'INSERT' | 'UPDATE' | 'DELETE';
  filter?: string;
  onChange: (payload: RealtimePayload) => void;
}

/**
 * Subscribes to Postgres changes for as long as the component is mounted.
 *
 * Every mount gets its own channel name: removeChannel() is asynchronous, and supabase.channel()
 * returns an existing channel with the same name, so reusing a name on a quick remount would hand
 * back an already-subscribed channel and adding handlers to it throws.
 * Pass topic = null to stay unsubscribed (e.g. before sign-in).
 */
export function useRealtime(topic: string | null, listeners: RealtimeListener[]) {
  const latest = useRef(listeners);
  useEffect(() => {
    latest.current = listeners;
  });

  // Resubscribe only when what we listen to changes, not when callbacks are recreated.
  const signature = listeners
    .map((l) => `${l.table}:${l.event ?? '*'}:${l.filter ?? ''}`)
    .join('|');

  useEffect(() => {
    if (!topic) return;
    const suffix = Math.random().toString(36).slice(2, 10);
    const channel = supabase.channel(`${topic}:${suffix}`);

    // All handlers go on before subscribe(); each forwards to the latest callback.
    latest.current.forEach((listener, index) => {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: listener.table, filter: listener.filter },
        (payload) => {
          const current = latest.current[index];
          if (!current) return;
          if (current.event && current.event !== '*' && current.event !== payload.eventType) return;
          current.onChange(payload as RealtimePayload);
        },
      );
    });
    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [topic, signature]);
}
