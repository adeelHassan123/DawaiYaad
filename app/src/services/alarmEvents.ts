import notifee, { EventType, type Event } from '@notifee/react-native';

import { logDoses } from './doses';
import { ACTION_SNOOZE, ACTION_TAKEN, ACTION_TURN_OFF, decodePayload, snooze } from './alarms';

// Handles the notification's action buttons. "Turn off" opens the app (launchActivity), where the
// alarm screen asks for a reason, so here it only stops the ringing.
export async function handleAlarmAction(event: Event): Promise<void> {
  if (event.type !== EventType.ACTION_PRESS) return;
  const notification = event.detail.notification;
  const payload = decodePayload(notification?.data);
  if (!payload) return;

  const actionId = event.detail.pressAction?.id;
  try {
    if (actionId === ACTION_TAKEN && !payload.test) {
      await logDoses(payload.alarmIds, payload.scheduledAt, 'taken');
    } else if (actionId === ACTION_SNOOZE) {
      await snooze(payload);
    }
  } catch (error) {
    console.warn('alarm action failed', error instanceof Error ? error.message : error);
  } finally {
    if (notification?.id && [ACTION_TAKEN, ACTION_SNOOZE, ACTION_TURN_OFF].includes(actionId ?? '')) {
      await notifee.cancelNotification(notification.id);
    }
  }
}
