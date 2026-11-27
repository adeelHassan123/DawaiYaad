import notifee from '@notifee/react-native';

import { handleAlarmAction } from './alarmEvents';

// Must run before the app's root component is registered, so Android can deliver
// alarm button presses while the app is closed.
notifee.onBackgroundEvent(handleAlarmAction);
