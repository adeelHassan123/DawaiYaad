import Constants from 'expo-constants';

import type { DayPart } from '@/i18n/strings';

// app.config.ts lists the clips found in assets/audio when the build was made; the config plugin
// copies exactly those into res/raw.
const available = new Set<string>(
  (Constants.expoConfig?.extra?.alarmClips as string[] | undefined) ?? [],
);

const packageName = Constants.expoConfig?.android?.package ?? 'com.dawaiyaad.app';

export function hasClip(name: string): boolean {
  return available.has(name);
}

// The clip for this time of day, else the generic one, else null (silence).
export function clipFor(dayPart: DayPart): string | null {
  const specific = `alarm_${dayPart}`;
  if (available.has(specific)) return specific;
  return available.has('alarm_generic') ? 'alarm_generic' : null;
}

export function rawResourceUri(name: string): string {
  return `android.resource://${packageName}/raw/${name}`;
}
