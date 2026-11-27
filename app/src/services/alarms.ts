// Schedules dose alarms with Notifee. Alarms are rebuilt from the database each time
// (rolling 7-day window) and use deterministic ids, so rescheduling never duplicates.

import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  TriggerType,
  type Notification,
} from '@notifee/react-native';

import { dayPartFor, type DayPart } from '@/i18n/strings';
import { hasClip } from '@/lib/alarmClips';
import { supabase } from '@/lib/supabase';

import {
  buildEntries,
  doseGroups,
  loadActiveSchedules,
  loadLogs,
  logDoses,
  logKey,
  type DoseGroup,
} from './doses';
import { formatClock, slotKey } from './scheduleParser';

export const ALARM_CHANNEL = 'dose-alarms';
const WINDOW_DAYS = 7;
const SNOOZE_MS = 5 * 60_000;
const MISSED_AFTER_MS = 30 * 60_000;
const RING_FOR_MS = 10 * 60_000;
const DOSE_PREFIX = 'dose_';
const SNOOZE_PREFIX = 'snooze_';
const TEST_PREFIX = 'test_';

export const ACTION_TAKEN = 'taken';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_TURN_OFF = 'turn_off';

export interface AlarmDose {
  name: string;
  amount: string;
  timing: string;
  note: string | null;
}

// Everything the alarm screen and the action handlers need, carried in the notification itself
// so it works offline and from the background.
export interface AlarmPayload {
  scheduledAt: string;
  slotKey: string;
  dayPart: DayPart;
  alarmIds: string[];
  doses: AlarmDose[];
  dayInfo: string;
  test?: boolean;
}

export function encodePayload(payload: AlarmPayload): Record<string, string> {
  return { kind: 'dose', payload: JSON.stringify(payload) };
}

export function decodePayload(data: Record<string, unknown> | undefined): AlarmPayload | null {
  if (!data || data.kind !== 'dose' || typeof data.payload !== 'string') return null;
  try {
    return JSON.parse(data.payload) as AlarmPayload;
  } catch {
    return null;
  }
}

function channelSound(): string {
  return hasClip('alarm_generic') ? 'alarm_generic' : 'default';
}

export async function ensureAlarmChannel(): Promise<void> {
  await notifee.createChannel({
    id: ALARM_CHANNEL,
    name: 'Medicine alarms',
    description: 'Rings at each dose time',
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    vibration: true,
    vibrationPattern: [300, 700, 300, 700],
    sound: channelSound(),
    bypassDnd: true,
  });
}

const DAY_PART_TITLE: Record<DayPart, string> = {
  morning: 'Time for your morning medicine',
  afternoon: 'Time for your afternoon medicine',
  evening: 'Time for your evening medicine',
  night: 'Time for your night medicine',
};

function buildNotification(id: string, payload: AlarmPayload): Notification {
  const lines = payload.doses.map((d) => `${d.name} · ${d.amount}`);
  return {
    id,
    title: DAY_PART_TITLE[payload.dayPart],
    body: lines.join('\n'),
    data: encodePayload(payload),
    android: {
      channelId: ALARM_CHANNEL,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      sound: channelSound(),
      loopSound: true,
      ongoing: true,
      autoCancel: false,
      lightUpScreen: true,
      timeoutAfter: RING_FOR_MS,
      pressAction: { id: 'default', launchActivity: 'default' },
      fullScreenAction: { id: 'default', launchActivity: 'default' },
      actions: [
        { title: 'Already took it', pressAction: { id: ACTION_TAKEN } },
        { title: 'Take in 5 min', pressAction: { id: ACTION_SNOOZE } },
        { title: 'Turn off', pressAction: { id: ACTION_TURN_OFF, launchActivity: 'default' } },
      ],
    },
  };
}

// Exact alarms need a permission on Android 12+; fall back to an inexact one rather than failing.
async function scheduleAt(notification: Notification, timestamp: number): Promise<void> {
  try {
    await notifee.createTriggerNotification(notification, {
      type: TriggerType.TIMESTAMP,
      timestamp,
      alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
    });
  } catch {
    await notifee.createTriggerNotification(notification, {
      type: TriggerType.TIMESTAMP,
      timestamp,
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    });
  }
}

function payloadFor(group: DoseGroup): AlarmPayload {
  const minutes = group.at.getHours() * 60 + group.at.getMinutes();
  const first = group.doses[0];
  const dayInfo =
    first && first.totalDays
      ? `Day ${Math.min(first.day, first.totalDays)} of ${first.totalDays}`
      : 'Ongoing';
  return {
    scheduledAt: group.at.toISOString(),
    slotKey: slotKey(minutes),
    dayPart: dayPartFor(group.at.getHours()),
    alarmIds: group.doses.map((d) => d.alarmId),
    doses: group.doses.map((d) => ({
      name: [d.name, d.strength].filter(Boolean).join(' '),
      amount: d.amountLabel,
      timing: d.timingLabel,
      note: d.doseNote,
    })),
    dayInfo: `${dayInfo} · ${group.doses.every((d) => d.verified) ? 'Verified' : 'Unverified'}`,
  };
}

