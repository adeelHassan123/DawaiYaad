import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { AndroidNotificationSetting, AuthorizationStatus } from '@notifee/react-native';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

export type PermissionKey = 'notifications' | 'exactAlarms' | 'battery' | 'fullScreen';
export type PermissionStatus = 'ok' | 'fix' | 'check' | 'unsupported';

export interface PermissionItem {
  key: PermissionKey;
  title: string;
  reason: string;
  status: PermissionStatus;
  required: boolean;
}

export const SETUP_DONE_KEY = 'alarm-setup-done:v1';
const FULL_SCREEN_CHECKED_KEY = 'alarm-fullscreen-checked:v1';

async function safeGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function isSetupDone(): Promise<boolean> {
  return (await safeGet(SETUP_DONE_KEY)) === '1';
}

export async function markSetupDone(): Promise<void> {
  await AsyncStorage.setItem(SETUP_DONE_KEY, '1').catch(() => undefined);
}

export async function checkAlarmPermissions(): Promise<PermissionItem[]> {
  const settings = await notifee.getNotificationSettings();
  const batteryOptimised = await notifee.isBatteryOptimizationEnabled().catch(() => false);
  const fullScreenChecked = (await safeGet(FULL_SCREEN_CHECKED_KEY)) === '1';
  const android14 = Platform.OS === 'android' && Number(Platform.Version) >= 34;

  return [
    {
      key: 'notifications',
      title: 'Notifications',
      reason: 'Alarms and pharmacy replies arrive as notifications.',
      status: settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ? 'ok' : 'fix',
      required: true,
    },
    {
      key: 'exactAlarms',
      title: 'Alarms on time',
      reason: 'Lets the alarm ring at the exact dose time instead of minutes later.',
      status:
        settings.android.alarm === AndroidNotificationSetting.DISABLED
          ? 'fix'
          : settings.android.alarm === AndroidNotificationSetting.NOT_SUPPORTED
            ? 'unsupported'
            : 'ok',
      required: true,
    },
    {
      key: 'battery',
      title: 'Battery saver off for DawaiYaad',
      reason: 'Some phones stop alarms to save battery. Turning this off keeps reminders reliable.',
      status: batteryOptimised ? 'fix' : 'ok',
      required: false,
    },
    {
      key: 'fullScreen',
      title: 'Full-screen alarms',
      reason: 'Shows the alarm over the lock screen, like a clock alarm. Needed on Android 14 and newer.',
      status: android14 ? (fullScreenChecked ? 'ok' : 'check') : 'unsupported',
      required: false,
    },
  ];
}

export async function missingRequiredPermission(): Promise<boolean> {
  try {
    const items = await checkAlarmPermissions();
    return items.some((item) => item.required && item.status === 'fix');
  } catch {
    return false;
  }
}

export async function fixPermission(key: PermissionKey): Promise<void> {
  switch (key) {
    case 'notifications': {
      const settings = await notifee.requestPermission();
      if (settings.authorizationStatus !== AuthorizationStatus.AUTHORIZED) {
        await notifee.openNotificationSettings();
      }
      return;
    }
    case 'exactAlarms':
      await notifee.openAlarmPermissionSettings();
      return;
    case 'battery':
      await notifee.openBatteryOptimizationSettings();
      return;
    case 'fullScreen': {
      // Android can't report this setting to apps, so remember that the user has visited it.
      await AsyncStorage.setItem(FULL_SCREEN_CHECKED_KEY, '1').catch(() => undefined);
      const packageName = Constants.expoConfig?.android?.package ?? 'com.dawaiyaad.app';
      try {
        await Linking.sendIntent('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT', [
          { key: 'android.provider.extra.APP_PACKAGE', value: packageName },
        ]);
      } catch {
        await Linking.openSettings();
      }
      return;
    }
  }
}
