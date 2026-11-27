import notifee, { EventType } from '@notifee/react-native';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { handleAlarmAction } from '@/services/alarmEvents';
import {
  ACTION_TURN_OFF,
  ALARM_CHANNEL,
  decodePayload,
  recordMissedDoses,
  rescheduleAll,
  type AlarmPayload,
} from '@/services/alarms';

let lastOpened: string | null = null;

export function openAlarmScreen(notificationId: string, payload: AlarmPayload, turnOff = false) {
  const key = `${notificationId}:${turnOff}`;
  if (lastOpened === key) return;
  lastOpened = key;
  router.push({
    pathname: '/alarm',
    params: { payload: JSON.stringify(payload), notificationId, mode: turnOff ? 'turnoff' : 'ring' },
  });
}

// Keeps the rolling 7-day window of alarms filled and records missed doses.
export function useAlarmMaintenance(patientId: string | undefined) {
  useEffect(() => {
    if (!patientId) return;
    const run = () => {
      rescheduleAll()
        .then(recordMissedDoses)
        .catch((error: unknown) =>
          console.warn('alarm maintenance failed', error instanceof Error ? error.message : error),
        );
    };
    run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, [patientId]);
}

async function openRingingAlarm() {
  const initial = await notifee.getInitialNotification();
  const initialPayload = decodePayload(initial?.notification.data);
  if (initial && initialPayload && initial.notification.id) {
    openAlarmScreen(
      initial.notification.id,
      initialPayload,
      initial.pressAction.id === ACTION_TURN_OFF,
    );
    return;
  }
  // A full-screen alarm can launch the app without counting as a press; find it on screen.
  const displayed = await notifee.getDisplayedNotifications();
  const ringing = displayed.find(
    (d) =>
      d.notification.android?.channelId === ALARM_CHANNEL && decodePayload(d.notification.data),
  );
  const payload = decodePayload(ringing?.notification.data);
  if (ringing?.id && payload) openAlarmScreen(ringing.id, payload);
}

// Opens the full-screen alarm when one rings or is tapped while the app is running or launching.
export function useAlarmRouting(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    void openRingingAlarm().catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void openRingingAlarm().catch(() => undefined);
    });

    const unsubscribe = notifee.onForegroundEvent((event) => {
      const notification = event.detail.notification;
      const payload = decodePayload(notification?.data);
      if (!payload || !notification?.id) return;

      if (event.type === EventType.ACTION_PRESS) {
        if (event.detail.pressAction?.id === ACTION_TURN_OFF) {
          openAlarmScreen(notification.id, payload, true);
        }
        void handleAlarmAction(event);
        return;
      }
      if (event.type === EventType.DELIVERED || event.type === EventType.PRESS) {
        openAlarmScreen(notification.id, payload);
      }
    });

    return () => {
      subscription.remove();
      unsubscribe();
    };
  }, [enabled]);
}