async function signedIn(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

async function cancelByPrefix(prefixes: string[], keep: Set<string> = new Set()) {
  const ids = await notifee.getTriggerNotificationIds();
  const stale = ids.filter((id) => prefixes.some((p) => id.startsWith(p)) && !keep.has(id));
  if (stale.length > 0) await notifee.cancelTriggerNotifications(stale);
}

let running: Promise<void> | null = null;

async function rescheduleNow(): Promise<void> {
  if (!(await signedIn())) {
    await cancelByPrefix([DOSE_PREFIX, SNOOZE_PREFIX]);
    return;
  }
  await ensureAlarmChannel();

  const now = new Date();
  const until = new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const entries = buildEntries(await loadActiveSchedules());
  const groups = doseGroups(entries, new Date(now.getTime() + 5_000), until);
  const logged = new Set((await loadLogs(now, until)).map((l) => logKey(l.alarm_id, l.scheduled_at)));

  const desired = new Map<string, DoseGroup>();
  for (const group of groups) {
    const pending = group.doses.filter((d) => !logged.has(logKey(d.alarmId, group.at)));
    if (pending.length === 0) continue;
    desired.set(`${DOSE_PREFIX}${group.key}`, { ...group, doses: pending });
  }

  await cancelByPrefix([DOSE_PREFIX], new Set(desired.keys()));
  for (const [id, group] of desired) {
    await scheduleAt(buildNotification(id, payloadFor(group)), group.at.getTime());
  }
}

// Serialised so app start, foregrounding and edits can all call it safely.
export function rescheduleAll(): Promise<void> {
  running ??= rescheduleNow().finally(() => {
    running = null;
  });
  return running;
}

export async function cancelAllAlarms(): Promise<void> {
  await cancelByPrefix([DOSE_PREFIX, SNOOZE_PREFIX, TEST_PREFIX]);
}

export async function snooze(payload: AlarmPayload): Promise<Date> {
  await ensureAlarmChannel();
  const at = new Date(Date.now() + SNOOZE_MS);
  const id = `${SNOOZE_PREFIX}${payload.slotKey}_${new Date(payload.scheduledAt).getTime()}`;
  await scheduleAt(buildNotification(id, payload), at.getTime());
  if (!payload.test) await logDoses(payload.alarmIds, payload.scheduledAt, 'snoozed');
  return at;
}

// Doses more than 30 minutes past with no action are recorded as missed.
export async function recordMissedDoses(): Promise<void> {
  if (!(await signedIn())) return;
  const now = Date.now();
  const from = new Date(now - 3 * 24 * 60 * 60 * 1000);
  const to = new Date(now - MISSED_AFTER_MS);
  const groups = doseGroups(buildEntries(await loadActiveSchedules()), from, to);
  const logged = new Set((await loadLogs(from, to)).map((l) => logKey(l.alarm_id, l.scheduled_at)));
  for (const group of groups) {
    const missing = group.doses.filter((d) => !logged.has(logKey(d.alarmId, group.at)));
    if (missing.length > 0) {
      await logDoses(
        missing.map((d) => d.alarmId),
        group.at,
        'missed',
        null,
        { overwrite: false },
      );
    }
  }
}

const SAMPLE_DOSE: AlarmDose = {
  name: 'Panadol 500mg',
  amount: '1 tablet',
  timing: 'After meal',
  note: null,
};

// A real alarm one minute from now, using the next scheduled slot's medicines when there are any.
export async function scheduleTestAlarm(): Promise<Date> {
  await ensureAlarmChannel();
  const at = new Date(Date.now() + 60_000);
  let doses: AlarmDose[] = [SAMPLE_DOSE];
  if (await signedIn()) {
    try {
      const now = new Date();
      const groups = doseGroups(
        buildEntries(await loadActiveSchedules()),
        now,
        new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000),
      );
      if (groups[0]) doses = payloadFor(groups[0]).doses;
    } catch {
      // Fall back to the sample medicine.
    }
  }
  const payload: AlarmPayload = {
    scheduledAt: at.toISOString(),
    slotKey: slotKey(at.getHours() * 60 + at.getMinutes()),
    dayPart: dayPartFor(at.getHours()),
    alarmIds: [],
    doses,
    dayInfo: `Test alarm · ${formatClock(at.getHours() * 60 + at.getMinutes())}`,
    test: true,
  };
  await scheduleAt(buildNotification(`${TEST_PREFIX}${at.getTime()}`, payload), at.getTime());
  return at;
}

export async function exactAlarmsAllowed(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  return settings.android.alarm !== AndroidNotificationSetting.DISABLED;
}
