import notifee, { AndroidImportance } from '@notifee/react-native';

import { showToast } from '@/stores/bannerStore';

const CHANNEL_ID = 'updates';

let channelReady: Promise<boolean> | null = null;

// Creates the channel and asks for permission once per app run; never throws.
export function ensureNotifications(): Promise<boolean> {
  channelReady ??= (async () => {
    try {
      await notifee.requestPermission();
      await notifee.createChannel({
        id: CHANNEL_ID,
        name: 'Prescription updates',
        description: 'Replies from pharmacies and new prescription requests',
        importance: AndroidImportance.HIGH,
      });
      return true;
    } catch {
      channelReady = null;
      return false;
    }
  })();
  return channelReady;
}

// Shows a system notification; if Notifee is unavailable, falls back to an in-app banner.
export async function notify(title: string, body?: string): Promise<void> {
  try {
    if (!(await ensureNotifications())) throw new Error('Notifications unavailable');
    await notifee.displayNotification({
      title,
      body,
      android: {
        channelId: CHANNEL_ID,
        importance: AndroidImportance.HIGH,
        pressAction: { id: 'default' },
      },
    });
  } catch {
    showToast(title, body, 'info');
  }
}
