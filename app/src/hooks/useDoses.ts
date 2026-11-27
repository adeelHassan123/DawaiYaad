import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { rescheduleAll } from '@/services/alarms';
import {
  buildEntries,
  doseGroups,
  loadActiveSchedules,
  loadLogs,
  logDoses,
  logKey,
  removeDoseLogs,
} from '@/services/doses';
import type { DoseStatus } from '@/types/models';

function startOfDay(ms: number): Date {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Active schedules, today's dose times and what was logged for them.
export function useDoses(now: number) {
  const queryClient = useQueryClient();
  const schedules = useQuery({
    queryKey: ['doses', 'schedules'],
    queryFn: loadActiveSchedules,
    staleTime: 60_000,
  });
  const entries = useMemo(() => buildEntries(schedules.data ?? []), [schedules.data]);

  const dayStart = startOfDay(now);
  const dayKey = dayStart.getTime();
  const logs = useQuery({
    queryKey: ['doses', 'logs', dayKey],
    queryFn: () => loadLogs(new Date(dayKey), new Date(dayKey + 24 * 60 * 60 * 1000)),
    enabled: entries.length > 0,
  });

  const today = useMemo(
    () => doseGroups(entries, new Date(dayKey), new Date(dayKey + 24 * 60 * 60 * 1000)),
    [entries, dayKey],
  );
  const statuses = useMemo(() => {
    const map = new Map<string, DoseStatus>();
    for (const log of logs.data ?? []) map.set(logKey(log.alarm_id, log.scheduled_at), log.status);
    return map;
  }, [logs.data]);

  // Hour granularity keeps this stable between ticks; it only needs to move past finished groups.
  const hour = Math.floor(now / 3_600_000);
  const upcoming = useMemo(
    () => doseGroups(entries, new Date(hour * 3_600_000), new Date((hour + 24 * 7) * 3_600_000)),
    [entries, hour],
  );

  const statusOf = (alarmId: string, at: Date) => statuses.get(logKey(alarmId, at));

  const toggleTaken = async (alarmId: string, at: Date) => {
    if (statusOf(alarmId, at) === 'taken') await removeDoseLogs([alarmId], at);
    else await logDoses([alarmId], at, 'taken');
    await queryClient.invalidateQueries({ queryKey: ['doses', 'logs'] });
    void rescheduleAll().catch(() => undefined);
  };

  return { schedules, logs, today, upcoming, statusOf, toggleTaken };
}
